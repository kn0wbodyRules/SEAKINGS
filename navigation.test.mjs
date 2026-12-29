// Changing pages: the Home headline animation, and the orange wave that must always clear.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const read = (file) => fs.readFileSync("public/" + file, "utf8").replaceAll("\r\n", "\n");
const piece = (file, from, to) => {
  const code = read(file), at = code.indexOf(from);
  assert.ok(at >= 0, from);
  return code.slice(at, code.indexOf(to, at) + to.length);
};

test("the Home headline animation ignores the arrow drawn inside its button", () => {
  const el = (inside = {}) => ({ style: {}, setAttribute() {}, querySelector: (s) => inside[s] ?? null });
  const headline = el({ text: el(), path: el() }), arrow = el({ path: el() });
  const parts = { ".k": el(), p: el(), ".btn": el() };
  const copy = { style: {}, querySelector: (s) => parts[s], querySelectorAll: (s) => (s === "svg" ? [headline, arrow] : [headline]) };
  const page = vm.createContext({ hero: { querySelector: () => copy } });
  vm.runInContext(
    piece("reveal.js", "const stages =", ";\n") + piece("reveal.js", "const ease =", ";\n") + piece("reveal.js", "function revealCopy(", "\n}"),
    page,
  );
  vm.runInContext("revealCopy(hero, 1)", page);
  assert.equal(headline.querySelector("text").style.opacity, 1);
});

test("the orange wave clears even if drawing the new page fails", async () => {
  const played = [], logged = [];
  const run = { currentTime: 400, pause() {}, play: () => played.push(true) };
  const page = vm.createContext({
    $: () => ({ animate: () => run }),
    getReady() {},
    firstPhotos: () => [],
    location: { hash: "#home" },
    pageReady: () => Promise.resolve(),
    requestAnimationFrame: (f) => f(),
    console: { error: (e) => logged.push(e) },
    setTimeout: (f) => f(),
  });
  vm.runInContext("let wave, waveTimer;\n" + piece("app.js", "function playWave(", "\n}"), page);
  assert.doesNotThrow(() => vm.runInContext('playWave(() => { throw Error("broken page"); })', page));
  await new Promise((done) => setImmediate(done));
  assert.equal(played.length, 1, "the wave rolls away");
  assert.equal(logged.length, 1, "and the failure is not hidden");
});

test("the browser does the scrolling, with nothing holding it back", () => {
  assert.doesNotMatch(read("index.html") + read("motion.js").replace(/\/\/.*/g, "") + read("motion.css"), /lenis/i);
  assert.doesNotMatch(read("motion.js"), /scrub: 0/, "the dessert strip moves with the scroll, not after it");
  for (const file of ["app.js", "motion.js", "reveal.js", "customer.js", "order.js"])
    assert.doesNotMatch(read(file), /addEventListener\("(wheel|touchmove)"/, file);
});

test("a weak graphics chip gets a lighter sea instead of a slow page", () => {
  const code = piece("ocean.js", "  let quality = 1,", "\n  }\n");
  const page = vm.createContext({});
  const run = (js) => vm.runInContext(js, page);
  run(code + "; let now = 1; const frames = (gap, n) => { for (let i = 0; i < n; i++) keepUp((now += gap)); }");
  run("frames(16, 500); frames(60, 5); frames(16, 50)");
  assert.equal(run("quality"), 1, "a short hiccup changes nothing");
  run("frames(40, 200)");
  assert.equal(run("quality"), 0.5);
  assert.equal(run("halfRate"), true);
});

test("the menu shows its first group at once and the rest right after, with nothing missing", () => {
  const timers = [], box = { innerHTML: "", isConnected: true, insertAdjacentHTML: (_, html) => (box.innerHTML += html) };
  const page = vm.createContext({
    $: (s) => (s === "#results" ? box : {}),
    location: { hash: "#menu" },
    matchMedia: () => ({ matches: true, addEventListener() {} }),
    menuCards: { clear() {}, mount() {} },
    menuLens: { show() {} },
    watchPhotos() {},
    missed: "",
    countMiss(words) { page.missed = words; },
    stockLabel: () => "",
    orderControl: () => "",
    productImage: () => "",
    setTimeout: (run) => timers.push(run),
    clearTimeout: () => (timers.length = 0),
  });
  vm.runInContext(read("menu.js") + read("words.js") + read("customer.js") + piece("app.js", "let wholeMenu", "\n}\n"), page);
  const run = (code) => vm.runInContext(code, page), rows = () => (box.innerHTML.match(/class="menuRow"/g) ?? []).length;
  run("results(-1)");
  assert.equal(rows(), 12);
  while (timers.length) timers.shift()();
  assert.equal(rows(), 109);
  run("results(-1)");
  timers.shift()();
  run('results(-1, "mango")');
  while (timers.length) timers.shift()();
  assert.equal(rows(), 3, "a search never gets leftovers from the full menu");
  run("wholeMenu = true; results(-1)");
  assert.equal(rows(), 109, "coming back from a dessert needs its place on the page");
  run('wholeMenu = false; results(-1, "zzzz")');
  assert.match(box.innerHTML, /No matches for that\. These are the closest:/);
  assert.equal(rows(), 3, "never an empty page");
  assert.equal(run("missed"), "zzzz", "a search that finds nothing is counted, so the owner hears about it");
});
