// The sales database: prices, the owner's settings, counting, the owner's page and group lists.
// See drizzle/0007_sales_database.sql. Every part has to work, or step aside quietly, when those tables aren't there yet.

// ---------- Prices and settings, for the menu ----------
// The same copy the fill file makes, read straight from the old tables until the new one is there.
const oldPrices = `SELECT z.product_id AS id, 'zomato' AS channel, CASE WHEN p.name LIKE '% · Family Pack' THEN 'Serves 4' ELSE '' END AS size, z.listed_price AS inr, z.observed AS checked
  FROM zomato_prices z JOIN products p ON p.id = z.product_id
  UNION ALL SELECT m.product_id, 'shop', '', m.inr, m.observed FROM printed_menu m WHERE m.product_id IS NOT NULL
  UNION ALL SELECT p.id, 'shop', m.variant, m.inr, m.observed FROM printed_menu m JOIN products p ON p.name = m.name || ' · Family Pack' WHERE m.page = 'F14' AND m.variant IN ('500 ml','1 L')`;
const missing = (e) => /no such (table|column)/i.test(String(e?.message));

const readAll = (statements) => Promise.all(statements.map((s) => s.all()));

async function shopRows(db) {
  try {
    const [products, prices, settings] = await readAll([
      db.prepare("SELECT id,name,category,status,zomato_name AS zomatoName,zomato_section AS section,zomato_sort AS sort,updated FROM products ORDER BY products.rowid"),
      db.prepare("SELECT product_id AS id,channel,size,inr,checked_on AS checked FROM prices"),
      db.prepare("SELECT key,value FROM settings"),
    ]);
    return { products: products.results, prices: prices.results, settings: Object.fromEntries(settings.results.map((s) => [s.key, s.value])) };
  } catch (e) {
    if (!missing(e)) throw e;
    logProblem("sales tables are off", e);
    const { results: products } = await db.prepare("SELECT id,name,category,status,updated FROM products ORDER BY products.rowid").all();
    const { results: prices } = await db.prepare(oldPrices).all();
    return { products, prices, settings: {} };
  }
}

// ---------- Counting: totals only, never a person ----------
const plainEvents = ["visit", "visit_opened", "visit_added", "visit_sent", "menu", "finder", "zomato", "whatsapp", "maps", "call", "draft",
  "taste_chocolate", "taste_berries", "taste_tropical", "taste_classics", "style_scoops", "style_faloodas", "style_shakes", "style_mix",
  "mode_pickup", "copy_name", "popup", "use_again", "use_budget", "use_party", "use_group",
  "budget_under_200", "budget_200_400", "budget_400_800", "budget_over_800"];
const dessertEvents = ["opened", "added", "sent", "wanted"];
const viaNames = ["home", "menu", "swipe", "search", "finder", "more", "popular", "again", "budget", "party", "pair", "group", "link"];
const mostInADay = 20000; // one busy script can't fill the database
const mondayOf = (day) => {
  const d = new Date(day + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
};
const countHour = () => "hour_" + new Date(Date.now() + 19800000).toISOString().slice(11, 13);
const cleanWords = (s) => (typeof s === "string" ? s.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{M}\p{N} ]/gu, " ").replace(/\s+/g, " ").trim() : "");

