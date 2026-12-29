// The menu page's prices: what each dessert shows, using the real live.js in a small fake browser.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const now = Date.parse("2026-12-25T10:00:00+05:30");
class FakeDate extends Date {
  static now() {
    return now;
  }
}
function openMenu() {
  const warnings = [], waits = [];
  const page = vm.createContext({
    Date: FakeDate,
    AbortSignal,
    navigator: {},
    document: { hidden: false, addEventListener() {}, querySelectorAll: () => [], querySelector: () => null, getElementById: () => null },
    addEventListener() {},
    setInterval() {},
    setTimeout: (again, wait) => waits.push({ again, wait }),
    console: { warn: (...args) => warnings.push(args.join(" ")) },
  });
  for (const file of ["menu", "live", "guide-menu", "sales", "order"])
    vm.runInContext(fs.readFileSync("public/" + file + ".js", "utf8"), page);
  vm.runInContext("let format = null; drawBar = () => {}", page);
  const run = (code) => vm.runInContext(code, page);
  const products = JSON.parse(run("JSON.stringify(menu.map((m) => ({ id: m.id, name: m.name, status: 'unknown', price: null })))"));
  return {
    warnings,
    waits,
    products,
    async load(data) {
      page.fetch = async () => {
        if (data instanceof Error) throw data;
        return { ok: true, status: 200, json: async () => structuredClone(data) };
      };
      run("lastCheck = 0");
      await run("refreshCatalogue()");
    },
    run,
    label: (id) => run(`stockLabel(menu.find((m) => m.id === "${id}"))`),
  };
}

test("prices: the shop's own first, then a fresh Zomato price, then ask at the shop", async () => {
  const menu = openMenu();
  assert.doesNotMatch(menu.label("0-0"), /Ask|₹/, "no wrong answer while prices load");
  const zomato = (id, zomatoPrice, priceDate, hasOptions = 0) =>
    Object.assign(menu.products.find((p) => p.id === id), { zomatoPrice, priceDate, hasOptions });
  zomato("0-0", 248, "2026-12-24");
  menu.products.find((p) => p.id === "0-0").price = 200;
  zomato("0-1", 267, "2026-12-24");
  zomato("0-2", 248, "2026-12-19"); // 6 days old
  zomato("0-3", 248, "2026-12-18"); // 7 days old
  zomato("0-7", 248, "2026-11-25"); // 30 days old
  zomato("0-8", 248, "2026-11-24"); // 31 days old
  zomato("0-4", 248, "2026-12-26"); // a date in the future is a mistake
  zomato("0-5", 248, "2026-12-24", 1); // has sizes to choose, so one price would mislead
  const printed = [
    { sku: "a", productId: "0-0", inr: 220 },
    { sku: "b", productId: "0-1", inr: 240 },
    { sku: "c", productId: null, inr: 90 },
  ];
  await menu.load({ products: menu.products, printed, version: "1" });
  assert.equal(menu.label("0-0"), "Shop ₹200");
  assert.equal(menu.label("0-1"), "Shop ₹240");
  assert.equal(menu.label("0-2"), "Zomato ₹248");
  assert.equal(menu.label("0-3"), "Zomato ₹248 · checked\u00a0on\u00a018\u00a0Dec", "a week old: still useful, but say when it was checked");
  assert.equal(menu.label("0-7"), "Zomato ₹248 · checked\u00a0on\u00a025\u00a0Nov");
  for (const id of ["0-4", "0-5", "0-6", "0-8"]) assert.equal(menu.label(id), "Ask at the shop", id);
  menu.products[0].status = "sold_out";
  await menu.load({ products: menu.products, printed, version: "2" });
  assert.equal(menu.label("0-0"), "Sold out in shop · Shop ₹200");
  // A dropped connection keeps the prices already loaded, never swaps in another one.
  await menu.load(new Error("offline"));
  assert.match(menu.label("0-0"), /Shop ₹200/);
  const offline = openMenu();
  await offline.load(new Error("offline"));
  await offline.load(new Error("offline"));
  assert.equal(offline.label("0-0"), "Ask at the shop");
});

