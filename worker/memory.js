// Ask Seakings memory: one anonymous taste note per person, kept in D1.
// Stores tastes only. Never names, phone numbers, email addresses or health details.
const memoryDay = 86400000;
const memoryRules = {
  turnsKept: 30 * memoryDay, // raw chat turns
  noteKept: 183 * memoryDay, // about 6 months with no visits
  recentWindow: 12 * 3600000, // turns the model sees as "this conversation"
  conversationGap: 30 * 60000, // a pause this long ends a conversation
  recentTurns: 12, // six exchanges
};
const codeAlphabet = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"; // no 0, O, 1, I or L
let lastMemoryCleanup = 0;

function randomText(bytes) {
  const raw = crypto.getRandomValues(new Uint8Array(bytes));
  return btoa(String.fromCharCode(...raw))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}
function makeTasteCode() {
  let out = "";
  while (out.length < 6) {
    for (const b of crypto.getRandomValues(new Uint8Array(12))) {
      // 248 is the largest multiple of 31 below 256, so every letter is equally likely.
      if (b < 248 && out.length < 6) out += codeAlphabet[b % 31];
    }
  }
  return "SEA-" + out;
}
function normalTasteCode(value) {
  if (typeof value !== "string" || value.length > 20) return null;
  const raw = value.toUpperCase().replace(/[\s-]/g, "").replace(/^SEA/, "");
  if (raw.length !== 6 || [...raw].some((c) => !codeAlphabet.includes(c)))
    return null;
  return "SEA-" + raw;
}
const validToken = (t) => typeof t === "string" && /^[A-Za-z0-9_-]{32,64}$/.test(t);

function readNote(text) {
  try {
    const note = JSON.parse(text || "{}");
    return note && typeof note === "object" && !Array.isArray(note) ? note : {};
  } catch {
    return {};
  }
}

// A missing table (migration not applied yet) turns memory off instead of breaking chat.
async function memoryReady(db) {
  try {
    await db.prepare("SELECT 1 FROM visitors LIMIT 1").first();
    return true;
  } catch (e) {
    logProblem("chat memory is off", e);
    return false;
  }
}

async function loadVisitor(db, token) {
  if (!validToken(token)) return null;
  const id = await digest("visitor:" + token);
  const row = await db
    .prepare(
      "SELECT visitors.id AS id, note_id AS noteId, folded, visitors.seen AS seen, note, code IS NOT NULL AS hasCode FROM visitors JOIN taste_notes ON taste_notes.id=note_id WHERE visitors.id=?",
    )
    .bind(id)
    .first();
  if (!row) return null;
  return { ...row, note: readNote(row.note), hasCode: !!row.hasCode };
}

async function createVisitor(db, now, noteId = null) {
  const token = randomText(24);
  const id = await digest("visitor:" + token);
  if (!noteId) {
    noteId = randomText(12);
    await db
      .prepare("INSERT INTO taste_notes(id,note,seen,created) VALUES (?,?,?,?)")
      .bind(noteId, "{}", now, now)
      .run();
  }
  await db
    .prepare("INSERT INTO visitors(id,note_id,folded,seen) VALUES (?,?,?,?)")
    .bind(id, noteId, 0, now)
    .run();
  return { token, id, noteId, folded: 0, seen: now, note: {}, hasCode: false, created: true };
}

async function recentExchanges(db, visitor, now) {
  const { results } = await db
    .prepare(
      "SELECT role,content,facts FROM chat_turns WHERE visitor=? AND at>? ORDER BY at DESC, rowid DESC LIMIT ?",
    )
    .bind(visitor.id, now - memoryRules.recentWindow, memoryRules.recentTurns)
    .all();
  const turns = results.reverse();
  while (turns.length && turns[0].role !== "user") turns.shift();
  const pairs = [];
  let lastIds = [];
  for (let i = 0; i + 1 < turns.length; i += 2) {
    if (turns[i].role !== "user" || turns[i + 1].role !== "assistant") continue;
    pairs.push([turns[i].content, turns[i + 1].content]);
    const ids = readNote(turns[i + 1].facts).ids;
    if (Array.isArray(ids) && ids.length) lastIds = ids;
  }
  return { history: pairs, lastIds };
}

// Names are fine in the chat itself, but only "[name]" is ever written down.
// The answer often repeats the name, so both sides are cleaned with the same list.
function scrubForMemory(text, names) {
  let clean = String(text);
  for (const name of names)
    clean = clean.replace(
      new RegExp("(?<![\\p{L}\\p{M}])" + name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?![\\p{L}\\p{M}])", "giu"),
      "[name]",
    );
  return clean.replace(/\s+/g, " ").slice(0, 400);
}
function namesToHide(message, nickname) {
  const said = [...spokenNames(message).map((n) => n.name), nickname?.trim()].filter((n) => n?.length > 1);
  // Longest first, then each part, because an answer may use only the first name.
  return [...new Set(said.flatMap((n) => [n, ...n.split(/[\s.]+/)]))]
    .filter((n) => n.length > 1)
    .sort((a, b) => b.length - a.length);
}

