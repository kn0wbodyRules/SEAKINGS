// npm run week -- 2027-01-25          checks the files in owner-numbers/, shows them, and asks before saving to the local copy
// npm run week -- 2027-01-25 --live   the same, for the live database
import fs from "node:fs";
import readline from "node:readline/promises";
import { database, isMonday } from "./db.mjs";
import { checkWeek, weekSQL } from "./week.mjs";

const [week] = process.argv.slice(2).filter((a) => !a.startsWith("--")), live = process.argv.includes("--live");
if (!isMonday(week ?? "")) {
  console.error("Which week? Use its Monday, like: npm run week -- 2027-01-25");
  process.exit(1);
}
const folder = "owner-numbers/", files = {};
for (const kind of ["sales", "dishes", "ideas", "days"]) if (fs.existsSync(`${folder}${week}-${kind}.csv`)) files[kind] = fs.readFileSync(`${folder}${week}-${kind}.csv`, "utf8");
if (!Object.keys(files).length) {
  console.error(`Nothing to save: there is no ${folder}${week}-sales.csv`);
  process.exit(1);
}
const db = database(live);
const [products, oldSales, oldDishes] = await db.read([
  "SELECT id,name,zomato_name FROM products",
  `SELECT channel,orders,inr FROM weekly_sales WHERE week='${week}'`,
  `SELECT count(*) AS n, sum(sold) AS sold FROM weekly_dish_sales WHERE week='${week}'`,
]);
let checked;
try {
  checked = checkWeek(week, files, products);
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
if (checked.problems.length) {
  console.error("Please fix these first. Nothing was saved.\n- " + checked.problems.join("\n- "));
  process.exit(1);
}
const money = (n) => (n === null ? "not shared" : "₹" + n.toLocaleString("en-IN")), some = (n) => (n === null ? "not shared" : n);
console.log(`\nWeek of ${week}, for the ${live ? "LIVE" : "local"} database\n`);
if (checked.sales) {
  if (oldSales.length) console.log("Already saved, and will be replaced:\n" + oldSales.map((r) => `  ${r.channel}: ${some(r.orders)} orders, ${money(r.inr)}`).join("\n") + "\nNew:");
  for (const [, channel, orders, inr] of checked.sales) console.log(`  ${channel}: ${some(orders)} orders, ${money(inr)}`);
  const inr = checked.sales.map((r) => r[3]).filter((n) => n !== null);
  console.log("  Total shared: " + money(inr.reduce((a, b) => a + b, 0)));
}
if (checked.dishes) {
  if (oldDishes[0].n) console.log(`Dessert sales already saved, and will be replaced: ${oldDishes[0].n} desserts, ${oldDishes[0].sold} sold`);
  console.log(`  Dessert sales: ${checked.dishes.length} desserts, ${checked.dishes.reduce((n, r) => n + r[3], 0)} sold`);
  if (checked.unmatched.length) console.log("  NOT on our menu, so NOT saved:\n    " + checked.unmatched.join("\n    "));
}
for (const x of checked.ideas ?? []) console.log(`  Idea ${x[1]}: ${x[4]} (${x[5]})`);
for (const x of checked.done ?? []) console.log(`  Last week’s idea ${x[1]} was done on ${x[2]}`);
for (const x of checked.days ?? []) console.log(`  ${x[0]} to ${x[1]}: ${x[3]}`);
for (const w of checked.warnings) console.log("  Note: " + w);
const ask = readline.createInterface({ input: process.stdin, output: process.stdout });
const yes = (await ask.question(`\nSave this to the ${live ? "LIVE" : "local"} database? Type yes: `)).trim().toLowerCase();
ask.close();
if (yes !== "yes") console.log("Nothing was saved.");
else {
  await db.write(weekSQL(week, checked));
  console.log(`Saved. Next: npm run report -- ${week}${live ? " --live" : ""}`);
}
