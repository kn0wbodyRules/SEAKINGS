// Features that help people decide. Budget, nuts and sold out are strict, however the cards are shuffled.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { salesDatabase } from "./sales-db.fixture.mjs";

const read = (file) => fs.readFileSync("public/" + file, "utf8").replaceAll("\r\n", "\n");
const { all } = salesDatabase();
const rows = all("SELECT product_id AS id,channel,size,inr FROM prices");
// The real menu with today's real prices.
function open(mode = "delivery") {
  const page = vm.createContext({
    navigator: {}, console, format: undefined,
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    document: { hidden: false, addEventListener() {}, querySelectorAll: () => [], querySelector: () => null, dispatchEvent() {} },
    addEventListener() {}, setInterval() {}, countAction() {}, countDessert() {}, countSent() {}, viaOf() {}, getReady() {}, location: { hash: "" },
  });
  delete page.format;
  for (const file of ["shared.js", "menu.js", "words.js", "customer.js", "live.js", "order.js", "pairs.js", "finder.js", "plan.js"]) vm.runInContext(read(file), page);
  page.rows = rows;
  const run = (code) => vm.runInContext(code, page);
  run(`pricesChecked = true; siteMode = () => "${mode}"; for (const m of menu) { m.status = "unknown"; m.prices = rows.filter((r) => r.id === m.id).map((r) => ({ ...r, checked: new Date(Date.now() + 19800000).toISOString().slice(0, 10) })); }`);
  return (code) => { const out = run(`JSON.stringify((() => { ${code} })())`); return out && JSON.parse(out); };
}
const dice = (seed) => `(() => { let s = ${seed}; return () => (s = (s * 16807) % 2147483647) / 2147483647; })()`;
const nuts = /nut|badam|pista|almond|cashew|rocky road|butterscotch|crunch|cassata/i;

test("budget maker: 3 different combos, never over the budget, never sold out, never the nuts they avoid", () => {
  const run = open();
  run('menu.find((m) => m.name === "Mango Falooda").status = "sold_out"');
  for (let seed = 1; seed <= 60; seed++) {
    const budget = [130, 300, 300, 500, 900][seed % 5], people = [1, 2, 3, 4, 6][seed % 5], noNuts = seed % 2 === 0;
    const { combos, least } = run(`const r = budgetCombos(${budget}, ${people}, { noNuts: ${noNuts} }, ${dice(seed)}); return { least: r.least, combos: r.combos.map((c) => ({ total: c.total, items: c.items.map((x) => ({ name: x.m.name, inr: x.inr, qty: x.qty })) })) }`);
    assert.ok(least <= budget);
    assert.equal(combos.length, 3, `₹${budget} for ${people}`);
    assert.equal(new Set(combos.map((c) => c.items.map((x) => x.name).sort().join())).size, 3);
    for (const c of combos) {
      assert.ok(c.total <= budget && c.total === c.items.reduce((n, x) => n + x.inr * x.qty, 0), `₹${c.total} of ₹${budget}`);
      assert.equal(c.items.reduce((n, x) => n + x.qty, 0), people, "one each");
      assert.ok(c.items.every((x) => x.name !== "Mango Falooda" && !/Family Pack|servings/.test(x.name)));
      if (noNuts) assert.ok(c.items.every((x) => !nuts.test(x.name)), JSON.stringify(c.items));
    }
  }
  const tight = run("return budgetCombos(50, 4)");
  assert.deepEqual([tight.combos.length, tight.least > 50], [0, true], "it says what the least is, instead of going over");
});

test("budget maker uses most of the money, not the four cheapest things", () => {
  const run = open();
  const spent = run(`const r = []; for (let s = 1; s <= 20; s++) r.push(...budgetCombos(300, 2, {}, (() => { let x = s; return () => (x = (x * 16807) % 2147483647) / 2147483647; })()).combos.map((c) => c.total)); return r`);
  assert.ok(spent.reduce((a, b) => a + b, 0) / spent.length > 210, spent.join());
});

