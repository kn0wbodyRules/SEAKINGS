// The server's side of the sales database: counting, the owner's page and group lists.
import test from "node:test";
import assert from "node:assert/strict";
import worker from "./dist/server/index.js";
import { salesDatabase } from "./sales-db.fixture.mjs";

const origin = "https://example.test",
  real = Date.now;
const secret = "a-long-secret-only-for-these-tests-123456";
test.afterEach(() => (Date.now = real));
let ip = 1;
function open() {
  const shop = salesDatabase(),
    from = "203.0.113." + ip++;
  shop.env.MANAGEMENT_TOKEN = secret;
  shop.call = (path, data, headers = {}) =>
    worker.fetch(
      new Request(origin + "/api/" + path, { method: data ? "POST" : "GET", body: data && JSON.stringify(data), headers: { origin, "content-type": "application/json", "cf-connecting-ip": from, ...headers } }),
      shop.env,
    );
  shop.rows = (sql) => shop.all(sql).map((r) => Object.values(r));
  return shop;
}

test("one packet at the end of a visit adds 1 to each total, in India time", async () => {
  const { call, rows } = open();
  Date.now = () => Date.parse("2027-01-25T19:30:00Z"); // already Tuesday 26 January, 1 am, in Trichy
  const packet = { t: ["visit", "visit_opened", "visit_added", "visit_sent", "taste_tropical"], d: [["opened", "0-9", "finder"], ["added", "0-9", "finder"], ["sent", "0-9", "finder"]], p: [["0-1", "0-9"]], s: ["  Jigar-Thanda! "] };
  assert.equal((await call("events", packet)).status, 200);
  assert.equal((await call("events", packet)).status, 200);
  assert.deepEqual(rows("SELECT * FROM dessert_counts"), [["added", "2027-01-26", "0-9", "finder", 2], ["opened", "2027-01-26", "0-9", "finder", 2], ["sent", "2027-01-26", "0-9", "finder", 2]]);
  assert.deepEqual(rows("SELECT * FROM pair_counts"), [["2027-01-25", "0-1", "0-9", 2]]);
  assert.deepEqual(rows("SELECT * FROM search_misses"), [["2027-01-25", "jigar thanda", 2]]);
  assert.deepEqual(rows("SELECT event,count FROM totals ORDER BY event"), [["hour_01", 2], ["taste_tropical", 2], ["visit", 2], ["visit_added", 2], ["visit_opened", 2], ["visit_sent", 2]]);
});

test("a packet with anything odd in it is refused whole, and too many are slowed down", async () => {
  const { call, rows } = open();
  for (const bad of [
    { t: ["visit", "bought"] }, { t: ["visit", "visit"] }, { d: [["opened", "9-99", "menu"]] }, { d: [["opened", "0-9", "magic"]] }, { d: [["opened", "0-9", "menu"], ["opened", "0-9", "swipe"]] },
    { p: [["0-9", "0-1"]] }, { p: [["0-9", "0-9"]] }, { who: "me" }, { t: "visit" }, { s: ["a", "b", "c", "d", "e", "f"] }, { d: Array(121).fill(["opened", "0-9", "menu"]) },
  ])
    assert.equal((await call("events", bad)).status, 400, JSON.stringify(bad).slice(0, 60));
  assert.equal((await call("events", { s: ["9876543210", "me@example.com 98765", "ab"] })).status, 200);
  assert.deepEqual(rows("SELECT * FROM search_misses"), [], "a phone number is never kept");
  assert.equal(rows("SELECT * FROM totals").length + rows("SELECT * FROM dessert_counts").length, 0);
  let last;
  for (let i = 0; i < 61; i++) last = (await call("events", { t: ["visit"] })).status;
  assert.equal(last, 429);
});

test("counting never bothers a customer when the tables aren't there", async () => {
  const { db, call } = open();
  db.exec("DROP VIEW wanted_and_sold; DROP VIEW dessert_weeks; DROP TABLE dessert_counts");
  assert.equal((await call("events", { t: ["visit"], d: [["opened", "0-9", "menu"]] })).status, 200);
});

