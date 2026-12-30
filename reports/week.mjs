// Checks the owner's numbers for one week and turns them into SQL. It never guesses and never fixes a number.
import { addDays, isMonday } from "./db.mjs";

const headers = {
  sales: "week,channel,orders,inr,menu_opens,bad_orders,rating,note",
  dishes: "week,channel,dessert,product_id,sold",
  ideas: "week,slot,kind,dessert,say,because,done_on",
  days: "starts,ends,kind,name",
};
const channels = ["zomato", "shop", "whatsapp"],
  kinds = ["move_up", "price", "stock_up", "new_dessert", "combo", "other"],
  dayKinds = ["festival", "school_holiday", "offer", "closed", "weather", "other"];
// Things that must never get in here, even by mistake.
const personal = [
  [/(?:\d[\s-]?){10}/, "a phone or account number"],
  [/\S+@\S+/, "an email or UPI address"],
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/i, "a bank code"],
  [/\b(?:mr|mrs|ms|sir|madam|customer|name is|phone|address|a\/c|account|ifsc|otp|password)\b/i, "something about a person or an account"],
];
function parse(text) {
  const rows = [];
  let row = [""], quoted = false;
  for (const c of text.replace(/^\uFEFF/, "").replaceAll("\r\n", "\n").trim() + "\n") {
    if (c === '"') quoted = !quoted;
    else if (c === "," && !quoted) row.push("");
    else if (c === "\n" && !quoted) {
      if (row.some((x) => x.trim())) rows.push(row.map((x) => x.trim()));
      row = [""];
    } else row[row.length - 1] += c;
  }
  if (quoted) throw Error("A quote mark is never closed.");
  return rows;
}
const quote = (v) => (v === null ? "NULL" : typeof v === "number" ? String(v) : "'" + v.replaceAll("'", "''") + "'");
const insert = (table, columns, rows) => (rows.length ? `INSERT INTO ${table}(${columns}) VALUES\n${rows.map((r) => "(" + r.map(quote).join(",") + ")").join(",\n")};\n` : "");
const plain = (s) => s.toLowerCase().replace(/\s+/g, " ").trim();