// One batch: D1 saves the question and the answer together, or neither.
async function saveExchange(db, visitor, user, assistant, facts, now, nickname) {
  const names = namesToHide(user, nickname);
  const turn = db.prepare("INSERT INTO chat_turns(visitor,at,role,content,facts) VALUES (?,?,?,?,?)");
  const writes = [
    turn.bind(visitor.id, now, "user", scrubForMemory(user, names), null),
    turn.bind(visitor.id, now + 1, "assistant", scrubForMemory(assistant, names), JSON.stringify(facts)),
  ];
  // Visit times only need hour precision for the 6-month rule. That keeps writes low.
  if (now - visitor.seen > 3600000)
    writes.push(
      db.prepare("UPDATE visitors SET seen=? WHERE id=?").bind(now, visitor.id),
      db.prepare("UPDATE taste_notes SET seen=? WHERE id=?").bind(now, visitor.noteId),
    );
  await db.batch(writes);
}

// Read a finished conversation and fold what it says about tastes into the note.
function learnTastes(note, turns) {
  const next = {
    likes: { ...(note.likes || {}) },
    avoid: [...(note.avoid || [])],
    formats: { ...(note.formats || {}) },
    group: note.group,
    budget: note.budget,
    lang: note.lang,
    channel: note.channel,
    recent: [...(note.recent || [])],
    visits: (note.visits || 0) + 1,
  };
  // Older likes fade a little each conversation so new favourites can win.
  for (const k of Object.keys(next.likes)) next.likes[k] = Math.round(next.likes[k] * 0.8 * 10) / 10;
  const like = (f, w = 1) => {
    next.likes[f] = (next.likes[f] || 0) + w;
    next.avoid = next.avoid.filter((a) => a !== f);
  };
  const avoid = (f) => {
    delete next.likes[f];
    if (!next.avoid.includes(f)) next.avoid.push(f);
  };
  for (const turn of turns) {
    const facts = readNote(turn.facts);
    if (turn.role === "assistant") {
      if (Array.isArray(facts.ids) && facts.ids.length)
        next.recent = [...new Set([...facts.ids, ...next.recent])].slice(0, 3);
      if (facts.channel) next.channel = facts.channel;
      const r = facts.remember;
      if (r) {
        (r.likes || []).forEach((f) => like(f, 2));
        (r.avoid || []).forEach(avoid);
        if (r.group) next.group = r.group;
        if (r.budget) next.budget = r.budget;
      }
      continue;
    }
    const t = guideText(turn.content);
    if (/[\u0b80-\u0bff]/.test(turn.content)) next.lang = "Tamil";
    else if (/\b(?:venum|iruk\w*|enna|enaku|enakku|pann\w*|vera|illa|romba|konjam|pidik\w*)\b/.test(t))
      next.lang = "Tanglish";
    else if (/[a-z]/.test(t)) next.lang = "English";
    // Judge each clause on its own: "strawberry venum, coffee vendam", "not mango, chocolate".
    const clauses = t.split(
      /,|;| but | and | instead of | instead |(?<=vendam|venam|venaam|வேண்டாம்|வேணாம்|பிடிக்கல|பிடிக்காது)|(?=\bnot\b|\bno\b|\bhate\b|\bdon.?t like\b|\bavoid\b|\bwithout\b)/,
    );
    for (const clause of clauses) {
      const flavours = guideKeys(guideFlavours, clause || "");
      const negative =
        /\b(?:no|not|avoid|without|hate|dislike|don.?t like|vendam|venam|venaam|pidikala|pudikala)\b|வேண்டாம்|வேணாம்|பிடிக்கல|பிடிக்காது/.test(clause || "");
      flavours.forEach((f) => (negative ? avoid(f) : like(f)));
    }
    for (const f of guideKeys(guideFormats, t)) next.formats[f] = (next.formats[f] || 0) + 1;
    const group = salesNumbers(t).match(/\b(\d{1,2})\s*(?:friends|people|persons|peru|per|members|of us|kids)\b|\bwe are (\d{1,2})\b|naanga (\d{1,2})/);
    const size = Number(group?.[1] || group?.[2] || group?.[3]);
    if (size >= 2 && size <= 30) next.group = size;
    const budget = t.match(/(?:₹|rs\.?\s*|under\s+|budget\s+|kulla\s*)(\d{2,4})|(\d{2,4})\s*(?:rs|rupees|kulla|க்குள்)/);
    const amount = Number(budget?.[1] || budget?.[2]);
    if (amount >= 20 && amount <= 5000) next.budget = amount;
  }
  const top = (obj, n) =>
    Object.fromEntries(Object.entries(obj).filter(([, v]) => v >= 0.3).sort((a, b) => b[1] - a[1]).slice(0, n));
  next.likes = top(next.likes, 6);
  next.formats = top(next.formats, 3);
  next.avoid = next.avoid.slice(-6);
  for (const k of Object.keys(next)) if (next[k] === undefined) delete next[k];
  return next;
}