test("popular and pairs stay empty until there is enough to go on", async () => {
  const { db, call } = open();
  const learned = async () => {
    Date.now = ((at) => () => at)(Date.now() + 6 * 60000);
    const { popular, pairs } = await (await call("menu?shape=2")).json();
    return { popular, pairs };
  };
  const day = new Date(Date.now() + 19800000).toISOString().slice(0, 10),
    monday = new Date(Date.parse(day) - ((new Date(day).getUTCDay() + 6) % 7) * 86400000).toISOString().slice(0, 10);
  db.exec(`INSERT INTO dessert_counts VALUES ('added','${day}','0-9','menu',20),('added','${day}','2-1','menu',2),('opened','${day}','0-1','menu',500); INSERT INTO pair_counts VALUES ('${monday}','0-1','0-9',4)`);
  assert.deepEqual(await learned(), { popular: [], pairs: [] });
  db.exec(`UPDATE dessert_counts SET n=40 WHERE product_id='0-9'; UPDATE pair_counts SET n=5`);
  assert.deepEqual(await learned(), { popular: ["0-9"], pairs: [["0-1", "0-9"]] }, "2 taps on Brownie Monster isn't popular");
});

async function signIn(call) {
  const res = await call("owner/login", { secret });
  assert.equal(res.status, 200);
  const cookie = res.headers.get("set-cookie");
  assert.match(cookie, /^__Host-owner=\d{13}\.[0-9a-f]{64}; Path=\/; Max-Age=604800; HttpOnly; Secure; SameSite=Strict$/);
  return { cookie: cookie.split(";")[0] };
}

test("only the right secret opens the owner's page, and guessing is slowed down", async () => {
  const { call } = open();
  assert.equal((await call("owner/data")).status, 401);
  for (const cookie of ["__Host-owner=9999999999999." + "a".repeat(64), "__Host-owner=1", "owner=" + secret]) assert.equal((await call("owner/data", null, { cookie })).status, 401);
  for (let i = 0; i < 10; i++) assert.equal((await call("owner/login", { secret: "guess" + i })).status, 403);
  assert.equal((await call("owner/login", { secret })).status, 429, "even the right one, for a minute");
  const second = open(),
    owner = await signIn(second.call);
  assert.equal((await second.call("owner/data", null, owner)).status, 200);
  assert.equal((await second.call("owner/change", { do: "stock", id: "0-9", status: "sold_out" }, { ...owner, origin: "https://evil.test" })).status, 403);
  Date.now = () => real() + 8 * 86400000;
  assert.equal((await second.call("owner/data", null, owner)).status, 401, "signed out after 7 days");
  Date.now = real;
  second.env.MANAGEMENT_TOKEN = secret + "-changed";
  assert.equal((await second.call("owner/data", null, owner)).status, 401, "a new secret signs everyone out");
});

