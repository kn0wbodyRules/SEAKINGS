-- The sales database, from "Seakings database.pdf". It only adds. Nothing that exists is changed or deleted,
-- so the site from before this migration keeps working on it.
-- Four parts: the menu board, the tally counter, the account book, and the shared slip.
-- Added to the PDF for better reports: shop_days (why a week was different), suggestions.kind (so the next
-- report can measure the right number), and four views that weekly and monthly reports read from.

-- ========== 1. The menu board: what we sell ==========
-- Zomato's own words for each dessert, so a copied name is found there at once.
ALTER TABLE products ADD COLUMN zomato_id TEXT;
ALTER TABLE products ADD COLUMN zomato_name TEXT;
ALTER TABLE products ADD COLUMN zomato_section TEXT;
ALTER TABLE products ADD COLUMN zomato_sort INTEGER;
CREATE UNIQUE INDEX products_zomato_id ON products(zomato_id);

-- One price for each dessert, channel and size. An empty size means the dessert has only one.
CREATE TABLE prices (
  product_id TEXT NOT NULL REFERENCES products(id),
  channel TEXT NOT NULL CHECK (channel IN ('zomato','shop')),
  size TEXT NOT NULL DEFAULT '' CHECK (length(size) <= 40),
  inr INTEGER NOT NULL CHECK (typeof(inr) = 'integer' AND inr BETWEEN 1 AND 100000),
  checked_on TEXT NOT NULL CHECK (checked_on IS date(checked_on)),
  source TEXT NOT NULL CHECK (length(source) BETWEEN 1 AND 200),
  PRIMARY KEY (product_id, channel, size)
) WITHOUT ROWID;

-- "One price" and "a price for each size" can't both be true.
CREATE TRIGGER prices_one_kind BEFORE INSERT ON prices
WHEN EXISTS (SELECT 1 FROM prices WHERE product_id = NEW.product_id AND channel = NEW.channel AND (size = '') <> (NEW.size = ''))
BEGIN
  SELECT RAISE(ABORT, 'this dessert has a price with a size and one without');
END;

-- The owner's switches. An empty value means the feature stays hidden.
CREATE TABLE settings (
  key TEXT PRIMARY KEY CHECK (length(key) BETWEEN 1 AND 40),
  value TEXT NOT NULL DEFAULT '' CHECK (length(value) <= 300),
  updated INTEGER NOT NULL DEFAULT 0
) WITHOUT ROWID;
INSERT INTO settings(key, value) VALUES
  ('whatsapp_number', ''),
  ('opening_hours', ''),
  ('zomato_link', 'https://www.zomato.com/trichy/seakings-ice-creams-kattur/order');

-- The diary. The triggers below write it, so it also works when someone edits a table by hand.
CREATE TABLE changes (
  id INTEGER PRIMARY KEY,
  at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
  what TEXT NOT NULL CHECK (what IN ('price','stock','setting')),
  product_id TEXT REFERENCES products(id),
  detail TEXT NOT NULL DEFAULT '',
  old TEXT,
  new TEXT
);
CREATE INDEX changes_at ON changes(at);

-- A new price also moves the menu's revision on, so open pages fetch it within a minute.
CREATE TRIGGER prices_changed AFTER UPDATE OF inr ON prices WHEN OLD.inr <> NEW.inr
BEGIN
  INSERT INTO changes(what, product_id, detail, old, new) VALUES ('price', NEW.product_id, trim(NEW.channel || ' ' || NEW.size), OLD.inr, NEW.inr);
  UPDATE products SET updated = (SELECT max(updated) + 1 FROM products) WHERE id = NEW.product_id;
END;
-- The first fill copies old prices. Only a price the owner adds is news.
CREATE TRIGGER prices_added AFTER INSERT ON prices WHEN NEW.source = 'owner'
BEGIN
  INSERT INTO changes(what, product_id, detail, old, new) VALUES ('price', NEW.product_id, trim(NEW.channel || ' ' || NEW.size), NULL, NEW.inr);
  UPDATE products SET updated = (SELECT max(updated) + 1 FROM products) WHERE id = NEW.product_id;
END;
CREATE TRIGGER prices_removed AFTER DELETE ON prices
BEGIN
  INSERT INTO changes(what, product_id, detail, old, new) VALUES ('price', OLD.product_id, trim(OLD.channel || ' ' || OLD.size), OLD.inr, NULL);
  UPDATE products SET updated = (SELECT max(updated) + 1 FROM products) WHERE id = OLD.product_id;
