// Ask Seakings memory: one brain on the Worker that remembers across messages, reloads and phones.
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import worker from "./dist/server/index.js";

const sqlite = new DatabaseSync(":memory:");
for (const f of readdirSync("drizzle").filter((f) => f.endsWith(".sql")).sort())
  sqlite.exec(readFileSync("drizzle/" + f, "utf8"));
const env = {
  DB: {
    prepare(sql) {
      const stmt = sqlite.prepare(sql);
      // Like D1: each bind makes its own statement, so one can be used twice in a batch.
      const bound = (...params) => ({
        bind: bound,
        first: () => stmt.get(...params),
        run: () => stmt.run(...params),
        all: () => ({ results: stmt.all(...params) }),
      });
      return bound();
    },
    // Like D1: every statement in a batch is saved, or none of them are.
    batch(statements) {
      sqlite.exec("BEGIN");
      try {
        const done = statements.map((s) => s.run());
        sqlite.exec("COMMIT");
        return done;
      } catch (e) {
        sqlite.exec("ROLLBACK");
        throw e;
      }
    },
  },
};
const origin = "https://example.test";
let ip = 10;
// Each test gets its own network address so per-minute limits don't leak between tests.
function client() {
  const headers = { "cf-connecting-ip": "198.51.100." + ip++ };
  let visitor = null;
  const post = async (route, data) => {
    const res = await worker.fetch(
      new Request(origin + "/api/" + route, {
        method: "POST",
        body: JSON.stringify(data),
        headers: { origin, "content-type": "application/json", ...headers },
      }),
      env,
    );
    const body = res.status === 200 ? await res.json() : null;
    return { status: res.status, body };
  };
  return {
    get visitor() {
      return visitor;
    },
    set visitor(v) {
      visitor = v;
    },
    async chat(message, extra = {}) {
      const r = await post("chat", { message, visitor, ...extra });
      if (r.body?.visitor) visitor = r.body.visitor;
      return r;
    },
    memory: (route, data = {}) => post("memory/" + route, { visitor, ...data }),
  };
}
// A fake model: answers come from a queue; every request is kept for checks.
function fakeModel(...answers) {
  const seen = [];
  env.AI = {
    run: async (_, options) => {
      seen.push(structuredClone(options));
      const next = answers.length > 1 ? answers.shift() : answers[0];
      if (next instanceof Error) throw next;
      return typeof next === "string" ? { response: next } : next;
    },
  };
  return seen;
}
const toolCall = (name, args, id = "c1") => ({
  choices: [{ message: { content: "", tool_calls: [{ id, type: "function", function: { name, arguments: JSON.stringify(args) } }] } }],
});
const turnsFor = async (c) =>
  sqlite
    .prepare("SELECT role, content, facts FROM chat_turns WHERE visitor=? ORDER BY at, rowid")
    .all(await sha("visitor:" + c.visitor));
const realNow = Date.now;
const at = (ms) => (Date.now = () => ms);
test.afterEach(() => {
  Date.now = realNow;
  delete env.AI;
});

test("first message gets an anonymous visitor ID and the next message remembers it", async () => {
  const seen = fakeModel("Mango it is! Want a falooda or a scoop?", "Then try [0-9], it's the creamiest mango we have.");
  const c = client();
  const first = await c.chat("I love mango");
  assert.equal(first.status, 200);
  assert.match(first.body.visitor, /^[A-Za-z0-9_-]{32}$/);
  const second = await c.chat("falooda");
  assert.deepEqual(second.body.ids, ["0-9"]);
  assert.equal(second.body.visitor, undefined, "the ID is only sent once");
  const messages = seen[1].messages;
  assert.equal(messages.at(-3).content, "I love mango");
  assert.equal(messages.at(-2).content, "Mango it is! Want a falooda or a scoop?");
  assert.equal(messages.at(-1).content, "falooda");
  // The browser never sends history any more, and only the token hash is stored.
  assert.equal(sqlite.prepare("SELECT count(*) AS n FROM visitors WHERE id=?").get(c.visitor).n, 0);
});

