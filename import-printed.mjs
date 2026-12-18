import fs from "node:fs";
import assert from "node:assert/strict";
const read = (f) => fs.readFileSync(f, "utf8").trim().split(/\r?\n/).slice(1);
const catalogue = new Map(
  read("seakings-kattur-zomato-prices-2026-12-19.csv").map((l) => {
    const [id, , name] = l.slice(1, -1).split('","');
    return [id, name];
  }),
);
const normal = (s) =>
  s
    .toLowerCase()
    .replace("pistha", "pista")
    .replace(
      / with (regular|premium) ice cream$|^pineapple ice cream$/g,
      (m) => (m.startsWith("pineapple") ? "pineapple" : ""),
    )
    .replace(/[^a-z0-9]/g, "");
const sql = [fs.readFileSync("drizzle/0004_printed_menu.sql", "utf8")];
const quote = (s) => "'" + s.replaceAll("'", "''") + "'";
const seen = new Set(),
  pages = new Set(),
  links = new Set();
for (const row of read("printed-menu.csv")) {
  const [page, variant, name, price, id] = row.split(",");
  const sku = "shop-" + normal(name) + "-" + normal(variant);
  assert(
    !seen.has(sku) &&
      /^(F([1-9]|1[0-4])|B[12])$/.test(page) &&
      /^[1-9]\d{1,2}$/.test(price),
    row,
  );
  seen.add(sku);
  pages.add(page);
  if (id) {
    assert(
      !links.has(id) &&
        catalogue.has(id) &&
        normal(catalogue.get(id)) === normal(name),
      row,
    );
    if (page === "F5")
      assert(catalogue.get(id).toLowerCase().includes(variant));
    links.add(id);
  }
  sql.push(
    "INSERT INTO printed_menu(sku,page,variant,name,inr,product_id,observed,source) VALUES (" +
      [sku, page, variant, name].map(quote).join(",") +
      "," +
      price +
      "," +
      (id ? quote(id) : "NULL") +
      ",'2026-12-19','https://www.zomato.com/trichy/seakings-ice-creams-kattur/menu') ON CONFLICT(sku) DO UPDATE SET page=excluded.page,inr=excluded.inr,product_id=excluded.product_id,observed=excluded.observed,source=excluded.source;",
  );
}
assert.deepEqual([pages.size, seen.size, links.size], [16, 201, 85]);
fs.mkdirSync(".wrangler", { recursive: true });
fs.writeFileSync(".wrangler/printed.sql", sql.join("\n"));
console.log("Validated 16 pages, 201 prices, 85 matched products");