// files: { sales, dishes, ideas, days }, each the text of a file or undefined. products: [{ id, name, zomato_name }].
export function checkWeek(week, files, products) {
  const problems = [], warnings = [], out = {};
  if (!isMonday(week)) throw Error(week + " is not a Monday. A week runs from Monday to Sunday.");
  const byName = new Map(products.flatMap((p) => [[plain(p.name), p.id], ...(p.zomato_name ? [[plain(p.zomato_name), p.id]] : [])])), ids = new Set(products.map((p) => p.id));
  const table = (kind) => {
    if (files[kind] === undefined) return null;
    const [head, ...rows] = parse(files[kind]);
    if (head?.join(",") !== headers[kind]) throw Error(`The first line of the ${kind} file must be exactly:\n${headers[kind]}`);
    rows.forEach((row, i) => {
      if (row.length !== head.length) problems.push(`${kind}, line ${i + 2}: ${row.length} columns instead of ${head.length}`);
      for (const [pattern, what] of personal) if (pattern.test(row.join(" | "))) problems.push(`${kind}, line ${i + 2}: this looks like ${what}. Take it out.`);
    });
    return rows.map((row, i) => ({ line: `${kind}, line ${i + 2}`, ...Object.fromEntries(head.map((h, k) => [h, row[k] ?? ""])) }));
  };
  const whole = (r, column, most) => {
    if (r[column] === "") return null;
    if (!/^\d{1,9}$/.test(r[column]) || Number(r[column]) > most) problems.push(`${r.line}: ${column} "${r[column]}" should be a plain whole number up to ${most}`);
    return Number(r[column]);
  };
  const sameWeek = (r) => r.week === week || problems.push(`${r.line}: the week is ${r.week || "empty"}, not ${week}`);
  const match = (r) => (r.product_id ? (ids.has(r.product_id) ? r.product_id : null) : (byName.get(plain(r.dessert)) ?? null));

  const sales = table("sales");
  if (sales) {
    const seen = new Set();
    out.sales = sales.map((r) => {
      sameWeek(r);
      if (!channels.includes(r.channel)) problems.push(`${r.line}: the channel must be ${channels.join(", ")}`);
      if (seen.has(r.channel)) problems.push(`${r.line}: ${r.channel} is there twice`);
      seen.add(r.channel);
      const orders = whole(r, "orders", 100000), inr = whole(r, "inr", 50000000), opens = whole(r, "menu_opens", 10000000), bad = whole(r, "bad_orders", 100000);
      const rating = r.rating === "" ? null : Number(r.rating);
      if (rating !== null && !(rating >= 1 && rating <= 5)) problems.push(`${r.line}: a rating is between 1 and 5`);
      if (orders === null && inr === null) problems.push(`${r.line}: no orders and no sales. If ${r.channel} wasn’t shared, leave the line out`);
      if (orders === 0 || inr === 0) warnings.push(`${r.channel} says 0. Is that really zero, or not shared? If it wasn’t shared, leave it empty.`);
      if (bad !== null && orders !== null && bad > orders) problems.push(`${r.line}: more bad orders than orders`);
      if (r.note.length > 200) problems.push(`${r.line}: the note is too long`);
      return [week, r.channel, orders, inr, opens, bad, rating, r.note];
    });
    for (const c of channels) if (!seen.has(c)) warnings.push(`${c}: not shared this week. The report will say so.`);
  }
  const dishes = table("dishes");
  if (dishes) {
    const add = new Map();
    out.unmatched = [];
    for (const r of dishes) {
      sameWeek(r);
      if (!channels.includes(r.channel)) problems.push(`${r.line}: the channel must be ${channels.join(", ")}`);
      const sold = whole(r, "sold", 100000), id = match(r);
      if (sold === null) problems.push(`${r.line}: how many were sold?`);
      if (!id) out.unmatched.push(`${r.dessert || r.product_id} (${r.sold})`);
      // Zomato lists some desserts on two lines, like two sizes. They add up.
      else add.set(r.channel + "|" + id, (add.get(r.channel + "|" + id) ?? 0) + sold);
    }
    out.dishes = [...add].map(([key, sold]) => [week, ...key.split("|"), sold]);
  }
  const ideas = table("ideas");
  if (ideas) {
    const last = addDays(week, -7);
    out.ideas = [];
    out.done = [];
    for (const r of ideas) {
      const slot = whole(r, "slot", 3);
      if (!slot) problems.push(`${r.line}: the slot is 1, 2 or 3`);
      if (r.week === last && r.done_on) {
        if (Number.isNaN(Date.parse(r.done_on)) || !/^\d{4}-\d{2}-\d{2}$/.test(r.done_on)) problems.push(`${r.line}: done_on is a date like ${week}`);
        out.done.push([last, slot, r.done_on]);
        continue;
      }
      sameWeek(r);
      if (!kinds.includes(r.kind)) problems.push(`${r.line}: the kind must be ${kinds.join(", ")}`);
      const id = r.dessert ? match({ dessert: r.dessert, product_id: ids.has(r.dessert) ? r.dessert : "" }) : null;
      if (r.dessert && !id) problems.push(`${r.line}: “${r.dessert}” isn’t on the menu`);
      if (!r.say || !r.because || r.say.length > 200 || r.because.length > 200) problems.push(`${r.line}: say what to do, and the number behind it`);
      out.ideas.push([week, slot, r.kind, id, r.say, r.because, null]);
    }
    if (out.ideas.length > 3 || new Set(out.ideas.map((x) => x[1])).size !== out.ideas.length) problems.push("ideas: at most 3, each with its own slot");
  }
  const days = table("days");
  if (days)
    out.days = days.map((r) => {
      const good = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d));
      if (!good(r.starts) || !good(r.ends) || r.ends < r.starts) problems.push(`${r.line}: the dates don’t fit`);
      if (!dayKinds.includes(r.kind)) problems.push(`${r.line}: the kind must be ${dayKinds.join(", ")}`);
      if (!r.name || r.name.length > 80) problems.push(`${r.line}: give it a short name`);
      return [r.starts, r.ends, r.kind, r.name];
    });
  return { problems: [...new Set(problems)], warnings, ...out };
}
// Saving the same week again replaces it.
export function weekSQL(week, checked) {
  let sql = "";
  if (checked.sales) sql += `DELETE FROM weekly_sales WHERE week='${week}';\n` + insert("weekly_sales", "week,channel,orders,inr,menu_opens,bad_orders,rating,note", checked.sales);
  if (checked.dishes) sql += `DELETE FROM weekly_dish_sales WHERE week='${week}';\n` + insert("weekly_dish_sales", "week,channel,product_id,sold", checked.dishes);
  if (checked.ideas?.length) sql += `DELETE FROM suggestions WHERE week='${week}';\n` + insert("suggestions", "week,slot,kind,product_id,say,because,done_on", checked.ideas);
  for (const [w, slot, on] of checked.done ?? []) sql += `UPDATE suggestions SET done_on='${on}' WHERE week='${w}' AND slot=${slot};\n`;
  for (const d of checked.days ?? []) sql += `INSERT INTO shop_days(starts,ends,kind,name) VALUES (${d.map(quote).join(",")}) ON CONFLICT(starts,name) DO UPDATE SET ends=excluded.ends,kind=excluded.kind;\n`;
  return sql;
}