test("the owner changes a price, stock and settings, sees it on the menu, and can undo", async () => {
  const { call, one } = open(),
    owner = await signIn(call);
  const change = (data) => call("owner/change", data, owner);
  const menu = async () => (await call("menu?shape=2")).json();
  const mango = (m) => m.prices.find((p) => p[0] === "0-9" && p[1] === "zomato");
  let data = await (await change({ do: "price", id: "0-9", channel: "zomato", size: "", inr: 199 })).json();
  assert.deepEqual([data.changes[0].what, data.changes[0].old, data.changes[0].new], ["price", "219", "199"]);
  assert.deepEqual(mango(await menu()).slice(3), [199, data.today], "at once, with today's date");
  data = await (await change({ do: "undo", change: data.changes[0].id })).json();
  assert.equal(mango(await menu())[3], 219);
  assert.equal((await change({ do: "undo", change: data.changes[1].id })).status, 409, "undone already");
  data = await (await change({ do: "stock", id: "2-1", status: "sold_out" })).json();
  assert.equal((await menu()).products.find((p) => p.id === "2-1").status, "sold_out");
  await change({ do: "undo", change: data.changes[0].id });
  assert.equal(one("SELECT status FROM products WHERE id='2-1'").status, "unknown");
  await change({ do: "setting", key: "opening_hours", value: "10:30 to 22:30" });
  assert.equal((await menu()).settings.opening_hours, "10:30 to 22:30");
  data = await (await change({ do: "price", id: "0-6", channel: "shop", size: "", inr: 210 })).json();
  await change({ do: "undo", change: data.changes[0].id });
  assert.equal(one("SELECT count(*) AS n FROM prices WHERE product_id='0-6' AND channel='shop'").n, 0, "a price that was added is taken away");
  for (const bad of [
    { do: "price", id: "0-9", channel: "zomato", size: "", inr: 0 }, { do: "price", id: "9-9", channel: "zomato", size: "", inr: 5 }, { do: "price", id: "0-9", channel: "swiggy", size: "", inr: 5 },
    { do: "setting", key: "whatsapp_number", value: "98765" }, { do: "setting", key: "zomato_link", value: "https://evil.test/zomato.com/" }, { do: "setting", key: "admin", value: "x" }, { do: "drop" },
  ])
    assert.equal((await change(bad)).status, 400, JSON.stringify(bad));
  assert.equal((await change({ do: "price", id: "3-33", channel: "zomato", size: "", inr: 300 })).status, 409, "a pack needs its size");
});

test("Checked today only dates the prices that were on screen", async () => {
  const { call, rows, one } = open(),
    owner = await signIn(call);
  const { today } = await (await call("owner/change", { do: "checked", channel: "zomato", ids: ["0-9", "0-1"] }, owner)).json();
  assert.deepEqual(rows(`SELECT product_id FROM prices WHERE checked_on='${today}' AND channel='zomato' ORDER BY 1`), [["0-1"], ["0-9"]]);
  assert.equal(one("SELECT count(*) AS n FROM changes").n, 0, "a check isn't a price change");
  assert.equal((await call("owner/change", { do: "checked", channel: "zomato", ids: [] }, owner)).status, 400);
});

test("friends share one list by a link nobody can guess, and it is gone after 24 hours", async () => {
  const { call, one, env } = open();
  const { code } = await (await call("group/new", { items: [{ id: "0-9", size: "", qty: 1 }] })).json();
  assert.match(code, /^[0-9a-f]{32}$/);
  assert.notEqual(one("SELECT id FROM group_lists").id, code, "the database keeps only the scrambled code");
  const set = (id, step, size = "") => call("group/set", { code, item: { id, size, step } });
  await Promise.all([set("0-9", 1), set("0-1", 1), set("0-9", 1)]);
  const see = async () => (await (await call("group/see", { code })).json()).items.map((x) => [x.id, x.qty]);
  assert.deepEqual(await see(), [["0-1", 1], ["0-9", 3]], "nobody's tap is lost");
  await set("0-1", -1);
  assert.deepEqual(await see(), [["0-9", 3]]);
  assert.equal((await call("group/see", { code: "0".repeat(32) })).status, 404);
  assert.equal((await call("group/set", { code, item: { id: "0-9", size: "", step: 1, name: "Ravi" } })).status, 200);
  assert.doesNotMatch(JSON.stringify(await see()), /Ravi/);
  assert.equal((await call("group/new", { items: Array(41).fill({ id: "0-9", size: "", qty: 1 }) })).status, 400);
  Date.now = () => real() + 25 * 3600000;
  assert.equal((await call("group/see", { code })).status, 404);
  await worker.scheduled({ cron: "test" }, env);
  assert.equal(one("SELECT count(*) AS n FROM group_items").n, 0);
});

test("the nightly job deletes searches older than 90 days", async () => {
  const { db, env, rows } = open();
  Date.now = () => Date.parse("2027-04-28T20:30:00Z");
  db.exec("INSERT INTO search_misses VALUES ('2027-01-25','old one',3),('2027-02-01','still here',2)");
  await worker.scheduled({ cron: "test" }, env);
  assert.deepEqual(rows("SELECT words FROM search_misses"), [["still here"]]);
});
