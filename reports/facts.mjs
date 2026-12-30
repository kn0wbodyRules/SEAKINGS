// Turns the database's totals into the facts of one week or one month. It only reads.
// Two rules everywhere: taps are not sales, and nothing is called a pattern when luck could explain it.
import { addDays, isMonday } from "./db.mjs";

// ---------- The period ----------
export function periodOf(text) {
  if (isMonday(text)) return { kind: "week", name: text, weeks: [text], before: [addDays(text, -7)] };
  if (/^\d{4}-(0[1-9]|1[0-2])$/.test(text)) {
    // A month is the weeks whose Monday falls in it, so weekly sales always add up.
    const mondays = (month) => Array.from({ length: 31 }, (_, i) => month + "-" + String(i + 1).padStart(2, "0")).filter(isMonday);
    const [y, m] = text.split("-").map(Number);
    return { kind: "month", name: text, weeks: mondays(text), before: mondays(m === 1 ? y - 1 + "-12" : y + "-" + String(m - 1).padStart(2, "0")) };
  }
  throw Error("Use a Monday, like 2027-01-25, or a month, like 2027-01.");
}
const list = (weeks) => weeks.map((w) => `'${w}'`).join(",");

// ---------- Is it more than luck? ----------
// The chance of seeing this few (or this many) adds if the dessert were as good as the average one.
const logFact = (() => {
  const known = [0];
  return (n) => {
    for (let i = known.length; i <= n; i++) known[i] = known[i - 1] + Math.log(i);
    return known[n];
  };
})();
export function chance(x, n, p, side) {
  if (!n || p <= 0 || p >= 1) return 1;
  let sum = 0;
  for (let k = side === "few" ? 0 : x; k <= (side === "few" ? x : n); k++) sum += Math.exp(logFact(n) - logFact(k) - logFact(n - k) + k * Math.log(p) + (n - k) * Math.log(1 - p));
  return Math.min(1, sum);
}
// Two shares, before and after.
export function differs(a, n, b, m) {
  if (n < 20 || m < 20) return false;
  const p = (a + b) / (n + m), se = Math.sqrt(p * (1 - p) * (1 / n + 1 / m));
  return se > 0 && Math.abs(a / n - b / m) / se > 2.58; // 1 in 100 by luck
}
const per100 = (a, n) => (n ? Math.round((100 * a) / n) : null);
const sum = (rows, key) => rows.reduce((n, r) => n + (r[key] ?? 0), 0);
// Empty is not zero: a sum of things nobody shared stays empty.
const known = (rows, key) => (rows.some((r) => r[key] !== null) ? sum(rows, key) : null);

