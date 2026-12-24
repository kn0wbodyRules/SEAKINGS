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
  const warnings = [];
  const page = vm.createContext({
    Date: FakeDate,
    AbortSignal,
    navigator: {},
    document: { hidden: false, addEventListener() {}, querySelectorAll: () => [], querySelector: () => null, getElementById: () => null },
    addEventListener() {},
    console: { warn: (...args) => warnings.push(args.join(" ")) },
  });
  for (const file of ["menu", "live", "guide-menu", "sales"])
    vm.runInContext(fs.readFileSync("public/" + file + ".js", "utf8"), page);
  vm.runInContext("let format = null", page);
  const run = (code) => vm.runInContext(code, page);
  const products = JSON.parse(run("JSON.stringify(menu.map((m) => ({ id: m.id, name: m.name, status: 'unknown', price: null })))"));
  return {
    warnings,
    products,
    async load(data) {
      page.fetch = async () => {
        if (data instanceof Error) throw data;
        return { ok: true, status: 200, json: async () => structuredClone(data) };
      };
      run("lastCheck = 0");
      await run("refreshCatalogue()");
    },
    label: (id) => run(`stockLabel(menu.find((m) => m.id === "${id}"))`),
  };
}

test("one renamed dessert loses only its own price, and the rename is logged", async () => {
  const menu = openMenu();
  for (const p of menu.products) p.price = 150;
  menu.products[3].name = "Old Name";
  const renamed = menu.products[3].id;
  await menu.load({ products: menu.products, printed: [], version: "1" });
  for (const { id } of menu.products)
    if (id !== renamed) assert.equal(menu.label(id), "In shop ₹150", id);
  assert.doesNotMatch(menu.label(renamed), /₹/);
  assert.equal(menu.warnings.length, 1);
  assert.match(menu.warnings[0], new RegExp(renamed));
});
