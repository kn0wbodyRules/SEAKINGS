// The weekly and monthly report, on made-up visits and sales with patterns hidden in them. The menu and prices are real.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { salesDatabase } from "./sales-db.fixture.mjs";
import { addDays, database } from "./reports/db.mjs";
import { periodOf, queriesFor, readFacts, chance, differs } from "./reports/facts.mjs";
import { reportPage } from "./reports/page.mjs";
import { checkWeek, weekSQL } from "./reports/week.mjs";

const week = "2027-01-25", weeks = [-21, -14, -7, 0].map((n) => addDays(week, n));
export function madeUp() {
  const shop = salesDatabase(), { db, one } = shop;
  const id = (name) => one("SELECT id FROM products WHERE name=?", name).id;
  let seed = 7;
  const dice = (from, to) => from + Math.floor(((seed = (seed * 16807) % 2147483647) / 2147483647) * (to - from + 1));
  const count = (event, day, name, via, n) => n > 0 && db.prepare("INSERT INTO dessert_counts VALUES (?,?,?,?,?) ON CONFLICT DO UPDATE SET n=n+excluded.n").run(event, day, id(name), via, n);
  const total = (day, event, n) => db.prepare("INSERT INTO totals VALUES (?,?,?)").run(day, event, n);
  weeks.forEach((w, i) => {
    for (let d = 0; d < 7; d++) {
      const day = addDays(w, d), visits = 52 + (d > 4 ? 30 : 0) + dice(0, 6) + i * 2;
      total(day, "visit", visits);
      total(day, "visit_opened", Math.round(visits * 0.7));
      total(day, "visit_added", Math.round(visits * 0.4));
      total(day, "visit_sent", Math.round(visits * (i === 3 ? 0.26 : 0.25)));
      total(day, "hour_19", 20);
      total(day, "hour_20", 26);
      total(day, "taste_chocolate", 6);
      total(day, "taste_tropical", 3);
      // Thirty ordinary desserts: about 30 of 100 who open one add it.
      const ordinary = shop.all("SELECT name FROM products WHERE category IN ('Falooda','Our Specials','Sundaes') AND name NOT IN ('Kesar Falooda','Mango Falooda','Brownie Monster')").slice(0, 30);
      ordinary.forEach((p, k) => {
        const n = (k + d) % 3 ? 3 : 4;
        count("opened", day, p.name, k % 2 ? "menu" : "swipe", n);
        count("added", day, p.name, k % 2 ? "menu" : "swipe", (k + d) % 10 === 0 ? 2 : 1);
      });
      // Hidden: a pack many look at and nobody adds, a gem few see, one sold out, and a new price.
      if (i === 3) count("opened", day, "Cassata · Family Pack", "menu", 14), count("added", day, "Cassata · Family Pack", "menu", d < 3 ? 1 : 0);
      count("opened", day, "Kesar Falooda", "finder", d % 3 ? 2 : 3);
      count("added", day, "Kesar Falooda", "finder", 2);
      if (i === 3 && d > 1) count("wanted", day, "Brownie Monster", "menu", 8);
      count("opened", day, "Mango Falooda", "menu", 14);
      count("added", day, "Mango Falooda", "menu", i >= 2 ? 7 : 4);
      count("sent", day, "Mango Falooda", "menu", 3);
    }
  });
  db.exec(`INSERT INTO search_misses VALUES ('${week}','jigarthanda',11),('${week}','tender coconut',5);
    INSERT INTO pair_counts VALUES ('${week}','${id("Falooda Fiesta")}','${id("Mango Falooda")}',7);
    INSERT INTO weekly_sales VALUES ('${weeks[2]}','zomato',212,81408,2600,9,4.1,''),('${week}','zomato',241,90375,2750,6,4.2,'Pongal offer');
    INSERT INTO weekly_dish_sales VALUES ('${weeks[2]}','zomato','${id("Kesar Falooda")}',4),('${week}','zomato','${id("Kesar Falooda")}',11),('${week}','zomato','${id("Mango Falooda")}',60);
    INSERT INTO suggestions VALUES ('${weeks[2]}',1,'move_up','${id("Kesar Falooda")}','Put Kesar Falooda first','50 of 67 added it','2027-01-24');
    INSERT INTO shop_days VALUES ('2027-01-26','2027-01-26','festival','Republic Day');
    INSERT INTO changes(at,what,product_id,detail,old,new) VALUES (${Date.parse("2027-01-18T06:00:00Z")},'price','${id("Mango Falooda")}','zomato','219','199')`);
  return shop;
}
const facts = (shop, name = week) => readFacts(periodOf(name), async (queries) => queries.map((q) => shop.all(q)));