export function queriesFor(period) {
  const now = list(period.weeks), old = list(period.before), last = period.weeks.at(-1), first = period.weeks[0];
  const four = list([0, 1, 2, 3].map((i) => addDays(last, -7 * i))), eight = list([0, 1, 2, 3, 4, 5, 6, 7].map((i) => addDays(last, -7 * i)));
  return {
    days: `SELECT * FROM visit_days WHERE week IN (${now},${old},${eight}) ORDER BY day`,
    totals: `SELECT CASE WHEN date(day,'weekday 0','-6 days') IN (${now}) THEN 'now' ELSE 'old' END AS part, event, sum(count) AS n FROM totals WHERE date(day,'weekday 0','-6 days') IN (${now},${old}) GROUP BY 1,2`,
    desserts: `SELECT CASE WHEN week IN (${now}) THEN 'now' ELSE 'old' END AS part, product_id AS id, sum(opened) AS opened, sum(added) AS added, sum(sent) AS sent, sum(wanted) AS wanted FROM dessert_weeks WHERE week IN (${now},${old}) GROUP BY 1,2`,
    recent: `SELECT product_id AS id, sum(opened) AS opened, sum(added) AS added, sum(wanted) AS wanted FROM dessert_weeks WHERE week IN (${four}) GROUP BY 1`,
    via: `SELECT via, event, sum(n) AS n FROM dessert_counts WHERE date(day,'weekday 0','-6 days') IN (${now}) GROUP BY 1,2`,
    pairs: `SELECT a, b, sum(n) AS n FROM pair_counts WHERE week IN (${now}) GROUP BY 1,2 HAVING sum(n)>=3 ORDER BY n DESC LIMIT 8`,
    misses: `SELECT words, sum(n) AS n FROM search_misses WHERE week IN (${now}) GROUP BY 1 ORDER BY n DESC, words LIMIT 10`,
    sales: `SELECT week, channel, orders, inr, menu_opens, bad_orders, rating, note FROM weekly_sales WHERE week IN (${now},${old},${eight}) ORDER BY week`,
    dishes: `SELECT CASE WHEN week IN (${now}) THEN 'now' ELSE 'old' END AS part, product_id AS id, sum(sold) AS sold FROM weekly_dish_sales WHERE week IN (${now},${old}) GROUP BY 1,2`,
    ideas: `SELECT week, slot, kind, product_id AS id, say, because, done_on FROM suggestions WHERE week IN (${old},${now},${four}) ORDER BY week, slot`,
    changes: `SELECT date(at/1000,'unixepoch','+330 minutes') AS day, product_id AS id, detail, CAST(old AS INTEGER) AS old, CAST(new AS INTEGER) AS new FROM changes WHERE what='price' AND old IS NOT NULL AND new IS NOT NULL AND date(at/1000,'unixepoch','+330 minutes') BETWEEN date('${first}','-14 days') AND date('${last}','+6 days') ORDER BY at`,
    around: `SELECT day, product_id AS id, sum(CASE event WHEN 'opened' THEN n ELSE 0 END) AS opened, sum(CASE event WHEN 'added' THEN n ELSE 0 END) AS added FROM dessert_counts WHERE day BETWEEN date('${first}','-28 days') AND date('${last}','+6 days') AND product_id IN (SELECT product_id FROM changes WHERE what='price') GROUP BY 1,2`,
    special: `SELECT starts, ends, kind, name FROM shop_days WHERE starts<=date('${last}','+6 days') AND ends>='${period.before[0] ?? first}' ORDER BY starts`,
    products: `SELECT p.id, p.name, p.category, p.status, (SELECT min(inr) FROM prices WHERE product_id=p.id AND channel='zomato') AS zomato, (SELECT min(inr) FROM prices WHERE product_id=p.id AND channel='shop') AS shop FROM products p ORDER BY p.rowid`,
    checks: `SELECT channel, count(*) AS n, min(checked_on) AS oldest, sum(checked_on<date('${last}','-8 days')) AS stale FROM prices GROUP BY 1`,
  };
}
export async function readFacts(period, read) {
  const queries = queriesFor(period), names = Object.keys(queries), results = await read(Object.values(queries));
  return makeFacts(period, Object.fromEntries(names.map((n, i) => [n, results[i]])));
}

