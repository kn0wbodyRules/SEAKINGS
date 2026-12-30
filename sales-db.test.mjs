// The sales database: it only adds, today's prices move over, and it refuses bad data by itself.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { salesDatabase } from "./sales-db.fixture.mjs";

test("the fill copies every price once, with its old date, and is safe to run twice", () => {
  const { db, fill, all, one } = salesDatabase();
  assert.equal(one("SELECT count(*) AS n FROM products").n, 109);
  assert.equal(one("SELECT count(*) AS n FROM prices").n, 222);
  assert.deepEqual(all("SELECT channel, size, count(*) AS n FROM prices GROUP BY 1, 2 ORDER BY 1, 2").map((r) => ({ ...r })), [
    { channel: "shop", size: "", n: 85 },
    { channel: "shop", size: "1 L", n: 14 },
    { channel: "shop", size: "500 ml", n: 14 },
    { channel: "zomato", size: "", n: 95 },
    { channel: "zomato", size: "Serves 4", n: 14 },
  ]);
  assert.deepEqual(all("SELECT DISTINCT channel, checked_on FROM prices ORDER BY 1").map((r) => r.checked_on), ["2026-12-19", "2026-12-25"]);
  assert.equal(one("SELECT count(*) AS n FROM products WHERE zomato_name IS NULL OR zomato_section IS NULL OR zomato_id IS NULL").n, 0);
  assert.equal(one("SELECT count(*) AS n FROM changes").n, 0, "copying isn't a price change");
  db.exec("UPDATE prices SET inr=199, checked_on='2026-12-28', source='owner' WHERE product_id='0-9' AND channel='zomato'");
  db.exec(fill);
  assert.equal(one("SELECT inr FROM prices WHERE product_id='0-9' AND channel='zomato'").inr, 199, "never over the owner's price");
  assert.equal(one("SELECT count(*) AS n FROM prices").n, 222);
  assert.equal(one("SELECT count(*) AS n FROM zomato_prices").n + one("SELECT count(*) AS n FROM printed_menu").n, 109 + 201, "the old tables are the way back");
});

test("the diary writes itself, and a new price reaches open pages", () => {
  const { db, all, one } = salesDatabase();
  const revision = () => one("SELECT max(updated) AS n FROM products").n, before = revision();
  db.exec("UPDATE prices SET inr=199 WHERE product_id='0-9' AND channel='zomato'");
  assert.ok(revision() > before);
  db.exec("UPDATE prices SET checked_on='2026-12-29' WHERE product_id='0-9'"); // checked, not changed
  db.exec("UPDATE products SET status='sold_out' WHERE id='2-1'");
  db.exec("UPDATE settings SET value='10:30 to 22:30' WHERE key='opening_hours'");
  db.exec("INSERT INTO prices VALUES ('0-6','shop','',210,'2026-12-29','owner')");
  assert.deepEqual(all("SELECT what, product_id, detail, old, new FROM changes ORDER BY id").map((r) => Object.values(r)), [
    ["price", "0-9", "zomato", "219", "199"],
    ["stock", "2-1", "", "unknown", "sold_out"],
    ["setting", null, "opening_hours", "", "10:30 to 22:30"],
    ["price", "0-6", "shop", null, "210"],
  ]);
});

test("the database refuses bad data by itself", () => {
  const { db } = salesDatabase();
  const refused = {
    "a price of 0": "INSERT INTO prices VALUES ('0-6','shop','',0,'2026-12-29','owner')",
    "a price in words": "INSERT INTO prices VALUES ('0-6','shop','','cheap','2026-12-29','owner')",
    "a date that isn't one": "INSERT INTO prices VALUES ('0-6','shop','',200,'2026-02-30','owner')",
    "a second price for the same thing": "INSERT INTO prices VALUES ('0-9','zomato','',200,'2026-12-29','owner')",
    "one price beside a price for each size": "INSERT INTO prices VALUES ('3-33','zomato','',300,'2026-12-29','owner')",
    "a dessert that isn't on the menu": "INSERT INTO dessert_counts VALUES ('opened','2027-01-25','9-99','menu',1)",
    "a made-up event": "INSERT INTO dessert_counts VALUES ('bought','2027-01-25','0-9','menu',1)",
    "a made-up source": "INSERT INTO dessert_counts VALUES ('opened','2027-01-25','0-9','magic',1)",
    "a week that starts on Tuesday": "INSERT INTO weekly_sales(week,channel,orders) VALUES ('2027-01-26','zomato',5)",
    "sales with nothing in them": "INSERT INTO weekly_sales(week,channel) VALUES ('2027-01-25','zomato')",
    "a pair the wrong way round": "INSERT INTO pair_counts VALUES ('2027-01-25','0-9','0-1',1)",
    "a phone number typed into search": "INSERT INTO search_misses VALUES ('2027-01-25','call 9876543210',1)",
    "a fourth suggestion": "INSERT INTO suggestions(week,slot,kind,say,because) VALUES ('2027-01-25',4,'other','x','y')",
    "a group list saved with its real code": "INSERT INTO group_lists VALUES ('abc123',1)",
    "21 of one dessert": "INSERT INTO group_lists VALUES ('" + "a".repeat(64) + "',1); INSERT INTO group_items VALUES ('" + "a".repeat(64) + "','0-9','',21)",
  };
  for (const [what, sql] of Object.entries(refused)) assert.throws(() => db.exec(sql), undefined, what);
});

test("deleting a group list takes its desserts with it", () => {
  const { db, one } = salesDatabase();
  const id = "b".repeat(64);
  db.exec(`INSERT INTO group_lists VALUES ('${id}',1); INSERT INTO group_items VALUES ('${id}','0-9','',2),('${id}','3-33','Serves 4',1); DELETE FROM group_lists`);
  assert.equal(one("SELECT count(*) AS n FROM group_items").n, 0);
});

test("the views put wants and sales side by side, and keep 'not shared' apart from 0", () => {
  const { db, one } = salesDatabase();
  db.exec(`INSERT INTO dessert_counts VALUES ('opened','2027-01-25','0-9','finder',60),('opened','2027-01-31','0-9','menu',44),('added','2027-01-26','0-9','finder',50),('sent','2027-01-31','0-9','finder',29),('opened','2027-02-01','0-9','menu',7),('opened','2027-01-27','0-5','menu',3);
    INSERT INTO weekly_dish_sales VALUES ('2027-01-25','zomato','0-9',27); INSERT INTO weekly_sales(week,channel,orders,inr) VALUES ('2027-01-25','zomato',241,90375),('2027-01-25','shop',0,0)`);
  const week = (id) => ({ ...one(`SELECT opened,added,sent,sold FROM wanted_and_sold WHERE week='2027-01-25' AND product_id='${id}'`) });
  assert.deepEqual(week("0-9"), { opened: 104, added: 50, sent: 29, sold: 27 }, "Monday to Sunday, not the next Monday");
  assert.deepEqual(week("0-5"), { opened: 3, added: 0, sent: 0, sold: null });
  assert.equal(one("SELECT average_order AS a FROM sales_weeks WHERE channel='zomato'").a, 375);
  assert.equal(one("SELECT average_order AS a FROM sales_weeks WHERE channel='shop'").a, null, "no orders, no average");
});

test("schema.ts knows every table the migrations make", () => {
  const { all } = salesDatabase();
  const schema = fs.readFileSync("worker/schema.ts", "utf8");
  for (const { name } of all("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")) assert.ok(schema.includes(`"${name}"`), name);
});
