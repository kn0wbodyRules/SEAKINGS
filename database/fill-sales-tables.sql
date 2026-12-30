-- Made by make-fill.mjs. Run once, after migration 0007. Safe to run again: it never replaces a price or a name.
-- It reads zomato_prices and printed_menu and leaves them as they are. They are the way back.
UPDATE products SET zomato_id='ctl_740682571',zomato_name='Falooda Fiesta',zomato_section='Falooda' WHERE id='0-1' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682572',zomato_name='Butterscotch Falooda',zomato_section='Falooda' WHERE id='0-2' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682671',zomato_name='Caramel Falooda',zomato_section='Falooda' WHERE id='0-3' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682669',zomato_name='Strawberry Falooda',zomato_section='Falooda' WHERE id='0-0' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682672',zomato_name='Blackcurrant Falooda',zomato_section='Falooda' WHERE id='0-4' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682670',zomato_name='Kesar Falooda',zomato_section='Falooda' WHERE id='0-5' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682573',zomato_name='Vanilla Falooda',zomato_section='Falooda' WHERE id='0-6' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682674',zomato_name='Chocolate Falooda',zomato_section='Falooda' WHERE id='0-7' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682673',zomato_name='Lychee Falooda',zomato_section='Falooda' WHERE id='0-8' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682675',zomato_name='Mango Falooda',zomato_section='Falooda' WHERE id='0-9' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682676',zomato_name='Pista Falooda',zomato_section='Falooda' WHERE id='0-10' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682677',zomato_name='Raspberry Falooda',zomato_section='Falooda' WHERE id='0-11' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682582',zomato_name='Chocolate Factory',zomato_section='Our Specials' WHERE id='1-0' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682584',zomato_name='Butterscotch Nutties',zomato_section='Our Specials' WHERE id='1-1' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682585',zomato_name='Blackcurrant Nutties',zomato_section='Our Specials' WHERE id='1-2' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682586',zomato_name='Nut Corner',zomato_section='Our Specials' WHERE id='1-3' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682587',zomato_name='Big Ben',zomato_section='Our Specials' WHERE id='1-4' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740687999',zomato_name='Cloud 9',zomato_section='Our Specials' WHERE id='1-5' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740688024',zomato_name='Colour Plus',zomato_section='Our Specials' WHERE id='1-6' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682588',zomato_name='Double Decker',zomato_section='Our Specials' WHERE id='1-7' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682589',zomato_name='Raisin Glory',zomato_section='Our Specials' WHERE id='1-8' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740688110',zomato_name='Peach Cardinal',zomato_section='Our Specials' WHERE id='1-9' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682590',zomato_name='Peach Melba',zomato_section='Our Specials' WHERE id='1-10' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740688195',zomato_name='Lychee Wonder',zomato_section='Our Specials' WHERE id='1-11' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682591',zomato_name='Blueberry Bliss',zomato_section='Our Specials' WHERE id='1-12' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682687',zomato_name='Coffee Carnival',zomato_section='Our Specials' WHERE id='1-13' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682583',zomato_name='Brownie Sundae',zomato_section='Our Specials' WHERE id='1-14' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682578',zomato_name='Brownie Monster',zomato_section='Waffle Bowl Sundaes' WHERE id='2-1' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682574',zomato_name='Golden Galaxy',zomato_section='Waffle Bowl Sundaes' WHERE id='2-2' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682575',zomato_name='Berry Blast',zomato_section='Waffle Bowl Sundaes' WHERE id='2-3' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682576',zomato_name='Fruit Ninja',zomato_section='Waffle Bowl Sundaes' WHERE id='2-4' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682577',zomato_name='Chococino',zomato_section='Waffle Bowl Sundaes' WHERE id='2-5' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682579',zomato_name='Gem Nut Sundae',zomato_section='Nutty Sundaes' WHERE id='2-6' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682580',zomato_name='Double Sundae',zomato_section='Nutty Sundaes' WHERE id='2-7' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682581',zomato_name='Chocolate Sundae',zomato_section='Nutty Sundaes' WHERE id='2-0' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682592',zomato_name='Choco Crispies',zomato_section='Classics' WHERE id='3-1' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682593',zomato_name='Strawberry Crispies',zomato_section='Classics' WHERE id='3-2' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682594',zomato_name='Tutty Fruity',zomato_section='Classics' WHERE id='3-3' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682595',zomato_name='Central Winner',zomato_section='Classics' WHERE id='3-4' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682596',zomato_name='Strawberry Ripple',zomato_section='Classics' WHERE id='3-5' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682597',zomato_name='Crunchy Munchy',zomato_section='Classics' WHERE id='3-6' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682598',zomato_name='Jelly Marvel',zomato_section='Classics' WHERE id='3-7' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682648',zomato_name='Nut Corner - No sugar added',zomato_section='Diabetic Friendly Ice Creams' WHERE id='3-8' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682649',zomato_name='Two in One - No sugar added',zomato_section='Diabetic Friendly Ice Creams' WHERE id='3-9' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682650',zomato_name='Chocolate - No sugar added',zomato_section='Diabetic Friendly Ice Creams' WHERE id='3-10' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682651',zomato_name='Vanilla - No sugar added',zomato_section='Diabetic Friendly Ice Creams' WHERE id='3-11' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682652',zomato_name='Cassata [Family Pack]',zomato_section='Family Packs' WHERE id='3-33' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682656',zomato_name='Chocolate Chips [Family Pack]',zomato_section='Family Packs' WHERE id='3-34' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682657',zomato_name='Cookies n Cream [Family Pack]',zomato_section='Family Packs' WHERE id='3-35' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682658',zomato_name='Rocky Road [Family Pack]',zomato_section='Family Packs' WHERE id='3-36' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682659',zomato_name='Raisin Nut [Family Pack]',zomato_section='Family Packs' WHERE id='3-37' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682660',zomato_name='Butterscotch [Family Pack]',zomato_section='Family Packs' WHERE id='3-38' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682661',zomato_name='Candy Crush [Family Pack]',zomato_section='Family Packs' WHERE id='3-39' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682662',zomato_name='Caramel Crunch [Family Pack]',zomato_section='Family Packs' WHERE id='3-40' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682663',zomato_name='Strawberry [Family Pack]',zomato_section='Family Packs' WHERE id='3-41' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682664',zomato_name='Blueberry [Family Pack]',zomato_section='Family Packs' WHERE id='3-42' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682665',zomato_name='Blackcurrant [Family Pack]',zomato_section='Family Packs' WHERE id='3-43' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682666',zomato_name='Kesar Badam [Family Pack]',zomato_section='Family Packs' WHERE id='3-44' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682667',zomato_name='Badam Kulfi [Family Pack]',zomato_section='Family Packs' WHERE id='3-45' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682668',zomato_name='Vanilla [Family Pack]',zomato_section='Family Packs' WHERE id='3-46' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682653',zomato_name='Ice Cream Cake Roll [3 Pack]',zomato_section='Family Packs' WHERE id='3-47' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682654',zomato_name='Pista Kishmish [8 servings]',zomato_section='Family Packs' WHERE id='3-48' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682655',zomato_name='Mexican Marvel [8 servings]',zomato_section='Family Packs' WHERE id='3-49' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682601',zomato_name='Rocky Road',zomato_section='Premium Flavours' WHERE id='3-12' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682602',zomato_name='Raisin Nut',zomato_section='Premium Flavours' WHERE id='3-13' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682603',zomato_name='Butterscotch',zomato_section='Premium Flavours' WHERE id='3-14' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682604',zomato_name='Candy Crush',zomato_section='Premium Flavours' WHERE id='3-15' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682605',zomato_name='Caramel Crunch',zomato_section='Premium Flavours' WHERE id='3-16' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682606',zomato_name='Chocolate Chips',zomato_section='Premium Flavours' WHERE id='3-17' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682607',zomato_name='Cookies n Cream',zomato_section='Premium Flavours' WHERE id='3-18' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682608',zomato_name='Strawberry',zomato_section='Premium Flavours' WHERE id='3-0' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682609',zomato_name='Blueberry',zomato_section='Premium Flavours' WHERE id='3-19' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682610',zomato_name='Blackcurrant',zomato_section='Premium Flavours' WHERE id='3-20' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682611',zomato_name='Kesar Badam',zomato_section='Premium Flavours' WHERE id='3-21' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682612',zomato_name='Pista Kishmish',zomato_section='Premium Flavours' WHERE id='3-22' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682613',zomato_name='Mexican Marvel',zomato_section='Premium Flavours' WHERE id='3-23' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682614',zomato_name='Vanilla',zomato_section='Regular Flavours' WHERE id='3-24' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682615',zomato_name='Chocolate',zomato_section='Regular Flavours' WHERE id='3-25' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682622',zomato_name='Coffee',zomato_section='Regular Flavours' WHERE id='3-26' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682616',zomato_name='Lychee',zomato_section='Regular Flavours' WHERE id='3-27' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682617',zomato_name='Mango',zomato_section='Regular Flavours' WHERE id='3-28' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682618',zomato_name='Pista',zomato_section='Regular Flavours' WHERE id='3-29' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682619',zomato_name='Orange',zomato_section='Regular Flavours' WHERE id='3-30' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682620',zomato_name='Raspberry',zomato_section='Regular Flavours' WHERE id='3-31' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682621',zomato_name='Pineapple Ice Cream',zomato_section='Regular Flavours' WHERE id='3-32' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682623',zomato_name='Fruit Salad with Premium Ice Cream',zomato_section='Fruit Salad, Jelly' WHERE id='4-0' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682624',zomato_name='Jelly with Premium Ice Cream',zomato_section='Fruit Salad, Jelly' WHERE id='4-1' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682625',zomato_name='Fruit and Jelly with Premium Ice Cream',zomato_section='Fruit Salad, Jelly' WHERE id='4-2' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682627',zomato_name='Fruit Salad with Regular Ice Cream',zomato_section='Fruit Salad, Jelly' WHERE id='4-3' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682628',zomato_name='Jelly with Regular Ice Cream',zomato_section='Fruit Salad, Jelly' WHERE id='4-4' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682629',zomato_name='Fruit and Jelly with Regular Ice Cream',zomato_section='Fruit Salad, Jelly' WHERE id='4-5' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682599',zomato_name='Ice Cream Cake Roll [1pc]',zomato_section='Novelties' WHERE id='5-1' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682600',zomato_name='Ice Cream Sandwich',zomato_section='Novelties' WHERE id='5-0' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682626',zomato_name='Butterscotch Milkshake',zomato_section='Shakes' WHERE id='6-1' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682683',zomato_name='Caramel Crunch Milkshake',zomato_section='Shakes' WHERE id='6-2' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682684',zomato_name='Blackcurrant Milkshake',zomato_section='Shakes' WHERE id='6-3' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682685',zomato_name='Strawberry Milkshake',zomato_section='Shakes' WHERE id='6-4' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682686',zomato_name='Blueberry Milkshake',zomato_section='Shakes' WHERE id='6-5' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682630',zomato_name='Vanilla Milkshake',zomato_section='Shakes' WHERE id='6-6' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682678',zomato_name='Chocolate Milkshake',zomato_section='Shakes' WHERE id='6-0' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682679',zomato_name='Lychee Milkshake',zomato_section='Shakes' WHERE id='6-7' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682680',zomato_name='Mango Milkshake',zomato_section='Shakes' WHERE id='6-8' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682681',zomato_name='Pista Milkshake',zomato_section='Shakes' WHERE id='6-9' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682682',zomato_name='Raspberry Milkshake',zomato_section='Shakes' WHERE id='6-10' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682631',zomato_name='Oreo Milkshake',zomato_section='Shakes' WHERE id='6-11' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682632',zomato_name='Very Berry Milkshake',zomato_section='Shakes' WHERE id='6-12' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682633',zomato_name='Irish Coffee Milkshake',zomato_section='Shakes' WHERE id='6-13' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682634',zomato_name='Nut Milkshake',zomato_section='Shakes' WHERE id='6-14' AND zomato_name IS NULL;
UPDATE products SET zomato_id='ctl_740682635',zomato_name='Cold Coffee',zomato_section='Shakes' WHERE id='6-15' AND zomato_name IS NULL;

INSERT INTO prices(product_id,channel,size,inr,checked_on,source)
SELECT * FROM (
SELECT z.product_id, 'zomato' AS channel, CASE WHEN p.name LIKE '% · Family Pack' THEN 'Serves 4' ELSE '' END AS size, z.listed_price AS inr, z.observed AS checked_on, z.source AS source
FROM zomato_prices z JOIN products p ON p.id = z.product_id
UNION ALL
SELECT m.product_id, 'shop', '', m.inr, m.observed, 'printed menu'
FROM printed_menu m WHERE m.product_id IS NOT NULL
UNION ALL
SELECT p.id, 'shop', m.variant, m.inr, m.observed, 'printed menu'
FROM printed_menu m JOIN products p ON p.name = m.name || ' · Family Pack'
WHERE m.page = 'F14' AND m.variant IN ('500 ml', '1 L')
) WHERE true
ON CONFLICT(product_id,channel,size) DO NOTHING;
