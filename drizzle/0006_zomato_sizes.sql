-- Zomato's price for each size or option of a dessert. zomato_prices holds one price per dessert,
-- which can't say what 500 ml and 1 L cost. Only adds a table; nothing existing changes.
CREATE TABLE IF NOT EXISTS zomato_sizes (
  product_id TEXT NOT NULL REFERENCES products(id),
  size TEXT NOT NULL CHECK(length(size) BETWEEN 1 AND 40),
  price INTEGER NOT NULL CHECK(price > 0),
  observed TEXT NOT NULL,
  source TEXT NOT NULL,
  PRIMARY KEY (product_id, size)
);
