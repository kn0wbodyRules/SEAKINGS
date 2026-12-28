// The flavour finder: every dessert can come up, and none comes back too soon.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const read = (file) => fs.readFileSync("public/" + file, "utf8").replaceAll("\r\n", "\n");
function finder() {
  const page = vm.createContext({ document: { addEventListener() {} }, getReady() {} });
  vm.runInContext(read("menu.js") + read("finder.js"), page);
  return (code) => JSON.parse(vm.runInContext(`JSON.stringify((() => { ${code} })())`, page));
}

test("whatever they choose, tapping on shows all 109 desserts with no repeats", () => {
  const run = finder();
  for (let t = 0; t < 4; t++)
    for (let f = 0; f < 4; f++) {
      const hands = run(`taste = ${t}; format = ${f}; pileFor = ""; const seen = []; for (let i = 0; i < 37; i++) { deal(); seen.push(picks.map((m) => m.id)); } return seen;`);
      assert.ok(hands.every((h) => new Set(h).size === 3), "always three different ones");
      assert.equal(new Set(hands.slice(0, 36).flat()).size, 108, "36 taps, 108 desserts, none twice");
      assert.equal(new Set(hands.flat()).size, 109, `taste ${t}, style ${f}`);
    }
});

test("what they asked for comes first, and the line says when it goes further", () => {
  const run = finder();
  const out = run(`taste = 1; format = 1; const seen = []; for (let i = 0; i < 37; i++) { deal(); seen.push([picksLine(), picks.map((m) => m.name)]); } return seen;`);
  assert.equal(out[0][0], "Berries · Faloodas");
  assert.deepEqual([...out[0][1]].sort(), ["Blackcurrant Falooda", "Raspberry Falooda", "Strawberry Falooda"]);
  assert.match(out[1][0], /^More berries/);
  assert.equal(out[30][0], "More from the full menu");
  const scoops = run(`taste = 0; format = 0; return menu.filter(forThem).map((m) => m.name);`);
  assert.ok(scoops.length >= 3 && !scoops.some((n) => /Family Pack|servings|3 Pack/.test(n)), "a tub isn't a scoop");
});

test("it is really shuffled, every dessert has a taste, and sold-out ones stay away", () => {
  const firsts = new Set(Array.from({ length: 12 }, () => finder()("taste = 3; format = 3; deal(); return picks.map((m) => m.id);").join()));
  assert.ok(firsts.size > 6, "different picks on different visits");
  const run = finder();
  assert.equal(run("return menu.filter((m) => !tastes.some((_, t) => hasTaste(m, t))).length;"), 0);
  const left = run(`menu.forEach((m, i) => (m.status = i < 105 ? "sold_out" : "available")); taste = 0; format = 0; const seen = []; for (let i = 0; i < 6; i++) { deal(); seen.push(picks.map((m) => m.status)); } return seen;`);
  assert.ok(left.every((h) => h.length === 3 && h.every((s) => s === "available")));
  assert.deepEqual(run(`menu.forEach((m) => (m.status = "sold_out")); deal(); return picks;`), [], "it doesn't get stuck when everything is sold out");
});

test("the button sits beside Full menu and keeps its place", () => {
  const js = read("finder.js");
  assert.match(js, /\$\{link\("menu", "Full menu", "under"\)\}\$\{stage === 2 \? temptButton : ""\}<\/div>/);
  assert.match(js, /data-again><svg[\s\S]*?<\/svg>Tempt me again<\/button>/);
  assert.match(js, /if \(again\) \{[\s\S]*?\[data-again\]"\)\.focus\(\{ preventScroll: true \}\)/);
  assert.match(js, /interactive && !again && stage === 2\) countAction/, "more taps aren't counted as more visits");
});
