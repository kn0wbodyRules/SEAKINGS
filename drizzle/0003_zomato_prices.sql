CREATE TABLE IF NOT EXISTS zomato_prices (
  product_id TEXT PRIMARY KEY REFERENCES products(id),
  item_id TEXT NOT NULL UNIQUE,
  listed_price INTEGER NOT NULL CHECK(listed_price > 0),
  has_options INTEGER NOT NULL CHECK(has_options IN (0,1)),
  observed TEXT NOT NULL,
  source TEXT NOT NULL
);