test("memory survives a reload because the Worker keeps the conversation", async () => {
  const c = client();
  fakeModel("Chocolate shakes are a good call.");
  await c.chat("chocolate shake please");
  const reload = client();
  reload.visitor = c.visitor; // same browser after a reload: only the token survives
  const seen = fakeModel("You were looking at chocolate shakes. Still in the mood?");
  const r = await reload.chat("what was I looking at?");
  assert.equal(r.status, 200);
  assert.ok(seen[0].messages.some((m) => m.role === "user" && m.content === "chocolate shake please"));
});

test("the stored reply is clean text with names, not button labels", async () => {
  const c = client();
  fakeModel("Try [0-9] for something fruity.");
  await c.chat("something fruity");
  const reply = (await turnsFor(c)).filter((t) => t.role === "assistant").at(-1);
  assert.equal(reply.content, "Try Mango Falooda for something fruity.");
  assert.deepEqual(JSON.parse(reply.facts).ids, ["0-9"]);
});

test("real tool calling: the model looks something up and then uses the result", async () => {
  await worker.fetch(new Request(origin + "/api/menu"), env); // seeds the catalogue
  at(realNow() + 6 * 60000); // past the 5-minute price snapshot, so the new row is read
  sqlite.prepare("INSERT OR REPLACE INTO printed_menu VALUES ('shop-mango-test','F6','falooda','Mango Falooda',190,'0-9','2026-12-19','fixture')").run();
  const c = client();
  const seen = fakeModel(
    toolCall("search_menu", { query: "mango falooda" }),
    "[0-9] is ₹190 at the shop, and it's mostly mango.",
  );
  const r = await c.chat("mango falooda evlo at the shop?", { channel: "shop" });
  assert.equal(r.status, 200);
  assert.equal(r.body.backup, undefined);
  assert.deepEqual(r.body.ids, ["0-9"]);
  assert.ok(seen[0].tools.some((t) => t.function.name === "search_menu"));
  const toolReply = seen[1].messages.find((m) => m.role === "tool");
  assert.equal(toolReply.tool_call_id, "c1");
  assert.ok(JSON.parse(toolReply.content).items.some((i) => i.id === "0-9" && i.price === 190));
});

test("show_prices puts a price card on screen in the same reply", async () => {
  const c = client();
  fakeModel(toolCall("show_prices", { ids: ["2-5"] }), "Here's [2-5].");
  const r = await c.chat("chococino price");
  assert.equal(r.body.sales.tool, "price");
  assert.deepEqual(r.body.sales.ids, ["2-5"]);
  assert.equal(r.body.rows[0].name, "Chococino");
});

test("remember saves a taste, and the next conversation starts with the taste note", async () => {
  const start = realNow();
  at(start);
  const c = client();
  fakeModel(toolCall("remember", { likes: ["mango"], avoid: ["coffee"], group_size: 3 }), "Got it, I'll remember you love mango and skip coffee.");
  const r = await c.chat("I always come with 2 friends, love mango, hate coffee");
  assert.deepEqual(r.body.remembered, { likes: ["mango"], avoid: ["coffee"], group: 3 });
  // The note is written once, when the conversation ends.
  assert.equal(sqlite.prepare("SELECT note FROM taste_notes ORDER BY created DESC LIMIT 1").get().note, "{}");
  assert.equal((await c.memory("end")).status, 200);
  at(start + 40 * 60000);
  const seen = fakeModel("Mango again for the three of you?");
  await c.chat("hi again");
  const system = seen[0].messages[0].content;
  assert.match(system, /likes mango/);
  assert.match(system, /avoids coffee/);
  assert.match(system, /group of 3/);
});

test("a conversation is folded into the note after a 30-minute pause even without the close signal", async () => {
  const start = realNow();
  at(start);
  const c = client();
  fakeModel("Strawberry scoop, nice.");
  await c.chat("strawberry scoop venum, coffee vendam");
  at(start + 31 * 60000);
  const seen = fakeModel("Strawberry again?");
  await c.chat("vanakkam");
  const system = seen[0].messages[0].content;
  assert.match(system, /likes strawberry/);
  assert.match(system, /avoids coffee/);
  assert.match(system, /chats in Tanglish/);
});

