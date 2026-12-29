const sendJSON = (url, data) =>
  fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    keepalive: true,
  });
function countAction(event) {
  if (navigator.doNotTrack !== "1" && !navigator.globalPrivacyControl)
    sendJSON("/api/events", { event }).catch(() => {});
}
document.addEventListener("click", (e) => {
  const a = e.target.closest("a,button");
  if (!a) return;
  if (a.matches(".order")) countAction("zomato");
  else if (a.href?.startsWith("tel:")) countAction("call");
  else if (a.href?.startsWith("https://www.google.com/maps"))
    countAction("maps");
  // AGENT OFF START (uncomment to bring Ask Seakings back)
  // else if (a.id === "ask") countAction("guide");
  // AGENT OFF END
});
// The shop's own price first: what the owner entered, then the printed shop menu.
// Without one, a single fixed Zomato price checked in the last 30 days. Otherwise say so. Never guess.
let pricesChecked = false;
const packSizes = ["500 ml", "1 L"];
const isPack = (m) => m.name.endsWith(" · Family Pack");
// The sizes to ask about: always for Family Packs, and for others once Zomato's sizes are known.
const sizesOf = (m) => (isPack(m) ? packSizes : m.hasOptions === 1 ? (m.zomatoSizes || []).map((x) => x.size) : []);
// One price for one dessert, or for one size of a Family Pack. The menu and My order both use these.
function shopPrice(m, size = "") {
  if (!pricesChecked) return null;
  // The owner's price has no size, so it can't be the price of one size.
  if (m.price) return size ? null : { from: "Shop", inr: m.price };
  // The printed menu lists each pack by size, on its own page. One piece is not a pack.
  const printed = m.unmatched
    ? null
    : printedRows.find((r) =>
        size ? r.page === "F14" && r.name + " · Family Pack" === m.name && r.variant === size : r.productId === m.id,
      );
  return printed ? { from: "Shop", inr: printed.inr } : null;
}
// Zomato's saved price for a dessert with sizes isn't the price of one size, so it is never used as one.
// Shown for 30 days. After 7, the day it was checked goes beside it.
function zomatoPriceOf(m, size = "") {
  if (!pricesChecked) return null;
  const single = !size && !isPack(m) && m.hasOptions === 0,
    row = single ? { price: m.zomatoPrice, observed: m.priceDate } : m.zomatoSizes?.find((x) => x.size === size);
  if (!row) return null;
  const inr = row.price,
    checked = Date.parse(row.observed + "T00:00:00+05:30"),
    age = Math.floor((Date.now() - checked) / 86400000);
  if (!(Number.isInteger(inr) && inr > 0 && age >= 0 && age <= 30)) return null;
  const day = new Date(checked).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
  return { from: "Zomato", inr, checked: age > 6 ? day : "" };
}
const priceOf = (m, size) => shopPrice(m, size) ?? zomatoPriceOf(m, size);
function priceLabel(m) {
  if (!pricesChecked) return "\u00a0"; // Holds the line's place while prices load.
  const price = priceOf(m);
  const dated = (text, day) => text + (day ? " · checked\u00a0on\u00a0" + day.replace(" ", "\u00a0") : "");
  if (price) return dated(price.from + " ₹" + price.inr, price.checked);
  for (const [from, find] of [["Shop", shopPrice], ["Zomato", zomatoPriceOf]]) {
    const sizes = sizesOf(m).filter((size) => find(m, size));
    const day = sizes.map((size) => find(m, size).checked).find(Boolean);
    if (sizes.length) return dated(from + " " + sizes.map((size) => (size + " ₹" + find(m, size).inr).replaceAll(" ", "\u00a0")).join(" · "), day);
  }
  return "Ask at the shop";
}
// "short" is for the phone menu, where the button beside the price already says Sold out.
function stockLabel(m, short) {
  return [
    m.status === "sold_out" && !short
      ? "Sold out in shop"
      : m.status === "available"
        ? "Available in shop"
        : "",
    priceLabel(m),
  ]
    .filter(Boolean)
    .join(" · ");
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
  const old = menu.map(stockLabel).join("|");
  try {
    const res = await fetch(
      "/api/menu" + (tag ? "?v=" + encodeURIComponent(tag) : ""),
      {
        cache: "no-store",

        signal: AbortSignal.timeout(8000),
      },
    );
    if (res.status === 304 && tag) return;
    if (!res.ok) throw Error();
    const data = await res.json();
    if (tag && data.unchanged) return;
    const rows = new Map(data.products.map((p) => [p.id, p]));
    for (const m of menu) {
      const row = rows.get(m.id);
      // A dessert renamed on one side only: its price may belong to something else, so skip just this one.
      if (row?.name !== m.name) {
        console.warn("Menu name does not match, price skipped: " + m.id);
        m.zomatoPrice = m.priceDate = m.price = null;
        m.zomatoSizes = [];
        m.status = "unknown";
        m.unmatched = true;
        continue;
      }
      m.unmatched = false;
      m.zomatoPrice = row.zomatoPrice;
      m.hasOptions = row.hasOptions;
      m.priceDate = row.priceDate;
      m.zomatoSizes = (data.zomatoSizes || []).filter((x) => x.productId === m.id);
      m.status = row.status;
      m.price = Number.isInteger(row.price) ? row.price : null;
    }
    printedRows = data.printed || [];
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
    if (old !== menu.map(stockLabel).join("|")) showLabels();
  }
}
function showLabels() {
  document
    .querySelectorAll("[data-stock]")
    .forEach((el) => (el.textContent = stockLabel(menu.find((m) => m.id === el.dataset.stock), "short" in el.dataset)));
  if (format != null && document.querySelector("#flavour-quiz")) drawFinder();
  refreshOrder();
}
let initialCatalogue;
addEventListener("DOMContentLoaded", () => {
  initialCatalogue = refreshCatalogue();
  setInterval(refreshCatalogue, 60000);
});
// Not before every script has arrived: prices read too early are lost when the later ones start.
document.addEventListener("visibilitychange", () => initialCatalogue && refreshCatalogue());
