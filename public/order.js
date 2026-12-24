// "My order": the desserts someone picked, with amounts. Kept in this browser only, never sent anywhere.
const orderKey = "seakings.order.v1",
  orderLife = 24 * 3600000, // since the last change
  mostOfOne = 20;
let orderFallback = null; // When the browser blocks storage, the order lasts until the page closes.

function readOrder() {
  let saved = orderFallback;
  try {
    saved = localStorage.getItem(orderKey);
  } catch {}
  let data = null;
  try {
    data = JSON.parse(saved);
  } catch {}
  const age = Date.now() - data?.at;
  if (!Array.isArray(data?.items) || !(age > -60000 && age < orderLife)) {
    if (saved) writeOrder([]);
    return [];
  }
  // Only what fits today's menu: a real dessert, a sensible amount, and a size for Family Packs.
  return data.items.filter((x) => {
    const m = menu.find((m) => m.id === x?.id);
    return m && Number.isInteger(x.qty) && x.qty >= 1 && x.qty <= mostOfOne && (isPack(m) ? packSizes.includes(x.size) : x.size === "");
  });
}
function writeOrder(items) {
  const text = items.length ? JSON.stringify({ at: Date.now(), items }) : null;
  orderFallback = text;
  try {
    if (text) localStorage.setItem(orderKey, text);
    else localStorage.removeItem(orderKey);
  } catch {}
}
const sameLine = (id, size) => (x) => x.id === id && x.size === size;
function qtyOf(id, size = "") {
  return readOrder().find(sameLine(id, size))?.qty ?? 0;
}
function setQty(id, size, qty) {
  const items = readOrder().filter((x) => !sameLine(id, size)(x));
  const m = menu.find((m) => m.id === id);
  // A new amount has to be changed on Zomato too, so its tick goes.
  if (qty > 0 && m && isPack(m) === packSizes.includes(size)) items.push({ id, size, qty: Math.min(qty, mostOfOne), ticked: false });
  writeOrder(items);
}
function tickLine(id, size, ticked) {
  writeOrder(readOrder().map((x) => (sameLine(id, size)(x) ? { ...x, ticked } : x)));
}
const clearOrder = () => writeOrder([]);

// In the menu's order, small packs before big ones.
function orderLines() {
  return readOrder()
    .map((x) => {
      const m = menu.find((m) => m.id === x.id);
      return { m, id: x.id, size: x.size, qty: x.qty, ticked: x.ticked === true, price: priceOf(m, x.size), soldOut: m.status === "sold_out" };
    })
    .sort((a, b) => menu.indexOf(a.m) - menu.indexOf(b.m) || packSizes.indexOf(a.size) - packSizes.indexOf(b.size));
}
// Counts are amounts, so two of one dessert are two items.
function orderSum(lines = orderLines()) {
  const amount = (rows) => rows.reduce((n, l) => n + l.qty, 0);
  const priced = lines.filter((l) => l.price && !l.soldOut);
  return {
    count: amount(lines),
    total: priced.reduce((n, l) => n + l.qty * l.price.inr, 0),
    noPrice: amount(lines.filter((l) => !l.price && !l.soldOut)),
    soldOut: amount(lines.filter((l) => l.soldOut)),
  };
}

// ---------- The + button, and − 1 + once something is added ----------
const openSizes = new Set(); // Family Packs that are asking for a size
function qtyButtons(m, size = "") {
  const qty = qtyOf(m.id, size),
    soldOut = m.status === "sold_out",
    what = m.name + (size ? ", " + size : ""),
    at = `data-id="${m.id}" data-size="${size}"`;
  if (!qty)
    return soldOut
      ? '<button class="qtyAdd" disabled>Sold out</button>'
      : `<button class="qtyAdd" data-step="1" ${at} aria-label="Add ${what} to my order">+</button>`;
  return `<span class="qty" role="group" aria-label="${what} in my order"><button data-step="-1" ${at} aria-label="One less ${what}">−</button><b>${qty}</b><button data-step="1" ${at} aria-label="One more ${what}"${soldOut || qty >= mostOfOne ? " disabled" : ""}>+</button></span>`;
}
function controlInside(m) {
  if (!isPack(m)) return qtyButtons(m);
  const some = packSizes.some((size) => qtyOf(m.id, size));
  if (!some && m.status === "sold_out") return qtyButtons(m);
  if (!some && !openSizes.has(m.id))
    return `<button class="qtyAdd" data-sizes="${m.id}" aria-expanded="false" aria-label="Add ${m.name} to my order: choose a size">+</button>`;
  return `<span class="packQty">${some ? "" : "<b>Which size?</b>"}${packSizes.map((size) => `<span><small>${size}</small>${qtyButtons(m, size)}</span>`).join("")}</span>`;
}
const orderControl = (m) => `<div class="orderControl" data-order="${m.id}">${controlInside(m)}</div>`;

