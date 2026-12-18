CREATE TABLE IF NOT EXISTS printed_menu (
  sku TEXT PRIMARY KEY,
  page TEXT NOT NULL,
  variant TEXT NOT NULL,
  name TEXT NOT NULL,
  inr INTEGER NOT NULL CHECK(inr>0),
  product_id TEXT UNIQUE REFERENCES products(id),
  observed TEXT NOT NULL,
  source TEXT NOT NULL,
  UNIQUE(variant,name)
);