END;
CREATE TRIGGER stock_changed AFTER UPDATE OF status ON products WHEN OLD.status <> NEW.status
BEGIN
  INSERT INTO changes(what, product_id, detail, old, new) VALUES ('stock', NEW.id, '', OLD.status, NEW.status);
END;
CREATE TRIGGER setting_changed AFTER UPDATE OF value ON settings WHEN OLD.value <> NEW.value
BEGIN
  INSERT INTO changes(what, detail, old, new) VALUES ('setting', NEW.key, OLD.value, NEW.value);
END;

-- ========== 2. The tally counter: what visitors want ==========
-- Totals only. There is no row for a person or for a tap. The totals table from before holds the visit counts.
CREATE TABLE dessert_counts (
  event TEXT NOT NULL CHECK (event IN ('opened','added','sent','wanted')),
  day TEXT NOT NULL CHECK (day IS date(day)),
  product_id TEXT NOT NULL REFERENCES products(id),
  via TEXT NOT NULL CHECK (via IN ('home','menu','swipe','search','finder','more','popular','again','budget','party','pair','group','link')),
  n INTEGER NOT NULL CHECK (n > 0),
  PRIMARY KEY (event, day, product_id, via)
) WITHOUT ROWID;

-- Two desserts in the same list. The smaller ID goes first, so a pair has one row, not two.
CREATE TABLE pair_counts (
  week TEXT NOT NULL CHECK (week IS date(week) AND strftime('%w', week) = '1'),
  a TEXT NOT NULL REFERENCES products(id),
  b TEXT NOT NULL REFERENCES products(id),
  n INTEGER NOT NULL CHECK (n > 0),
  PRIMARY KEY (week, a, b),
  CHECK (a < b)
) WITHOUT ROWID;

-- Searches that found nothing. Deleted after 90 days. Refuses anything that could be a phone number or an email.
CREATE TABLE search_misses (
  week TEXT NOT NULL CHECK (week IS date(week) AND strftime('%w', week) = '1'),
  words TEXT NOT NULL CHECK (length(words) BETWEEN 3 AND 40 AND words NOT GLOB '*[0-9][0-9][0-9][0-9]*' AND words NOT GLOB '*@*'),
  n INTEGER NOT NULL CHECK (n > 0),
  PRIMARY KEY (week, words)
) WITHOUT ROWID;

-- ========== 3. The account book: what really sold ==========
-- Empty means nobody told us. Zero means none were sold. Never write 0 for "not shared".
CREATE TABLE weekly_sales (
  week TEXT NOT NULL CHECK (week IS date(week) AND strftime('%w', week) = '1'),
  channel TEXT NOT NULL CHECK (channel IN ('zomato','shop','whatsapp')),
  orders INTEGER CHECK (orders IS NULL OR (typeof(orders) = 'integer' AND orders >= 0)),
  inr INTEGER CHECK (inr IS NULL OR (typeof(inr) = 'integer' AND inr >= 0)),
  menu_opens INTEGER CHECK (menu_opens IS NULL OR (typeof(menu_opens) = 'integer' AND menu_opens >= 0)),
  bad_orders INTEGER CHECK (bad_orders IS NULL OR (typeof(bad_orders) = 'integer' AND bad_orders >= 0)),
  rating REAL CHECK (rating IS NULL OR (typeof(rating) = 'real' AND rating BETWEEN 1 AND 5)),
  note TEXT NOT NULL DEFAULT '' CHECK (length(note) <= 200),
  PRIMARY KEY (week, channel),
  CHECK (orders IS NOT NULL OR inr IS NOT NULL)
) WITHOUT ROWID;

CREATE TABLE weekly_dish_sales (
  week TEXT NOT NULL CHECK (week IS date(week) AND strftime('%w', week) = '1'),
  channel TEXT NOT NULL CHECK (channel IN ('zomato','shop','whatsapp')),
  product_id TEXT NOT NULL REFERENCES products(id),
  sold INTEGER NOT NULL CHECK (typeof(sold) = 'integer' AND sold >= 0),
  PRIMARY KEY (week, channel, product_id)
) WITHOUT ROWID;

