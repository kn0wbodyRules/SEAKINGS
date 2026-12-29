// Writes fill-sales-tables.sql: Zomato's names from the checked CSV, and today's prices copied from the old tables.
// node database/make-fill.mjs seakings-kattur-zomato-prices-2026-12-25.csv
import fs from "node:fs";
import assert from "node:assert/strict";

const [, ...lines] = fs.readFileSync(process.argv[2], "utf8").trim().split(/\r?\n/);
const quote = (s) => "'" + s.replaceAll("'", "''") + "'";
const rows = lines.map((line) => line.slice(1, -1).split('","'));
assert.equal(rows.length, 109);
assert.equal(new Set(rows.map((r) => r[2])).size, 109, "two desserts share a Zomato name");
// Nobody has checked that the CSV keeps the order of Zomato's own page, so zomato_sort stays empty. Then our menu's order is used.
const names = rows.map(([id, dish, name, section]) => `UPDATE products SET zomato_id=${quote(dish)},zomato_name=${quote(name)},zomato_section=${quote(section)} WHERE id=${quote(id)} AND zomato_name IS NULL;`);

export const copyPrices = fs.readFileSync(new URL("copy-prices.sql", import.meta.url), "utf8").replaceAll("\r\n", "\n");
fs.writeFileSync(
  new URL("fill-sales-tables.sql", import.meta.url),
  `-- Made by make-fill.mjs. Run once, after migration 0007. Safe to run again: it never replaces a price or a name.
-- It reads zomato_prices and printed_menu and leaves them as they are. They are the way back.
${names.join("\n")}

INSERT INTO prices(product_id,channel,size,inr,checked_on,source)
SELECT * FROM (
${copyPrices.replace(/^--.*\n/gm, "").trim()}
) WHERE true
ON CONFLICT(product_id,channel,size) DO NOTHING;
`,
);
console.log(names.length + " names written.");
