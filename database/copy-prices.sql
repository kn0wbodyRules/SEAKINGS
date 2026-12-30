-- Today's prices, from the old tables, in the shape of the new prices table. Dates are copied, never renewed.
-- Zomato's Family Packs have a price for each size. The one saved is "Serves 4". "Serves 8" waits for the owner.
-- The fruit salad and jelly desserts have one price with a free flavour choice, so they need no size.
SELECT z.product_id, 'zomato' AS channel, CASE WHEN p.name LIKE '% · Family Pack' THEN 'Serves 4' ELSE '' END AS size, z.listed_price AS inr, z.observed AS checked_on, z.source AS source
FROM zomato_prices z JOIN products p ON p.id = z.product_id
UNION ALL
SELECT m.product_id, 'shop', '', m.inr, m.observed, 'printed menu'
FROM printed_menu m WHERE m.product_id IS NOT NULL
UNION ALL
SELECT p.id, 'shop', m.variant, m.inr, m.observed, 'printed menu'
FROM printed_menu m JOIN products p ON p.name = m.name || ' · Family Pack'
WHERE m.page = 'F14' AND m.variant IN ('500 ml', '1 L')