test("one renamed dessert loses only its own price, and the rename is logged", async () => {
  const menu = openMenu();
  for (const p of menu.products) p.price = 150;
  menu.products[3].name = "Old Name";
  const renamed = menu.products[3].id;
  await menu.load({ products: menu.products, printed: [], version: "1" });
  for (const { id } of menu.products)
    if (id !== renamed) assert.equal(menu.label(id), "Shop ₹150", id);
  assert.doesNotMatch(menu.label(renamed), /₹/);
  assert.equal(menu.warnings.length, 1);
  assert.match(menu.warnings[0], new RegExp(renamed));
});

test("family packs show the shop's price for each size", async () => {
  const menu = openMenu();
  const pack = menu.products.find((p) => p.name === "Vanilla · Family Pack").id;
  const other = menu.products.find((p) => p.name === "Pista Kishmish · 8 servings").id;
  const row = (variant, inr, name = "Vanilla", page = "F14") => ({ sku: name + variant, page, variant, name, inr, productId: null });
  const printed = [row("1 L", 450), row("500 ml", 230), row("1 piece", 80), row("scoop", 80, "Vanilla", "F8"), row("1 L", 600, "Pista Kishmish")];
  await menu.load({ products: menu.products, printed, version: "1" });
  assert.equal(menu.label(pack), "Shop 500\u00a0ml\u00a0₹230 · 1\u00a0L\u00a0₹450", "a size never splits from its price");
  assert.equal(menu.label(other), "Ask at the shop", "a different size is not guessed");
});

test("the menu uses only two price labels: Shop and Zomato", () => {
  assert.deepEqual([...new Set([...fs.readFileSync("public/live.js", "utf8").matchAll(/from: "([^"]+)"/g)].map((m) => m[1]))].sort(), ["Shop", "Zomato"]);
});

test("in a phone row, Sold out is said once and the price stays", async () => {
  const menu = openMenu();
  menu.products[0].status = "sold_out";
  menu.products[0].price = 240;
  await menu.load({ products: menu.products, printed: [], version: "1" });
  assert.equal(menu.run("stockLabel(menu[0], true)"), "Shop ₹240");
  assert.equal(menu.label("0-0"), "Sold out in shop · Shop ₹240", "cards and dessert pages are unchanged");
});

test("one failed load isn't shown as an answer: it tries again within seconds", async () => {
  const menu = openMenu();
  await menu.load(new Error("503"));
  assert.doesNotMatch(menu.label("0-0"), /Ask/, "still loading, as far as anyone can see");
  assert.ok(menu.waits[0].wait <= 1500, "not a minute");
  Object.assign(menu.products[0], { price: 200 });
  await menu.load({ products: menu.products, printed: [], version: "1" });
  assert.equal(menu.label("0-0"), "Shop ₹200");
  assert.equal(menu.run("misses"), 0);

  const offline = openMenu();
  for (let i = 0; i < 6; i++) await offline.load(new Error("offline"));
  assert.equal(offline.label("0-0"), "Ask at the shop", "after that it says so");
  assert.equal(offline.waits.length, 3, "and goes back to trying once a minute");
});

test("hiding the page while it is still loading doesn't check prices too early", () => {
  const events = {}, asked = [];
  const listen = (name, run) => (events[name] = run);
  const page = vm.createContext({
    Date: FakeDate,
    AbortSignal,
    navigator: {},
    menu: [],
    document: { hidden: false, addEventListener: listen, querySelectorAll: () => [] },
    addEventListener: listen,
    setInterval() {},
    setTimeout() {},
    fetch: async (url) => {
      asked.push(url);
      throw Error("offline");
    },
  });
  vm.runInContext(fs.readFileSync("public/live.js", "utf8"), page);
  events.visibilitychange();
  assert.deepEqual(asked, [], "the other scripts may not have arrived");
  events.DOMContentLoaded();
  assert.equal(asked.length, 1);
});
