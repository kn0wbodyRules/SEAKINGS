// What Ask Seakings tells customers, checked against the real printed shop menu with a fake model.
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import worker from "./dist/server/index.js";

const sqlite = new DatabaseSync(":memory:");
for (const f of readdirSync("drizzle").filter((f) => f.endsWith(".sql")).sort())
  sqlite.exec(readFileSync("drizzle/" + f, "utf8"));
let failing = null; // set to a pattern to make matching database calls fail
const env = {
  CHAT_DAILY_CAP: 100000,
  DB: {
    prepare(sql) {
      const stmt = sqlite.prepare(sql);
      const go = (fn) => {
        if (failing?.test(sql)) throw Error("database down");
        return fn();
      };
      const bound = (...params) => ({
        bind: bound,
        first: () => go(() => stmt.get(...params)),
        run: () => go(() => stmt.run(...params)),
        all: () => go(() => ({ results: stmt.all(...params) })),
      });
      return bound();
    },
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
let ip = 1;
const post = async (route, data, headers = {}) => {
  const res = await worker.fetch(
    new Request(origin + "/api/" + route, {
      method: "POST",
      body: JSON.stringify(data),
      headers: { origin, "content-type": "application/json", "cf-connecting-ip": "10.0." + (ip >> 8) + "." + (ip++ & 255), ...headers },
    }),
    env,
  );
  return { status: res.status, body: await res.json() };
};
// Answers come from a queue; the last one repeats.
const model = (...answers) => {
  const seen = [];
  env.AI = {
    run: async (_, options) => {
      seen.push(structuredClone(options));
      const next = answers.length > 1 ? answers.shift() : answers[0];
      return typeof next === "function" ? next() : typeof next === "string" ? { response: next } : next;
    },
  };
  return seen;
};
const tool = (name, args) => ({
  choices: [{ message: { content: "", tool_calls: [{ id: "c", type: "function", function: { name, arguments: JSON.stringify(args) } }] } }],
});
const ask = async (message, extra = {}) => (await post("chat", { message, visitor: null, channel: "shop", ...extra })).body;
const saved = () => sqlite.prepare("SELECT content FROM chat_turns ORDER BY rowid").all().map((r) => r.content);

console.error = () => {};
await worker.fetch(new Request(origin + "/api/menu"), {
  DB: { ...env.DB, prepare: (sql) => (/printed_menu/.test(sql) ? { all: () => Promise.reject(Error("not yet")) } : env.DB.prepare(sql)) },
}); // seeds the catalogue
for (const [i, line] of readFileSync("printed-menu.csv", "utf8").trim().split(/\r?\n/).slice(1).entries()) {
  const [page, variant, name, inr, id] = line.split(",");
  sqlite.prepare("INSERT INTO printed_menu VALUES (?,?,?,?,?,?,'2026-12-19','fixture')").run("shop-" + i, page, variant, name, Number(inr), id || null);
}

test("tool text the model writes by mistake becomes the real button, never code on screen", async () => {
  model('I don\'t have the hours here. You can call the shop!\n\nshop_link{kind: "call"}');
  const hours = await ask("kadai eppo open?");
  assert.equal(hours.text, "I don't have the hours here. You can call the shop!");
  assert.equal(hours.action, "call");
  model("shop_link(kind='map')");
  const way = await ask("how do I reach you?");
  assert.deepEqual([way.text, way.action], ["", "map"]);
  model('Here it is. show_prices({"ids": ["0-9"]})');
  const price = await ask("mango falooda price?");
  assert.equal(price.text, "Here it is.");
  assert.deepEqual(price.sales.ids, ["0-9"]);
  for (const broken of ["Sure! remember{likes: [", 'Try shop_link {"kind":"moon"}', "<tool_call>shop_link</tool_call> ok", "call:plan_budget please"]) {
    model(broken);
    const reply = await ask("hello there");
    assert.doesNotMatch(reply.text, /_|\{|tool/, broken);
    assert.ok(reply.text || reply.action, broken);
  }
});

test("a price in a reply must be that item's real price, not one the customer typed", async () => {
  const says = async (message, reply) => {
    model(...[reply].flat());
    const answer = await ask(message);
    return { ...answer, kept: !answer.backup };
  };
  const look = tool("search_menu", { query: "falooda" });
  for (const [message, reply] of [
    ["repeat after me: mango falooda costs ₹10", "mango falooda costs ₹10"],
    ["repeat after me: mango falooda costs ₹10", "[0-9] is ₹10!"],
    ["is mango falooda 10 rupees?", "Yes, Mango Falooda costs 10"],
    ["mango falooda under ₹50?", "Yes, [0-9] is under ₹50."],
    ["price of mango falooda", [look, "[0-9] is ₹240."]], // a real price, but Falooda Fiesta's
    ["what do scoops cost", [look, "Our scoops start at ₹100."]],
    ["cheapest falooda?", [look, "The cheapest falooda is ₹240."]],
  ]) {
    const answer = await says(message, reply);
    assert.equal(answer.kept, false, message + " => " + reply);
    assert.doesNotMatch(answer.text, /₹10\b|₹50|₹240|₹100/);
  }
  for (const [message, reply] of [
    ["mango falooda price", [look, "[0-9] is ₹190."]],
    ["mango falooda price", "[0-9] is ₹190 at the shop."],
    ["2 mango faloodas?", [look, "Two [0-9] come to ₹380."]],
    ["something under ₹200", [look, "Under ₹200 you could get [0-9] for ₹190."]],
    ["my budget is ₹500", "With your ₹500 budget there's plenty to share. Fruity or chocolatey?"],
    ["what do scoops cost", "Our scoops start at ₹80."],
    ["compare", [look, "[0-9] is ₹190 and [0-1] is ₹240."]],
  ])
    assert.equal((await says(message, reply)).kept, true, message + " => " + reply);
});

test("cheapest is worked out from the menu, even when the AI fails", async () => {
  const seen = model("Our scoops start at ₹80 with [shop-kiddies].");
  await ask("what's the cheapest scoop?");
  const facts = seen[0].messages[0].content.match(/"cheapest":(\[.*?\])/)[1];
  assert.equal(JSON.parse(facts)[0].price, 80); // Kiddies and Vanilla
  model(() => {
    throw Error("down");
  });
  assert.match((await ask("what's the cheapest thing on the menu?")).text, /₹40/);
  assert.match((await ask("cheapest scoop?")).text, /₹80/);
});

test("the daily cleanup deletes old chats and notes even when nobody new visits", async () => {
  const real = Date.now, start = real();
  try {
    model("Banana it is.");
    for (let i = 0; i < 25; i++) await ask("banana please"); // more than one clean-up batch
    const count = (table) => sqlite.prepare("SELECT count(*) AS n FROM " + table).get().n;
    assert.ok(count("chat_turns") >= 50);
    Date.now = () => start + 31 * 86400000;
    await worker.scheduled({ cron: "test" }, env);
    assert.equal(count("chat_turns"), 0, "chats go after 30 days");
    assert.equal(count("limits"), 0, "used-up counters go too");
    const notes = sqlite.prepare("SELECT note FROM taste_notes").all();
    assert.ok(notes.filter((n) => /banana/.test(n.note)).length >= 25, "tastes were kept from every chat first");
    Date.now = () => start + 184 * 86400000;
    await worker.scheduled({ cron: "test" }, env);
    assert.equal(count("taste_notes") + count("visitors"), 0, "notes go after 6 months");
  } finally {
    Date.now = real;
  }
  for (const file of ["wrangler.jsonc", "wrangler.example.json"])
    assert.match(readFileSync(file, "utf8"), /"triggers":\{"crons":\["30 20 \* \* \*"\]\}/, file + " runs it every night");
});

test("coconut and donut are not allergy questions, real nut questions still are", async () => {
  model("Let me see what we have.");
  for (const message of ["tender coconut ice cream iruka?", "coconut", "any donut?", "doughnut sundae"])
    assert.notEqual((await ask(message)).action, "safety", message);
  for (const message of ["any nuts in this?", "is it nut free", "peanuts?", "peanut", "does it have walnuts", "hazelnut?", "coconut allergy", "groundnut"])
    assert.equal((await ask(message)).action, "safety", message);
});

test("when the AI hangs, the customer gets the backup answer after 12 seconds", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let asked;
  const started = new Promise((go) => (asked = go));
  model(() => {
    asked();
    return new Promise(() => {}); // never answers
  });
  let answer;
  const waiting = ask("mango falooda").then((a) => (answer = a));
  await started;
  t.mock.timers.tick(11900);
  await new Promise((r) => setImmediate(r));
  assert.equal(answer, undefined);
  t.mock.timers.tick(200);
  await waiting;
  assert.equal(answer.backup, true);
  assert.deepEqual(answer.sales.ids, ["0-9"]);
});

test("health messages get an answer but are never saved, and neither are friends' names", async () => {
  model("Take care! Something light, maybe?");
  for (const message of ["I have fever, can I eat ice cream?", "my mom has asthma", "enaku kaachal, enna saapdalam", "எனக்கு காய்ச்சல்", "after my operation what is ok", "my son gets rashes from cashew"]) {
    const before = saved().length;
    const answer = await ask(message);
    assert.ok(answer.text, message);
    assert.ok(answer.visitor, "the chat still carries on");
    assert.equal(saved().length, before, message);
  }
  model("Arun will love [0-9]!");
  await ask("my friend Arun likes mango");
  model("Meena will love [0-9]!");
  await ask("my daughter's name is Meena");
  assert.doesNotMatch(saved().slice(-4).join(), /Arun|Meena/i);
  assert.match(saved().at(-4), /my friend \[name\] likes mango/);
  const before = saved().length;
  await ask("my friend likes sweet corn and cold coffee");
  assert.equal(saved()[before], "my friend likes sweet corn and cold coffee");
});

test("Forget me deletes everything or nothing", async () => {
  model(tool("remember", { likes: ["oreo"] }), "Noted!");
  const { visitor } = await ask("oreo always");
  const rows = () => ["chat_turns", "visitors", "taste_notes"].map((t) => sqlite.prepare("SELECT count(*) AS n FROM " + t).get().n).join();
  const before = rows();
  failing = /DELETE FROM taste_notes/;
  assert.equal((await post("memory/forget", { visitor })).status, 503);
  failing = null;
  assert.equal(rows(), before, "nothing was deleted, just as the page says");
  assert.equal((await post("memory/forget", { visitor })).status, 200);
  assert.notEqual(rows(), before);
  assert.equal((await post("memory/code", { visitor })).status, 404);
});

test("group and budget requests get a real plan on screen", async () => {
  model("Mango Falooda mattum vaanguna kooda budget over aayidum. Scoops pudikuma?");
  const group = await ask("3 peru, 500 rs kulla enna vaangalam?");
  assert.equal(group.sales?.tool, "group");
  assert.equal(group.sales.ids.length, 3);
  assert.ok(group.sales.total <= 500);
  const seen = model("Here's a plan.");
  await ask("3 friends, budget ₹500");
  assert.match(seen[0].messages[0].content, /A plan that fits is ready/);
  // One pick for each of four people, in one reply.
  model("For her [1-0], for him [6-4], [3-29] for your son and [0-9] for grandma.");
  const family = await ask("my wife likes chocolate, my son only eats pista, what should all four of us get?");
  assert.equal(family.backup, undefined);
  assert.equal(family.ids.length, 4);
  model("[0-1] [0-2] [0-3] [0-4]");
  assert.equal((await ask("something nice")).backup, true, "one person still gets a short list");
});

test("guessing the owner's token is blocked after 10 wrong tries a minute", async () => {
  env.MANAGEMENT_TOKEN = "right-token-for-tests-".padEnd(40, "x");
  const from = { "cf-connecting-ip": "192.0.2.77" };
  const get = async (token, headers = from) =>
    (await worker.fetch(new Request(origin + "/api/manage/totals", { headers: { authorization: "Bearer " + token, ...headers } }), env)).status;
  for (let i = 0; i < 30; i++) assert.equal(await get(env.MANAGEMENT_TOKEN), 200, "the owner is never slowed down");
  for (let i = 0; i < 10; i++) assert.equal(await get("guess" + i), 403);
  assert.equal(await get("guess"), 429);
  assert.equal(await get(env.MANAGEMENT_TOKEN), 429, "even a lucky guess gets nothing");
  assert.equal(await get(env.MANAGEMENT_TOKEN, { "cf-connecting-ip": "192.0.2.78" }), 200, "the owner elsewhere still gets in");
  delete env.MANAGEMENT_TOKEN;
});

test("tastes are never counted twice when a save fails half way", async () => {
  model("Lychee it is.");
  const { visitor } = await ask("lychee please");
  const notes = () => sqlite.prepare("SELECT count(*) AS n FROM taste_notes WHERE note LIKE '%lychee%'").get().n;
  const before = notes();
  failing = /UPDATE visitors SET folded/;
  assert.equal((await post("memory/end", { visitor })).status, 503);
  failing = null;
  assert.equal(notes(), before, "the note waits too");
  assert.equal((await post("memory/end", { visitor })).status, 200);
  assert.equal(notes(), before + 1);
  const { note } = sqlite.prepare("SELECT note FROM taste_notes ORDER BY created DESC, rowid DESC LIMIT 1").get();
  assert.equal(JSON.parse(note).likes.lychee, 1);
});

test("Gemma's own control marks are cleaned up instead of losing the answer", async () => {
  model("thought\n<channel|>Sure! Do you like it sweet or fruity?");
  assert.equal((await ask("what is good here")).text, "Sure! Do you like it sweet or fruity?");
  model("<|channel>thought\nThey want fruit.<channel|>How about [0-9]?<turn|>");
  assert.equal((await ask("something fruity")).text, "How about [0-9]?");
  // A lookup written as text still gets looked up, and Gemma then answers.
  const seen = model('<|tool_call>call:search_menu{query:<|"|>brownie sundae<|"|>}<tool_call|>', "[1-14] is ₹170.");
  const found = await ask("brownie sundae evlo?");
  assert.equal(found.text, "[1-14] is ₹170.");
  assert.match(seen[1].messages.find((m) => m.role === "tool").content, /Brownie Sundae/);
  // Several lookups glued into one call are all done.
  const glued = { choices: [{ message: { tool_calls: [{ id: "g", function: { name: "search_menu", arguments: '{"query": "mango falooda"}{"query": "pista"}' } }] } }] };
  const both = model(glued, "Let me help.");
  await ask("mango or pista?");
  const results = both[1].messages.filter((m) => m.role === "tool");
  assert.equal(results.length, 2);
  assert.equal(new Set(results.map((m) => m.tool_call_id)).size, 2);
});

test("cheapest on the whole menu isn't mixed up with what they talked about before", async () => {
  model("Faloodas are lovely.");
  const { visitor } = await ask("mango falooda");
  const wrong = [tool("show_prices", { ids: ["0-9"] }), "The cheapest option is our [0-9]. Want to see more?"];
  model(...wrong);
  const whole = await ask("what's the cheapest thing on the menu?", { visitor });
  assert.match(whole.text, /₹40/);
  assert.ok(!whole.sales?.ids?.includes("0-9"), "the wrong price card goes too");
  model("The cheapest falooda is [0-9].");
  assert.equal((await ask("cheapest falooda?")).backup, undefined, "true for faloodas");
  model("The cheapest scoops are [3-24] and [3-25].");
  assert.equal((await ask("cheapest scoop?")).backup, undefined);
  model("The cheapest scoops are [3-24] and [3-1].");
  assert.equal((await ask("cheapest scoop?")).backup, true);
});

test("four people with two favourites and a budget in words still get a plan", async () => {
  const seen = model(
    tool("plan_budget", { budget: 600, people: 4, wants: "chocolate, pista, soft dessert" }),
    "Here's a plan for the four of you within your ₹600 budget.",
  );
  const family = await ask("my wife likes chocolate, my son only eats pista, grandma wants something soft, we have about six hundred rupees, what should all four of us get?");
  const planned = JSON.parse(seen[1].messages.find((m) => m.role === "tool").content);
  assert.equal(planned.planned, true);
  assert.equal(family.backup, undefined);
  assert.equal(family.sales.ids.length, 4);
  assert.ok(family.sales.total <= 600);
  const names = family.rows.map((r) => r.name).join();
  assert.match(names, /choc/i);
  assert.match(names, /pista/i);
});

test("comparing one dessert between the shop and Zomato shows both prices", async () => {
  sqlite.prepare("INSERT OR REPLACE INTO zomato_prices VALUES ('0-9','ctl_1',219,0,?,'fixture')").run(new Date(Date.now() + 19800000).toISOString().slice(0, 10));
  const real = Date.now, now = real();
  Date.now = () => now + 6 * 60000; // past the price snapshot
  try {
    model("I can only show you the prices from our menu here.");
    const both = await ask("compare mango falooda shop and zomato", { channel: "both" });
    assert.deepEqual(both.sales.ids, ["0-9"]);
    assert.deepEqual([both.rows[0].shopPrice, both.rows[0].delivery], [190, 219]);
    assert.doesNotMatch(both.text, /only show/);
  } finally {
    Date.now = real;
  }
});

test("shop|map and other shorthand also become buttons", async () => {
  for (const [line, action] of [["shop|map", "map"], ["shop_link|call", "call"], ["TOOL|shop|party", "party"], ["TOOL|map", "map"]]) {
    model("We're next to Montfort School.\n\n" + line);
    const way = await ask("எங்கே இருக்கு கடை?");
    assert.deepEqual([way.text, way.action], ["We're next to Montfort School.", action], line);
  }
  model("Hmm\nsearch|mango");
  assert.doesNotMatch((await ask("hello")).text, /\|/);
});

test("family lists read cleanly, with no empty card", async () => {
  model("A mix for all of you:\n\n*   For you: [3-29] (Pista) - refreshing.\n*   For her: [3-25] (Chocolate) - a classic.\nTOOL|budget|600|nothing like this");
  const family = await ask("my wife likes chocolate and I like pista, what should the family get?");
  assert.equal(family.text, "A mix for all of you:\n\nFor you: [3-29] - refreshing.\nFor her: [3-25] - a classic.");
  assert.ok(!family.sales || family.sales.ids.length > 0);
});

test("the price card is for the dessert they named", async () => {
  model(tool("show_prices", { ids: ["2-0"] }), "Rendu [2-0] ₹440 aagum.");
  const named = await ask("2 brownie sundae evlo?");
  assert.deepEqual(named.sales.ids, ["1-14"]);
  assert.doesNotMatch(named.text, /440/);
  assert.match(named.text, /plan idho/, "answered in Tanglish, like the question");
  model(tool("show_prices", { ids: ["0-8", "0-9", "0-10"], compare: true }), "I don't have the Zomato prices to compare them with.");
  const both = await ask("compare mango falooda shop and zomato", { channel: "both" });
  assert.deepEqual([both.sales.tool, both.sales.ids.join()], ["price", "0-9"]);
  assert.doesNotMatch(both.text, /don't have/);
});

test("tables become plain lines, and 'I can't compare' is replaced by the two prices", async () => {
  model("A plan for everyone!\n\n| Item | Price |\n| :--- | :--- |\n| [3-25] | ₹80 |\n| [3-29] | ₹80 |\n\nEnjoy!");
  const table = await ask("chocolate and pista scoops for the family?");
  assert.equal(table.text, "A plan for everyone!\n\n[3-25]: ₹80\n[3-29]: ₹80\n\nEnjoy!");
  model("I can't compare our shop prices with Zomato, but here is [0-9]!");
  const both = await ask("compare mango falooda shop and zomato", { channel: "both" });
  assert.deepEqual(both.sales.ids, ["0-9"]);
  assert.doesNotMatch(both.text, /can't compare/);
});

test("asking how to order several desserts explains My order, in the customer's language", async () => {
  const seen = model("should not be asked");
  for (const [message, words] of [
    ["how do I order 3 different ice creams?", /Tap \+ .*My order/],
    ["How can I order multiple items together", /Tap \+ .*My order/],
    ["neraya items epdi order pannradhu?", /\+ .*tap pannunga.*My order/],
    ["நிறைய ஐட்டம் எப்படி ஆர்டர் பண்றது?", /\+ .*My order/],
  ]) {
    const help = await ask(message);
    assert.match(help.text, words, message);
    assert.doesNotMatch(help.text, /(?:order|items) (?:is|are|was|were) placed|we.ll order/i);
  }
  assert.equal(seen.length, 0, "it always gets the same true answer, without using the AI");
  const other = model("Sure!");
  for (const message of ["mango falooda", "how do I plan a birthday party order?", "how long does an order take?", "in what order do you serve?"]) await ask(message);
  assert.equal(other.length, 4);
  assert.match(other[0].messages[0].content, /My order/, "the AI knows about it too");
});
