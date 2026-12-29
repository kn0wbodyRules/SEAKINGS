// One clean page for the owner: to read on a phone, print, or send. Simple words, and only what the numbers can carry.
const safe = (x) => String(x ?? "").replace(/[&<>"]/g, (c) => "&#" + c.charCodeAt(0) + ";");
const rupees = (n) => (n === null || n === undefined ? "not shared" : "₹" + Math.round(n).toLocaleString("en-IN"));
const day = (d) => new Date(d + "T00:00:00Z").toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const later = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);
const ways = { home: "Home page", menu: "Menu list", swipe: "Swipe cards", search: "Search", finder: "Flavour finder", more: "“More from”", popular: "Popular this week", again: "Your last list", budget: "Budget maker", party: "Party planner", pair: "Goes well with this", group: "Group list", link: "A shared link" };
const words = { chocolate: "Chocolate", berries: "Berries", tropical: "Tropical", classics: "Classics", scoops: "Scoops", faloodas: "Faloodas", shakes: "Shakes", mix: "A mix", under_200: "Under ₹200", "200_400": "₹200 to ₹400", "400_800": "₹400 to ₹800", over_800: "Over ₹800" };
const hour = (h) => (h % 12 || 12) + (h < 12 ? " am" : " pm");
const than = (now, old, unit = "") => (old === null || old === undefined || now === null ? "" : now === old ? `the same as before` : `${now > old ? "up" : "down"} from ${old}${unit}`);
const table = (head, rows) => `<div class="scroll"><table><thead><tr>${head.map((h, i) => `<th${i ? ' class="n"' : ""}>${h}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => `<td${i ? ' class="n"' : ""}>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
const none = (text) => `<p class="quiet">${text}</p>`;
// One measure, one colour, a number at the end of each bar.
const bars = (rows) => {
  const most = Math.max(1, ...rows.map((r) => r[1] ?? 0));
  return `<div class="bars">${rows.map(([label, n]) => `<div title="${safe(label)}: ${n ?? "no data"}"><span>${safe(label)}</span><i style="width:${(60 * (n ?? 0)) / most}%"></i><b>${n ?? "–"}</b></div>`).join("")}</div>`;
};

export function reportPage(f) {
  const month = f.period.kind === "month", from = f.period.weeks[0], to = later(f.period.weeks.at(-1), 6), before = month ? "last month" : "last week";
  const title = month ? new Date(f.period.name + "-01T00:00:00Z").toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }) : `Week of ${day(from)}`;
  const hadOld = f.old.visits > 0;
  const step = (label, n, of, old) => `<div><strong>${n.toLocaleString("en-IN")}</strong><span>${label}</span><small>${of === null ? "" : of + " of every 100 visits"}${hadOld && old !== null ? (of === null ? "" : ", ") + (of === null ? than(n, old) : than(of, old)) : ""}</small></div>`;
  const channels = [["zomato", "Zomato"], ["shop", "Counter"], ["whatsapp", "WhatsApp"]];
  const salesRows = channels.map(([c, label]) => {
    const s = f.sales[c], b = f.salesBefore[c];
    if (!s) return [label, "not shared", "", "", ""];
    const cell = (value, old, show = (x) => x) => (value === null ? "not shared" : show(value) + (old !== null && old !== undefined ? `<small>was ${show(old)}</small>` : ""));
    return [label + (month && s.weeks < f.period.weeks.length ? `<small>${s.weeks} of ${f.period.weeks.length} weeks shared</small>` : ""), cell(s.orders, b?.orders), cell(s.inr, b?.inr, rupees), cell(s.average, b?.average, rupees), cell(s.rating, b?.rating)];
  });
  const reasons = channels.filter(([c]) => f.why[c]).map(([c, label]) => {
    const w = f.why[c], part = (n, more, less) => (Math.abs(n) < 1 ? "" : `${rupees(Math.abs(n))} ${n > 0 ? more : less}`);
    return `<li><b>${label}: ${w.change >= 0 ? "up" : "down"} ${rupees(Math.abs(w.change))}${month ? " a week" : ""}.</b> ${[part(w.fromOrders, "more from extra orders", "less from fewer orders"), part(w.fromSize, "more because each order was bigger", "less because each order was smaller")].filter(Boolean).join(", and ")}.</li>`;
  });
  const extra = channels.flatMap(([c, label]) => {
    const s = f.sales[c], b = f.salesBefore[c];
    return !s ? [] : [
      s.ordersPer100Opens !== null ? `<li>${label}: ${s.ordersPer100Opens} orders for every 100 times the menu was opened${b?.ordersPer100Opens != null ? `, ${than(s.ordersPer100Opens, b.ordersPer100Opens)}` : ""}.</li>` : "",
      s.badPer100 !== null ? `<li>${label}: ${s.badPer100} of every 100 orders had a problem${b?.badPer100 != null ? `, ${than(s.badPer100, b.badPer100)}` : ""}.</li>` : "",
      ...s.notes.map((n) => `<li>${label} note: ${safe(n)}.</li>`),
    ];
  }).join("");
  const busiest = [...f.hours].sort((a, b) => b.n - a.n).filter((h) => h.n).slice(0, 3).sort((a, b) => a.hour - b.hour);
  const stale = f.checks.filter((c) => c.stale);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Seakings · ${safe(title)}</title><style>
  :root{--ink:#092f35;--cream:#fff8ea;--orange:#ff6b00;--line:#092f3526;color-scheme:light}*{box-sizing:border-box}body{margin:0;background:var(--cream);color:var(--ink);font:16px/1.5 "DM Sans",system-ui,sans-serif}main{max-width:860px;margin:auto;padding:32px 20px 60px}h1{font:700 2.3rem/1.1 Fraunces,Georgia,serif;margin:0 0 6px}h2{font:700 1.35rem/1.2 Fraunces,Georgia,serif;margin:40px 0 10px}h3{margin:20px 0 6px;font-size:1rem}p{margin:0 0 10px}small{display:block;font-size:.82rem;opacity:.78}.quiet{opacity:.75}
  .rule{padding:12px 16px;border-left:4px solid var(--orange);background:#fff}.path{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin:18px 0}.path div,.idea{padding:16px;border-radius:18px;background:#fff;border:1px solid var(--line)}.path strong{display:block;font-size:2rem;line-height:1.1}.idea{margin-bottom:10px}.idea b{font-size:1.08rem}
  .scroll{overflow-x:auto}table{width:100%;border-collapse:collapse}th,td{padding:9px 10px 9px 0;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}.n{text-align:right;font-variant-numeric:tabular-nums}th{font-size:.82rem}ul{margin:0 0 10px;padding-left:20px}li{margin-bottom:4px}
  .bars div{display:flex;align-items:center;gap:8px;min-height:26px}.bars span{flex:0 0 104px;font-size:.9rem}.bars i{height:14px;min-width:1px;border-radius:0 4px 4px 0;background:#0f6b78}.bars b{font-size:.9rem}.two{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:0 34px}
  @media print{body{background:#fff;font-size:11.5pt}main{padding:0;max-width:none}h2{break-after:avoid}.idea,.path div,tr{break-inside:avoid}.bars i{print-color-adjust:exact;-webkit-print-color-adjust:exact}}
  </style></head><body><main>
  <h1>${safe(title)}</h1><p>Seakings Ice Creams, Kattur. ${day(from)} to ${day(to)}, Monday to Sunday.</p>
  <p class="rule"><b>Taps are not sales.</b> The website shows what people wanted. Only the shop knows what they paid for. This page puts them side by side and never adds them together.</p>
  ${f.special.length ? `<p>Good to know: ${f.special.map((s) => safe(s.name) + " (" + day(s.starts) + (s.ends !== s.starts ? " to " + day(s.ends) : "") + ")").join(", ")}. Special days can change every number here.</p>` : ""}
  <h2>${f.enough ? "Three things to try" : "Too early for advice"}</h2>
  ${!f.enough ? none(`Only ${f.now.days} counted days and ${f.now.visits} visits so far. Advice starts at 7 days and 100 visits, because small numbers are mostly luck.`) : f.proposals.length ? f.proposals.map((p, i) => `<div class="idea"><b>${i + 1}. ${safe(p.say)}</b><p>${safe(p.because)}.</p></div>`).join("") : none("Nothing stands out clearly enough this time. That’s fine: no advice is better than a guess.")}
  <h2>Did the last ideas work?</h2>
  ${f.ideas.length ? f.ideas.map((i) => `<div class="idea"><b>${safe(i.say)}</b><p>${i.done_on ? `Done on ${day(i.done_on)}. ${i.measures.length ? i.measures.map((m) => `${m.what}: ${m.before ?? "not shared"}, then ${m.after ?? "not shared"}`).join(". ") + ". This is what happened after it, not proof that it was the reason." : "There is nothing to measure for this one yet."}` : "Not done yet, so there is nothing to measure."}</p></div>`).join("") : none("No ideas were saved " + before + ".")}
  <h2>What people did on the site</h2>
  <div class="path">${step("visits", f.now.visits, null, f.old.visits)}${step("opened a dessert", f.now.opened, f.now.openedOf100, f.old.openedOf100)}${step("added one to a list", f.now.added, f.now.addedOf100, f.old.addedOf100)}${step("left with a list, for Zomato, WhatsApp or a call", f.now.sent, f.now.sentOf100, f.old.sentOf100)}</div>
  <h2>What was really sold</h2>
  ${table(["", "Orders", "Sales", "Average order", "Rating"], salesRows)}${reasons.length ? `<h3>Why the money moved</h3><ul>${reasons.join("")}</ul>` : ""}${extra ? `<ul>${extra}</ul>` : ""}
  ${f.hardlySold.length ? `<h3>Wanted on the site, but hardly sold</h3><ul>${f.hardlySold.map((d) => `<li>${safe(d.name)}: added to ${d.added} lists, ${d.sold} sold</li>`).join("")}</ul>` : ""}
  <h2>Desserts</h2><div class="two"><div><h3>Most wanted</h3>${f.mostWanted.length ? table(["", "Opened", "Added"], f.mostWanted.map((d) => [safe(d.name), d.opened, d.added + (d.before ? `<small>was ${d.before.added}</small>` : "")])) : none("No desserts were added yet.")}</div>
  <div><h3>Looked at, but not added</h3>${f.looked.length ? `<ul>${f.looked.map((d) => `<li>${safe(d.name)}: ${d.opened} opened, ${d.added} added. Usual is ${f.usualOf100} of 100${d.price ? `. It costs ₹${d.price} on Zomato` : ""}</li>`).join("")}</ul>` : none("Nothing clear. Small gaps are left out, because luck can explain them.")}
  <h3>Hidden gems, over 4 weeks</h3>${f.gems.length ? `<ul>${f.gems.map((d) => `<li>${safe(d.name)}: ${d.opened} opened, ${d.added} added</li>`).join("")}</ul>` : none("None clear yet.")}
  <h3>Wanted while sold out</h3>${f.soldOut.length ? `<ul>${f.soldOut.map((d) => `<li>${safe(d.name)}: ${d.wanted} visits</li>`).join("")}</ul>` : none("Nothing was missed often.")}</div></div>
  ${f.categories.length ? `<h3>By kind</h3>${table(["", "Opened", "Added", "Of 100 who opened", "Sold"], f.categories.map((c) => [safe(c.category), c.opened, c.added, c.addedOf100, c.sold ?? "not shared"]))}` : ""}
  ${f.enough && Object.values(f.groups).some((g) => g.length) ? `<h3>Desserts that stand out</h3><ul>${[["stars", "Stars, many look and many add"], ["looked", "Many look, few add. Check the price and photo"], ["gems", "Few look, many add. Show them more"], ["quiet", "Few look, and few of those add"]].filter(([g]) => f.groups[g].length).map(([g, label]) => `<li><b>${label}:</b> ${safe(f.groups[g].slice(0, 8).join(", "))}</li>`).join("")}</ul><p class="quiet"><small>The others are close to normal.</small></p>` : ""}
  <h2>What they looked for</h2><div class="two"><div><h3>Searched for, and not found</h3>${f.misses.length ? `<ul>${f.misses.map((m) => `<li>${safe(m.words)}: ${m.n}</li>`).join("")}</ul>` : none("Every search found something.")}<h3>Often in the same list</h3>${f.pairs.length ? `<ul>${f.pairs.map((p) => `<li>${safe(p.names.join(" with "))}: ${p.n} lists</li>`).join("")}</ul>` : none("No pair came up 3 times yet.")}</div>
  <div><h3>Chosen in the flavour finder</h3>${f.taste.length ? bars(f.taste.map((t) => [words[t.what] ?? t.what, t.n])) + bars(f.style.map((t) => [words[t.what] ?? t.what, t.n])) : none("Nobody used it yet.")}${f.budgets.length ? `<h3>Budgets people typed</h3>${bars(f.budgets.map((t) => [words[t.what] ?? t.what, t.n]))}` : ""}</div></div>
  <h2>When, and how they got there</h2><div class="two"><div><h3>Visits on an average day, last 4 weeks</h3>${bars(f.weekdays.map((d) => [d.weekday, d.average]))}${busiest.length ? `<p>Busiest hours: ${busiest.map((h) => hour(h.hour)).join(", ")}.</p>` : ""}</div>
  <div><h3>What brought desserts to a list</h3>${f.via.length ? table(["", "Added", "Left with it"], f.via.map((v) => [ways[v.via] ?? v.via, v.added, v.sent])) : none("Nothing yet.")}</div></div>
  <h2>Prices</h2>${f.priceChanges.length ? `<ul>${f.priceChanges.map((c) => `<li><b>${safe(c.name)}, ${safe(c.detail)}: ₹${c.old} to ₹${c.new}</b> on ${day(c.day)}. ${!c.enough ? "Too few people opened it to say anything yet." : `Before, ${c.before.addedOf100} of 100 who opened it added it. After, ${c.after.addedOf100}. ${c.clear ? "That’s a clear change. Something else that week could also be the reason." : "That could be luck. Watch it a little longer."}`}</li>`).join("")}</ul>` : none("No price changed.")}
  ${stale.length ? `<p><b>Please check:</b> ${stale.map((c) => `${c.stale} ${c.channel === "zomato" ? "Zomato" : "shop"} prices were last checked before ${day(later(f.period.weeks.at(-1), -8))}, the oldest on ${day(c.oldest)}`).join("; ")}.</p>` : ""}
  <p class="quiet"><small>Counts are once per visit and in totals only. People who ask not to be counted aren’t. “Of 100” is rounded.</small></p>
  </main></body></html>`;
}
