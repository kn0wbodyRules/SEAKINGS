// A database in memory with every migration, the menu, and today's real prices: what the live one looks like after the release.
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import vm from "node:vm";

const read = (file) => fs.readFileSync(file, "utf8").replaceAll("\r\n", "\n");
let made;
function oldPrices() {
  if (made) return made;
  fs.mkdirSync(".wrangler", { recursive: true });
  const products = vm.runInNewContext(read("public/menu.js") + ";menu.map((m) => [m.id, m.name, m.c.name])");
  const zomato = read("seakings-kattur-zomato-prices-2026-12-25.csv").trim().split("\n").slice(1).map((l) => l.slice(1, -1).split('","'));
  const printed = read("printed-menu.csv").trim().split("\n").slice(1).map((l) => l.split(","));
  return (made = { products, zomato, printed });
}
export function salesDatabase({ filled = true, upTo = 99 } = {}) {
  const db = new DatabaseSync(":memory:");
  for (const f of fs.readdirSync("drizzle").filter((f) => /^\d+.*\.sql$/.test(f)).sort().slice(0, upTo)) db.exec(read("drizzle/" + f));
  const { products, zomato, printed } = oldPrices();
  const add = (sql, rows) => {
    const statement = db.prepare(sql);
    for (const row of rows) statement.run(...row);
  };
  add("INSERT INTO products(id,name,category) VALUES (?,?,?)", products);
  add("INSERT INTO zomato_prices VALUES (?,?,?,?,?,'zomato')", zomato.map((r) => [r[0], r[1], Number(r[4]), r[5] === "true" ? 1 : 0, r[7]]));
  add("INSERT INTO printed_menu VALUES (?,?,?,?,?,?,'2026-12-19','menu')", printed.map(([page, variant, name, inr, id], i) => ["shop-" + i, page, variant, name, Number(inr), id || null]));
  const fill = read("database/fill-sales-tables.sql");
  if (filled) db.exec(fill);
  return { db, fill, all: (sql, ...p) => db.prepare(sql).all(...p), one: (sql, ...p) => db.prepare(sql).get(...p), env: { DB: d1(db) } };
}
// D1's few methods, on top of Node's own SQLite.
export function d1(db) {
  const prepare = (sql) => {
    const bound = (...params) => ({
      bind: bound,
      first: async () => db.prepare(sql).get(...params) ?? null,
      run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...params).changes) } }),
      all: async () => ({ results: db.prepare(sql).all(...params) }),
    });
    return bound();
  };
  return {
    prepare,
    async batch(statements) {
      db.exec("BEGIN");
      try {
        const done = [];
        for (const s of statements) done.push(await s.all());
        db.exec("COMMIT");
        return done;
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
    },
  };
}