test("the answer checker keeps good replies with ordinary numbers and trims cut-off ones", async () => {
  const c = client();
  fakeModel("100 percent worth it for 3 friends: [1-5] has vanilla, chocolate and raspberry together.");
  const ok = await c.chat("something for 3 friends to share");
  assert.equal(ok.body.backup, undefined);
  assert.deepEqual(ok.body.ids, ["1-5"]);
  fakeModel({ choices: [{ message: { content: "Try [0-9]. It's sweet and cold. Also the" }, finish_reason: "length" }] });
  const cut = await c.chat("one more fruity pick");
  assert.equal(cut.body.text, "Try [0-9]. It's sweet and cold.");
});

test("made-up prices, unknown items and AI errors fall back to the same brain, never a second one", async () => {
  const c = client();
  fakeModel("I love mango", "Try [0-9] for ₹120!");
  await c.chat("i love mango");
  const priced = await c.chat("something nice");
  assert.equal(priced.status, 200);
  assert.equal(priced.body.backup, true);
  assert.doesNotMatch(priced.body.text, /₹/);
  fakeModel(new Error("AI down"));
  const down = await c.chat("mango falooda");
  assert.equal(down.body.backup, true);
  assert.deepEqual(down.body.ids, ["0-9"]);
  // The backup reply is saved to the same memory.
  assert.match((await turnsFor(c)).filter((t) => t.role === "assistant").at(-1).content, /Mango Falooda/);
});

test("taste code carries the note to another phone, with limited wrong guesses", async () => {
  const start = realNow();
  at(start);
  const phone = client();
  fakeModel(toolCall("remember", { likes: ["pista"] }), "Pista fan, noted. I'll remember that.");
  await phone.chat("pista is my favourite");
  assert.equal((await client().memory("code")).status, 404, "no code without a visitor");
  const { body } = await phone.memory("code");
  assert.match(body.code, /^SEA-[2-9A-HJKMNP-Z]{6}$/);
  assert.equal(sqlite.prepare("SELECT count(*) AS n FROM taste_notes WHERE code=?").get(body.code).n, 0, "only a hash is stored");

  const other = client();
  for (let i = 0; i < 4; i++)
    assert.equal((await other.memory("restore", { code: "SEA-ZZZZZZ" })).status, 404);
  assert.equal((await other.memory("restore", { code: "SEA-0O1IL2" })).status, 400);
  assert.equal((await other.memory("restore", { code: body.code })).status, 429, "sixth try in a minute is blocked");

  const laptop = client();
  const restored = await laptop.memory("restore", { code: body.code.toLowerCase().replace("-", " ") });
  assert.equal(restored.status, 200);
  assert.deepEqual(restored.body.likes, ["pista"]);
  laptop.visitor = restored.body.visitor;
  at(start + 40 * 60000);
  const seen = fakeModel("Pista again?");
  await laptop.chat("hi");
  assert.match(seen[0].messages[0].content, /likes pista/);
});

test("restoring on a phone that already has a note merges the two", async () => {
  const start = realNow();
  at(start);
  const a = client(), b = client();
  fakeModel(toolCall("remember", { likes: ["lychee"] }), "Lychee, noted.");
  await a.chat("lychee is the best");
  fakeModel(toolCall("remember", { likes: ["kesar"] }), "Kesar, noted.");
  await b.chat("kesar please, always");
  const { body } = await a.memory("code");
  assert.equal((await b.memory("restore", { code: body.code })).status, 200);
  at(start + 40 * 60000);
  const seen = fakeModel("Lychee or kesar today?");
  await b.chat("hello");
  assert.match(seen[0].messages[0].content, /likes (lychee, kesar|kesar, lychee)/);
});

test("Forget me deletes the note, the code and the chat, and the browser starts fresh", async () => {
  const c = client();
  fakeModel(toolCall("remember", { likes: ["oreo"] }), "Oreo, noted.");
  await c.chat("oreo always");
  const { body } = await c.memory("code");
  const old = c.visitor;
  assert.deepEqual((await c.memory("forget")).body, { forgotten: true });
  const hashed = await sha("visitor:" + old);
  assert.equal(sqlite.prepare("SELECT count(*) AS n FROM visitors WHERE id=?").get(hashed).n, 0);
  assert.equal(sqlite.prepare("SELECT count(*) AS n FROM chat_turns WHERE visitor=?").get(hashed).n, 0);
  assert.equal((await client().memory("restore", { code: body.code })).status, 404);
  fakeModel("Hi there!");
  const fresh = await c.chat("hi");
  assert.notEqual(fresh.body.visitor, old);
});

