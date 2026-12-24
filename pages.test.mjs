// Small page rules: finding the right page, titles, search and what gets loaded early.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const read = (file) => fs.readFileSync("public/" + file, "utf8").replaceAll("\r\n", "\n");
const page = vm.createContext({ Date });
vm.runInContext(read("menu.js"), page);
vm.runInContext(read("customer.js"), page);
const run = (code) => vm.runInContext(code, page);
// One top-level piece of app.js, which can't be loaded whole without a browser.
const piece = (from, to) => {
  const app = read("app.js");
  assert.ok(app.includes(from), from);
  return app.slice(app.indexOf(from), app.indexOf(to, app.indexOf(from)));
};

test("keyboard users can skip the header and filters", () => {
  const html = read("index.html");
  assert.match(html, /<body>\s*<button class="skip" id="skip" type="button">Skip to content<\/button>/, "it is the first stop");
  const spot = { focus: () => (spot.focused = true), scrollIntoView() {} };
  const $ = (s) => ({ "#skip": $.skip, "#results": $.results })[s];
  $.skip = {};
  vm.runInNewContext(piece('$("#skip").onclick', "\n};") + "\n};", { $, main: spot });
  $.skip.onclick();
  assert.ok(spot.focused, "without a menu it goes to the page");
  $.results = { focus: () => ($.results.focused = true), scrollIntoView() {} };
  $.skip.onclick();
  assert.ok($.results.focused, "on the menu it goes to the desserts");
  assert.match(read("customer.css"), /\.skip:not\(:focus\) \{[^}]*clip-path/, "it only shows when reached by keyboard");
});

test("footer links are easy to tap without moving them apart", () => {
  const css = read("customer.css");
  assert.match(css, /footer > div:last-child \{[^}]*row-gap: 0;/);
  assert.match(css, /footer > div:last-child a \{\s*padding: 6px 0;/);
});

test("search finds desserts whatever order the words are in", () => {
  const found = (query) => run(`menu.filter((m) => menuMatches(m, ${JSON.stringify(query)})).map((m) => m.name)`);
  assert.deepEqual([...found("falooda mango")], ["Mango Falooda"]);
  assert.deepEqual([...found("  MANGO   falooda ")], ["Mango Falooda"]);
  assert.equal(found("").length, 109);
  assert.equal(found("mango pizza").length, 0);
  assert.ok(found("family pack vanilla").includes("Vanilla · Family Pack"));
  assert.match(piece("function results(", "\n}"), /menuMatches\(m, query\)/);
});

test("a link to a dessert that isn't there opens the menu", () => {
  const known = ["home", "menu", "finder", "story", "party", "visit", "help"];
  const at = (hash) => [...run(`pageFor(${JSON.stringify(hash)}, ${JSON.stringify(known)})`)].join("/");
  assert.equal(at("#item/99-9"), "menu/");
  assert.equal(at("#item"), "menu/");
  assert.equal(at("#item/1-0"), "item/1-0");
  assert.equal(at("#menu/3/family"), "menu/3");
  assert.equal(at("#help"), "help/");
  for (const hash of ["", "#", "#home", "#nonsense", "#constructor"]) assert.equal(at(hash), "home/", hash);
  assert.match(piece("function render() {", "\n}"), /pageFor\(location\.hash/);
});

test("Home keeps the shop's full name and place as its title", () => {
  const title = (route, heading) => run(`pageTitle(${JSON.stringify(route)}, ${JSON.stringify(heading)})`);
  assert.equal(title("home", "Seakings"), read("index.html").match(/<title>([^<]+)/)[1]);
  assert.equal(title("menu", "The full\nmenu."), "The full menu. · Seakings Ice Creams");
  assert.equal(title("finder", undefined), "Seakings Ice Creams");
  assert.match(piece("document.title =", ";"), /pageTitle\(route/);
});

test("Home fetches only the photo each main page opens with, not sixteen", async () => {
  const asked = [];
  const code = piece("function firstPhotos(", "const readyLink") + piece("const readyPages =", "\n};") + "\n};readyPages()";
  await vm.runInNewContext(run("({ menu })") && code, { menu: run("menu"), getReady: async (ids) => asked.push(...ids) });
  assert.deepEqual(asked, ["products/0-0", "products/0-1", "products/story", "products/party"]);
});
