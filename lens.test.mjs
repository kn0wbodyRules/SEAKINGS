// The curved card swipe on the menu pages.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const read = (file) => fs.readFileSync("public/" + file, "utf8").replaceAll("\r\n", "\n");
const page = vm.createContext({ stockLabel: () => "Shop ₹220", orderControl: (m) => `<i data-order="${m.id}"></i>` });
vm.runInContext(read("menu.js") + read("lens.js"), page);
const run = (code) => JSON.parse(vm.runInContext(`JSON.stringify(${code})`, page));

test("the cards go round and round, and two desserts still fill the screen", () => {
  assert.deepEqual(run("[-1, 0, 11, 12, 25].map((k) => lensWrap(k, 12))"), [11, 0, 11, 0, 1]);
  const places = run("lensPlaces(0, 1440, 294)");
  assert.ok(places[0] < 0 && places.at(-1) > 0 && places.length >= 5, String(places));
  assert.deepEqual([...new Set(places.map((k) => ((k % 2) + 2) % 2))].sort(), [0, 1]);
  assert.ok(run("lensPlaces(1e6 + 0.4, 360, 230)").length < 7, "it never draws the whole menu at once");
});

test("a flick stops on a whole card, three further at most, without bouncing past it", () => {
  assert.equal(run("lensRest(2.2, 0)"), 2);
  assert.equal(run("lensRest(2, 100)"), 5);
  assert.equal(run("lensRest(2, -100)"), -1);
  const path = run("(() => { let p = 0, v = 0, out = []; for (let i = 0; i < 180; i++) { [p, v] = lensSpring(p, v, 1, 1 / 60); out.push(p); } return out; })()");
  assert.ok(Math.abs(path.at(-1) - 1) < 0.0005);
  assert.ok(Math.max(...path) < 1.001);
});

test("each card shows the dessert's name, live price and + button", () => {
  const html = vm.runInContext('lensCopy(menu.find((m) => m.name === "Cassata · Family Pack"))', page);
  const id = run('menu.find((m) => m.name === "Cassata · Family Pack").id');
  assert.ok(html.includes(`<a href="#item/${id}" aria-label="Cassata · Family Pack">`), "screen readers get the whole name, not letters");
  assert.match(html, /<span class="lensLine" aria-hidden="true">/);
  assert.ok(html.includes("Ice Creams · Family Pack</span>"));
  assert.ok(html.includes(`<strong data-stock="${id}">`), "live.js keeps the price up to date");
  assert.ok(html.includes(`data-order="${id}"`));
});

test("it is on the full menu and every category, and steps aside for a search", () => {
  const app = read("app.js");
  assert.match(read("customer.js"), /<section id="lens"[^>]*hidden><\/section>/);
  const shown = (category, query, hash) => {
    const seen = [], from = app.indexOf("function results(");
    const scope = vm.createContext({
      $: () => ({}), location: { hash }, matchMedia: () => ({ matches: true, addEventListener() {} }), watchPhotos() {},
      menuCards: { clear() {}, mount() {} }, menuLens: { show: (items, label) => seen.push([label, items.length]) },
      productImage: () => "", stockLabel: () => "", orderControl: () => "",
    });
    vm.runInContext(read("menu.js") + read("customer.js") + app.slice(from, app.indexOf("\n}", from)) + `\n}; results(${category}, ${JSON.stringify(query)})`, scope);
    return seen[0];
  };
  assert.deepEqual(shown(-1, "", "#menu"), ["The full menu", 109]);
  const names = run("categories.map((c) => [c.name, menu.filter((m) => m.c === c).length])");
  assert.equal(names.length, 7);
  names.forEach((expected, i) => assert.deepEqual(shown(i, "", "#menu/" + i), expected));
  assert.deepEqual(shown(3, "Family Pack", "#menu/3/family"), ["Family packs", 14]);
  assert.equal(shown(-1, "mango", "#menu")[1], 0, "someone typing sees the list");
  assert.match(app, /function render\(\) \{\n  menuCards\.clear\(\);\n  menuLens\.clear\(\);/, "it stops when the page changes");
});

test("it uses the site's own colours and fonts, and only the photos already here", () => {
  const css = read("lens.css"), js = read("lens.js");
  assert.match(css, /background: var\(--ink\);\s*color: var\(--cream\);/);
  assert.doesNotMatch(css, /@font-face|font-family/);
  assert.doesNotMatch(js.replace(/^\/\/.*$/gm, ""), /https?:|crossOrigin/);
  for (const id of run("menu.map((m) => m.id)")) assert.ok(fs.existsSync(`public/assets/products/${id}.webp`), id);
  assert.match(css, /prefers-reduced-motion: reduce/);
});