test("names can be used in the chat but are never saved", async () => {
  const c = client();
  const seen = fakeModel("Nice to meet you, Ravi! Mango or chocolate today?");
  const r = await c.chat("my name is Ravi", { nickname: "Ravi" });
  assert.equal(r.status, 200);
  assert.match(seen[0].messages[0].content, /their name is Ravi/);
  const stored = (await turnsFor(c)).filter((t) => t.content.includes("[name]") || /Ravi/.test(t.content));
  assert.ok(stored.some((t) => t.content === "my name is [name]"));
  assert.ok(!stored.some((t) => t.role === "user" && /Ravi/.test(t.content)));
  assert.equal((await c.chat("call me on 9876543210")).status, 400);
  assert.equal((await c.chat("is it nut free?")).body.action, "safety");
  assert.ok(!(await turnsFor(c)).some((t) => /nut free/.test(t.content)), "allergy questions are not saved");
});

test("I'm Ravi: the name is not saved in the question or in the answer", async () => {
  const c = client();
  fakeModel("Hi Ravi! Mango or chocolate, Ravi?");
  await c.chat("Hi, I'm Ravi and I like mango");
  await c.chat("naan ravi");
  fakeModel("Sure, Ravi. Mango it is.");
  await c.chat("mango then", { nickname: "Ravi" });
  const stored = await turnsFor(c);
  assert.equal(stored.length, 6);
  assert.doesNotMatch(stored.map((t) => t.content).join(), /ravi/i);
  assert.equal(stored[0].content, "Hi, I'm [name] and I like mango");
  assert.equal(stored[1].content, "Hi [name]! Mango or chocolate, [name]?");
});

test("auto-delete: chat turns after 30 days, notes after 6 months with no visits", async () => {
  const start = realNow() + 10 * 3600000; // past the hourly cleanup window of earlier tests
  at(start);
  const c = client();
  fakeModel(toolCall("remember", { likes: ["banana"] }), "Banana, noted.");
  await c.chat("banana is great");
  const id = await sha("visitor:" + c.visitor);
  at(start + 31 * 86400000);
  fakeModel("Hello!");
  await client().chat("hi"); // a new visitor triggers the cleanup
  assert.equal(sqlite.prepare("SELECT count(*) AS n FROM chat_turns WHERE visitor=?").get(id).n, 0);
  const note = sqlite.prepare("SELECT note FROM taste_notes JOIN visitors ON note_id=taste_notes.id WHERE visitors.id=?").get(id);
  assert.match(note.note, /banana/, "tastes were folded in before the turns were deleted");
  at(start + 200 * 86400000);
  await client().chat("hi");
  assert.equal(sqlite.prepare("SELECT count(*) AS n FROM visitors WHERE id=?").get(id).n, 0);
});

test("older clients that send their own history still work", async () => {
  const seen = fakeModel("Strawberry then.");
  const res = await worker.fetch(
    new Request(origin + "/api/chat", {
      method: "POST",
      body: JSON.stringify({ message: "ok", history: [["mango", "Mango Falooda?"]] }),
      headers: { origin, "content-type": "application/json", "cf-connecting-ip": "198.51.100.250" },
    }),
    env,
  );
  assert.equal(res.status, 200);
  assert.equal(seen[0].messages.length, 4);
  assert.equal((await res.json()).visitor, undefined);
});

// Collects what the Worker writes to its error log while a step runs.
async function logged(step) {
  const lines = [],
    original = console.error;
  console.error = (...args) => lines.push(args.join(" "));
  try {
    await step();
  } finally {
    console.error = original;
  }
  return lines;
}

test("AI and server errors are logged without the customer's words", async () => {
  const c = client();
  fakeModel(new Error("5007: could not read 'my secret mango wish'"));
  const ai = await logged(() => c.chat("my secret mango wish"));
  assert.equal(ai.length, 1);
  assert.deepEqual(JSON.parse(ai[0]), { problem: "chat model failed", error: "Error", code: "5007" });
  fakeModel("Try [0-9] for ₹999, my secret mango wish!");
  const rejected = await logged(() => c.chat("my secret mango wish"));
  assert.deepEqual(rejected.map((l) => JSON.parse(l).problem), ["chat reply rejected"]);
  const broken = { DB: { prepare() { throw Error("D1_ERROR: no such table: products 'my secret'"); } } };
  const event = new Request(origin + "/api/events", {
    method: "POST",
    body: '{"event":"call"}',
    headers: { origin, "content-type": "application/json" },
  });
  const server = await logged(async () => assert.equal((await worker.fetch(event, broken)).status, 503));
  assert.equal(JSON.parse(server[0]).problem, "POST /api/events failed");
  assert.match(server[0], /no such table: products/);
  assert.doesNotMatch([...ai, ...rejected, ...server].join(), /secret/);
});

