# Seakings customer site
Node 26. Run npm ci, npm run build and npm test. The public folder contains the customer client. The Worker embeds public files and seeds the catalogue from menu.js on first read. Keep product IDs stable. Run npm run db:generate for new schema changes. Do not edit applied migrations.

## Operations
GET /api/menu returns product names, categories, integer shop prices in rupees (null when unknown), shop status and delivery capability. No Zomato inventory connection. Client polls once per minute while visible. Reconfirm shop stock before marking it available.

Private API access stays disabled until MANAGEMENT_TOKEN is set as a Sites runtime secret. Use a randomly generated token with at least 32 bytes from a password manager. Never put it in customer code. From a trusted server send Authorization Bearer with that token.
- POST /api/manage/product with application/json containing id, price (positive whole rupees or null), status (unknown, available, sold_out). Send both fields on every update.
- GET /api/manage/totals returns up to 248 daily aggregate rows, India dates. These are interactions, not orders. No receipt or customer data is stored. Browser events are best effort and can be spoofed. Limits use transient minute-specific hashed network buckets, cleaned on later writes. If network headers are unavailable, traffic shares the bucket.

## Celebrations
Email drafts and copy work without credentials. For direct sending configure MAIL_RELAY_URL (trusted HTTPS endpoint) and MAIL_RELAY_TOKEN (secret) only after verifying sender and recipient. The relay must accept bearer-authenticated JSON POST with to, replyTo, subject and plain text text. Return 2xx only on acceptance. Test end to end before promotion. No background queue or inbox confirmation. Verify retention with the provider. No raw enquiries logged by this app.

## Free-only build
worker/api.js spendLock disables outbound mail even with relay credentials. There is no AI endpoint. App counters stop at 1500 per event type per India day. These are application controls only, not host account billing policies. To restore relay functionality requires deliberate code change and a redeploy in addition to verified credentials.
Warm Workers share public catalogue snapshots for 45 seconds, then check indexed maximum updated before refreshing. Product writes must use the management API to advance the revision. Clients check every minute when visible and send ETags. Changes can take about 105 seconds across instances. No public caching of management responses.
Hosted clients use the version field and ?v= for revalidation where the proxy strips ETags.
