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
    document: { hidden: false, addEventListener() {}, querySelectorAll: () => [], querySelector: () => null, getElementById: () => null, dispatchEvent() {} },
    Event: class {},
    countAction() {},
    addEventListener() {},
    setInterval() {},
    setTimeout: (again, wait) => waits.push({ again, wait }),
    console: { warn: (...args) => warnings.push(args.join(" ")) },
  });
  for (const file of ["shared", "menu", "live", "order", "pairs"])
    vm.runInContext(fs.readFileSync("public/" + file + ".js", "utf8"), page);
  vm.runInContext("let format = null; drawBar = () => {}", page);
  const run = (code) => vm.runInContext(code, page);
  const products = JSON.parse(run("JSON.stringify(menu.map((m) => ({ id: m.id, name: m.name, status: 'unknown' })))"));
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

const row = (id, channel, inr, checked = "2026-12-19", size = "") => [id, channel, size, inr, checked];
const pickup = (menu) => menu.run('setSiteMode("pickup")');

test("prices: Delivery shows Zomato's for 30 days, Pickup shows the shop's, and neither is guessed", async () => {
  const menu = openMenu();
  assert.doesNotMatch(menu.label("0-0"), /Ask|₹/, "no wrong answer while prices load");
  const prices = [
    row("0-0", "zomato", 248, "2026-12-24"), row("0-0", "shop", 200),
    row("0-1", "shop", 240),
    row("0-2", "zomato", 248, "2026-12-19"), // 6 days old
    row("0-3", "zomato", 248, "2026-12-18"), // 7 days old
    row("0-7", "zomato", 248, "2026-11-25"), // 30 days old
    row("0-8", "zomato", 248, "2026-11-24"), // 31 days old
    row("0-4", "zomato", 248, "2026-12-26"), // a date in the future is a mistake
  ];
  await menu.load({ products: menu.products, prices, version: "1" });
  assert.equal(menu.label("0-0"), "Zomato ₹248");
  assert.equal(menu.label("0-2"), "Zomato ₹248");
  assert.equal(menu.label("0-3"), "Zomato ₹248 · checked\u00a0on\u00a018\u00a0Dec", "a week old: still useful, but say when it was checked");
  assert.equal(menu.label("0-7"), "Zomato ₹248 · checked\u00a0on\u00a025\u00a0Nov");
  for (const id of ["0-1", "0-4", "0-6", "0-8"]) assert.equal(menu.label(id), "No Zomato price right now", id);
  assert.equal(menu.run("priceNote()"), "Zomato’s prices, for delivery. Some were checked over a week ago.");
  menu.products[0].status = "sold_out";
  await menu.load({ products: menu.products, prices, version: "2" });
  assert.equal(menu.label("0-0"), "Sold out · Zomato ₹248");
  pickup(menu);
  assert.equal(menu.label("0-0"), "Sold out · Shop ₹200");
  assert.equal(menu.label("0-1"), "Shop ₹240");
  assert.equal(menu.label("0-2"), "Ask at the shop", "a Zomato price is never shown as the shop's");
  // A dropped connection keeps the prices already loaded, never swaps in another one.
  await menu.load(new Error("offline"));
  assert.match(menu.label("0-0"), /Shop ₹200/);
});

test("a date is written out once, not for every dessert, or phones feel it", () => {
  const live = fs.readFileSync("public/live.js", "utf8");
  assert.equal(live.match(/toLocaleDateString/g).length, 1);
  assert.match(live, /if \(!dates\.has\(text\)\)/);
});

test("one date for every price is said once, above the list", async () => {
  const menu = openMenu();
  await menu.load({ products: menu.products, prices: [row("0-0", "zomato", 248, "2026-12-10"), row("0-1", "zomato", 267, "2026-12-10")], version: "1" });
  assert.equal(menu.run("priceNote()"), "Zomato’s prices, for delivery. Checked on 10\u00a0Dec.");
  assert.equal(menu.run("stockLabel(menu[0], true)"), "Zomato ₹248", "so the rows below stay short");
  assert.match(menu.label("0-0"), /checked\u00a0on\u00a010\u00a0Dec/, "and a dessert on its own still says it");
});

test("one renamed dessert loses only its own price, and the rename is logged", async () => {
  const menu = openMenu();
  pickup(menu);
  menu.products[3].name = "Old Name";
  const renamed = menu.products[3].id;
  await menu.load({ products: menu.products, prices: menu.products.map((p) => row(p.id, "shop", 150)), version: "1" });
  for (const { id } of menu.products)
    if (id !== renamed) assert.equal(menu.label(id), "Shop ₹150", id);
  assert.doesNotMatch(menu.label(renamed), /₹/);
  assert.equal(menu.warnings.length, 1);
  assert.match(menu.warnings[0], new RegExp(renamed));
});

test("family packs show the price of each size, in the words of the place that sells it", async () => {
  const menu = openMenu();
  const pack = menu.products.find((p) => p.name === "Vanilla · Family Pack").id;
  await menu.load({ products: menu.products, prices: [row(pack, "shop", 450, "2026-12-19", "1 L"), row(pack, "shop", 230, "2026-12-19", "500 ml"), row(pack, "zomato", 248, "2026-12-10", "Serves 4")], version: "1" });
  assert.equal(menu.label(pack), "Zomato Serves\u00a04\u00a0₹248 · checked\u00a0on\u00a010\u00a0Dec");
  pickup(menu);
  assert.equal(menu.label(pack), "Shop 500\u00a0ml\u00a0₹230 · 1\u00a0L\u00a0₹450", "a size never splits from its price");
});

test("the menu uses only two price labels: Shop and Zomato", () => {
  assert.deepEqual([...new Set([...fs.readFileSync("public/live.js", "utf8").matchAll(/from: "([^"]+)"/g)].map((m) => m[1]))].sort(), ["Shop", "Zomato"]);
});

test("in a phone row, Sold out is said once and the price stays", async () => {
  const menu = openMenu();
  menu.products[0].status = "sold_out";
  await menu.load({ products: menu.products, prices: [row("0-0", "zomato", 240)], version: "1" });
  assert.equal(menu.run("stockLabel(menu[0], true)"), "Zomato ₹240");
  assert.equal(menu.label("0-0"), "Sold out · Zomato ₹240", "cards and dessert pages are unchanged");
});

test("one failed load isn't shown as an answer: it tries again within seconds", async () => {
  const menu = openMenu();
  await menu.load(new Error("503"));
  assert.doesNotMatch(menu.label("0-0"), /Ask/, "still loading, as far as anyone can see");
  assert.ok(menu.waits[0].wait <= 1500, "not a minute");
  await menu.load({ products: menu.products, version: "1" }); // the old server, for a minute during a release
  assert.equal(menu.run("misses"), 2, "an answer without prices is not an answer");
  await menu.load({ products: menu.products, prices: [row("0-0", "zomato", 200)], version: "1" });
  assert.equal(menu.label("0-0"), "Zomato ₹200");
  assert.equal(menu.run("misses"), 0);

  const offline = openMenu();
  for (let i = 0; i < 6; i++) await offline.load(new Error("offline"));
  assert.equal(offline.label("0-0"), "No Zomato price right now", "after that it says so");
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
