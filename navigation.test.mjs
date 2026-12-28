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
