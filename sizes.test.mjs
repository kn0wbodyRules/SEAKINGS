// Zomato's price for each size: the database change, the importer and the menu API. All in memory.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import worker from "./dist/server/index.js";

const files = fs.readdirSync("drizzle").filter((f) => f.endsWith(".sql")).sort();
const database = (upTo = files.length) => {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys=ON");
  for (const f of files.slice(0, upTo)) db.exec(fs.readFileSync("drizzle/" + f, "utf8"));
  return db;
};
const env = (db) => ({
  DB: {
    prepare(sql) {
      const bound = (...p) => ({
        bind: bound,
        first: async () => db.prepare(sql).get(...p),
        run: async () => db.prepare(sql).run(...p),
        all: async () => ({ results: db.prepare(sql).all(...p) }),
      });
      return bound();
    },
  },
});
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

test("the menu works before the database change, and has the sizes after it", async (t) => {
  t.mock.method(console, "error", () => {});
  const db = database(files.indexOf("0006_zomato_sizes.sql"));
  const get = async () => (await worker.fetch(new Request("https://example.test/api/menu"), env(db))).json();
  const before = await get();
  assert.equal(before.products.length, 109);
  assert.deepEqual(before.zomatoSizes, []);
  const kept = JSON.stringify(db.prepare("SELECT * FROM products").all());
  db.exec(fs.readFileSync("drizzle/0006_zomato_sizes.sql", "utf8"));
  assert.equal(JSON.stringify(db.prepare("SELECT * FROM products").all()), kept, "nothing already saved changes");
  const { sql } = importer(head + "3-33,Cassata · Family Pack,500 ml,480,2026-12-25\r\n3-33,Cassata · Family Pack,1 L,950,2026-12-25\r\n4-0,Fruit Salad with Premium Ice Cream,Large,210,2026-12-25\r\n");
  db.exec(sql);
  db.exec(sql.replace("950,'2026-12-25'", "999,'2026-12-01'"));
  Date.now = () => real() + 6 * 60000; // past the price snapshot
  const after = await get();
  assert.deepEqual(after.zomatoSizes.map((x) => [x.productId, x.size, x.price]), [["3-33", "500 ml", 480], ["3-33", "1 L", 950], ["4-0", "Large", 210]], "an older check never replaces a newer one");
  assert.throws(() => db.exec("INSERT INTO zomato_sizes VALUES ('nope','1 L',5,'2026-12-25','x')"), /FOREIGN KEY/);
  assert.throws(() => db.exec("INSERT INTO zomato_sizes VALUES ('3-33','2 L',0,'2026-12-25','x')"), /CHECK/);
});

test("the sizes CSV covers all 20 desserts, and the importer never guesses", () => {
  const csv = fs.readFileSync("seakings-kattur-zomato-sizes.csv", "utf8");
  assert.equal(new Set(csv.trim().split(/\r?\n/).slice(1).map((l) => l.split(",")[0])).size, 20);
  const empty = importer(head + "3-33,Cassata · Family Pack,500 ml,,\r\n");
  assert.equal(empty.sql, null);
  assert.match(empty.said, /Still without some prices: Cassata/);
  for (const bad of ["3-33,Cassata · Family Pack,2 L,480,2026-12-25", "3-33,Cassata · Family Pack,500 ml,480,", "3-33,Cassata · Family Pack,500 ml,480,2099-01-01", "3-33,Mango Falooda,500 ml,480,2026-12-25", "3-33,Cassata · Family Pack,500 ml,-4,2026-12-25", "4-0,Fruit Salad with Premium Ice Cream,\"'); DROP TABLE x\",9,2026-12-25"])
    assert.throws(() => importer(head + bad), undefined, bad);
});