test("the report finds what was hidden, and says it in the owner's words", async () => {
  const f = await facts(madeUp()), html = reportPage(f);
  assert.equal(f.enough, true);
  assert.equal(f.now.sentOf100, 26);
  assert.equal(f.old.sentOf100, 25);
  assert.deepEqual(f.looked.map((d) => [d.name, d.opened, d.added]), [["Cassata · Family Pack", 98, 3]], "only the real one");
  assert.deepEqual([f.groups.stars, f.groups.looked], [["Mango Falooda"], ["Cassata · Family Pack"]], "ordinary desserts get no label");
  assert.deepEqual(f.gems.map((d) => d.name), ["Kesar Falooda"]);
  assert.deepEqual(f.soldOut.map((d) => [d.name, d.wanted]), [["Brownie Monster", 40]]);
  assert.deepEqual(f.misses.map((m) => m.words), ["jigarthanda", "tender coconut"]);
  assert.deepEqual(f.pairs[0].names, ["Falooda Fiesta", "Mango Falooda"]);
  assert.equal(f.sales.zomato.average, 375);
  assert.equal(f.salesBefore.zomato.average, 384);
  assert.equal(f.why.zomato.fromOrders + f.why.zomato.fromSize, f.why.zomato.change, "the two reasons add up to the whole");
  assert.deepEqual([f.why.zomato.change, f.why.zomato.fromOrders > 0, f.why.zomato.fromSize < 0], [8967, true, true]);
  assert.equal(f.sales.shop, null);
  assert.match(html, /<td>Counter<\/td><td class="n">not shared<\/td>/, "never 0");
  assert.deepEqual([f.priceChanges[0].old, f.priceChanges[0].new, f.priceChanges[0].before.addedOf100 < 32, f.priceChanges[0].after.addedOf100, f.priceChanges[0].clear], [219, 199, true, 50, true]);
  assert.match(html, /That’s a clear change\. Something else that week could also be the reason\./);
  assert.deepEqual(f.ideas[0].measures.at(-1), { what: "really sold", before: 4, after: 11 });
  assert.match(html, /Taps are not sales/);
  assert.match(html, /Republic Day/);
  assert.doesNotMatch(html, /undefined|NaN|null|because the price|caused/i);
  if (process.env.SAMPLE) fs.writeFileSync(process.env.SAMPLE, html);
});

test("three different ideas at most, each with its number, and none repeated from the last weeks", async () => {
  const shop = madeUp(), f = await facts(shop);
  assert.deepEqual(f.proposals.map((p) => p.kind), ["stock_up", "price", "new_dessert"].sort((a, b) => f.proposals.findIndex((p) => p.kind === a) - f.proposals.findIndex((p) => p.kind === b)));
  assert.ok(f.proposals.every((p) => /\d/.test(p.because)));
  assert.ok(!f.proposals.some((p) => p.id === "0-5" && p.kind === "move_up"), "Kesar Falooda was last week's idea");
  shop.db.exec(`INSERT INTO suggestions VALUES ('${week}',1,'stock_up',(SELECT id FROM products WHERE name='Brownie Monster'),'x','y',NULL)`);
  assert.ok(!(await facts(shop)).proposals.some((p) => p.kind === "stock_up"));
});

test("a quiet week gives numbers but no advice, and an empty one still makes a page", async () => {
  const shop = salesDatabase();
  for (let d = 0; d < 6; d++) shop.db.exec(`INSERT INTO totals VALUES ('${addDays(week, d)}','visit',90)`);
  const f = await facts(shop), html = reportPage(f);
  assert.deepEqual([f.enough, f.proposals.length], [false, 0]);
  assert.match(html, /Too early for advice/);
  const empty = reportPage(await facts(salesDatabase()));
  assert.match(empty, /not shared/);
  assert.doesNotMatch(html + empty, /undefined|NaN/);
});

test("a month is the weeks whose Monday is in it, and months of 4 and 5 weeks compare fairly", async () => {
  assert.deepEqual(periodOf("2027-01").weeks, ["2027-01-04", "2027-01-11", "2027-01-18", "2027-01-25"]);
  assert.deepEqual(periodOf("2027-03").weeks.length, 5);
  assert.deepEqual(periodOf("2027-01").before, ["2026-12-07", "2026-12-14", "2026-12-21", "2026-12-28"]);
  for (const bad of ["2027-01-26", "2027-13", "january", ""]) assert.throws(() => periodOf(bad), undefined, bad);
  const shop = madeUp(), f = await facts(shop, "2027-01"), html = reportPage(f);
  assert.equal(f.sales.zomato.orders, 453);
  assert.equal(f.sales.zomato.weeks, 2);
  assert.match(html, /January 2027/);
  assert.match(html, /2 of 4 weeks shared/);
  assert.doesNotMatch(html, /undefined|NaN/);
});