// Buttons are drawn again after each tap, so put the keyboard back where it was.
function keepFocus(draw) {
  const was = document.activeElement,
    host = was?.closest?.("[data-order],[data-line]");
  const spot = host && (host.dataset.line ? `[data-line="${host.dataset.line}"]` : `[data-order="${host.dataset.order}"]`);
  const { step, size, tick } = was?.dataset ?? {};
  draw();
  if (!host || document.contains(was)) return;
  const again = document.querySelector((document.querySelector("dialog[open]") ? "dialog[open] " : "main ") + spot);
  const same = step && again?.querySelector(`[data-step="${step}"][data-size="${size}"]:not(:disabled)`);
  (same || (tick != null && again?.querySelector("[data-tick]")) || again?.querySelector("button:not(:disabled)") || document.querySelector("dialog[open] h2"))?.focus({ preventScroll: true });
}
function refreshOrder(id) {
  keepFocus(() => {
    document.querySelectorAll("[data-order]").forEach((host) => {
      if (id && host.dataset.order !== id) return;
      host.innerHTML = controlInside(menu.find((m) => m.id === host.dataset.order));
    });
    drawBar();
    drawSheet();
  });
}
// Read out by screen readers. A window that is open hides everything behind it, so it has its own line.
function sayOrder(text) {
  const line = document.querySelector("dialog[open] .orderSay") || document.querySelector("body > .orderSay");
  if (line) line.textContent = text;
}
document.addEventListener("click", (e) => {
  const b = e.target.closest?.("[data-step],[data-sizes]");
  if (!b) return;
  if (b.dataset.sizes) {
    openSizes.add(b.dataset.sizes);
    sayOrder("Which size? 500 ml or 1 L.");
    return refreshOrder(b.dataset.sizes);
  }
  const { id, size, step } = b.dataset,
    m = menu.find((m) => m.id === id),
    qty = qtyOf(id, size) + Number(step);
  setQty(id, size, qty);
  if (qty < 1) openSizes.delete(id);
  refreshOrder(id);
  sayOrder(m.name + (size ? ", " + size : "") + (qty > 0 ? ": " + qty + " in my order." : ": taken off my order."));
});
// Changed in another tab, or back from the browser's memory after a visit to Zomato.
addEventListener("storage", (e) => (e.key === orderKey || e.key === null) && refreshOrder());
addEventListener("pageshow", (e) => e.persisted && refreshOrder());

// ---------- The bar at the bottom ----------
const howMany = (n) => n + (n === 1 ? " item" : " items");
function barText({ count, total, noPrice, soldOut }) {
  const out = noPrice + soldOut;
  return total
    ? [howMany(count) + " · about ₹" + total, out ? out + " not in the total" : ""]
    : [howMany(count), noPrice ? "Ask at the shop for the price" : "Sold out in shop"];
}
let inOrder = 0;
function drawBar() {
  const sum = orderSum(),
    [main, extra] = barText(sum);
  inOrder = sum.count;
  document.querySelector("#orderBar p").innerHTML = `<strong>${main}</strong>${extra ? `<small>${extra}</small>` : ""}`;
  placeBar();
}
// Like the chat button, it waits until the opening photo has been scrolled past.
function placeBar() {
  document.querySelector("#orderBar").hidden = !inOrder || document.querySelector("#ask").hidden;
}

