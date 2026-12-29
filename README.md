# Seakings customer site
Node 26. Run npm ci and npm test, which builds first and then runs every test. The public folder contains the customer client. The Worker embeds public files and seeds the catalogue from menu.js on first read. Keep product IDs stable. Run npm run db:generate for new schema changes. Do not edit applied migrations.

## Operations
GET /api/menu returns product names, categories, integer shop prices in rupees (null when unknown), shop status and delivery capability. No Zomato inventory connection. Client polls once per minute while visible. Reconfirm shop stock before marking it available.

Private API access stays disabled until MANAGEMENT_TOKEN is set as a Sites runtime secret. Use a randomly generated token with at least 32 bytes from a password manager. Never put it in customer code. From a trusted server send Authorization Bearer with that token.
- POST /api/manage/product with application/json containing id, price (positive whole rupees or null), status (unknown, available, sold_out). Send both fields on every update.
- GET /api/manage/totals returns up to 248 daily aggregate rows, India dates. These are interactions, not orders. No receipt or customer data is stored. Browser events are best effort and can be spoofed. Limits use transient minute-specific hashed network buckets, cleaned on later writes. If network headers are unavailable, traffic shares the bucket.

## Celebrations
Email drafts and copy work without credentials. For direct sending configure MAIL_RELAY_URL (trusted HTTPS endpoint) and MAIL_RELAY_TOKEN (secret) only after verifying sender and recipient. The relay must accept bearer-authenticated JSON POST with to, replyTo, subject and plain text text. Return 2xx only on acceptance. Test end to end before promotion. No background queue or inbox confirmation. Verify retention with the provider. No raw enquiries logged by this app.

## Free-only build
worker/api.js spendLock disables outbound mail even with relay credentials. POST /api/chat sends menu questions and up to three recent exchanges to Workers AI. D1 reserves up to 80 calls per India day across this site, 30 messages per visitor per day, 8 per visitor per minute and 15 per IP per minute. The shared account allowance also covers other Workers. Preferences stay in the browser. App counters stop at 1500 per event type per India day. These are application controls only, not host account billing policies. To restore relay functionality requires deliberate code change and a redeploy in addition to verified credentials.
Warm Workers share public catalogue snapshots for 45 seconds, then check indexed maximum updated before refreshing. Product writes must use the management API to advance the revision. Clients check every minute when visible and send ETags. Changes can take about 105 seconds across instances. No public caching of management responses.
Hosted clients use the version field and ?v= for revalidation where the proxy strips ETags.

## Standalone Cloudflare deployment (independent of ChatGPT Sites)

Use a Cloudflare Workers Free account, Node 26 and the included Wrangler CLI. The public directory is served by Workers Static Assets. The Worker handles API routes. No AI key, email token, custom domain or paid plan is required.

From a fresh clone in PowerShell run:

```powershell
npm ci
npm test
npx wrangler deploy --dry-run -c wrangler.example.json
npx wrangler d1 migrations apply DB --local -c wrangler.example.json
npx wrangler dev -c wrangler.example.json
```

Stop the local preview before deploying. For first deployment:

```powershell
npx wrangler login
npx wrangler d1 create seakings
Copy-Item wrangler.example.json wrangler.local.json
```

Replace the all-zero database_id in wrangler.local.json with the new D1 ID. Keep that local file out of Git. Check that the selected account and database are correct.

```powershell
node build.mjs --cloudflare
npx wrangler d1 migrations apply DB --remote -c wrangler.local.json
npx wrangler deploy -c wrangler.local.json
```

Check /api/menu at the returned workers.dev URL for 109 products. The first request seeds the catalogue with unknown stock and null prices. Existing live database contents, analytics and runtime secrets are separate from this repository. Migrate any required live records separately before switching traffic. Rebuild and deploy again after source changes. No GitHub auto-deploy is configured.

The public folder alone is a static preview. It cannot run the database, events or management endpoints.

## Prices, the owner page and reports
Prices live in one table, `prices`, with a row for each dessert, channel (zomato or shop) and size. The old tables (zomato_prices, zomato_sizes, printed_menu) are kept as the way back and are no longer read. `/owner` changes prices, stock and shop details with the MANAGEMENT_TOKEN secret, and every change can be undone. Release steps and questions for the owner: RELEASE.md. Weekly and monthly reports: reports/README.md. The AI chat is off: AGENT-RESTORE.md.

## Refreshing Zomato prices
Copy the newest seakings-kattur-zomato-prices CSV, look at each price on Zomato, and write today's date only on rows you checked. Never change only the date: it would show an old price as new. Then `node import-prices.mjs NEW-FILE.csv` checks it and writes .wrangler/prices.sql.

Family Packs go in seakings-kattur-zomato-sizes.csv, one row for each size, named as Zomato names it: Serves 4 and Serves 8. `node import-sizes.mjs` skips rows with no price and writes .wrangler/sizes.sql. Both files need migration 0007 first.

The menu and My order show a Zomato price for 30 days. After 7 days, the day it was checked goes beside it.

## Backup and undo
**Before each release, back up the live database.** The file goes in .wrangler, which Git ignores. It holds customer chats, so delete it when you no longer need it.

```powershell
npx wrangler d1 export DB --remote --output .wrangler/backup-YYYY-MM-DD.sql
```

**If a release goes wrong, undo the site first.** Find the version that worked, then go back to it. This changes the code and pages only, not the database. Then revert the commit on main too, or the next build brings the problem back.

```powershell
npx wrangler deployments list
npx wrangler rollback VERSION-ID
```

**Only if the data itself is damaged,** put the database back to a time before the problem. Everything saved after that time is lost, so back up first. Cloudflare keeps this history for 7 days on the free plan.

```powershell
npx wrangler d1 time-travel restore DB --timestamp=2026-12-25T10:00:00+05:30
```

To check a backup, load it into an empty local database: `npx wrangler d1 execute DB --local --persist-to .wrangler/check --file .wrangler/backup-YYYY-MM-DD.sql`

## Current Worker and continuous deployment
The standalone production Worker is seakings. The tracked wrangler.jsonc contains the production D1 binding identifier, not an access credential. For a separate installation use your own database and config as explained above. In Workers Builds connect kn0wbodyRules/SEAKINGS, branch main, root directory, build command npm run build:cloudflare, deploy command npx wrangler deploy. Use Node 26 (NODE_VERSION=26). Disable non-production builds unless you have an isolated preview database. Review and apply future D1 migrations separately before releasing dependent code. The build runs tests against in-memory SQLite only.
