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
const piece2 = (file, from, to) => read(file).slice(read(file).indexOf(from), read(file).indexOf(to, read(file).indexOf(from)));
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

test("no arrow or symbol is left to the device's own fonts, where it can turn into an emoji", () => {
  for (const file of fs.readdirSync("public").filter((f) => /\.(js|html|css)$/.test(f) && f !== "morph.js")) {
    const shown = read(file).replace(/^\s*\/\/.*$|\/\*[\s\S]*?\*\/|(?<=[;{}] )\/\/.*$/gm, "");
    // © and ® aside, anything here could show as a coloured picture, or as an empty box.
    assert.deepEqual([...shown.matchAll(/[\u2190-\u21ff\u2300-\u27bf\u2900-\u2bff\u{1f000}-\u{1faff}]/gu)].map((m) => m[0]), [], file);
  }
  const icons = JSON.parse(run('JSON.stringify(Object.keys(iconLines).map(icon))'));
  assert.ok(icons.length === 7 && icons.every((svg) => /^<svg class="icon"[^>]*aria-hidden="true"><path d="M/.test(svg)));
  assert.equal(read("index.html").match(/class="icon"/g).length, 11, "the ones there before any script are drawn too");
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

test("typing searches the whole menu, and All keeps the text", () => {
  const menuPageAt = (hash, text = "") => {
    const search = {}, shown = [];
    const buttons = [-1, 0, 1, 2, 3, 4, 5, 6].map((n) => ({
      dataset: { cat: String(n) }, offsetLeft: 0, parentElement: {}, setAttribute(_, v) { this.pressed = v; },
    }));
    const at = { hash };
    const scope = vm.createContext({
      location: at, main: {}, shown, search, buttons,
      history: { state: null, replaceState: (_, __, to) => (at.hash = to) },
      $: (s) => (s === "#search" ? search : buttons[0]),
      document: { querySelectorAll: () => buttons },
      matchMedia: () => ({ matches: false }), tabs: () => "", link: () => "", modeBar: () => "",
      results: (category, query) => shown.push([category, query]),
    });
    vm.runInContext(read("menu.js") + read("customer.js") + `;var currentPath = location.hash;
      searchText = ${JSON.stringify(text)}; menuPage(categories.find((c) => String(c.id) === location.hash.split("/")[1]))`, scope);
    return { scope, search, shown, at, buttons, type(value) { search.value = value; search.oninput(); } };
  };
  for (const start of ["#menu/3", "#menu/3/family"]) {
    const page = menuPageAt(start);
    assert.equal(page.shown.at(-1)[0], 3, "opens on its own category");
    page.type("falooda mango");
    assert.deepEqual([...page.shown.at(-1)], [-1, "falooda mango"]);
    assert.equal(page.at.hash, "#menu");
    assert.equal(vm.runInContext("currentPath", page.scope), "#menu");
    assert.deepEqual(page.buttons.filter((b) => b.pressed === "true").map((b) => b.dataset.cat), ["-1"]);
  }
  const narrowed = menuPageAt("#menu/0", "mango");
  assert.deepEqual([...narrowed.shown.at(-1)], [0, "mango"], "a category tapped afterwards still narrows the search");
  narrowed.type("");
  assert.equal(narrowed.at.hash, "#menu/0", "clearing the box stays where you are");
});

test("headlines leave room for the tails of g, y and p", () => {
  // The library names each word's clipping box after this class: "word" becomes "word-mask".
  assert.match(piece2("motion.js", "SplitText.create(el, {", "onSplit"), /wordsClass: "word"/);
  const [, room, pull] = read("motion.css").match(/h1 \.word-mask,\s*h2 \.word-mask \{\s*padding-bottom: ([\d.]+)em;\s*margin-bottom: -([\d.]+)em;/);
  assert.ok(Number(room) >= 0.2, "enough for the longest tail in Fraunces");
  assert.equal(room, pull, "the lines stay the same distance apart");
  const [, side, back] = read("motion.css").match(/padding-right: ([\d.]+)em;\s*margin-right: -([\d.]+)em;/);
  assert.ok(Number(side) >= 0.06, "the last letter's right edge fits too");
  assert.equal(side, back, "the words stay the same distance apart");
});

test("on phones there is a small gap between a dessert's title and its price", () => {
  const phone = read("customer.css").match(/@media \(max-width: 759px\) \{\s*\.text h1 \+ \[data-stock\] \{([^}]*)\}/);
  assert.match(phone[1], /display: block;\s*margin-top: 10px;/);
});

test("the top bar is there from the first moment, and the opening animation still lands on the logo", () => {
  const html = read("index.html"), css = read("style.css"), reveal = read("reveal.js");
  assert.match(html, /<header class="arriving">/);
  const nav = html.match(/<nav aria-label="Main">([\s\S]*?)<\/nav>/)[1];
  const known = Object.keys(new Function(piece("const pages = {", "};").replace("const pages =", "return") + "}")());
  assert.deepEqual([...nav.matchAll(/href="#(\w+)"/g)].map((m) => m[1]), known, "links work before any script has run");
  assert.doesNotMatch(css, /html:not\(\.inner\) header:has/, "it isn't hidden while the page loads");
  assert.doesNotMatch(css, /header\.arriving :is\(nav, \.order, #toggle\) \{/, "or during the opening");
  assert.match(reveal, /<img class="stillLogo" src="assets\/seakings-logo\.png"/);
  assert.match(reveal, /stillLogo"\)\.style\.opacity = 1 - at\(0\.6, 0\.645\)/, "it hands over just as the sun arrives");
  assert.doesNotMatch(reveal, /brand\.tabIndex|brand\.style\.pointerEvents/, "the logo works all the time");
});

test("the phone menu closes whenever the page changes", () => {
  assert.match(piece("function navigate() {", "\n}"), /^function navigate\(\) \{\n  drawer\(false\);/, "links, the back button and typed addresses all come through here");
});

test("flavour finder results show their price", () => {
  assert.match(read("finder.js"), /<h3>\$\{m\.name\} \$\{icon\("out"\)\}<\/h3><\/a><strong data-stock="\$\{m\.id\}">\$\{stockLabel\(m\)\}<\/strong>\$\{orderControl\(m\)\}/);
});

test("search forgives small spelling mistakes, but doesn't invent matches", () => {
  const found = (query) => [...run(`menu.filter((m) => menuMatches(m, ${JSON.stringify(query)})).map((m) => m.name)`)];
  for (const [typed, right] of [["browny", "brownie"], ["choclate", "chocolate"], ["strawbery", "strawberry"], ["vanila", "vanilla"], ["mago falooda", "mango falooda"], ["butterscoch", "butterscotch"], ["pistha", "pista"], ["faluda", "falooda"]]) {
    assert.deepEqual(found(typed), found(right), typed);
    assert.ok(found(right).length > 0);
  }
  assert.equal(["pizza", "burger", "biryani", "xyz"].flatMap(found).length, 0);
  assert.equal(found("mango").length, 3, "a word spelled right only finds itself");
});

test("phones get short menu rows, laptops keep the big cards", () => {
  const results = (narrow) => {
    const box = {}, mounted = [];
    const scope = vm.createContext({
      setTimeout() {}, clearTimeout() {},
      $: (s) => (s === "#results" ? box : { textContent: "" }),
      matchMedia: () => ({ matches: narrow, addEventListener() {} }), menuCards: { clear() {}, mount: (x) => mounted.push(x.length) }, menuLens: { show() {} }, watchPhotos() {},
      cardFace: () => "CARD", productImage: (id) => `<img src="assets/products/${id}.webp">`, stockLabel: () => "Shop ₹220", orderControl: () => "+",
    });
    vm.runInContext(read("menu.js") + read("customer.js") + piece("let wholeMenu", "\n}\n") + "\n}; results(0)", scope);
    return { html: box.innerHTML, mounted };
  };
  const phone = results(true), laptop = results(false);
  assert.equal(phone.html.match(/class="menuRow"/g).length, 12);
  assert.match(phone.html, /<a href="#item\/0-9"><img src="assets\/products\/0-9\.webp"><span>Mango Falooda<\/span><\/a><strong data-stock="0-9" data-short>Shop ₹220<\/strong>\+/);
  assert.deepEqual(phone.mounted, [], "the big cards' script is not loaded on phones");
  assert.doesNotMatch(laptop.html, /menuRow/);
  assert.equal(laptop.html.match(/CARD/g).length, 12);
  // A hundred React cards at once made scrolling stutter: none may start until someone reaches for it.
  assert.doesNotMatch(laptop.html, /data-product/);
  assert.equal(laptop.html.match(/data-card="/g).length, 12);
  const cards = piece("const menuCards", "\n})();");
  assert.match(cards, /slot\.matches\(":hover"\) && inTurn\(slot\)/);
  assert.match(cards, /if \(awake\.size > 7\) allAsleep\(\)/);
  assert.doesNotMatch(cards.slice(cards.indexOf("mount(items)")), /MenuMorph/, "showing the menu starts none");
  const css = read("customer.css");
  assert.match(css, /\.catalogue \.menuTools \{\s*position: sticky;/);
  assert.match(css, /-webkit-line-clamp: 2;/);
  assert.doesNotMatch(css, /\.menuRow > strong \{[^}]*white-space: nowrap;/);
  assert.match(read("customer.js"), /<h1>The full menu\.<\/h1>/, "the title stays");
});