-- What we told the owner to try. The kind says what to measure the week after.
CREATE TABLE suggestions (
  week TEXT NOT NULL CHECK (week IS date(week) AND strftime('%w', week) = '1'),
  slot INTEGER NOT NULL CHECK (slot IN (1,2,3)),
  kind TEXT NOT NULL CHECK (kind IN ('move_up','price','stock_up','new_dessert','combo','other')),
  product_id TEXT REFERENCES products(id),
  say TEXT NOT NULL CHECK (length(say) BETWEEN 1 AND 200),
  because TEXT NOT NULL CHECK (length(because) BETWEEN 1 AND 200),
  done_on TEXT CHECK (done_on IS NULL OR done_on IS date(done_on)),
  PRIMARY KEY (week, slot)
) WITHOUT ROWID;

-- Days that explain the numbers: a festival, school holidays, an offer, or a closed day.
CREATE TABLE shop_days (
  starts TEXT NOT NULL CHECK (starts IS date(starts)),
  ends TEXT NOT NULL CHECK (ends IS date(ends)),
  kind TEXT NOT NULL CHECK (kind IN ('festival','school_holiday','offer','closed','weather','other')),
  name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 80),
  PRIMARY KEY (starts, name),
  CHECK (ends >= starts)
) WITHOUT ROWID;

-- ========== 4. The shared slip: one list for a group ==========
-- The ID is the SHA-256 of the link's code, so a copy of this table opens nobody's list. Gone after 24 hours.
CREATE TABLE group_lists (
  id TEXT PRIMARY KEY CHECK (length(id) = 64 AND id NOT GLOB '*[^0-9a-f]*'),
  expires INTEGER NOT NULL
) WITHOUT ROWID;
CREATE INDEX group_lists_expires ON group_lists(expires);

-- One row for each dessert, so two friends adding at the same moment can't wipe out each other's pick.
CREATE TABLE group_items (
  list_id TEXT NOT NULL REFERENCES group_lists(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES products(id),
  size TEXT NOT NULL DEFAULT '' CHECK (length(size) <= 40),
  qty INTEGER NOT NULL CHECK (typeof(qty) = 'integer' AND qty BETWEEN 1 AND 20),
  PRIMARY KEY (list_id, product_id, size)
) WITHOUT ROWID;

-- ========== Views for the reports. They store nothing. Each one is worked out when it is read. ==========
CREATE VIEW dessert_weeks AS
SELECT date(day, 'weekday 0', '-6 days') AS week, product_id,
  sum(CASE event WHEN 'opened' THEN n ELSE 0 END) AS opened,
  sum(CASE event WHEN 'added' THEN n ELSE 0 END) AS added,
  sum(CASE event WHEN 'sent' THEN n ELSE 0 END) AS sent,
  sum(CASE event WHEN 'wanted' THEN n ELSE 0 END) AS wanted
FROM dessert_counts GROUP BY 1, 2;

CREATE VIEW visit_days AS
SELECT day, date(day, 'weekday 0', '-6 days') AS week,
  sum(CASE event WHEN 'visit' THEN count ELSE 0 END) AS visits,
  sum(CASE event WHEN 'visit_opened' THEN count ELSE 0 END) AS opened,
  sum(CASE event WHEN 'visit_added' THEN count ELSE 0 END) AS added,
  sum(CASE event WHEN 'visit_sent' THEN count ELSE 0 END) AS sent
FROM totals WHERE event IN ('visit','visit_opened','visit_added','visit_sent') GROUP BY day;

CREATE VIEW sales_weeks AS
SELECT week, channel, orders, inr,
  CASE WHEN orders > 0 AND inr IS NOT NULL THEN round(1.0 * inr / orders) END AS average_order,
  menu_opens,
  CASE WHEN menu_opens > 0 AND orders IS NOT NULL THEN round(100.0 * orders / menu_opens, 1) END AS orders_per_100_opens,
  bad_orders, rating, note
FROM weekly_sales;

-- What people wanted beside what they paid for. An empty "sold" means the owner didn't share it.
CREATE VIEW wanted_and_sold AS
SELECT d.week, d.product_id, p.name, p.category, d.opened, d.added, d.sent, d.wanted,
  (SELECT sum(sold) FROM weekly_dish_sales s WHERE s.week = d.week AND s.product_id = d.product_id) AS sold
FROM dessert_weeks d JOIN products p ON p.id = d.product_id;
