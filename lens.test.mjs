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

test("the name sits in the middle, with the photos kept to their own space above it", () => {
  for (const [w, room] of [[360, 230], [768, 560], [1280, 300], [1440, 470], [1920, 520]]) {
    const [cw, ch] = run(`lensCard(${w}, ${room})`);
    assert.ok(ch * 1.42 <= room + 2, w + " wide: a bent card still fits its space");
    assert.ok(cw > 90);
  }
  const css = read("lens.css"), shell = vm.runInContext('lensShell("x", 12)', page);
  assert.match(css, /\.lensCopy \{[^}]*text-align: center;/);
  assert.match(css, /\.lensBuy \{[^}]*justify-content: center;/);
  assert.ok(shell.indexOf("lensRoom") < shell.indexOf("lensCopy"), "photos first, then the words");
});

test("both edges are glowing waves that repeat without a jump", () => {
  const shell = vm.runInContext('lensShell("x", 12)', page);
  for (const side of ["top", "bottom"]) assert.match(shell, new RegExp(`class="lensEdge ${side}"`));
  assert.equal(shell.match(/class="glow"/g).length, 44, "a soft glow on each edge");
  const steps = [...shell.matchAll(/stroke-opacity="([\d.]+)"/g)].map((m) => Number(m[1]));
  assert.ok(Math.max(...steps) < 0.1, "no layer is strong enough to show as a stripe");
  assert.doesNotMatch(read("lens.css"), /filter: (?!none)|mix-blend-mode/, "iPhones and iPads don't blur inside a drawing, and it is slow");
  const heights = run("lensWave(2, 20)").slice(1).split("L").map((p) => Number(p.split(" ")[1]));
  const half = (heights.length - 1) / 2;
  for (let i = 0; i <= half; i++) assert.equal(heights[i], heights[i + half]);
  assert.ok(Math.max(...heights) - Math.min(...heights) > 25, "a real curve");
  const css = read("lens.css");
  assert.match(css, /\.lensEdge \.land \{\s*fill: var\(--cream\);/, "it joins the page's own colour");
  assert.match(css, /\.lensEdge \.glow \{[^}]*stroke: var\(--orange\)/);
  assert.match(css.slice(css.indexOf("prefers-reduced-motion")), /\.lensEdge svg,[^{]*\{\s*animation: none;/);
});

test("the cards are glass: bent and split at the rim, lit by a moving light, over the untouched photo", () => {
  const glass = vm.runInContext("lensFragment", page), js = read("lens.js");
  assert.match(glass, /bent=vPx-n\*steep/, "the rim bends the photo");
  assert.match(glass, /p1=u-vec2\([^)]*vX/, "the light slides as the card moves");
  const [, reach, pull] = glass.match(/w=uSize\.x\*(\.\d+)[\s\S]*steep\*w\*(\.\d+);/);
  assert.ok(Number(reach) < 0.12 && 2 * Number(pull) < 1, "never so strongly that the photo folds over or its toppings stretch");
  for (const name of new Set([...(glass + vm.runInContext("lensVertex", page)).matchAll(/\bu(?!v)[A-Z]\w+/g)].map((m) => m[0])))
    if (name !== "uTex") assert.ok(js.includes(`set("${name}"`), name + " gets a value");
  assert.match(js, /photo\(img\)/, "the photo files are only read");
});

test("a slow phone gets a softer picture, not a jerky one, and photos that failed come back", () => {
  const js = read("lens.js"), app = read("app.js");
  const keepUp = js.slice(js.indexOf("  function keepUp("), js.indexOf("  function tick("));
  const phone = vm.createContext({ sharp: 2, late: 0, resized: 0, sizeCanvas() { phone.resized++; } });
  vm.runInContext(keepUp, phone);
  const frames = (gap, n) => vm.runInContext(`for (let i = 0; i < ${n}; i++) keepUp(${gap})`, phone);
  frames(8, 300);
  frames(30, 4);
  assert.equal(phone.sharp, 2, "a short hiccup changes nothing");
  frames(8, 20);
  frames(40, 60);
  assert.equal(phone.sharp, 1, "it stops at normal sharpness");
  assert.match(js, /photos\.delete\(index\) && setTimeout\(kick, 1500\)/);
  assert.match(app, /img\.dataset\.again = "1";/);
  assert.match(read("motion.js"), /#flavour-quiz, #lens"/, "the headline effect leaves the card section alone");
  for (const font of ["fraunces", "dm-sans"]) assert.match(read("index.html"), new RegExp(`rel="preload"\\s+href="assets/${font}\\.woff2"`));
});

test("a wave dial shows how far along you are, and there are no arrow buttons", () => {
  const shell = vm.runInContext('lensShell("x", 12)', page), js = read("lens.js");
  assert.doesNotMatch(shell, /<button/);
  assert.match(shell, /class="lensDial" role="slider" tabindex="0" aria-label="[^"]+" aria-valuemin="1" aria-valuemax="12"/, "keyboards and screen readers can use it");
  assert.deepEqual(run("[0, 5.5, 11, 11.5, 12, -1].map((p) => lensAlong(p, 12))"), [0, 0.5, 1, 0.5, 0, 1], "it glides back between the last card and the first");
  assert.equal(run("lensAlong(3, 1)"), 0);
  for (const type of ["pointerdown", "pointermove", "wheel"]) assert.ok(js.includes(`root.addEventListener("${type}"`), type + " works anywhere in the section");
  assert.match(read("lens.css"), /#lens \{[^}]*touch-action: pan-y;/, "up and down still scrolls the page on a phone");
});

test("each card shows the dessert's name, live price and + button", () => {
  const html = vm.runInContext('lensCopy(menu.find((m) => m.name === "Cassata · Family Pack"))', page);
  const id = run('menu.find((m) => m.name === "Cassata · Family Pack").id');
  assert.ok(html.includes(`<a href="#item/${id}" aria-label="Cassata · Family Pack"`), "screen readers get the whole name, not letters");
  assert.match(html, /<span class="lensLine" aria-hidden="true">/);
  assert.ok(html.includes("Ice Creams · Family Pack</span>"));
  assert.ok(html.includes(`<strong data-stock="${id}">`), "live.js keeps the price up to date");
  assert.ok(html.includes(`data-order="${id}"`));
});

test("it is on the full menu and every category, and steps aside for a search", () => {
  const app = read("app.js");
  assert.match(read("customer.js"), /<section id="lens"[^>]*hidden><\/section>/);
  const shown = (category, query, hash) => {
    const seen = [], from = app.indexOf("let wholeMenu");
    const scope = vm.createContext({
      $: () => ({}), location: { hash }, matchMedia: () => ({ matches: true, addEventListener() {} }), watchPhotos() {}, setTimeout() {}, clearTimeout() {},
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
