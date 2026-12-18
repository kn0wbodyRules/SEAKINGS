import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import worker from "./dist/server/index.js";
const sqlite = new DatabaseSync(":memory:");
for (const f of readdirSync("drizzle")
  .filter((f) => f.endsWith(".sql"))
  .sort())
  sqlite.exec(readFileSync("drizzle/" + f, "utf8"));
const token = crypto.randomUUID();
const env = {
  MANAGEMENT_TOKEN: token,
  DB: {
    prepare(sql) {
      const stmt = sqlite.prepare(sql);
      let params = [];
      return {
        bind(...a) {
          params = a;
          return this;
        },
        first() {
          return stmt.get(...params);
        },
        run() {
          return stmt.run(...params);
        },
        all() {
          return { results: stmt.all(...params) };
        },
      };
    },
  },
};
const origin = "https://example.test";
const call = (route, data, headers = {}) =>
  worker.fetch(
    new Request(origin + "/api/" + route, {
      method: data ? "POST" : "GET",
      body: data && JSON.stringify(data),
      headers: { origin, "content-type": "application/json", ...headers },
    }),
    env,
  );
const auth = { authorization: "Bearer " + token };
test("catalogue and private stock writes", async () => {
  const menu = await (await call("menu")).json();
  assert.equal(menu.products.length, 109);
  const update = { id: "0-0", price: 100, status: "sold_out" };
  assert.equal((await call("manage/product", update)).status, 403);
  assert.equal(
    (await call("manage/product", { ...update, price: -2 }, auth)).status,
    400,
  );
  assert.equal((await call("manage/product", update, auth)).status, 200);
  assert.equal(
    (await (await call("menu")).json()).products[0].status,
    "sold_out",
  );
});
test("aggregate only, same origin, request limit", async () => {
  assert.equal(
    (await call("events", { event: "call" }, { origin: "https://other.test" }))
      .status,
    403,
  );
  assert.equal(
    (await call("events", { event: "call", text: "anything" })).status,
    400,
  );
  assert.equal((await call("events", { event: "x".repeat(3000) })).status, 400);
  assert.equal((await call("events", { event: "maps" })).status, 200);
  assert.equal((await call("manage/totals")).status, 403);
  assert.equal(
    (await (await call("manage/totals", null, auth)).json())[0].count,
    1,
  );
  for (let i = 0; i < 58; i++) await call("events", { event: "maps" });
  assert.equal((await call("events", { event: "maps" })).status, 429);
});
test("delivery disabled, consent, validation and mock relay", async () => {
  const enquiry = {
    occasion: "Birthday",
    date: "2099-11-01",
    guests: 2,
    reply: "parent@example.test",
    flavour: "",
    consent: true,
  };
  assert.equal((await call("enquiries", enquiry)).status, 503);
  assert.equal(
    (await call("enquiries", { ...enquiry, consent: false })).status,
    400,
  );
  const original = global.fetch;
  try {
    global.fetch = async (url, options) => {
      assert.equal(JSON.parse(options.body).to, "tryseakings@gmail.com");
      return new Response("ok");
    };
    env.MAIL_RELAY_URL = "https://example.test";
    env.MAIL_RELAY_TOKEN = "test";
    assert.equal((await call("enquiries", enquiry)).status, 202);
    assert.equal((await call("enquiries", enquiry)).status, 429);
  } finally {
    global.fetch = original;
  }
});
test("web files only", async () => {
  for (const file of ["/", "/assets/dawn.webp", "/live.js"])
    assert.equal(
      (await worker.fetch(new Request(origin + file), env)).status,
      200,
    );
  assert.equal(
    (await worker.fetch(new Request(origin + "/worker/api.js"), env)).status,
    404,
  );
});