// ---------- The order sheet ----------
const leftOut = (n, one, many) => (n ? `<p>${n === 1 ? one : n + many}</p>` : "");
function sheetLine({ m, id, size, qty, ticked, price, soldOut }) {
  const what = m.name + (size ? ", " + size : ""),
    cost = soldOut ? "Sold out in shop" : price ? price.from + " ₹" + price.inr + (qty > 1 ? " each" : "") : "Ask at the shop";
  return `<li data-line="${id}|${size}">
    <label><input type="checkbox" data-tick data-id="${id}" data-size="${size}"${ticked ? " checked" : ""}><span><strong>${m.name}</strong><small>${size ? size + " · " : ""}${cost}</small></span></label>
    <div class="lineTools">${qtyButtons(m, size)}<b class="lineTotal">${price && !soldOut ? "₹" + qty * price.inr : "—"}</b><button class="under" data-remove data-id="${id}" data-size="${size}" aria-label="Remove ${what}">Remove</button></div></li>`;
}
function sheetInside(lines) {
  if (!lines.length) return "<p>Your order is empty. Tap + on any dessert to add it.</p>";
  const sum = orderSum(lines);
  return `<div class="lines"><p>Tick each one once you’ve added it on Zomato.</p><ul>${lines.map(sheetLine).join("")}</ul></div>
  <div class="orderFoot"><div class="orderTotal"><span>Estimated total</span><strong>${sum.total ? "₹" + sum.total : "Ask at the shop"}</strong></div>
  <div class="orderNotes">${leftOut(sum.noPrice, "1 item has no price yet, so it isn’t in the total. Ask at the shop.", " items have no price yet, so they aren’t in the total. Ask at the shop.")}${leftOut(sum.soldOut, "1 sold-out item isn’t in the total.", " sold-out items aren’t in the total.")}<p>Estimated. Zomato prices can be different.</p></div>
  <p class="orderHint">Your list stays here. Tap Add on Zomato for each one.</p>
  <button class="btn" id="goZomato">${zomatoLabel()}</button>
  <div class="orderMore"><a class="under" href="tel:+914314976731">Picking up? Call the shop</a><button class="under" data-copy-order>Copy my order</button><button class="under" data-clear-order>Clear order</button></div></div>`;
}
const orderAsText = () => orderLines().map((l) => l.qty + " × " + l.m.name + (l.size ? ", " + l.size : "")).join("\n");
const orderSheet = () => document.querySelector("#myOrder");
function drawSheet() {
  const sheet = orderSheet();
  if (!sheet?.open) return;
  const at = sheet.querySelector(".lines")?.scrollTop;
  sheet.querySelector("#orderBody").innerHTML = sheetInside(orderLines());
  if (at) sheet.querySelector(".lines")?.scrollTo(0, at);
}
function showOrder() {
  if (orderSheet().open) return;
  orderSheet().showModal();
  drawSheet();
}
// The phone's back button closes the sheet, like the chat.
function leaveOrder() {
  if (history.state?.myOrder) history.back();
  else orderSheet().close();
}
addEventListener("popstate", () => {
  if (history.state?.myOrder) showOrder();
  else if (orderSheet().open) orderSheet().close();
});
addEventListener("load", () => {
  // The phone may reload the page after a visit to Zomato. Open the sheet where they left it.
  if (history.state?.myOrder && readOrder().length) showOrder();
  orderSheet().addEventListener("cancel", (e) => {
    e.preventDefault();
    leaveOrder();
  });
});
document.addEventListener("click", async (e) => {
  const sheet = orderSheet(),
    b = e.target.closest?.("button");
  if (e.target === sheet || b?.id === "closeOrder") return leaveOrder();
  if (b?.id === "viewOrder") {
    history.pushState({ myOrder: true }, "");
    return showOrder();
  }
  if (!b || !sheet.contains(b)) return;
  if (b.id === "goZomato") return goToZomato();
  if (b.hasAttribute("data-remove")) {
    const { id, size } = b.dataset;
    setQty(id, size, 0);
    openSizes.delete(id);
    refreshOrder(id);
    sayOrder(menu.find((m) => m.id === id).name + ": taken off my order.");
  } else if (b.hasAttribute("data-clear-order")) {
    clearOrder();
    openSizes.clear();
    refreshOrder();
    sheet.querySelector("h2").focus();
    sayOrder("Order cleared.");
  } else if (b.hasAttribute("data-copy-order")) {
    const done = await navigator.clipboard.writeText(orderAsText()).then(() => "Copied", () => "Copy didn’t work");
    b.textContent = done;
    sayOrder(done + ".");
  }
});
document.addEventListener("change", (e) => {
  const { id, size, tick } = e.target.dataset ?? {};
  if (tick != null) tickLine(id, size, e.target.checked);
});
// An open page also forgets the order after 24 hours.
setInterval(() => inOrder && !readOrder().length && refreshOrder(), 60000);

// ---------- Off to Zomato ----------
// Phones only allow a new tab within about a second of a tap, so the wait is short.
// If one is still blocked, the same tab opens Zomato, and the list is here on the way back.
const zomatoWait = 700;
let goingToZomato = false;
const zomatoLabel = () => (goingToZomato ? "Getting your order ready…" : "Order on Zomato ↗");
function goToZomato() {
  if (goingToZomato) return;
  const label = () => {
    const b = document.querySelector("#goZomato");
    if (b) b.textContent = zomatoLabel();
  };
  goingToZomato = true;
  label();
  sayOrder("Getting your order ready…");
  setTimeout(() => {
    goingToZomato = false;
    label();
    const url = document.querySelector(".order").href;
    countAction("zomato");
    const tab = globalThis.open(url, "_blank");
    if (tab) tab.opener = null;
    else location.href = url;
  }, zomatoWait);
}