test("the Worker logs a dessert whose name no longer matches the menu", async () => {
  await worker.fetch(new Request(origin + "/api/menu"), env);
  sqlite.exec("UPDATE products SET name='Old Name', updated=updated+1 WHERE id='6-3'");
  at(realNow() + 300 * 86400000); // past the menu snapshot
  const log = await logged(async () => {
    assert.equal((await worker.fetch(new Request(origin + "/api/menu"), env)).status, 200);
  });
  sqlite.exec("UPDATE products SET name='Blackcurrant Milkshake', updated=updated+1 WHERE id='6-3'");
  assert.deepEqual(JSON.parse(log[0]), { problem: "menu name does not match", ids: ["6-3"] });
});

test("a question and its answer are saved together, and a failed save never costs the reply", async () => {
  const c = client();
  fakeModel("Mango it is!");
  await c.chat("mango please");
  const before = (await turnsFor(c)).length;
  sqlite.exec("CREATE TRIGGER broken_save BEFORE INSERT ON chat_turns WHEN NEW.role='assistant' BEGIN SELECT RAISE(ABORT,'disk full'); END");
  let r;
  const log = await logged(async () => (r = await c.chat("strawberry instead")));
  sqlite.exec("DROP TRIGGER broken_save");
  assert.equal((await turnsFor(c)).length, before, "no question is left without its answer");
  assert.equal(r.status, 200);
  assert.equal(r.body.text, "Mango it is!");
  assert.equal(JSON.parse(log[0]).problem, "chat not saved");
  await c.chat("strawberry again");
  assert.equal((await turnsFor(c)).length, before + 2);
});

test("one visitor gets 30 messages a day, then a friendly note, without using the site's 80", async () => {
  // A quiet day of its own, so other tests don't share the site's total.
  const start = Math.floor((realNow() + 400 * 86400000) / 86400000) * 86400000 + 6 * 3600000;
  const day = new Date(start + 19800000).toISOString().slice(0, 10);
  const used = () => sqlite.prepare("SELECT count FROM totals WHERE event='chat' AND day=?").get(day)?.count;
  const seen = fakeModel("Mango it is!");
  const c = client();
  for (let i = 0; i < 30; i++) {
    at(start + i * 60000);
    const r = await c.chat("mango please");
    assert.equal(r.body.text, "Mango it is!", "message " + (i + 1));
  }
  at(start + 31 * 60000);
  const limited = await c.chat("one more mango");
  assert.equal(limited.status, 200);
  assert.match(limited.body.text, /30 messages for today/);
  assert.equal(limited.body.action, "call");
  assert.equal(seen.length, 30, "the model is not called");
  assert.equal(used(), 30, "the site's total is not used up");
  assert.equal((await turnsFor(c)).length, 60, "the extra message is not saved");
  assert.match((await c.chat("innum onnu venum")).body.text, /naalaiku/);
  assert.equal((await client().chat("hello")).body.text, "Mango it is!", "other visitors carry on");
  at(start + 24 * 3600000);
  assert.equal((await c.chat("mango please")).body.text, "Mango it is!", "a new day starts fresh");
});

test("when the daily AI allowance is used up, memory mode still answers without calling the model", async () => {
  const c = client();
  fakeModel("Hi!");
  await c.chat("hello");
  const day = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
  sqlite.prepare("INSERT OR REPLACE INTO totals VALUES (?, 'chat', 80)").run(day);
  const seen = fakeModel("should not run");
  const r = await c.chat("where is the shop?");
  assert.equal(r.status, 200);
  assert.equal(r.body.action, "map");
  assert.equal(seen.length, 0);
  sqlite.prepare("DELETE FROM totals WHERE event='chat'").run();
});

async function sha(s) {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(hash), (x) => x.toString(16).padStart(2, "0")).join("");
}
