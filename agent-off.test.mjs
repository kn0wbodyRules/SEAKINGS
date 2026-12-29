// While Ask Seakings is off: nothing can reach the AI, old chats can still be erased, and the server still works.
import { DatabaseSync } from "node:sqlite";
import fs, { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import worker from "./dist/server/index.js";
import { agentOn, places } from "./agent-on.mjs";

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
const read = (file) => readFileSync(file, "utf8").replaceAll("\r\n", "\n");
const post = (route, data) =>
  worker.fetch(new Request(origin + "/api/" + route, { method: "POST", body: JSON.stringify(data), headers: { origin, "content-type": "application/json" } }), env);
const count = (table) => sqlite.prepare("SELECT count(*) AS n FROM " + table).get().n;
const agentFiles = ["guide-menu.js", "guide-memory.js", "sales.js", "sales-ui.js", "taste-memory.js", "guide-chat.js", "assistant.js", "guide-page.js"];
// What a visitor's browser really loads: everything outside HTML comments.
const page = read("public/index.html").replace(/<!--[\s\S]*?-->/g, "");

test("no visitor's tap can reach the AI", async () => {
  env.AI = { run: async () => assert.fail("the AI was called") };
  for (const route of ["chat", "memory/code", "memory/restore", "memory/end"])
    assert.equal((await post(route, { message: "hi", visitor: "x".repeat(40) })).status, 404, route);
  delete env.AI;
  const built = read("dist/cloudflare.mjs").replace(/^\s*\/\/.*$/gm, "");
  assert.ok(!/env\.AI|handleChat/.test(built), "the chat isn't in the build");
  assert.doesNotMatch(read("wrangler.jsonc").replace(/^\s*\/\/.*$/gm, ""), /"ai"/, "and the Worker has no AI to call");
});

test("the site loads none of the chat's files, and uses nothing they declare", () => {
  for (const file of [...agentFiles, "assistant.css"]) {
    assert.ok(!page.includes(file), file + " is still loaded");
    assert.ok(fs.existsSync("public/" + file), file + " must be kept");
  }
  assert.doesNotMatch(page, /id="(ask|guide)"/);
  const loaded = [...page.matchAll(/src="([a-z]+\.js)/g)].map((m) => m[1]).filter((f) => f !== "morph.js");
  assert.ok(loaded.length > 10);
  const code = loaded.map((f) => read("public/" + f).replace(/^\s*\/\/.*$/gm, "")).join("\n");
  for (const file of agentFiles)
    for (const [, name] of read("public/" + file).matchAll(/^(?:async )?(?:function|const|let) (\w+)/gm))
      assert.doesNotMatch(code, new RegExp("(?<![\\w.-])" + name + "\\("), name + " from " + file);
});

test("every place the chat was unplugged is marked, and the script finds them all", () => {
  const marked = [...["public", "worker"].flatMap((dir) => readdirSync(dir).filter((f) => /\.(js|html|css|ts)$/.test(f)).map((f) => dir + "/" + f)), "build.mjs", "wrangler.jsonc"].filter((f) =>
    /AGENT OFF START/.test(read(f)),
  );
  assert.deepEqual(marked.sort(), [...places].sort());
  const guide = read("AGENT-RESTORE.md");
  for (const file of places) {
    assert.doesNotMatch(agentOn(read(file)), /AGENT OFF/, file);
    assert.ok(guide.includes(file), file + " is in AGENT-RESTORE.md");
  }
  assert.match(agentOn(read("public/index.html")).replace(/<!--[\s\S]*?-->/g, ""), /id="ask"[\s\S]*id="guide"/);
});

test("Forget me and the nightly cleanup still erase old chats", async () => {
  const day = 86400000,
    token = "t".repeat(40),
    id = Buffer.from(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("visitor:" + token))).toString("hex");
  const add = (visitor, note, seen) => {
    sqlite.prepare("INSERT INTO taste_notes(id,note,seen,created) VALUES (?,'{}',?,?)").run(note, seen, seen);
    sqlite.prepare("INSERT INTO visitors(id,note_id,folded,seen) VALUES (?,?,0,?)").run(visitor, note, seen);
    for (const role of ["user", "assistant"]) sqlite.prepare("INSERT INTO chat_turns(visitor,at,role,content) VALUES (?,?,?,'mango please')").run(visitor, seen, role);
  };
  add(id, "n1", Date.now());
  assert.equal((await post("memory/forget", { visitor: token })).status, 200);
  assert.equal(count("chat_turns") + count("visitors") + count("taste_notes"), 0, "Forget me");
  add("someone", "n2", Date.now() - 31 * day);
  add("long-ago", "n3", Date.now() - 200 * day);
  await worker.scheduled({ cron: "test" }, env);
  assert.equal(count("chat_turns"), 0, "chats go after 30 days");
  assert.deepEqual(sqlite.prepare("SELECT id FROM visitors").all().map((v) => v.id), ["someone"], "notes go after 6 months");
});

test("Help & Privacy promises no chat, and holds the Forget me button", () => {
  const app = read("public/app.js").replace(/^\s*\/\/.*$/gm, "");
  assert.match(app, /switched off, and nothing new is saved/);
  assert.match(app, /data-forget>Forget me<\/button>/);
  assert.match(app, /id="forgetSay" role="status"/);
  assert.doesNotMatch(app, /Workers AI|remembers your ice cream tastes|guide opens/);
});

test("Quick help has only buttons that work today", () => {
  const panel = page.slice(page.indexOf('<dialog id="quickHelp"'), page.indexOf("</dialog>", page.indexOf('<dialog id="quickHelp"')));
  assert.deepEqual([...panel.matchAll(/<a [^>]*?href="([^"]+)"[^>]*>([^<]+?) </g)].map((m) => [m[2], m[1].replace(/^https.*/, "zomato")]), [
    ["Menu", "#menu"], ["Find my flavour", "#finder"], ["Plan a party", "#party"], ["Find us", "#visit"], ["Order online", "zomato"],
  ]);
  assert.match(panel, /<a class="order"/, "so a list opens My order first, like every other order button");
  assert.match(page, /<button id="quick"[^>]*aria-label="Quick help"/);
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

test("server errors are logged without the customer's words", async () => {
  const broken = { DB: { prepare() { throw Error("D1_ERROR: no such table: products 'my secret'"); } } };
  const event = new Request(origin + "/api/events", { method: "POST", body: '{"event":"call"}', headers: { origin, "content-type": "application/json" } });
  const lines = await logged(async () => assert.equal((await worker.fetch(event, broken)).status, 503));
  assert.equal(JSON.parse(lines[0]).problem, "POST /api/events failed");
  assert.doesNotMatch(lines.join(), /secret/);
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

test("the Worker logs a dessert whose name no longer matches the menu", async () => {
  await worker.fetch(new Request(origin + "/api/menu"), env);
  sqlite.exec("UPDATE products SET name='Old Name', updated=updated+1 WHERE id='6-3'");
  const realNow = Date.now;
  Date.now = () => realNow() + 86400000; // past the menu snapshot
  const log = await logged(async () => {
    assert.equal((await worker.fetch(new Request(origin + "/api/menu"), env)).status, 200);
  });
  sqlite.exec("UPDATE products SET name='Blackcurrant Milkshake', updated=updated+1 WHERE id='6-3'");
  Date.now = realNow;
  assert.deepEqual(JSON.parse(log[0]), { problem: "menu name does not match", ids: ["6-3"] });
});
