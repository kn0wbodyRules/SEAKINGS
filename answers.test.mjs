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
