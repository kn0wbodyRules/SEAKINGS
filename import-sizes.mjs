// Checks the filled-in sizes CSV and writes .wrangler/sizes.sql. It never touches a database itself.
// Rows with no price yet are skipped and listed, so nothing is guessed.
import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const file = process.argv[2] || "seakings-kattur-zomato-sizes.csv";
const source = "https://www.zomato.com/trichy/seakings-ice-creams-kattur/order";
const products = new Map(vm.runInNewContext(fs.readFileSync("public/menu.js", "utf8") + ";menu").map((m) => [m.id, m.name]));
const [head, ...lines] = fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "").trim().split(/\r?\n/);
assert.equal(head.replaceAll('"', ""), "product_id,dessert,size,zomato_price_inr,checked_date_ist");
const today = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
const seen = new Set(), values = [], waiting = new Set(), filled = new Set();
for (const line of lines) {
  const [id, dessert, size, price, date] = line.split(",").map((x) => x.trim().replace(/^"|"$/g, ""));
  assert.equal(products.get(id), dessert, line);
  if (!price) {
    waiting.add(dessert);
    continue;
  }
  assert.match(size, /^[\p{L}\p{N}][\p{L}\p{N} .()+/&-]{0,39}$/u, "the size is missing or has odd characters: " + line);
  if (dessert.endsWith(" · Family Pack")) assert.ok(["Serves 4", "Serves 8"].includes(size), "Zomato calls the packs Serves 4 and Serves 8: " + line);
  assert.match(price, /^[1-9]\d{0,4}$/, line);
  assert.match(date, /^\d{4}-\d{2}-\d{2}$/, "write the day you checked it: " + line);
  assert.equal(new Date(date).toISOString().slice(0, 10), date, line);
  assert.ok(date <= today, "that day hasn't come yet: " + line);
  assert.ok(!seen.has(id + size), "twice: " + line);
  seen.add(id + size);
  filled.add(dessert);
  values.push(`('${id}','zomato','${size}',${price},'${date}','${source}')`);
}
console.log(values.length + " size prices for " + filled.size + " desserts are ready.");
if (waiting.size) console.log("Still without some prices: " + [...waiting].join("; "));
if (values.length) {
  fs.mkdirSync(".wrangler", { recursive: true });
  fs.writeFileSync(
    ".wrangler/sizes.sql",
    "INSERT INTO prices(product_id,channel,size,inr,checked_on,source) VALUES\n" +
      values.join(",\n") +
      "\nON CONFLICT(product_id,channel,size) DO UPDATE SET inr=excluded.inr,checked_on=excluded.checked_on,source=excluded.source WHERE excluded.checked_on>=prices.checked_on;\nUPDATE products SET updated=(SELECT max(updated)+1 FROM products) WHERE id='0-0';\n",
  );
}
