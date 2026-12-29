const security = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(),microphone=(),geolocation=()",
  "Cache-Control": "no-store",
};
const json = (value, status = 200) =>
  Response.json(value, { status, headers: security });
const fail = (status) => json({ error: status }, status);
// Errors go to Workers logs. Quoted text is cut out, and AI errors keep only their
// code, because an AI error can repeat what the customer typed.
function logProblem(problem, error, { detail = true, ...facts } = {}) {
  const text = String(error?.message ?? "");
  const line = { problem, ...facts };
  if (error) line.error = String(error.name || "Error").slice(0, 40);
  if (error && detail) line.detail = text.replace(/(["'`]).*\1/gs, "[cut]").slice(0, 200);
  const code = !detail && text.match(/^(?:\w+: )?(\d{3,5})\b/)?.[1];
  if (code) line.code = code;
  console.error(JSON.stringify(line));
}
const events = [
  "menu",
  "finder",
  "zomato",
  "maps",
  "call",
  "draft",
  "enquiry",
  // AGENT OFF START (uncomment to bring Ask Seakings back)
  // "guide",
  // AGENT OFF END
];
const today = () => new Date(Date.now() + 19800000).toISOString().slice(0, 10);
let ready;
// Each warm instance keeps a short snapshot. Never cache visitor data.
let snapshot,
  pending,
  generation = 0;
const spendLock = true;
async function menuResponse(req, db, env) {
  if (!snapshot || snapshot.until <= Date.now()) {
    const version = generation;
    const job = (pending ??= (async () => {
      await (ready ??= init(db).catch((e) => {
        ready = null;
        throw e;
      }));
      if (snapshot) {
        const { revision } = await db
          .prepare("SELECT MAX(updated) AS revision FROM products")
          .first();
        if (snapshot?.revision === revision && Date.now() < snapshot.refreshPricesAt)
          return { ...snapshot, until: Date.now() + 45000 };
      }
      const { products, prices, settings } = await shopRows(db);
      // AGENT OFF START (uncomment to bring Ask Seakings back)
      // printedForChat = (await db.prepare("SELECT sku,page,variant,name,inr,product_id AS productId,observed FROM printed_menu ORDER BY rowid").all()).results;
      // AGENT OFF END
      const names = new Map(products.map((row) => [row.id, row.name]));
      const renamed = seed.filter(([id, name]) => names.get(id) !== name).map(([id]) => id);
      if (renamed.length) logProblem("menu name does not match", null, { ids: renamed.slice(0, 20) });
      const body = JSON.stringify({
        products: products.map(({ updated, category, ...row }) => row),
        prices: prices.map((p) => [p.id, p.channel, p.size, p.inr, p.checked]),
        settings,
        ...(await learned(db)),
        delivery: delivery(env),
      });
      const version = await digest(body);
      return {
        body: JSON.stringify({ ...JSON.parse(body), version }),
        refreshPricesAt: Date.now() + 300000,
        revision: Math.max(...products.map((row) => row.updated)),
        tag: '"' + version + '"',
        until: Date.now() + 45000,
      };
    })());
    try {
      const result = await job;
      if (version !== generation) return menuResponse(req, db, env);
      snapshot = result;
    } finally {
      if (pending === job) pending = null;
    }
  }
  const headers = {
    ...security,
    "Content-Type": "application/json",
    "Cache-Control": "private,no-cache",
    ETag: snapshot.tag,
  };
  if (new URL(req.url).searchParams.get("v") === snapshot.tag.slice(1, -1))
    return json({ unchanged: true });
  const unchanged = req.headers.get("If-None-Match") === snapshot.tag;
  // Pages opened before the sales database came still ask without "shape=2". They get the shape they know.
  const body = new URL(req.url).searchParams.get("shape") === "2" ? snapshot.body : (snapshot.old ??= oldShape(snapshot.body));
  return new Response(unchanged ? null : body, {
    status: unchanged ? 304 : 200,
    headers,
  });
}
// The chat also answers about things on the printed menu that have no page here, like single toppings.
let printedForChat = null;
function oldShape(body) {
  const { products, prices, delivery, version } = JSON.parse(body);
  const kinds = new Map(seed.map(([id, , category]) => [id, category]));
  const only = (id, channel) => prices.filter((p) => p[0] === id && p[1] === channel);
  return JSON.stringify({
    products: products.map(({ id, name, status }) => {
      const [zomato] = only(id, "zomato");
      return { id, name, category: kinds.get(id), status, price: null, zomatoPrice: zomato?.[3] ?? null, hasOptions: zomato ? Number(zomato[2] !== "") : null, priceDate: zomato?.[4] ?? null };
    }),
    printed: printedForChat?.map((r) => ({ ...r, inr: only(r.productId, "shop").find((p) => !p[2])?.[3] ?? r.inr })) ?? products.flatMap(({ id, name }) =>
      only(id, "shop").map(([, , size, inr]) => (size ? { page: "F14", variant: size, name: name.replace(/ · Family Pack$/, ""), inr, productId: null } : { page: "", variant: "", name, inr, productId: id })),
    ),
    zomatoSizes: [],
    delivery,
    version,
  });
}
function forgetMenu() {
  generation++;
  snapshot = pending = null;
}
const saturated = new Map();

async function init(db) {
  const { n } = await db.prepare("SELECT count(*) AS n FROM products").first();
  if (n === seed.length) return;
  for (let i = 0; i < seed.length; i += 25) {
    const rows = seed.slice(i, i + 25);
    await db
      .prepare(
        "INSERT OR IGNORE INTO products(id,name,category) VALUES " +
          rows.map(() => "(?,?,?)").join(","),
      )
      .bind(...rows.flat())
      .run();
  }
}
async function networkKey(req, kind, now) {
  return kind + ":" + (await digest((req.headers.get("cf-connecting-ip") || "shared") + ":" + now));
}
// Counts wrong owner tokens. After 10 in a minute that network waits, right token or not.
async function ownerCheck(req, db, env, token = req.headers.get("Authorization") || "") {
  const key = await networkKey(req, "owner", Math.floor(Date.now() / 60000));
  const tries = await db.prepare("SELECT hits FROM limits WHERE key=?").bind(key).first();
  if (tries?.hits >= 10) return 429;
  if (await authorized(token, env)) return 200;
  await allowed(req, db, "owner", 10);
  return 403;
}
async function allowed(req, db, kind, max) {
  const now = Math.floor(Date.now() / 60000);
  const key = await networkKey(req, kind, now);
  const hit = await db
    .prepare(
      "INSERT INTO limits(key,expires,hits) VALUES (?,?,1) ON CONFLICT(key) DO UPDATE SET hits=hits+1 WHERE hits<? RETURNING hits",
    )
    .bind(key, now + 1, max)
    .first();
  if (hit?.hits === 1)
    await db.prepare("DELETE FROM limits WHERE expires<=?").bind(now).run();
  return !!hit;
}
async function digest(s) {
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(s),
  );
  return Array.from(new Uint8Array(hash), (x) =>
    x.toString(16).padStart(2, "0"),
  ).join("");
}
async function authorized(token, env) {
  if (!env.MANAGEMENT_TOKEN || env.MANAGEMENT_TOKEN.length < 32) return false;
  const a = await digest(token),
    b = await digest("Bearer " + env.MANAGEMENT_TOKEN);
  let diff = 0;
  for (let i = 0; i < 64; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
async function input(req, limit = 2048) {
  if (
    req.headers.get("content-type")?.split(";")[0] !== "application/json" ||
    !req.body ||
    Number(req.headers.get("content-length")) > limit
  )
    return null;
  const reader = req.body.getReader(),
    bytes = [];
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value.length + bytes.length > limit) {
      reader.cancel();
      return null;
    }
    bytes.push(...value);
  }
  try {
    return JSON.parse(new TextDecoder().decode(new Uint8Array(bytes)));
  } catch {
    return null;
  }
}
function delivery(env) {
  return !!(
    !spendLock &&
    env.MAIL_RELAY_TOKEN &&
    /^https:\/\//.test(env.MAIL_RELAY_URL || "")
  );
}
const record = async (db, event) =>
  db
    .prepare(
      "INSERT INTO totals(day,event,count) VALUES (?,?,1) ON CONFLICT(day,event) DO UPDATE SET count=count+1 WHERE count<1500 RETURNING count",
    )
    .bind(today(), event)
    .first();
async function handle(req, env) {
  const url = new URL(req.url),
    path = url.pathname,
    db = env.DB;
  if (!path.startsWith("/api/")) {
    const file = path === "/" ? "/index.html" : path;
    if (!Object.hasOwn(files, file) || !["GET", "HEAD"].includes(req.method))
      return fail(404);
    const type = {
      html: "text/html; charset=utf-8",
      js: "text/javascript",
      css: "text/css",
      webp: "image/webp",
      png: "image/png",
      woff2: "font/woff2",
      xml: "application/xml",
      txt: "text/plain; charset=utf-8",
    }[file.split(".").pop()];
    const headers = {
      ...security,
      "Content-Type": type,
      "Cache-Control": file.startsWith("/assets/")
        ? "public,max-age=86400"
        : "no-cache",
    };
    headers.ETag = tags[file];
    if (req.headers.get("If-None-Match") === tags[file])
      return new Response(null, { status: 304, headers });
    if (file === "/index.html")
      headers["Content-Security-Policy"] =
        "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-src https://www.google.com; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'";
    return new Response(
      req.method === "HEAD"
        ? null
        : Uint8Array.from(atob(files[file]), (c) => c.charCodeAt(0)),
      { headers },
    );
  }
  if (!db) return fail(503);
  if (path === "/api/menu" && req.method === "GET") {
    return menuResponse(req, db, env);
  }
  if (path.startsWith("/api/owner/")) {
    if (req.method !== "GET" && (req.method !== "POST" || req.headers.get("origin") !== url.origin)) return fail(403);
    return handleOwner(req, db, env, path);
  }
  const admin = path.startsWith("/api/manage/");
  if (admin) {
    const status = await ownerCheck(req, db, env);
    if (status !== 200) return fail(status);
  }
  if (path === "/api/manage/totals" && req.method === "GET")
    return json(
      (
        await db
          .prepare("SELECT * FROM totals ORDER BY day DESC LIMIT 248")
          .all()
      ).results,
    );
  if (req.method !== "POST") return fail(405);
  if (!admin && req.headers.get("origin") !== url.origin) return fail(403);
  if (path.startsWith("/api/group/")) return handleGroup(req, db, path);
  const memoryPaths = ["/api/memory/forget"], // stays on, so old chats can still be erased
    paths = ["/api/events", "/api/enquiries", "/api/manage/product"];
  // AGENT OFF START (uncomment to bring Ask Seakings back)
  // memoryPaths.push("/api/memory/code", "/api/memory/restore", "/api/memory/end");
  // paths.push("/api/chat");
  // AGENT OFF END
  if (![...memoryPaths, ...paths].includes(path))
    return fail(404);
  if (path === "/api/enquiries" && !delivery(env)) return fail(503);
  const v = await input(req, path === "/api/chat" || path === "/api/events" ? 6144 : 2048);
  if (!v || typeof v !== "object" || Array.isArray(v)) return fail(400);
  // AGENT OFF START (uncomment to bring Ask Seakings back)
  // if (path === "/api/chat") return handleChat(req, db, env, v);
  // AGENT OFF END
  if (memoryPaths.includes(path)) return handleMemory(req, db, path, v);
  // One small packet when a visit is put away. The single events below are from pages opened before this.
  if (path === "/api/events" && !("event" in v)) {
    const packet = readPacket(v);
    if (!packet) return fail(400);
    if (!(await allowed(req, db, "count", 60))) return fail(429);
    try {
      await countPacket(db, packet);
    } catch (e) {
      if (!missing(e)) throw e;
    }
    return json({ ok: true });
  }
  if (path === "/api/events") {
    if (
      !events.includes(v.event) ||
      v.event === "enquiry" ||
      Object.keys(v).length !== 1
    )
      return fail(400);
    if (saturated.get(v.event) === today()) return fail(429);
  }
  if (!(await allowed(req, db, path, path === "/api/enquiries" ? 3 : 60)))
    return fail(429);
  if (admin) {
    if (
      !seed.some(([id]) => id === v.id) ||
      !["unknown", "available", "sold_out"].includes(v.status) ||
      !(
        v.price === null ||
        (Number.isInteger(v.price) && v.price > 0 && v.price <= 100000)
      )
    )
      return fail(400);
    await (ready ??= init(db).catch((e) => {
      ready = null;
      throw e;
    }));
    await db
      .prepare(
        "UPDATE products SET status=?,price=?,updated=max(?,(SELECT MAX(updated)+1 FROM products)) WHERE id=?",
      )
      .bind(v.status, v.price, Date.now(), v.id)
      .run();
    // The price column is no longer read. The shop's price lives in the prices table.
    try {
      const price = v.price === null ? { do: "remove" } : { do: "price", inr: v.price };
      for (const job of ownerChange(db, { ...price, id: v.id, channel: "shop", size: "" })) await job.run();
    } catch (e) {
      if (!missing(e)) throw e;
    }
    forgetMenu();
    return json({ ok: true });
  }
  if (path === "/api/events") {
    const result = await record(db, v.event);
    if (!result || result.count >= 1500) saturated.set(v.event, today());
    if (!result) return fail(429);
    return json({ ok: true });
  }
  const valid = (s, n) =>
    typeof s === "string" &&
    s.trim().length > 0 &&
    s.length <= n &&
    !/[\x00-\x1f\x7f]/.test(s);
  if (
    !valid(v.occasion, 60) ||
    !valid(v.date, 10) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(v.date) ||
    !Number.isFinite(Date.parse(v.date)) ||
    new Date(v.date).toISOString().slice(0, 10) !== v.date ||
    v.date < today() ||
    !Number.isInteger(v.guests) ||
    v.guests < 1 ||
    v.guests > 10000 ||
    (v.flavour !== "" && !valid(v.flavour, 100)) ||
    !valid(v.reply, 254) ||
    !/^\S+@[^@\s]+\.[^@\s]+$/.test(v.reply) ||
    v.consent !== true
  )
    return fail(400);
  if (!delivery(env)) return fail(503);
  const response = await fetch(env.MAIL_RELAY_URL, {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(8000),
    headers: {
      Authorization: "Bearer " + env.MAIL_RELAY_TOKEN,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      to: "tryseakings@gmail.com",
      replyTo: v.reply,
      subject: "Seakings celebration enquiry",
      text: [v.occasion, v.date, v.guests + " guests", v.flavour].join("\n"),
    }),
  });
  if (!response.ok) {
    logProblem("mail relay failed", null, { status: response.status });
    return fail(502);
  }
  await record(db, "enquiry").catch(() => {});
  return json({ accepted: true }, 202);
}
export default {
  async fetch(req, env) {
    try {
      return await handle(req, env);
    } catch (e) {
      logProblem(req.method + " " + new URL(req.url).pathname.slice(0, 40) + " failed", e);
      return fail(503);
    }
  },
  // Keeps the promise on the Help page: chats go after 30 days, even in a quiet month.
  async scheduled(event, env) {
    try {
      const now = Date.now();
      await env.DB.prepare("DELETE FROM limits WHERE expires<=?").bind(Math.floor(now / 60000)).run();
      await cleanShop(env.DB, now);
      if (await memoryReady(env.DB)) await cleanMemory(env.DB, now, true);
    } catch (e) {
      logProblem("nightly cleanup failed", e);
      throw e; // Cloudflare then shows the run as failed.
    }
  },
};