test("party planner: enough for everyone, inside the budget, with only the servings we know", () => {
  const run = open();
  for (const [people, budget] of [[4, 400], [10, 1000], [20, 2000], [35, 4000], [60, 8000], [200, 20000]])
    for (let seed = 1; seed <= 12; seed++) {
      const plan = run(`const r = partyList(${people}, ${budget}, { noNuts: ${seed % 3 === 0} }, ${dice(seed * 31)}); return { total: r.total, items: r.items.map((x) => ({ name: x.m.name, size: x.size, qty: x.qty, inr: x.inr, serves: x.serves })) }`);
      assert.ok(plan.items.length, `${people} for ₹${budget}`);
      assert.ok(plan.total <= budget);
      assert.ok(plan.items.reduce((n, x) => n + x.serves * x.qty, 0) >= people, "nobody goes without");
      assert.ok(plan.items.every((x) => x.qty <= 20));
      if (seed % 3 === 0) assert.ok(plan.items.every((x) => !nuts.test(x.name)));
      assert.ok(plan.items.filter((x) => /Family Pack/.test(x.name)).every((x) => x.size === "Serves 4" && x.serves === 4));
    }
  assert.deepEqual(run("return partyList(50, 300).items"), []);
  assert.equal(open("pickup")('return choices().some((x) => /Family Pack/.test(x.m.name))'), false, "nobody has said how many 500 ml serves");
});

test("leaving out nuts never says anything is safe", () => {
  const js = read("plan.js");
  assert.match(js, /any dessert can contain traces\. If someone has an allergy, ask the shop before you order\./);
  assert.doesNotMatch(js.replace(/^\s*\/\/.*$/gm, ""), /nut[- ]free|allergy[- ]safe|is safe/i);
});

test("the finder's reason is always true, and its budget is strict", () => {
  const run = open();
  for (let taste = 0; taste < 4; taste++) for (let format = 0; format < 4; format++) for (const most of [0, 150, 200]) {
    const found = run(`taste = ${taste}; format = ${format}; most = ${most}; return canPick().map((m) => [m.name, m.c.name, lowest(m), reason(m)])`);
    for (const [name, kind, price, why] of found) {
      if (most) assert.ok(price <= most, name);
      const [, said, under] = why.match(/^(.+) and under ₹(\d+)$/);
      assert.ok(price < Number(under) && Number(under) - price <= 50, why);
      if (said === "Chocolate") assert.match(name + kind, /choc|brownie|cookies|oreo|rocky|nut corner|cloud 9|colour plus|peach cardinal|falooda fiesta|nutties|galaxy/i, name);
    }
  }
});

test("search knows Tamil, Tanglish and short forms, and always has something to show", () => {
  const run = open();
  const found = (q) => run(`return menu.filter((m) => menuMatches(m, ${JSON.stringify(q)})).map((m) => m.name)`);
  for (const q of ["maanga falooda", "மாம்பழம் falooda", "mampazham faluda"]) assert.deepEqual(found(q), ["Mango Falooda"], q);
  assert.ok(found("bscotch").every((n) => /Butterscotch/.test(n)) && found("bscotch").length > 3);
  assert.ok(found("choco").includes("Choco Crispies"), "a word on the menu still means itself");
  assert.equal(found("jigarthanda").length, 0, "nothing is made up");
  assert.equal(run('return closestDesserts("jigarthanda").length'), 3);
  assert.match(run('return closestDesserts("mangofalooda")[0].name'), /Mango/);
  run('menu.find((m) => m.name === "Mango").status = "sold_out"');
  assert.ok(!run('return closestDesserts("mang").map((m) => m.name)').includes("Mango"));
  const list = vm.runInNewContext(read("words.js") + ";JSON.stringify(menuWordsFor)", { menu: [] });
  const typed = Object.values(JSON.parse(list)).flatMap((x) => x.split(" "));
  assert.equal(new Set(typed).size, typed.length, "one meaning for each word");
});

test("Popular this week stays hidden without enough real taps, and never claims sales", () => {
  assert.match(read("customer.js"), /id="popular" data-via="popular" hidden/);
  assert.match(read("customer.js"), /box\.hidden = items\.length < 3;/);
  for (const f of ["customer.js", "app.js", "index.html", "plan.js"]) assert.doesNotMatch(read(f).replace(/^\s*\/\/.*$/gm, ""), /best.?sell|only \d+ left|hurry/i, f);
});

test("every dessert and photo named in the pages is really there", () => {
  const names = open()("return menu.map((m) => m.id)");
  for (const [, id] of read("media.js").matchAll(/item: "([^"]+)"/g)) assert.ok(names.includes(id), id);
  for (const [, file] of read("media.js").replace(/^\s*\/\/.*$/gm, "").matchAll(/(?:photo|cover|video): "([^"]+)"/g)) assert.ok(fs.existsSync("public/" + file), file);
  assert.match(read("media.js"), /AI-generated illustrations/);
});