// Returns the clean packet, or null if anything in it isn't something our own pages send.
function readPacket(v) {
  const known = new Set(seed.map(([id]) => id)),
    list = (x, most) => (x === undefined ? [] : Array.isArray(x) && x.length <= most ? x : null);
  if (Object.keys(v).some((k) => !["t", "d", "p", "s"].includes(k))) return null;
  const totals = list(v.t, 40), desserts = list(v.d, 120), pairs = list(v.p, 28), misses = list(v.s, 5);
  if (!totals || !desserts || !pairs || !misses) return null;
  if (!totals.every((e) => plainEvents.includes(e)) || new Set(totals).size !== totals.length) return null;
  if (!desserts.every((d) => Array.isArray(d) && d.length === 3 && dessertEvents.includes(d[0]) && known.has(d[1]) && viaNames.includes(d[2]))) return null;
  if (new Set(desserts.map((d) => d[0] + d[1])).size !== desserts.length) return null; // once per visit
  if (!pairs.every((p) => Array.isArray(p) && p.length === 2 && p.every((id) => known.has(id)) && p[0] < p[1])) return null;
  if (new Set(pairs.map(String)).size !== pairs.length) return null;
  const words = [...new Set(misses.map(cleanWords))].filter((w) => w.length >= 3 && w.length <= 40 && !/\p{N}{4}/u.test(w));
  return { totals, desserts, pairs, words };
}
async function countPacket(db, packet) {
  const day = today(), week = mondayOf(day), jobs = [];
  const add = (table, columns, rows, key, n = "n") =>
    rows.length &&
    jobs.push(
      db
        .prepare(`INSERT INTO ${table}(${columns},${n}) VALUES ${rows.map((r) => "(" + r.map(() => "?").join(",") + ",1)").join(",")} ON CONFLICT(${key}) DO UPDATE SET ${n}=${n}+1 WHERE ${n}<${mostInADay}`)
        .bind(...rows.flat()),
    );
  const totals = [...packet.totals, ...(packet.totals.includes("visit") ? [countHour()] : [])];
  add("totals", "day,event", totals.map((e) => [day, e]), "day,event", "count");
  // D1 takes 100 values in one statement.
  for (let i = 0; i < packet.desserts.length; i += 24)
    add("dessert_counts", "event,day,product_id,via", packet.desserts.slice(i, i + 24).map(([e, id, via]) => [e, day, id, via]), "event,day,product_id,via");
  add("pair_counts", "week,a,b", packet.pairs.map((p) => [week, ...p]), "week,a,b");
  add("search_misses", "week,words", packet.words.map((w) => [week, w]), "week,words");
  if (jobs.length) await db.batch(jobs);
}
// "Popular this week": real taps, and only once there are enough of them to mean something.
const enoughForPopular = 30;
async function popularNow(db) {
  const { results } = await db
    .prepare("SELECT product_id AS id, sum(n) AS n FROM dessert_counts WHERE event='added' AND day>=date(?,'-6 days') GROUP BY product_id ORDER BY n DESC, product_id")
    .bind(today())
    .all();
  const all = results.reduce((n, r) => n + r.n, 0);
  return all >= enoughForPopular ? results.filter((r) => r.n >= 3).slice(0, 5).map((r) => r.id) : [];
}
// "Goes well with": real pairs from the last 8 weeks. The rules in pairs.js are used until a pair has been seen 5 times.
async function pairsNow(db) {
  const { results } = await db
    .prepare("SELECT a,b,sum(n) AS n FROM pair_counts WHERE week>=date(?,'-56 days') GROUP BY a,b HAVING sum(n)>=5 ORDER BY n DESC LIMIT 60")
    .bind(today())
    .all();
  return results.map((r) => [r.a, r.b]);
}
async function learned(db) {
  try {
    const [popular, pairs] = await Promise.all([popularNow(db), pairsNow(db)]);
    return { popular, pairs };
  } catch (e) {
    if (!missing(e)) logProblem("popular and pairs are off", e);
    return { popular: [], pairs: [] };
  }
}

