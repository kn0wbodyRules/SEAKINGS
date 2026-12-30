# Going live, step by step

Pushing to `main` puts the site live by itself, so **the database goes first**. Do the steps in this order. Stop at the first one that looks wrong.

## Before
1. Every test passes: `npm test` and `npm run test:agent`.
2. Back up the live database, and check that the backup opens.
```powershell
npx wrangler d1 export DB --remote --output .wrangler/backup-before-sales.sql
```
```powershell
npx wrangler d1 execute DB --local --persist-to .wrangler/check --file .wrangler/backup-before-sales.sql
```

## Database (today's site keeps working on it)
3. Add the tables. This runs 0006 too, because it was never applied. Both only add.
```powershell
npx wrangler d1 migrations apply DB --remote
```
4. Copy the names and prices in. Safe to run twice.
```powershell
npx wrangler d1 execute DB --remote --file database/fill-sales-tables.sql
```
5. Count. It must say **109** and **222**.
```powershell
npx wrangler d1 execute DB --remote --command "SELECT (SELECT count(*) FROM products WHERE zomato_name IS NOT NULL) AS products, (SELECT count(*) FROM prices) AS prices"
```
222, not 236: the 14 "Serves 8" prices wait until the owner confirms them.

## The owner's secret
6. Make a long one in a password manager (32 characters or more) and paste it when asked. Never put it in a file or a chat.
```powershell
npx wrangler secret put MANAGEMENT_TOKEN
```

## Site
7. Merge into `main` and push. Wait about 2 minutes.
8. Check on the live site: the menu shows ₹ prices for Delivery and Pickup, Order online opens, one name copies, and Home comes back without a stuck wave.
9. Open `/owner`, sign in, and save the WhatsApp number and hours if you have them.
10. On your own phones and laptop: Help & Privacy, "How is my information used?", then "Don't count my visits on this device".

## Undo
| What | How |
|---|---|
| The site | `npx wrangler deployments list`, then `npx wrangler rollback VERSION-ID`. Then `git revert -m 1 MERGE-COMMIT` on main and push |
| The prices, names and tables | Nothing to do. The old site doesn't read them, and the old tables were never changed |
| One wrong price, stock or setting | `/owner`, Changes, Undo |
| Damaged data | `npx wrangler d1 time-travel restore DB --timestamp=...`. Everything saved after that time is lost |

## Real phones: 10 checks
1. Home opens, and scrolling is smooth.
2. Menu, tap Pickup, then Delivery. The prices change.
3. Swipe the glass cards.
4. Add 3 desserts and open My order.
5. Copy the first name. It gets a tick, and the next one comes up.
6. Open Zomato, paste it in the search, and find the dessert.
7. Come back. The list is where you left it.
8. Plan by budget: ₹300 for 2, then add a combo.
9. Order with friends: open the link on a second phone and add something.
10. Go back to Home from every page. No orange wave stays.

# Ask the owner
1. WhatsApp number, and who replies on it.
2. Opening hours.
3. Is Zomato's "Serves 4" the same pack as 500 ml, and "Serves 8" the same as 1 L? What does each "Serves 8" cost on Zomato?
4. Are today's Zomato and shop prices right? What are the shop prices for the 10 desserts that aren't on the printed menu?
5. Do Chocolate Factory, Brownie Sundae and Brownie Monster contain egg? Zomato says they do. The site doesn't mention it until you confirm.
6. Who marks items sold out?
7. Will you share Zomato and counter sales every Monday?
8. Does anyone check the email address shown on Celebrations?
9. In what order does Zomato list the desserts inside each section?
10. Can we use real photos or videos of the shop for Our Media?