export function makeFacts(period, raw) {
  const product = new Map(raw.products.map((p) => [p.id, p])), name = (id) => product.get(id)?.name ?? id;
  const part = (rows, which) => rows.filter((r) => r.part === which);
  const inWeeks = (rows, weeks) => rows.filter((r) => weeks.includes(r.week));

  // The path: visits, opened something, added something, left with a list.
  const path = (weeks) => {
    const days = inWeeks(raw.days, weeks), total = { days: days.filter((d) => d.visits).length, visits: sum(days, "visits"), opened: sum(days, "opened"), added: sum(days, "added"), sent: sum(days, "sent") };
    return { ...total, weeks: weeks.length, perWeek: Math.round(total.visits / (weeks.length || 1)), openedOf100: per100(total.opened, total.visits), addedOf100: per100(total.added, total.visits), sentOf100: per100(total.sent, total.visits) };
  };
  const now = path(period.weeks), old = path(period.before);
  const enough = now.days >= 7 && now.visits >= 100;

  // Every dessert, now and before.
  const oldD = new Map(part(raw.desserts, "old").map((d) => [d.id, d])), sold = new Map(part(raw.dishes, "now").map((d) => [d.id, d.sold])), soldOld = new Map(part(raw.dishes, "old").map((d) => [d.id, d.sold]));
  const desserts = part(raw.desserts, "now").map((d) => ({ ...d, part: undefined, name: name(d.id), category: product.get(d.id)?.category, price: product.get(d.id)?.zomato ?? null, before: oldD.get(d.id) ?? null, sold: raw.dishes.length ? (sold.get(d.id) ?? null) : null }));
  const opened = sum(desserts, "opened"), added = sum(desserts, "added"), usual = opened ? added / opened : 0;
  const recentOpened = sum(raw.recent, "opened"), recentUsual = recentOpened ? sum(raw.recent, "added") / recentOpened : 0;
  // Many desserts are looked at together, so each has to be surprising by itself: 1 in 1,000, not 1 in 20.
  const surprising = 0.001;
  const looked = desserts.filter((d) => d.opened >= 20 && !d.wanted && chance(d.added, d.opened, usual, "few") < surprising).sort((a, b) => b.opened * usual - b.added - (a.opened * usual - a.added)).slice(0, 5);
  const middle = [...raw.recent].map((r) => r.opened).sort((a, b) => a - b)[Math.floor(raw.recent.length * 0.75)] ?? 0;
  const gems = raw.recent
    .filter((r) => r.opened >= 20 && r.opened <= Math.max(middle, 80) && product.get(r.id)?.status !== "sold_out" && chance(r.added, r.opened, recentUsual, "many") < surprising)
    .map((r) => ({ id: r.id, name: name(r.id), category: product.get(r.id)?.category, opened: r.opened, added: r.added }))
    .sort((a, b) => b.added / b.opened - a.added / a.opened)
    .slice(0, 5);

  // Four groups, by how many look and how many of those add it.
  const seen = desserts.filter((d) => d.opened >= 20), typical = [...seen].sort((a, b) => a.opened - b.opened)[Math.floor(seen.length / 2)]?.opened ?? 0;
  const groups = { stars: [], looked: [], gems: [], quiet: [] };
  // Only desserts that are clearly better or worse than usual get a label. The rest are simply normal.
  for (const d of seen) {
    const many = chance(d.added, d.opened, usual, "many") < 0.02, few = chance(d.added, d.opened, usual, "few") < 0.02;
    if (many || few) groups[d.opened >= typical ? (many ? "stars" : "looked") : many ? "gems" : "quiet"].push(d.name);
  }

  const categories = [...new Set(raw.products.map((p) => p.category))].map((category) => {
    const rows = desserts.filter((d) => d.category === category), before = part(raw.desserts, "old").filter((d) => product.get(d.id)?.category === category);
    return { category, opened: sum(rows, "opened"), added: sum(rows, "added"), addedOf100: per100(sum(rows, "added"), sum(rows, "opened")), addedBefore: sum(before, "added"), sold: raw.dishes.length ? known(rows, "sold") : null };
  }).filter((c) => c.opened).sort((a, b) => b.added - a.added);

  // Which part of the site brings lists.
  const via = [...new Set(raw.via.map((v) => v.via))].map((v) => {
    const n = (event) => raw.via.find((r) => r.via === v && r.event === event)?.n ?? 0;
    return { via: v, opened: n("opened"), added: n("added"), sent: n("sent") };
  }).sort((a, b) => b.sent - a.sent || b.added - a.added);

  const event = (e, which = "now") => part(raw.totals, which).find((t) => t.event === e)?.n ?? 0;
  const pick = (start) => part(raw.totals, "now").filter((t) => t.event.startsWith(start)).map((t) => ({ what: t.event.slice(start.length), n: t.n, before: event(t.event, "old") })).sort((a, b) => b.n - a.n);
  const hours = Array.from({ length: 24 }, (_, h) => ({ hour: h, n: event("hour_" + String(h).padStart(2, "0")) }));
  const lastFour = [0, 1, 2, 3].map((i) => addDays(period.weeks.at(-1), -7 * i));
  const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map((weekday, i) => {
    const days = inWeeks(raw.days, lastFour).filter((d) => (new Date(d.day + "T00:00:00Z").getUTCDay() + 6) % 7 === i && d.visits);
    return { weekday, average: days.length ? Math.round(sum(days, "visits") / days.length) : null };
  });

  // What was really sold. Weeks can be missing, so a month compares the average of the weeks that were shared.
  const money = (weeks) => Object.fromEntries(["zomato", "shop", "whatsapp"].map((channel) => {
    const rows = inWeeks(raw.sales, weeks).filter((s) => s.channel === channel), n = rows.length || null;
    if (!n) return [channel, null];
    const orders = known(rows, "orders"), inr = known(rows, "inr"), both = rows.filter((r) => r.orders && r.inr !== null), opens = rows.filter((r) => r.menu_opens && r.orders !== null), bad = rows.filter((r) => r.bad_orders !== null && r.orders);
    return [channel, { weeks: n, orders, inr, ordersPerWeek: orders === null ? null : orders / n, inrPerWeek: inr === null ? null : inr / n, average: both.length ? Math.round(sum(both, "inr") / sum(both, "orders")) : null,
      ordersPer100Opens: opens.length ? Math.round((1000 * sum(opens, "orders")) / sum(opens, "menu_opens")) / 10 : null, badPer100: bad.length ? Math.round((1000 * sum(bad, "bad_orders")) / sum(bad, "orders")) / 10 : null, rating: rows.filter((r) => r.rating !== null).at(-1)?.rating ?? null, notes: rows.map((r) => r.note).filter(Boolean) }];
  }));
  const sales = money(period.weeks), salesBefore = money(period.before);
  // Why the money moved: more orders, or bigger ones. Per week, so months of 4 and 5 weeks compare fairly.
  const why = Object.fromEntries(Object.entries(sales).map(([channel, s]) => {
    const b = salesBefore[channel];
    if (!s?.ordersPerWeek || !b?.ordersPerWeek || s.inrPerWeek === null || b.inrPerWeek === null) return [channel, null];
    const a0 = b.inrPerWeek / b.ordersPerWeek, a1 = s.inrPerWeek / s.ordersPerWeek;
    return [channel, { change: Math.round(s.inrPerWeek - b.inrPerWeek), fromOrders: Math.round((s.ordersPerWeek - b.ordersPerWeek) * a0), fromSize: Math.round((a1 - a0) * s.ordersPerWeek) }];
  }));

  // Wanted on the site, hardly sold: only where the owner shared dessert sales.
  const soldAll = sum([...sold.values()].map((s) => ({ s })), "s");
  const hardlySold = soldAll >= 50 ? desserts.filter((d) => d.added >= 15 && d.added / added > (3 * (d.sold ?? 0)) / soldAll).map((d) => ({ id: d.id, name: d.name, added: d.added, sold: d.sold ?? 0 })).sort((a, b) => b.added - a.added).slice(0, 5) : [];

  // A price change: 14 days before it, against the days after it. "After", never "because".
  const priceChanges = raw.changes.map((c) => {
    const days = raw.around.filter((r) => r.id === c.id), until = (from, to) => days.filter((d) => d.day >= from && d.day <= to);
    const b = until(addDays(c.day, -14), addDays(c.day, -1)), a = until(addDays(c.day, 1), addDays(c.day, 14));
    const bo = sum(b, "opened"), ba = sum(b, "added"), ao = sum(a, "opened"), aa = sum(a, "added");
    return { ...c, name: name(c.id), before: { opened: bo, added: ba, addedOf100: per100(ba, bo) }, after: { opened: ao, added: aa, addedOf100: per100(aa, ao) }, enough: bo >= 20 && ao >= 20, clear: differs(ba, bo, aa, ao) };
  });

  // Did the last ideas work?
  const ideas = raw.ideas.filter((i) => period.before.includes(i.week) && !period.weeks.includes(i.week)).map((i) => {
    const d = desserts.find((x) => x.id === i.id), b = oldD.get(i.id);
    const measures = {
      move_up: d && b && [["opened", b.opened, d.opened], ["added", b.added, d.added]], price: d && b && [["added of 100 who opened it", per100(b.added, b.opened), per100(d.added, d.opened)]],
      stock_up: b && [["wanted while sold out", b.wanted, d?.wanted ?? 0]], combo: d && b && [["left on a list", b.sent, d.sent]],
    }[i.kind] || [];
    if (i.id && (sold.has(i.id) || soldOld.has(i.id))) measures.push(["really sold", soldOld.get(i.id) ?? null, sold.get(i.id) ?? null]);
    return { ...i, name: i.id ? name(i.id) : null, measures: i.done_on ? measures.map(([what, before, after]) => ({ what, before, after })) : [] };
  });

  const facts = {
    period, enough, now, old, path: raw.days.filter((d) => period.weeks.includes(d.week)).map(({ day, visits, sent }) => ({ day, visits, sent })),
    usualOf100: per100(added, opened),
    mostWanted: [...desserts].sort((a, b) => b.added - a.added || b.opened - a.opened).filter((d) => d.added).slice(0, 8),
    looked, gems, groups, categories,
    soldOut: desserts.filter((d) => d.wanted >= 3).sort((a, b) => b.wanted - a.wanted).slice(0, 5),
    misses: raw.misses, pairs: raw.pairs.map((p) => ({ ...p, names: [name(p.a), name(p.b)] })), via,
    taste: pick("taste_"), style: pick("style_"), budgets: pick("budget_"), pickup: event("mode_pickup"),
    hours, weekdays, sales, salesBefore, why, hardlySold, priceChanges, ideas, special: raw.special, checks: raw.checks,
    recentIdeas: raw.ideas.map((i) => i.kind + "|" + (i.id ?? i.say)),
  };
  facts.proposals = enough ? proposals(facts) : [];
  return facts;
}