// ---------- The owner's page ----------
// One long secret, kept in Cloudflare (MANAGEMENT_TOKEN). Signing in gives this browser a signed cookie for 7 days.
// Page scripts can't read the cookie, and changing the secret signs everyone out.
const ownerDays = 7;
async function signature(env, text) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode("owner:" + env.MANAGEMENT_TOKEN), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return Array.from(new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(text))), (x) => x.toString(16).padStart(2, "0")).join("");
}
function sameText(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
const ownerCookie = (value, age) => `__Host-owner=${value}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict`;
async function signedIn(req, env) {
  if (!env.MANAGEMENT_TOKEN || env.MANAGEMENT_TOKEN.length < 32) return false;
  const [, until, sign] = (req.headers.get("cookie") || "").match(/(?:^|; )__Host-owner=(\d{13})\.([0-9a-f]{64})(?:;|$)/) || [];
  return !!until && Number(until) > Date.now() && sameText(sign, await signature(env, until));
}
const settingRules = {
  whatsapp_number: (v) => v === "" || /^91[6-9]\d{9}$/.test(v), // the country code first, as wa.me needs it
  opening_hours: (v) => v.length <= 80 && !/[<>\x00-\x1f]/.test(v),
  zomato_link: (v) => v === "" || /^https:\/\/(www\.)?zomato\.com\/[\w\-/?=&%.]+$/.test(v),
};
const validSize = (s) => typeof s === "string" && /^[\p{L}\p{N}][\p{L}\p{N} .()+/&-]{0,39}$|^$/u.test(s);
const validPrice = (n) => Number.isInteger(n) && n >= 1 && n <= 100000;

async function ownerData(db) {
  const [products, prices, settings, changes] = await readAll([
    db.prepare("SELECT id,name,category,status FROM products ORDER BY rowid"),
    db.prepare("SELECT product_id AS id,channel,size,inr,checked_on AS checked,source FROM prices"),
    db.prepare("SELECT key,value FROM settings"),
    db.prepare("SELECT changes.id AS id,at,what,product_id AS product,name,detail,old,new FROM changes LEFT JOIN products ON products.id=product_id ORDER BY changes.id DESC LIMIT 40"),
  ]);
  return { today: today(), products: products.results, prices: prices.results, settings: Object.fromEntries(settings.results.map((s) => [s.key, s.value])), changes: changes.results };
}
// One change. Returns the statements to run, or null if it makes no sense.
function ownerChange(db, v) {
  const real = seed.some(([id]) => id === v.id),
    channel = ["zomato", "shop"].includes(v.channel);
  if (v.do === "stock" && real && ["available", "sold_out", "unknown"].includes(v.status))
    return [db.prepare("UPDATE products SET status=?,updated=max(?,(SELECT max(updated)+1 FROM products)) WHERE id=?").bind(v.status, Date.now(), v.id)];
  if (v.do === "price" && real && channel && validSize(v.size) && validPrice(v.inr))
    return [
      db
        .prepare("INSERT INTO prices(product_id,channel,size,inr,checked_on,source) VALUES (?,?,?,?,?,'owner') ON CONFLICT(product_id,channel,size) DO UPDATE SET inr=excluded.inr,checked_on=excluded.checked_on,source='owner'")
        .bind(v.id, v.channel, v.size, v.inr, today()),
    ];
  if (v.do === "remove" && real && channel && validSize(v.size))
    return [db.prepare("DELETE FROM prices WHERE product_id=? AND channel=? AND size=?").bind(v.id, v.channel, v.size)];
  // "Checked today" is for prices someone has just looked at. The page sends exactly the ones that were on screen.
  if (v.do === "checked" && channel && Array.isArray(v.ids) && v.ids.length >= 1 && v.ids.length <= 60 && v.ids.every((id) => seed.some(([known]) => known === id)))
    return [
      db.prepare(`UPDATE prices SET checked_on=? WHERE channel=? AND product_id IN (${v.ids.map(() => "?").join(",")})`).bind(today(), v.channel, ...v.ids),
      db.prepare("UPDATE products SET updated=max(?,(SELECT max(updated)+1 FROM products)) WHERE id=?").bind(Date.now(), v.ids[0]),
    ];
  if (v.do === "setting" && Object.hasOwn(settingRules, v.key) && typeof v.value === "string" && settingRules[v.key](v.value.trim()))
    return [
      db.prepare("INSERT INTO settings(key,value,updated) VALUES (?,?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated=excluded.updated").bind(v.key, v.value.trim(), Date.now()),
      db.prepare("UPDATE products SET updated=max(?,(SELECT max(updated)+1 FROM products)) WHERE id='0-0'").bind(Date.now()),
    ];
  return null;
}
// Undo writes the old value back, but only while the new one is still there. The diary records the undo too.
async function ownerUndo(db, id) {
  const row = Number.isInteger(id) && (await db.prepare("SELECT * FROM changes WHERE id=?").bind(id).first());
  if (!row) return null;
  if (row.what === "stock") {
    const now = await db.prepare("SELECT status FROM products WHERE id=?").bind(row.product_id).first();
    return now?.status === row.new ? ownerChange(db, { do: "stock", id: row.product_id, status: row.old }) : null;
  }
  if (row.what === "setting") {
    const now = await db.prepare("SELECT value FROM settings WHERE key=?").bind(row.detail).first();
    return now?.value === row.new ? ownerChange(db, { do: "setting", key: row.detail, value: row.old }) : null;
  }
  const [channel, ...size] = row.detail.split(" "), place = { id: row.product_id, channel, size: size.join(" ") };
  const now = await db.prepare("SELECT inr FROM prices WHERE product_id=? AND channel=? AND size=?").bind(place.id, channel, place.size).first();
  if (String(now?.inr ?? null) !== String(row.new)) return null;
  return ownerChange(db, row.old === null ? { do: "remove", ...place } : { do: "price", ...place, inr: Number(row.old) });
}
async function handleOwner(req, db, env, path) {
  if (path === "/api/owner/login") {
    const v = await input(req, 512);
    if (typeof v?.secret !== "string") return fail(400);
    // The same limit as the owner's token: 10 wrong tries a minute from one network, then wait.
    const status = await ownerCheck(req, db, env, "Bearer " + v.secret.trim());
    if (status !== 200) return fail(status);
    const until = Date.now() + ownerDays * 86400000,
      ok = json({ ok: true });
    ok.headers.append("Set-Cookie", ownerCookie(until + "." + (await signature(env, String(until))), ownerDays * 86400));
    return ok;
  }
  if (path === "/api/owner/logout") {
    const ok = json({ ok: true });
    ok.headers.append("Set-Cookie", ownerCookie("", 0));
    return ok;
  }
  if (!(await signedIn(req, env))) return fail(401);
  try {
    if (path === "/api/owner/data" && req.method === "GET") return json(await ownerData(db));
    if (path !== "/api/owner/change" || req.method !== "POST") return fail(404);
    const v = await input(req, 2048);
    if (!v || typeof v !== "object" || Array.isArray(v)) return fail(400);
    const jobs = v.do === "undo" ? await ownerUndo(db, v.change) : ownerChange(db, v);
    if (!jobs) return fail(v.do === "undo" ? 409 : 400);
    try {
      await db.batch(jobs);
    } catch (e) {
      if (/price with a size and one without/.test(e?.message)) return fail(409);
      throw e;
    }
    forgetMenu();
    return json(await ownerData(db));
  } catch (e) {
    if (missing(e)) return fail(503);
    throw e;
  }
}

// ---------- Group lists: one link, many friends, no names, gone after 24 hours ----------
const groupMost = 40;
const groupCode = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (x) => x.toString(16).padStart(2, "0")).join("");
async function handleGroup(req, db, path) {
  const now = Date.now(),
    v = await input(req, 4096);
  if (!v || typeof v !== "object" || Array.isArray(v)) return fail(400);
  const items = (rows) =>
    Array.isArray(rows) && rows.length <= groupMost && rows.every((x) => x && seed.some(([id]) => id === x.id) && validSize(x.size) && Number.isInteger(x.qty) && x.qty >= 1 && x.qty <= 20) ? rows : null;
  const show = async (id) => json({ items: (await db.prepare("SELECT product_id AS id,size,qty FROM group_items WHERE list_id=? ORDER BY product_id,size").bind(id).all()).results });
  const put = (id, x) =>
    db.prepare("INSERT INTO group_items(list_id,product_id,size,qty) VALUES (?,?,?,?) ON CONFLICT(list_id,product_id,size) DO UPDATE SET qty=min(20,qty+excluded.qty)").bind(id, x.id, x.size, x.qty);
  try {
    if (path === "/api/group/new") {
      const rows = items(v.items ?? []);
      if (!rows) return fail(400);
      if (!(await allowed(req, db, "group", 5))) return fail(429);
      const code = groupCode(), id = await digest("group:" + code), expires = now + 86400000;
      await db.batch([
        db.prepare("DELETE FROM group_lists WHERE expires<=?").bind(now),
        db.prepare("INSERT INTO group_lists(id,expires) VALUES (?,?)").bind(id, expires),
        ...rows.map((x) => put(id, x)),
      ]);
      return json({ code, expires });
    }
    if (typeof v.code !== "string" || !/^[0-9a-f]{32}$/.test(v.code)) return fail(400);
    if (!(await allowed(req, db, "groupuse", 90))) return fail(429);
    const id = await digest("group:" + v.code);
    const list = await db.prepare("SELECT expires FROM group_lists WHERE id=? AND expires>?").bind(id, now).first();
    if (!list) return fail(404);
    if (path === "/api/group/see") return show(id);
    if (path !== "/api/group/set") return fail(404);
    // One tap adds or takes off one, so two friends tapping together are both counted.
    const x = v.item;
    if (!x || !seed.some(([known]) => known === x.id) || !validSize(x.size) || ![1, -1].includes(x.step)) return fail(400);
    if (x.step === 1) {
      const { n } = await db.prepare("SELECT count(*) AS n FROM group_items WHERE list_id=?").bind(id).first();
      if (n >= groupMost && !(await db.prepare("SELECT 1 AS here FROM group_items WHERE list_id=? AND product_id=? AND size=?").bind(id, x.id, x.size).first())) return fail(409);
      await put(id, { ...x, qty: 1 }).run();
    } else
      await db.batch([
        db.prepare("DELETE FROM group_items WHERE list_id=? AND product_id=? AND size=? AND qty<=1").bind(id, x.id, x.size),
        db.prepare("UPDATE group_items SET qty=qty-1 WHERE list_id=? AND product_id=? AND size=?").bind(id, x.id, x.size),
      ]);
    return show(id);
  } catch (e) {
    if (missing(e)) return fail(503);
    throw e;
  }
}
// Every night: searches older than 90 days, and group lists past their 24 hours.
async function cleanShop(db, now) {
  try {
    await db.batch([
      db.prepare("DELETE FROM search_misses WHERE week<date(?,'-90 days')").bind(new Date(now + 19800000).toISOString().slice(0, 10)),
      db.prepare("DELETE FROM group_lists WHERE expires<=?").bind(now),
    ]);
  } catch (e) {
    if (!missing(e)) throw e;
  }
}
