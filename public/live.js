const sendJSON = (url, data) =>
  fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    keepalive: true,
  });
document.addEventListener("click", (e) => {
  const a = e.target.closest("a,button");
  if (!a) return;
  if (a.href?.startsWith("tel:")) countAction("call");
  else if (a.href?.startsWith("https://www.google.com/maps"))
    countAction("maps");
  // AGENT OFF START (uncomment to bring Ask Seakings back)
  // else if (a.id === "ask") countAction("guide");
  // AGENT OFF END
});

// ---------- Delivery or Pickup, for the whole site ----------
// Delivery shows Zomato's prices, Pickup the shop's. Remembered on this device.
const modeKey = "seakings.mode.v1";
let modeNow; // read from storage once: a hundred desserts ask for it on every page
function siteMode() {
  if (modeNow) return modeNow;
  let saved;
  try {
    saved = localStorage.getItem(modeKey);
    // Before there was one switch, My order kept its own.
    saved ??= JSON.parse(localStorage.getItem("seakings.order.v1"))?.mode;
  } catch {}
  return (modeNow = saved === "pickup" ? "pickup" : "delivery");
}
// Changed in another tab.
addEventListener("storage", (e) => {
  if (e.key !== modeKey) return;
  modeNow = undefined;
  showLabels();
});
function setSiteMode(mode) {
  modeNow = mode === "pickup" ? "pickup" : "delivery";
  try {
    localStorage.setItem(modeKey, modeNow);
  } catch {}
  if (modeNow === "pickup") countAction("mode_pickup");
  showLabels();
}
const modeSwitch = (where) => {
  const choice = (value, label) => `<label><input type="radio" name="mode-${where}" value="${value}"${siteMode() === value ? " checked" : ""}><span>${label}</span></label>`;
  return `<fieldset class="orderMode"><legend class="orderSay">Prices for</legend>${choice("delivery", "Delivery")}${choice("pickup", "Pickup")}</fieldset>`;
};
// Every page that shows prices has the same switch, so they always agree.
const modeBar = (where) => `<div class="modeBar">${modeSwitch(where)}<p data-price-note>${priceNote()}</p></div>`;

// ---------- Prices: one rule for the menu, the finder and My order ----------
// Each dessert's prices come from the server as rows: channel, size, rupees, and the day they were checked.
// A Zomato price shows for 30 days. After 7, the day it was checked goes with it. Never guess.
let pricesChecked = false;
let shopSettings = null, // the owner's switches: an empty one hides its feature
  popularIds = [],
  pairIds = [];