// Up to three things to try, each with its number, and never the same one two weeks in a row. We propose, a person chooses.
export function proposals(f) {
  const all = [], days = f.period.kind;
  for (const d of f.soldOut) if (d.wanted >= 5) all.push({ kind: "stock_up", id: d.id, dessert: d.name, weight: d.wanted * 3, say: `Make more ${d.name}`, because: `${d.wanted} visits wanted it while it was sold out this ${days}` });
  for (const d of f.looked) all.push({ kind: "price", id: d.id, dessert: d.name, weight: (d.opened * f.usualOf100) / 100 - d.added, say: `Look at ${d.name}: ${d.price ? "is ₹" + d.price + " clear, and is the photo right?" : "it has no price on the site"}`, because: `${d.opened} opened it, ${d.added} added it. The usual is ${f.usualOf100} of 100` });
  for (const d of f.gems) all.push({ kind: "move_up", id: d.id, dessert: d.name, weight: d.added, say: `Put ${d.name} first in ${d.category}`, because: `${d.added} of the ${d.opened} who opened it added it, in 4 weeks` });
  for (const m of f.misses) if (m.n >= 5) all.push({ kind: "new_dessert", id: null, dessert: "", weight: m.n * 2, say: `Think about adding “${m.words}”`, because: `${m.n} visits searched for it and found nothing this ${days}` });
  for (const p of f.pairs) if (p.n >= 5) all.push({ kind: "combo", id: p.a, dessert: p.names[0], weight: p.n * 1.5, say: `Try a combo: ${p.names.join(" with ")}`, because: `They were together in ${p.n} lists this ${days}` });
  const chosen = [];
  for (const x of all.sort((a, b) => b.weight - a.weight)) {
    if (chosen.length === 3) break;
    if (f.recentIdeas.includes(x.kind + "|" + (x.id ?? x.say)) || chosen.some((c) => c.kind === x.kind || (x.id && c.id === x.id))) continue;
    chosen.push(x);
  }
  return chosen.map(({ weight, ...x }) => x);
}
