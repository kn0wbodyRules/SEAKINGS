// The flavour finder: only what they asked for, all of it, shuffled.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const read = (file) => fs.readFileSync("public/" + file, "utf8").replaceAll("\r\n", "\n");
function finder() {
  const page = vm.createContext({ document: { addEventListener() {} }, getReady() {} });
  vm.runInContext(read("shared.js") + read("menu.js") + read("finder.js"), page);
  return (code) => JSON.parse(vm.runInContext(`JSON.stringify((() => { ${code} })())`, page));
}
const run = finder();
const inside = (t, f) => run(`taste = ${t}; format = ${f}; return canPick().map((m) => m.name);`);
const Chocolate = 0, Berries = 1, Tropical = 2, Classics = 3;
const Scoops = 0, Faloodas = 1, Shakes = 2, Mix = 3;

test("in all 16 combinations every tap stays inside the choice and shows all of it before repeating", () => {
  for (let t = 0; t < 4; t++)
    for (let f = 0; f < 4; f++) {
      const all = inside(t, f), rounds = Math.ceil(all.length / 3);
      assert.ok(all.length > 0, `taste ${t}, style ${f} has something`);
      const hands = run(`taste = ${t}; format = ${f}; pileFor = ""; const seen = []; for (let i = 0; i < ${rounds * 6}; i++) { deal(); seen.push(picks.map((m) => m.name)); } return seen;`);
      for (const hand of hands) {
        assert.equal(new Set(hand).size, Math.min(3, all.length));
        assert.ok(hand.every((name) => all.includes(name)), hand.join() + " must fit the choice");
      }
      const first = hands.slice(0, Math.floor(all.length / 3)).flat();
      assert.equal(new Set(first).size, first.length, "no repeats the first time round");
      assert.deepEqual(new Set(hands.slice(0, rounds).flat()), new Set(all), "and none left out");
      if (all.length > 3) for (let i = 1; i < hands.length; i++) assert.notDeepEqual([...hands[i]].sort(), [...hands[i - 1]].sort(), "a tap always changes something");
      if (all.length >= 6) for (let i = 1; i < hands.length; i++) assert.ok(!hands[i].some((n) => hands[i - 1].includes(n)), "three new ones");
    }
});

test("each style only holds its own kind, and together the tastes cover the whole menu", () => {
  for (let t = 0; t < 4; t++) {
    assert.ok(inside(t, Faloodas).every((n) => /Falooda/.test(n)));
    assert.ok(inside(t, Shakes).every((n) => /Milkshake|Cold Coffee/.test(n)));
    const scoops = run(`taste = ${t}; format = 0; return canPick().map((m) => [m.c.name, m.name]);`);
    assert.ok(scoops.every(([kind, name]) => kind === "Ice Creams" && !/Family Pack|3 Pack|servings/.test(name)), "a tub isn't a scoop");
    for (const f of [Scoops, Faloodas, Shakes]) assert.ok(inside(t, f).every((n) => inside(t, Mix).includes(n)));
  }
  assert.equal(new Set([0, 1, 2, 3].flatMap((t) => run(`taste = ${t}; format = 3; return canPick().map((m) => m.id);`))).size, 109);
});

test("tastes match the name, or the real scoops inside when the name doesn't say", () => {
  assert.deepEqual(inside(Chocolate, Scoops).sort(), ["Choco Crispies", "Chocolate", "Chocolate Chips", "Chocolate · No sugar added", "Cookies n Cream", "Rocky Road"]);
  assert.deepEqual(inside(Berries, Faloodas).sort(), ["Blackcurrant Falooda", "Raspberry Falooda", "Strawberry Falooda"]);
  for (const [name, tastes] of [["Cloud 9", [Chocolate, Berries]], ["Golden Galaxy", [Chocolate, Classics]], ["Big Ben", [Classics]], ["Lychee Wonder", [Tropical]]])
    for (let t = 0; t < 4; t++) assert.equal(inside(t, Mix).includes(name), tastes.includes(t), name + " in taste " + t);
  assert.ok(!inside(Berries, Mix).some((n) => /mango|pista|coffee/i.test(n)));
});

test("it is really shuffled, and sold-out desserts stay away", () => {
  const firsts = new Set(Array.from({ length: 12 }, () => finder()("taste = 3; format = 3; deal(); return picks.map((m) => m.id);").join()));
  assert.ok(firsts.size > 6, "different picks on different visits");
  const shop = finder();
  const left = shop(`taste = 0; format = 0; deal(); menu.find((m) => m.name === "Chocolate").status = "sold_out"; const seen = []; for (let i = 0; i < 9; i++) { deal(); seen.push(...picks.map((m) => m.name)); } return seen;`);
  assert.ok(!left.includes("Chocolate") && left.length === 27);
  assert.deepEqual(shop(`menu.forEach((m) => (m.status = "sold_out")); deal(); return picks;`), [], "it doesn't get stuck when everything is sold out");
});

test("Tempt me again sits beside Full menu, and tiny choices offer more of that taste instead", () => {
  const js = read("finder.js");
  assert.match(js, /\$\{link\("menu", "Full menu", "under"\)\}\$\{stage !== 2 \? "" : !few \? temptButton/);
  assert.match(js, /data-again>\$\{swirl\}Tempt me again<\/button>/);
  assert.match(js, /data-more>\$\{swirl\}More \$\{tastes\[taste\]\[0\]\.toLowerCase\(\)\}/);
  assert.match(js, /hasAttribute\("data-more"\)\) format = 3;/);
  assert.match(js, /interactive && !again && stage === 2\) \{\s*countAction\("finder"\);/, "more taps aren't counted as more visits");
});