const isPack = (m) => m.name.endsWith(" · Family Pack");
const rowsIn = (m, mode = siteMode()) => (m.prices || []).filter((p) => p.channel === (mode === "pickup" ? "shop" : "zomato"));
// Zomato calls its packs Serves 4 and Serves 8, the shop 500 ml and 1 L. Nobody has said they are the same, so they never mix.
const sizesOf = (m, mode) => rowsIn(m, mode).filter((p) => p.size).sort((a, b) => a.inr - b.inr).map((p) => p.size);
// Writing out a date is slow, and a hundred prices share one or two of them, so each is written once.
const dates = new Map();
function dateOf(text) {
  if (!dates.has(text)) {
    const at = Date.parse(text + "T00:00:00+05:30");
    dates.set(text, { at, day: Number.isNaN(at) ? "" : new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" }) });
  }
  return dates.get(text);
}
function priceOf(m, size = "", mode = siteMode()) {
  if (!pricesChecked) return null;
  const row = rowsIn(m, mode).find((p) => p.size === size);
  if (!row || !Number.isInteger(row.inr) || row.inr < 1) return null;
  if (mode === "pickup") return { from: "Shop", inr: row.inr, checked: "", day: "" };
  const { at, day } = dateOf(row.checked),
    age = Math.floor((Date.now() - at) / 86400000);
  if (!(age >= 0 && age <= 30)) return null;
  return { from: "Zomato", inr: row.inr, checked: age > 6 ? day : "", day };
}
const noPriceText = () => (siteMode() === "pickup" ? "Ask at the shop" : "No Zomato price right now");
// "plain" leaves the date out, for lists that say it once at the top.
function priceLabel(m, plain) {
  if (!pricesChecked) return "\u00a0"; // Holds the line's place while prices load.
  const dated = (text, day) => text + (day && !plain ? " · checked\u00a0on\u00a0" + day.replace(" ", "\u00a0") : "");
  const price = priceOf(m);
  if (price) return dated(price.from + " ₹" + price.inr, price.checked);
  const sizes = sizesOf(m).map((size) => [size, priceOf(m, size)]).filter(([, p]) => p);
  if (!sizes.length) return noPriceText();
  return dated(sizes[0][1].from + " " + sizes.map(([size, p]) => (size + " ₹" + p.inr).replaceAll(" ", "\u00a0")).join(" · "), sizes.map(([, p]) => p.checked).find(Boolean));
}
// The line above a list of prices.
function priceNote() {
  if (!pricesChecked) return "\u00a0";
  if (siteMode() === "pickup") return "The shop’s prices, for pickup.";
  const prices = menu.flatMap((m) => ["", ...sizesOf(m)].map((size) => priceOf(m, size))).filter(Boolean),
    days = new Set(prices.map((p) => p.day));
  return "Zomato’s prices, for delivery." + (!prices.some((p) => p.checked) ? "" : days.size === 1 ? ` Checked on ${[...days][0].replace(" ", "\u00a0")}.` : " Some were checked over a week ago.");
}
// "short" is for the phone menu, where the button beside the price already says Sold out.
function stockLabel(m, short, plain = short) {
  return [m.status === "sold_out" && !short ? "Sold out" : "", priceLabel(m, plain)].filter(Boolean).join(" · ");
}
let directMail = false;
function enableMail() {
  const form = document.getElementById("party");
  if (!form || !directMail || form.elements.reply) return;
  const opt = document.createElement("div");
  opt.style.gridColumn = "1/-1";
  opt.innerHTML =
    '<details><summary>Send directly to the shop</summary><p>Use an adult’s contact email with their permission. These details will be shared with the shop and email provider.</p><label>Reply email<input type="email" name="reply" maxlength="254"></label><label><input type="checkbox" style="width:auto" name="consent"> I agree to share these details for this enquiry.</label><button class="btn dark" value="send">Send enquiry</button></details>';
  form.append(opt);
}
async function deliver(form, btn) {
  const status = document.getElementById("summary");
  if (!form.elements.consent.checked || !form.elements.reply.value) {
    status.textContent = "Enter a reply email and agree to share your details.";
    return;
  }
  btn.disabled = true;
  status.textContent = "Sending…";
  try {
    const data = Object.fromEntries(new FormData(form));
    data.guests = Number(data.guests);
    data.consent = true;
    const response = await sendJSON("/api/enquiries", data);
    if (response.status !== 202 || !(await response.json()).accepted)
      throw Error();
    status.textContent =
      "Enquiry accepted for delivery. Please wait for confirmation from the shop.";
    form.reset();
  } catch {
    status.textContent =
      "Delivery could not be confirmed. Please call the shop or use your email app.";
  } finally {
    btn.disabled = false;
  }
}
// After a failed try, wait this long before the next one. Later tries wait for the usual minute.
const retryWaits = [1200, 3000, 8000];
let misses = 0;
let tag,
  busy = false,
  lastCheck = 0;
async function refreshCatalogue() {
  if (document.hidden || busy || Date.now() - lastCheck < 15000) return;
  busy = true;
  lastCheck = Date.now();
  const state = () => menu.map((m) => stockLabel(m)).join("|") + JSON.stringify([shopSettings, popularIds, pairIds]);
  const old = state();
  try {
    const res = await fetch(
      "/api/menu?shape=2" + (tag ? "&v=" + encodeURIComponent(tag) : ""),
      {
        cache: "no-store",

        signal: AbortSignal.timeout(8000),
      },
    );
    if (res.status === 304 && tag) return;
    if (!res.ok) throw Error();
    const data = await res.json();
    if (tag && data.unchanged) return;
    if (!Array.isArray(data.prices)) throw Error(); // an older server, for a minute during a release
    const rows = new Map(data.products.map((p) => [p.id, p]));
    const prices = data.prices.reduce((all, p) => all.set(p[0], [...(all.get(p[0]) || []), p]), new Map());
    for (const m of menu) {
      const row = rows.get(m.id);
      // A dessert renamed on one side only: its price may belong to something else, so skip just this one.
      const same = row?.name === m.name;
      if (!same) console.warn("Menu name does not match, price skipped: " + m.id);
      m.prices = same ? (prices.get(m.id) || []).map(([, channel, size, inr, checked]) => ({ channel, size, inr, checked })) : [];
      m.status = same ? row.status : "unknown";
      Object.assign(m, { zomatoName: row?.zomatoName || "", section: row?.section || "", sort: row?.sort ?? null });
    }
    // AGENT OFF START (uncomment to bring Ask Seakings back)
    // // The chat reads prices in their older shape.
    // printedRows = menu.flatMap((m) => m.prices.filter((p) => p.channel === "shop").map((p) => ({ page: p.size ? "F14" : "", variant: p.size, name: p.size ? m.name.replace(" · Family Pack", "") : m.name, inr: p.inr, productId: p.size ? null : m.id })));
    // for (const m of menu) {
    //   const zomato = m.prices.find((p) => p.channel === "zomato");
    //   Object.assign(m, { price: null, zomatoPrice: zomato?.inr ?? null, priceDate: zomato?.checked ?? null, hasOptions: zomato ? Number(!!zomato.size) : null });
    // }
    // AGENT OFF END
    shopSettings = data.settings || {};
    popularIds = data.popular || [];
    pairIds = data.pairs || [];
    tag = data.version;
    directMail = data.delivery === true;
    enableMail();
    misses = 0;
  } catch {
    tag = null;
    const wait = retryWaits[misses++];
    if (wait)
      setTimeout(() => {
        lastCheck = 0;
        refreshCatalogue();
      }, wait);
    for (const m of menu) {
      // Stock can change any minute. Prices already loaded on this visit can stay.
      if (m.status !== "sold_out") m.status = "unknown";
    }
  } finally {
    busy = false;
    // One slip isn't an answer: only say "Ask at the shop" once a second try has failed too.
    if (misses !== 1) pricesChecked = true;
    // Also when nothing new arrived, because a Zomato price can turn 7 days old on an open page.
    if (old !== state()) showLabels();
  }
}
function showLabels() {
  document
    .querySelectorAll("[data-stock]")
    .forEach((el) => (el.textContent = stockLabel(menu.find((m) => m.id === el.dataset.stock), "short" in el.dataset, "plain" in el.dataset || "short" in el.dataset)));
  document.querySelectorAll("[data-price-note]").forEach((el) => (el.textContent = priceNote()));
  document.querySelectorAll('.orderMode input').forEach((el) => (el.checked = el.value === siteMode()));
  if (format != null && document.querySelector("#flavour-quiz")) drawFinder();
  refreshOrder();
  document.dispatchEvent(new Event("prices")); // parts that show only when the shop has filled something in
}
document.addEventListener("change", (e) => {
  if (!e.target.name?.startsWith("mode-")) return;
  setSiteMode(e.target.value);
  sayOrder((siteMode() === "pickup" ? "Pickup" : "Delivery") + ". " + priceNote());
});
let initialCatalogue;
addEventListener("DOMContentLoaded", () => {
  initialCatalogue = refreshCatalogue();
  setInterval(refreshCatalogue, 60000);
});
// Not before every script has arrived: prices read too early are lost when the later ones start.
document.addEventListener("visibilitychange", () => initialCatalogue && refreshCatalogue());
