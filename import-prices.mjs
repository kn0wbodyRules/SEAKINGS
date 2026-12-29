import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const source = "https://www.zomato.com/trichy/seakings-ice-creams-kattur/order";
const products = vm.runInNewContext(
  fs.readFileSync("public/menu.js", "utf8") + ";menu",
);
const normal = (name) =>
  name
    .toLowerCase()
    .replace(" [1pc]", "")
    .replace(/[^a-z0-9]/g, "");
const [header, ...lines] = fs
  .readFileSync(process.argv[2], "utf8")
  .trim()
  .split(/\r?\n/);
assert.equal(
  header.replaceAll('"', ""),
  "product_id,zomato_item_id,zomato_item_name,zomato_category,zomato_listed_price_inr,has_options,budget_eligible,observed_date_ist,source_url",
);
const ids = new Set(),
  dishes = new Set();
const values = lines.map((line) => {
  assert.match(line, /^"[^"]*"(,"[^"]*"){8}$/);
  const [id, dish, name, , price, options, eligible, date, url] = line
    .slice(1, -1)
    .split('","');
  const product = products.find((p) => p.id === id);
  assert.equal(normal(product.name), normal(name));
  assert.match(dish, /^ctl_\d+$/);
  assert.match(price, /^[1-9]\d{0,4}$/);
  assert.ok(
    ["true", "false"].includes(options) &&
      eligible === String(options === "false"),
  );
  assert.equal(url, source);
  assert.equal(new Date(date).toISOString().slice(0, 10), date);
  assert.ok(date <= new Date(Date.now() + 19800000).toISOString().slice(0, 10));
  ids.add(id);
  dishes.add(dish);
  const size = product.name.endsWith(" · Family Pack") ? "Serves 4" : ""; // the size the one listed price is for
  return `('${id}','zomato','${size}',${price},'${date}','${source}')`;
});
assert.equal(ids.size, products.length);
assert.equal(dishes.size, products.length);
assert.equal(lines.length, products.length);
fs.mkdirSync(".wrangler", { recursive: true });
fs.writeFileSync(
  ".wrangler/prices.sql",
  "INSERT INTO prices(product_id,channel,size,inr,checked_on,source) VALUES\n" +
    values.join(",\n") +
    "\nON CONFLICT(product_id,channel,size) DO UPDATE SET inr=excluded.inr,checked_on=excluded.checked_on,source=excluded.source WHERE excluded.checked_on>=prices.checked_on;\n" +
    "UPDATE products SET updated=(SELECT max(updated)+1 FROM products) WHERE id='0-0';\n",
);
console.log("Validated", ids.size, "catalogue IDs and names.");
