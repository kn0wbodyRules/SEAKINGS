// "My order": what is kept on the phone, for how long, and what it adds up to.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const read = (file) => fs.readFileSync("public/" + file, "utf8").replaceAll("\r\n", "\n");
const hour = 3600000;
// The real menu, prices and order code in a small fake browser. "phone" is its storage.
function openPage({ phone = new Map(), now = Date.parse("2026-12-26T10:00:00+05:30"), prices = {}, printed = [], blocked = false } = {}) {
  const clock = { now };
  class FakeDate extends Date {
    static now() {
      return clock.now;
    }
  }
  const store = (use) => (...args) => {
    if (blocked) throw Error("storage is off");
    return use(...args);
  };
  const page = vm.createContext({
    Date: FakeDate, AbortSignal, navigator: {}, console, structuredClone,
    localStorage: {
      getItem: store((k) => phone.get(k) ?? null),
      setItem: store((k, v) => phone.set(k, v)),
      removeItem: store((k) => phone.delete(k)),
    },
    document: { hidden: false, addEventListener() {}, querySelectorAll: () => [], querySelector: () => null, getElementById: () => null },
    addEventListener() {}, setInterval() {},
  });
  for (const file of ["menu.js", "live.js", "guide-menu.js", "sales.js", "order.js"]) vm.runInContext(read(file), page);
  Object.assign(page, { testPrices: prices, testPrinted: printed });
  vm.runInContext("pricesChecked = true; printedRows = testPrinted; for (const m of menu) { m.status = 'unknown'; Object.assign(m, testPrices[m.id]); }", page);
  const run = (code) => vm.runInContext(code, page);
  return { phone, clock, run, set: (id, size, qty) => run(`setQty(${JSON.stringify(id)}, ${JSON.stringify(size)}, ${qty})`), lines: () => JSON.parse(run("JSON.stringify(orderLines().map(({ m, ...line }) => ({ name: m.name, ...line })))")), sum: () => JSON.parse(run("JSON.stringify(orderSum())")) };
}
const cassata = "3-33"; // Cassata · Family Pack
const packRows = [
  { page: "F14", name: "Cassata", variant: "500 ml", inr: 450, productId: null },
  { page: "F14", name: "Cassata", variant: "1 L", inr: 900, productId: null },
];

test("the order stays on the phone through a reload, in the menu's order", () => {
  const first = openPage({ printed: [{ productId: "0-9", inr: 190 }, ...packRows] });
  first.set(cassata, "1 L", 1);
  first.set("0-9", "", 2);
  first.set("0-0", "", 1);
  first.set(cassata, "500 ml", 1);
  first.set("0-0", "", 0);
  const again = openPage({ phone: first.phone, printed: [{ productId: "0-9", inr: 190 }, ...packRows] });
  assert.deepEqual(again.lines().map((l) => [l.qty, l.name, l.size, l.price?.inr]), [
    [2, "Mango Falooda", "", 190],
    [1, "Cassata · Family Pack", "500 ml", 450],
    [1, "Cassata · Family Pack", "1 L", 900],
  ]);
  assert.deepEqual(again.sum(), { count: 4, total: 1730, noPrice: 0, soldOut: 0 });
  assert.deepEqual([...first.phone.keys()], ["seakings.order.v1"]);
});

test("prices follow the menu's rules, and items without one stay out of the total", () => {
  const page = openPage({
    printed: [{ productId: "0-0", inr: 220 }, { productId: "0-1", inr: 240 }, ...packRows],
    prices: {
      "0-0": { price: 200 },
      "0-2": { zomatoPrice: 248, priceDate: "2026-12-24", hasOptions: 0 },
      "0-3": { zomatoPrice: 248, priceDate: "2026-12-10", hasOptions: 0 },
      "0-4": { status: "sold_out", price: 100 },
    },
  });
  for (const id of ["0-0", "0-1", "0-2", "0-3", "0-4"]) page.set(id, "", 1);
  page.set("3-34", "1 L", 2);
  const label = (l) => (l.price ? l.price.from + " ₹" + l.price.inr : "Ask at the shop");
  for (const line of page.lines().filter((l) => !l.size && !l.soldOut))
    assert.equal(label(line), page.run(`priceLabel(menu.find((m) => m.id === "${line.id}"))`), line.name);
  assert.deepEqual(page.lines().map(label).slice(0, 4), ["In shop ₹200", "Shop menu ₹240", "Zomato price ₹248", "Ask at the shop"]);
  assert.deepEqual(page.sum(), { count: 7, total: 688, noPrice: 3, soldOut: 1 });
});

test("a list of 20 different desserts adds up", () => {
  const ids = JSON.parse(openPage().run("JSON.stringify(menu.slice(0, 20).map((m) => m.id))"));
  const page = openPage({ prices: Object.fromEntries(ids.map((id, i) => [id, { price: 100 + i }])) });
  for (const id of ids.toReversed()) page.set(id, "", 3);
  assert.deepEqual(page.lines().map((l) => l.id), ids);
  assert.deepEqual(page.sum(), { count: 60, total: 3 * (2000 + 190), noPrice: 0, soldOut: 0 });
});

test("the order clears after 24 hours without a change, and bad data is ignored", () => {
  const page = openPage();
  page.set("0-9", "", 1);
  page.clock.now += 23 * hour;
  page.set("0-9", "", 2);
  page.clock.now += 23 * hour;
  assert.equal(page.lines().length, 1, "a change starts the 24 hours again");
  page.clock.now += hour;
  assert.equal(page.lines().length, 0);
  assert.equal(page.phone.size, 0, "it is removed from the phone, not only hidden");
  const at = page.clock.now;
  const items = [{ id: "0-9", size: "", qty: 2 }, { id: "9-9", size: "", qty: 1 }, { id: "0-8", size: "", qty: -4 }, { id: "0-7", size: "", qty: "<b>" }, { id: cassata, size: "", qty: 1 }, { id: "0-6", size: "1 L", qty: 1 }, null];
  for (const [bad, left] of [["{oops", 0], ["5", 0], ["null", 0], [JSON.stringify({ at: at + 5 * hour, items }), 0], [JSON.stringify({ at, items: "x" }), 0], [JSON.stringify({ at, items }), 1]])
    assert.equal(openPage({ phone: new Map([["seakings.order.v1", bad]]), now: at }).lines().length, left, bad);
});

test("amounts stay between 1 and 20, ticks are kept until the amount changes, and private mode still works", () => {
  const page = openPage({ blocked: true });
  page.set("0-9", "", 50);
  assert.equal(page.lines()[0].qty, 20);
  page.run('tickLine("0-9", "", true)');
  assert.equal(page.lines()[0].ticked, true);
  page.set("0-8", "", 1);
  assert.deepEqual(page.lines().map((l) => l.ticked), [false, true]);
  page.set("0-9", "", 3);
  assert.equal(page.lines()[1].ticked, false, "it needs changing on Zomato again");
  page.set(cassata, "", 1);
  assert.equal(page.lines().length, 2, "a Family Pack needs a size");
  page.run("clearOrder()");
  assert.equal(page.lines().length, 0);
});