test("luck is not a pattern", () => {
  assert.ok(chance(3, 4, 0.3, "few") > 0.9, "3 of 4 means nothing yet");
  assert.ok(chance(3, 96, 0.3, "few") < 1e-6);
  assert.ok(Math.abs(chance(0, 10, 0.5, "few") - 1 / 1024) < 1e-9);
  assert.equal(differs(5, 19, 15, 19), false, "too few to say");
  assert.equal(differs(30, 100, 36, 100), false);
  assert.equal(differs(27, 100, 50, 100), true);
});

test("the report can only read", async () => {
  for (const q of Object.values(queriesFor(periodOf(week)))) assert.match(q, /^SELECT/);
  await assert.rejects(database(false).read(["DELETE FROM prices"]), /Not a reading query/);
  await assert.rejects(database(false).read(["SELECT 1; DELETE FROM prices"]), /Not a reading query/);
});

const head = { sales: "week,channel,orders,inr,menu_opens,bad_orders,rating,note\n", dishes: "week,channel,dessert,product_id,sold\n", ideas: "week,slot,kind,dessert,say,because,done_on\n", days: "starts,ends,kind,name\n" };
test("the owner's numbers are checked, matched by exact name, and saved over the same week", () => {
  const { db, all, one } = salesDatabase(), products = all("SELECT id,name,zomato_name FROM products");
  db.exec("INSERT INTO suggestions VALUES ('2027-01-18',1,'move_up','0-5','Put it first','50 of 67',NULL)");
  const files = {
    sales: head.sales + `${week},zomato,241,90375,,6,4.2,"Pongal offer, 3 days"\n${week},shop,,41200,,,,\n`,
    dishes: head.dishes + `${week},zomato,mango falooda,,27\n${week},zomato,Cassata [Family Pack],,3\n${week},zomato,Cassata [Family Pack],,2\n${week},zomato,Mystery Sundae,,4\n`,
    ideas: head.ideas + `${week},1,stock_up,Brownie Monster,Make more for Saturday,40 wanted it,\n2027-01-18,1,,,,,2027-01-24\n`,
    days: head.days + "2027-01-26,2027-01-26,festival,Republic Day\n",
  };
  const checked = checkWeek(week, files, products);
  assert.deepEqual(checked.problems, []);
  assert.deepEqual(checked.unmatched, ["Mystery Sundae (4)"], "listed, never guessed");
  assert.match(checked.warnings.join(), /whatsapp: not shared/);
  db.exec(weekSQL(week, checked));
  db.exec(weekSQL(week, checked));
  assert.deepEqual(all("SELECT channel,orders,inr,menu_opens,note FROM weekly_sales ORDER BY channel").map((r) => Object.values(r)), [["shop", null, 41200, null, ""], ["zomato", 241, 90375, null, "Pongal offer, 3 days"]]);
  assert.deepEqual(all("SELECT product_id,sold FROM weekly_dish_sales ORDER BY 1").map((r) => Object.values(r)), [["0-9", 27], ["3-33", 5]]);
  assert.equal(one("SELECT done_on FROM suggestions WHERE week='2027-01-18'").done_on, "2027-01-24");
  assert.equal(one("SELECT count(*) AS n FROM shop_days").n, 1);
});

test("anything private or odd stops the save", () => {
  const products = salesDatabase().all("SELECT id,name,zomato_name FROM products"), line = (row) => ({ sales: head.sales + row });
  for (const [why, row] of [["a phone number", `${week},zomato,5,900,,,,call 98765 43210`], ["a UPI address", `${week},zomato,5,900,,,,shop@upi`], ["a bank code", `${week},zomato,5,900,,,,HDFC0001234`], ["a customer", `${week},zomato,5,900,,,,customer Ravi was angry`],
    ["another week", "2027-01-18,zomato,5,900,,,,"], ["a wrong channel", `${week},swiggy,5,900,,,,`], ["nothing shared", `${week},shop,,,,,,`], ["a decimal", `${week},zomato,5,900.50,,,,`], ["a rating of 6", `${week},zomato,5,900,,,6,`], ["the same channel twice", `${week},shop,1,5,,,,\n${week},shop,1,5,,,,`]])
    assert.ok(checkWeek(week, line(row), products).problems.length, why);
  assert.throws(() => checkWeek("2027-01-26", line(""), products), /not a Monday/);
  assert.throws(() => checkWeek(week, { sales: "week,channel,customer\n" }, products), /first line/);
  assert.match(checkWeek(week, line(`${week},shop,0,0,,,,`), products).warnings.join(), /really zero, or not shared/);
  assert.match(fs.readFileSync(".gitignore", "utf8"), /^owner-numbers\/\r?$/m);
});
