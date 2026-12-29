# Bringing Ask Seakings back

The AI chat is switched off, not deleted. Its files, tests, tables and settings are all still here.
Every place where it was unplugged is marked `AGENT OFF START` and `AGENT OFF END`.

## The quick way
```powershell
node agent-on.mjs
```
It uncomments every place listed below. Then do "Check it works".

## By hand, in this order
1. **`wrangler.jsonc`**: the `"ai"` line. It lets the Worker call Cloudflare's AI.
2. **`build.mjs`**: the `worker/chat.js` line. It puts the chat in the Worker.
3. **`worker/api.js`**: four blocks. The `guide` counter, the printed menu for the chat, the chat and taste code addresses, and the line that calls `handleChat`.
4. **`public/live.js`**: two blocks. The line that counts chat opens, and the older price shape the chat reads.
5. **`public/app.js`**: two `guide.close()` lines, and the old privacy text. Then delete the block marked `ONLY WHILE THE AGENT IS OFF`, or Help & Privacy says two different things.
6. **`public/index.html`**: four blocks. The chat's scripts and style, `guide-page.js`, the round `#ask` button, and the `#guide` window.

Quick help hides itself as soon as `#ask` is back, so leave it alone.

## Check it works
```powershell
npm run test:agent
```
It runs the chat's own 140 tests on a copy with the chat switched on. It never changes your files, so run it any time to be sure the way back still works.

After switching the chat on here, also:
- Change `wrangler.example.json` only if you deploy with it. It never had the AI line.
- `agent-off.test.mjs` fails now, because it checks that the chat is off. Delete it.
- Open the site, tap the round button, and ask "mango falooda price".
- Try Forget me in the chat's ••• menu.
- Check Cloudflare's free AI allowance before releasing. The chat stops at 80 AI calls a day.
- **Prices:** the chat hides a Zomato price after 7 days (`fixedPrice` in `sales.js`), but the menu shows it for 30. Make them match first.