// Save the note once per conversation: after a 30-minute pause, or when the chat closes.
async function foldConversation(db, visitor, now, force = false) {
  const { results } = await db
    .prepare("SELECT role,content,facts,at FROM chat_turns WHERE visitor=? AND at>? ORDER BY at, rowid")
    .bind(visitor.id, visitor.folded)
    .all();
  if (!results.length) return visitor.note;
  const last = results.at(-1).at;
  if (!force && now - last < memoryRules.conversationGap) return visitor.note;
  const fresh = await db.prepare("SELECT note FROM taste_notes WHERE id=?").bind(visitor.noteId).first();
  const note = learnTastes(readNote(fresh?.note), results);
  // Folding is housekeeping, not a visit, so it leaves the visit times alone.
  // Together, so the same chat can't be counted again if one of them fails.
  await db.batch([
    db.prepare("UPDATE taste_notes SET note=? WHERE id=?").bind(JSON.stringify(note), visitor.noteId),
    db.prepare("UPDATE visitors SET folded=? WHERE id=?").bind(last, visitor.id),
  ]);
  visitor.note = note;
  visitor.folded = last;
  return note;
}

// Plain words for the model. Hints only: the customer's latest message always wins.
function noteSummary(note, products) {
  const parts = [];
  const likes = Object.keys(note.likes || {});
  if (likes.length) parts.push("likes " + likes.join(", "));
  if (note.avoid?.length) parts.push("avoids " + note.avoid.join(", "));
  const formats = Object.keys(note.formats || {}).map((f) => guideFormatLabels[f]).filter(Boolean);
  if (formats.length) parts.push("often asks for " + formats.join(", "));
  if (note.group) parts.push("usually comes as a group of " + note.group);
  if (note.budget) parts.push("budget around ₹" + note.budget);
  if (note.lang) parts.push("chats in " + note.lang);
  if (note.channel) parts.push("prefers " + (note.channel === "zomato" ? "Zomato delivery" : "visiting the shop"));
  const recent = (note.recent || [])
    .map((id) => products.find((p) => p.id === id))
    .filter(Boolean)
    .map((p) => "[" + p.id + "]");
  if (recent.length) parts.push("last looked at " + recent.join(", "));
  if (note.visits > 1) parts.push(note.visits + " earlier conversations");
  return parts.join("; ");
}
const guideFormatLabels = { 0: "faloodas", 1: "specials", 2: "sundaes", 3: "scoops", 6: "shakes" };

async function forgetPerson(db, visitor) {
  // One batch: all of it goes, or none of it does and the page asks them to try again.
  await db.batch([
    db.prepare("DELETE FROM chat_turns WHERE visitor IN (SELECT id FROM visitors WHERE note_id=?)").bind(visitor.noteId),
    db.prepare("DELETE FROM visitors WHERE note_id=?").bind(visitor.noteId),
    db.prepare("DELETE FROM taste_notes WHERE id=?").bind(visitor.noteId),
  ]);
}

async function issueTasteCode(db, visitor) {
  // A new code replaces the old one, so a lost code can be switched off.
  for (let i = 0; i < 5; i++) {
    const code = makeTasteCode();
    try {
      await db
        .prepare("UPDATE taste_notes SET code=? WHERE id=?")
        .bind(await digest("code:" + code), visitor.noteId)
        .run();
      return code;
    } catch {
      // Extremely unlikely clash with another code. Try a new one.
    }
  }
  throw Error("code");
}

function mergeNotes(keep, extra) {
  const likes = { ...(extra.likes || {}) };
  for (const [k, v] of Object.entries(keep.likes || {})) likes[k] = (likes[k] || 0) + v;
  return {
    ...extra,
    ...keep,
    likes,
    avoid: [...new Set([...(keep.avoid || []), ...(extra.avoid || [])])].filter((f) => !(f in likes)).slice(-6),
    recent: [...new Set([...(extra.recent || []), ...(keep.recent || [])])].slice(0, 3),
    visits: (keep.visits || 0) + (extra.visits || 0),
  };
}

