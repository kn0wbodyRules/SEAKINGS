// Zomato's price for each size: the database change, the importer and the menu API. All in memory.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import worker from "./dist/server/index.js";
import { salesDatabase } from "./sales-db.fixture.mjs";

const files = fs.readdirSync("drizzle").filter((f) => f.endsWith(".sql")).sort();

const importer = (csv) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "seakings-sizes-"));
  fs.cpSync("public/menu.js", path.join(dir, "public/menu.js"), { recursive: true });
  fs.writeFileSync(path.join(dir, "in.csv"), csv);
  try {
    const said = execFileSync(process.execPath, [path.resolve("import-sizes.mjs"), "in.csv"], { cwd: dir, encoding: "utf8", stdio: "pipe" });
    const sql = path.join(dir, ".wrangler/sizes.sql");
    return { said, sql: fs.existsSync(sql) ? fs.readFileSync(sql, "utf8") : null };
  } finally {
    fs.rmSync(dir, { recursive: true });
  }
};
const head = "product_id,dessert,size,zomato_price_inr,checked_date_ist\r\n";
const real = Date.now;
test.afterEach(() => (Date.now = real));

test("the menu has the same prices before and after the database change", async (t) => {
  t.mock.method(console, "error", () => {});
  const { db, fill, env } = salesDatabase({ filled: false, upTo: files.indexOf("0007_sales_database.sql") });
  const get = async () => (await worker.fetch(new Request("https://example.test/api/menu?shape=2"), env)).json();
  const sorted = (menu) => menu.prices.map(String).sort();
  const before = await get();
  assert.equal(before.products.length, 109);
  assert.equal(before.prices.length, 222);
  assert.deepEqual(before.settings, {}, "nothing to show yet, so those features stay hidden");
  db.exec(fs.readFileSync("drizzle/0007_sales_database.sql", "utf8"));
  Date.now = () => real() + 6 * 60000; // past the price snapshot
  assert.equal((await get()).prices.length, 0, "this is why the fill runs before the code is released");
  db.exec(fill);
  Date.now = () => real() + 12 * 60000;
  const after = await get();
  assert.deepEqual(sorted(after), sorted(before));
  assert.equal(after.products.find((p) => p.id === "3-33").zomatoName, "Cassata [Family Pack]");
  assert.match(after.settings.zomato_link, /zomato\.com/);
  // A page that was open during the release still understands the answer.
  const old = await (await worker.fetch(new Request("https://example.test/api/menu"), env)).json();
  const mango = old.products.find((p) => p.id === "0-9");
  assert.deepEqual([mango.zomatoPrice, mango.hasOptions, mango.priceDate], [219, 0, "2026-12-25"]);
  assert.equal(old.printed.find((r) => r.productId === "0-9").inr, 190);
  assert.equal(old.printed.find((r) => r.name === "Cassata" && r.variant === "1 L").inr, 900);
});

test("Zomato's pack sizes go in as Serves 4 and Serves 8, and an older check never wins", () => {
  const { db, all } = salesDatabase();
  const { sql } = importer(head + "3-33,Cassata · Family Pack,Serves 4,480,2026-12-28\r\n3-33,Cassata · Family Pack,Serves 8,950,2026-12-28\r\n");
  db.exec(sql);
  db.exec(sql.replace("950,'2026-12-28'", "999,'2026-12-01'"));
  assert.deepEqual(all("SELECT size,inr FROM prices WHERE product_id='3-33' AND channel='zomato' ORDER BY size").map((r) => [r.size, r.inr]), [["Serves 4", 480], ["Serves 8", 950]]);
});

test("the sizes CSV covers all 14 packs, and the importer never guesses", () => {
  const csv = fs.readFileSync("seakings-kattur-zomato-sizes.csv", "utf8");
  assert.equal(new Set(csv.trim().split(/\r?\n/).slice(1).map((l) => l.split(",")[0])).size, 14);
  const empty = importer(head + "3-33,Cassata · Family Pack,Serves 8,,\r\n");
  assert.equal(empty.sql, null);
  assert.match(empty.said, /Still without some prices: Cassata/);
  for (const bad of ["3-33,Cassata · Family Pack,500 ml,480,2026-12-25", "3-33,Cassata · Family Pack,Serves 4,480,", "3-33,Cassata · Family Pack,Serves 4,480,2099-01-01", "3-33,Mango Falooda,Serves 4,480,2026-12-25", "3-33,Cassata · Family Pack,Serves 4,-4,2026-12-25", "4-0,Fruit Salad with Premium Ice Cream,\"'); DROP TABLE x\",9,2026-12-25"])
    assert.throws(() => importer(head + bad), undefined, bad);
});