// Link this browser to the note behind a taste code. Wrong guesses are rate limited by the caller.
async function restoreTasteCode(db, visitor, code, now) {
  const row = await db
    .prepare("SELECT id, note FROM taste_notes WHERE code=?")
    .bind(await digest("code:" + code))
    .first();
  if (!row) return null;
  if (!visitor) return { visitor: await createVisitor(db, now, row.id), note: readNote(row.note) };
  if (visitor.noteId === row.id) return { visitor, note: readNote(row.note) };
  await foldConversation(db, visitor, now, true);
  const old = await db.prepare("SELECT note FROM taste_notes WHERE id=?").bind(visitor.noteId).first();
  const note = mergeNotes(readNote(row.note), readNote(old?.note));
  await db.prepare("UPDATE taste_notes SET note=?, seen=? WHERE id=?").bind(JSON.stringify(note), now, row.id).run();
  await db.prepare("UPDATE visitors SET note_id=?, seen=? WHERE id=?").bind(row.id, now, visitor.id).run();
  const others = await db.prepare("SELECT count(*) AS n FROM visitors WHERE note_id=?").bind(visitor.noteId).first();
  if (!others?.n) await db.prepare("DELETE FROM taste_notes WHERE id=?").bind(visitor.noteId).run();
  return { visitor: { ...visitor, noteId: row.id, note }, note };
}

// Auto-delete: chat turns after 30 days, notes after 6 months with no visits.
// Runs every night (see "triggers" in wrangler.jsonc), and at most hourly when someone new chats.
async function cleanMemory(db, now, nightly = false) {
  if (!nightly && now - lastMemoryCleanup < 3600000) return;
  lastMemoryCleanup = now;
  // Fold conversations that ended but were never folded, so their tastes aren't lost.
  for (let round = 0; round < (nightly ? 10 : 1); round++) {
    const { results } = await db
      .prepare(
        "SELECT visitors.id AS id, note_id AS noteId, folded, visitors.seen AS seen, note FROM visitors JOIN taste_notes ON taste_notes.id=note_id WHERE EXISTS (SELECT 1 FROM chat_turns WHERE visitor=visitors.id AND at>folded) AND visitors.seen<? LIMIT 20",
      )
      .bind(now - memoryRules.conversationGap)
      .all();
    for (const row of results) await foldConversation(db, { ...row, note: readNote(row.note) }, now, true);
    if (results.length < 20) break;
  }
  await db.prepare("DELETE FROM chat_turns WHERE at<?").bind(now - memoryRules.turnsKept).run();
  await db.prepare("DELETE FROM taste_notes WHERE seen<?").bind(now - memoryRules.noteKept).run();
  await db
    .prepare("DELETE FROM visitors WHERE seen<? OR note_id NOT IN (SELECT id FROM taste_notes)")
    .bind(now - memoryRules.noteKept)
    .run();
  await db.prepare("DELETE FROM chat_turns WHERE visitor NOT IN (SELECT id FROM visitors)").run();
}

async function limitKey(db, key, max, minutes = 1) {
  const now = Math.floor(Date.now() / 60000);
  const hit = await db
    .prepare(
      "INSERT INTO limits(key,expires,hits) VALUES (?,?,1) ON CONFLICT(key) DO UPDATE SET hits=hits+1 WHERE hits<? RETURNING hits",
    )
    .bind(key, now + minutes, max)
    .first();
  return !!hit;
}

// The small memory endpoints: taste code, restore, forget me, end of chat.
async function handleMemory(req, db, path, body) {
  if (!(await memoryReady(db))) return fail(503);
  const keys = Object.keys(body);
  if (keys.some((k) => !["visitor", "code"].includes(k))) return fail(400);
  const now = Date.now();
  const visitor = await loadVisitor(db, body.visitor);
  if (path === "/api/memory/end") {
    if (visitor) await foldConversation(db, visitor, now, true);
    return json({ ok: true });
  }
  if (path === "/api/memory/forget") {
    if (visitor) await forgetPerson(db, visitor);
    return json({ forgotten: true });
  }
  if (path === "/api/memory/code") {
    if (!visitor) return fail(404);
    if (!(await allowed(req, db, "code", 5))) return fail(429);
    await foldConversation(db, visitor, now, true); // the code should carry today's tastes too
    return json({ code: await issueTasteCode(db, visitor) });
  }
  // Restore: a few guesses a minute per network and per browser.
  if (
    !(await allowed(req, db, "restore", 5)) ||
    (visitor && !(await limitKey(db, "restore:" + visitor.id + ":" + Math.floor(now / 60000), 5)))
  )
    return fail(429);
  const code = normalTasteCode(body.code);
  if (!code) return fail(400);
  const result = await restoreTasteCode(db, visitor, code, now);
  if (!result) return fail(404);
  await cleanMemory(db, now);
  return json({
    restored: true,
    visitor: result.visitor.created ? result.visitor.token : undefined,
    likes: Object.keys(result.note.likes || {}),
  });
}
