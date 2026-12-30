// "My order": the desserts someone picked, with amounts. Kept in this browser only, never sent anywhere.
const orderKey = "seakings.order.v1",
  orderLife = 24 * 3600000, // since the last change
  mostOfOne = 20;
let savedText, savedData;
let orderFallback = null; // When the browser blocks storage, the order lasts until the page closes.

function readSaved() {
  let saved = orderFallback;
  try {
    saved = localStorage.getItem(orderKey);
  } catch {}
  if (!saved) return null;
  let data = null;
  if (saved === savedText) data = savedData;
  else
    try {
      data = JSON.parse(saved);
    } catch {}
  savedText = saved;
  savedData = data;
  const age = Date.now() - data?.at;
  if (!Array.isArray(data?.items) || !(age > -60000 && age < orderLife)) {
    if (saved) writeOrder([]);
    return null;
  }
  return data;
}
let lastRead = {}; // the same saved text is only taken apart once
const goodText = /^[\p{L}\p{N}][\p{L}\p{N} .()+\/&-]{0,39}$/u;
function readOrder() {
  // Only what fits today's menu: a real dessert, a sensible amount, and a size that reads like one.
  const saved = readSaved();
  if (saved && saved === lastRead.saved) return lastRead.items;
  const items = (saved?.items ?? []).filter(
    (x) => menu.some((m) => m.id === x?.id) && Number.isInteger(x.qty) && x.qty >= 1 && x.qty <= mostOfOne && (x.size === "" || goodText.test(x.size)),
  );
  lastRead = { saved, items };
  return items;
}
// Zomato and the shop name their pack sizes differently. After a switch the size is asked again, and the amount stays.
const needsSize = (m, size) => {
  const sizes = sizesOf(m);
  return pricesChecked && !!sizes.length && !sizes.includes(size);
};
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
  // A new amount has to be changed on Zomato too, so its tick goes.
  if (qty > 0 && menu.some((m) => m.id === id) && (size === "" || goodText.test(size))) items.push({ id, size, qty: Math.min(qty, mostOfOne), ticked: false });
  writeOrder(items);
}
// The size asked again after switching between Delivery and Pickup.
function changeSize(id, from, to) {
  const qty = qtyOf(id, from) + qtyOf(id, to);
  setQty(id, from, 0);
  setQty(id, to, qty);
}
function tickLine(id, size, ticked) {
  writeOrder(readOrder().map((x) => (sameLine(id, size)(x) ? { ...x, ticked } : x)));
}
const clearOrder = () => writeOrder([]);
// The cleared list waits here for 6 seconds, in case it was a slip.
let cleared = null,
  clearedTimer;
function clearWithUndo() {
  const before = readOrder();
  clearOrder();
  cleared = before;
  clearTimeout(clearedTimer);
  clearedTimer = setTimeout(() => {
    cleared = null;
    refreshOrder();
  }, 6000);
}
function undoClear() {
  if (cleared && !readOrder().length) {
    writeOrder(cleared);
  }
  cleared = null;
}

// Grouped the way Zomato groups them, so each trip there is one short scroll. Zomato's own order inside a group
// once someone has written it down, otherwise our menu's. What is already added goes to the end.
function orderLines() {
  const pickup = siteMode() === "pickup",
    at = (m) => menu.indexOf(m),
    group = (m) => Math.min(...menu.filter((x) => (x.section || x.c.name) === (m.section || m.c.name)).map(at));
  return readOrder()
    .map((x) => {
      const m = menu.find((m) => m.id === x.id), resize = needsSize(m, x.size);
      return { m, id: x.id, size: x.size, qty: x.qty, ticked: x.ticked === true && !resize, resize, price: resize ? null : priceOf(m, x.size), soldOut: m.status === "sold_out" };
    })
    .sort((a, b) => (pickup ? 0 : a.ticked - b.ticked || group(a.m) - group(b.m) || (a.m.sort ?? 9999) - (b.m.sort ?? 9999)) || at(a.m) - at(b.m) || sizesOf(a.m).indexOf(a.size) - sizesOf(b.m).indexOf(b.size));
}
// Counts are amounts, so two of one dessert are two items.
function orderSum(lines = orderLines()) {
  const amount = (rows) => rows.reduce((n, l) => n + l.qty, 0);
  const priced = lines.filter((l) => l.price && !l.soldOut);
  return {
    count: amount(lines),
    total: priced.reduce((n, l) => n + l.qty * l.price.inr, 0),
    noPrice: amount(lines.filter((l) => !l.price && !l.soldOut && !l.resize)),
    resize: amount(lines.filter((l) => l.resize && !l.soldOut)),
    soldOut: amount(lines.filter((l) => l.soldOut)),
  };
}

// ---------- The + button, and − 1 + once something is added ----------
const openSizes = new Set(); // Family Packs that are asking for a size
function qtyButtons(m, size = "", big) {
  const qty = qtyOf(m.id, size),
    soldOut = m.status === "sold_out",
    what = m.name + (size ? ", " + size : ""),
    at = `data-id="${m.id}" data-size="${size}"`;
  if (!qty)
    return soldOut
      ? '<button class="qtyAdd" disabled>Sold out</button>'
      : `<button class="${big ? "btn" : "qtyAdd"}" data-step="1" ${at} aria-label="Add ${what} to my order">${big ? "Add to my order" : "+"}</button>`;
  return `<span class="qty" role="group" aria-label="${what} in my order"><button data-step="-1" ${at} aria-label="One less ${what}">−</button><b>${qty}</b><button data-step="1" ${at} aria-label="One more ${what}"${soldOut || qty >= mostOfOne ? " disabled" : ""}>+</button></span>`;
}
function controlInside(m, big) {
  const sizes = sizesOf(m);
  if (sizes.length < 2) return qtyButtons(m, sizes[0], big); // only one size: nothing to ask
  const some = sizes.some((size) => qtyOf(m.id, size));
  if (!some && m.status === "sold_out") return qtyButtons(m);
  if (!some && !openSizes.has(m.id))
    return `<button class="${big ? "btn" : "qtyAdd"}" data-sizes="${m.id}" aria-expanded="false" aria-label="Add ${m.name} to my order: choose a size">${big ? "Add to my order" : "+"}</button>`;
  return `<span class="packQty">${some ? "" : "<b>Which size?</b>"}${sizes.map((size) => `<span><small>${size}</small>${qtyButtons(m, size)}</span>`).join("")}${betterValue(m)}</span>`;
}
// Twice the small pack against one big one. Only when the words themselves say it is twice as much.
function betterValue(m) {
  const twice = [["Serves 4", "Serves 8"], ["500 ml", "1 L"]].find(([small, large]) => priceOf(m, small) && priceOf(m, large));
  if (!twice) return "";
  const [small, large] = twice.map((size) => priceOf(m, size).inr), saves = 2 * small - large;
  return saves > 0 ? `<em>One ${twice[1]} costs ₹${saves} less than two ${twice[0]}.</em>` : "";
}
// "big" is the main button on a dessert's own page.
const orderControl = (m, big) => `<div class="orderControl" data-order="${m.id}"${big ? " data-big" : ""}>${controlInside(m, big)}</div>`;

// A suggestion in the chat, with its own +. Things only on the printed menu have no page here, so no +.
function chatPick(id, inside) {
  const m = menu.find((m) => m.id === id);
  return `<div class="chatPick"><div>${inside}</div>${m ? orderControl(m) : ""}</div>`;
}
const chatPicks = (items) =>
  items
    .map((x) => menu.find((m) => m.id === x.id))
    .filter(Boolean)
    .map((m) => chatPick(m.id, m.name))
    .join("");

// Buttons are drawn again after each tap, so put the keyboard back where it was.
function keepFocus(draw) {
  const was = document.activeElement,
    host = was?.closest?.("[data-order],[data-line]");
  const spot = host && (host.dataset.line ? `[data-line="${host.dataset.line}"]` : `[data-order="${host.dataset.order}"]`);
  const { step, size } = was?.dataset ?? {};
  draw();
  if (!host || document.contains(was)) return;
  // The same dessert can be on the page twice, in the card swipe and in the list. Stay in the one that was tapped.
  const again = document.contains(host) ? host : document.querySelector((document.querySelector("dialog[open]") ? "dialog[open] " : "main ") + spot);
  const same = step && again?.querySelector(`[data-step="${step}"][data-size="${size}"]:not(:disabled)`);
  (same || again?.querySelector("button:not(:disabled)") || document.querySelector("dialog[open] h2"))?.focus({ preventScroll: true });
}
function refreshOrder(id) {
  keepFocus(() => {
    document.querySelectorAll("[data-order]").forEach((host) => {
      if (id && host.dataset.order !== id) return;
      host.innerHTML = controlInside(menu.find((m) => m.id === host.dataset.order), "big" in host.dataset);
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
    sayOrder("Which size? " + sizesOf(menu.find((m) => m.id === b.dataset.sizes)).join(" or ") + ".");
    return refreshOrder(b.dataset.sizes);
  }
  const { id, size, step } = b.dataset,
    m = menu.find((m) => m.id === id),
    qty = qtyOf(id, size) + Number(step);
  setQty(id, size, qty);
  if (Number(step) > 0) countDessert("added", id, viaOf(b));
  if (qty < 1) openSizes.delete(id);
  refreshOrder(id);
  sayOrder(m.name + (size ? ", " + size : "") + (qty > 0 ? ": " + qty + " in my order." : ": taken off my order."));
});
// Changed in another tab, or back from the browser's memory after a visit to Zomato.
addEventListener("storage", (e) => (e.key === orderKey || e.key === null) && refreshOrder());
addEventListener("pageshow", (e) => e.persisted && refreshOrder());

// ---------- The bar at the bottom ----------
const howMany = (n) => n + (n === 1 ? " item" : " items");
function barText({ count, total, noPrice, soldOut, resize }) {
  if (!pricesChecked) return [howMany(count), "Checking prices…"];
  const out = noPrice + soldOut + resize;
  return total
    ? [howMany(count) + " · ₹" + total + (siteMode() === "pickup" ? " at the shop" : " on Zomato"), resize ? "Choose a size again" : out ? out + " not in the total" : ""]
    : [howMany(count), resize ? "Choose a size again" : !noPrice ? "Sold out" : noPriceText()];
}
let inOrder = 0;
// The words beside the round button, while there is no list.
const idleText = () => (helperButton().id === "ask" ? ["Ask Seakings", "Flavours, prices and ideas"] : ["Quick help", "Menu, flavours and finding us"]);
function drawBar() {
  const sum = orderSum(),
    undo = cleared && !sum.count,
    [main, extra] = undo ? ["Order cleared."] : sum.count ? barText(sum) : idleText();
  inOrder = sum.count || (undo ? 1 : 0);
  document.querySelector("#viewOrder").hidden = !inOrder;
  document.querySelector("#orderBar").setAttribute("aria-label", inOrder ? "My order" : idleText()[0]);
  document.querySelector("#viewOrder").textContent = undo ? "Undo" : "View order";
  document.querySelector("#orderBar p").innerHTML = `<strong>${main}</strong>${extra ? `<small>${extra}</small>` : ""}`;
  placeBar();
}
// Like the round button, it waits until the opening photo has been scrolled past.
// On phones and tablets the round button sits in the bar, so the bar is there without a list too.
function placeBar() {
  const inBar = globalThis.matchMedia?.("(max-width: 1100px)").matches;
  document.querySelector("#orderBar").hidden = !(inOrder || inBar) || helperButton().hidden;
}

// ---------- The order sheet ----------
const leftOut = (n, one, many) => (n ? `<p>${n === 1 ? one : n + many}</p>` : "");
const lineCost = ({ inr }, qty) => "₹" + inr + (qty > 1 ? " each" : "");
// What to type or paste on Zomato: their exact words, or ours until we know theirs.
const zomatoWords = (m) => m.zomatoName || m.name;
function sheetLine({ m, id, size, qty, ticked, resize, price, soldOut }) {
  const what = m.name + (size ? ", " + size : ""),
    at = `data-id="${id}" data-size="${size}"`,
    delivery = siteMode() !== "pickup",
    cost = soldOut ? "Sold out" : !pricesChecked ? "Checking price…" : price ? lineCost(price, qty) : noPriceText();
  const title = `<span class="lineName"><strong data-words>${delivery ? zomatoWords(m) : m.name}</strong><small>${resize ? "" : (size ? size + " · " : "") + cost}</small></span>`;
  if (ticked && delivery)
    return `<li class="done" data-line="${id}|${size}">${icon("tick")}${title}<b>× ${qty}</b><button class="under" data-untick ${at} aria-label="Undo: ${what} is not added yet">Undo</button></li>`;
  return `<li data-line="${id}|${size}"><div class="lineTop">${title}${
    delivery && !resize && !soldOut ? `<button class="copyName" data-copy-name ${at} aria-label="Copy ${zomatoWords(m)}">Copy</button>` : ""
  }</div>${resize ? `<div class="resize"><b>Which size?</b>${sizesOf(m).map((s) => `<button data-resize="${s}" ${at}>${s}${priceOf(m, s) ? " ₹" + priceOf(m, s).inr : ""}</button>`).join("")}</div>` : ""}
    <div class="lineTools">${resize ? `<b>× ${qty}</b>` : qtyButtons(m, size)}<b class="lineTotal">${price && !soldOut ? "₹" + qty * price.inr : "—"}</b><button class="under" data-remove ${at} aria-label="Remove ${what}">Remove</button></div></li>`;
}
// The list itself: the same in the sheet and in the small window beside Zomato.
function copyList(lines) {
  if (siteMode() === "pickup") return `<ul>${lines.map(sheetLine).join("")}</ul>`;
  const done = lines.filter((l) => l.ticked), left = lines.filter((l) => !l.ticked);
  let group;
  return `<p class="progress" role="status"><b>${done.length} of ${lines.length} added</b> ${left.length ? "Copy a name, then paste it in Zomato’s search." : "All added. Finish your order on Zomato."}</p>
  <ul>${left.map((l) => {
    const name = l.m.section || l.m.c.name, head = name === group ? "" : `<li class="lineGroup">${name}</li>`;
    group = name;
    return head + sheetLine(l);
  }).join("")}${done.length ? `<li class="lineGroup">Added</li>${done.map(sheetLine).join("")}` : ""}</ul>`;
}
const phoneLink = "tel:+914314976731";
const zomatoLink = () => (shopSettings && "zomato_link" in shopSettings ? shopSettings.zomato_link : "https://www.zomato.com/trichy/seakings-ice-creams-kattur/order");
const canPopUp = () => "documentPictureInPicture" in globalThis;
function sheetInside(lines) {
  if (!lines.length)
    return (
      (cleared ? '<p>Order cleared. <button class="under" data-undo>Undo</button></p>' : "<p>Your order is empty. Tap + on any dessert to add it.</p>") + lastListButton()
    );
  const sum = pricesChecked ? orderSum(lines) : { total: 0, noPrice: 0, soldOut: 0, resize: 0 },
    pickup = siteMode() === "pickup",
    checked = pickup ? [] : [...new Set(lines.filter((l) => l.price && !l.soldOut).map((l) => l.price.day))];
  return `${modeSwitch("sheet")}
  <div class="lines">${pickup ? `<p>${whatsapp() ? "Send this list on WhatsApp, or read it out when you call." : "Shop prices. Read this list out when you call."}</p>` : ""}${copyList(lines)}${goesWell(lines)}
  <div class="orderMore"><button class="under" data-copy-order>Copy the whole list</button><button class="under" data-share-group>Order with friends</button><button class="under" data-clear-order>Clear order</button></div></div>
  <div class="orderFoot"><div class="orderTotal"><span>${pickup ? "Total at the shop" : "Total on Zomato"}</span><strong>${sum.total ? "₹" + sum.total : "—"}</strong></div>
  <div class="orderNotes">${leftOut(sum.resize, "Choose a size for 1 item to add its price.", " items need a size before they’re in the total.")}${
    pickup
      ? leftOut(sum.noPrice, "1 item has no shop price yet, so it isn’t in the total. Ask at the shop.", " items have no shop price yet, so they aren’t in the total. Ask at the shop.")
      : leftOut(sum.noPrice, "1 item has no Zomato price right now, so it isn’t in the total.", " items have no Zomato price right now, so they aren’t in the total.")
  }${leftOut(sum.soldOut, "1 sold-out item isn’t in the total.", " sold-out items aren’t in the total.")}<p>${pickup ? "Estimated. The shop will confirm the price." : "Before Zomato’s fees. Estimated" + (checked.length ? ", from prices checked on " + checked.join(" and ") : "") + ". Zomato prices can be different."}</p></div>
  ${pickup ? pickupButtons() : `${zomatoLink() ? `<button class="btn" id="goZomato">${zomatoLabel()}</button>` : ""}${canPopUp() ? '<button class="btn outline" id="popUp">Keep this list on top of Zomato</button>' : ""}`}
</div>`;
}
// ---------- WhatsApp, for pickup and parties. Hidden until the owner saves a number. ----------
const whatsapp = (text = "") => {
  const number = shopSettings?.whatsapp_number;
  return /^91[6-9]\d{9}$/.test(number || "") ? "https://wa.me/" + number + (text ? "?text=" + encodeURIComponent(text) : "") : "";
};
let pickupAt = "";
const niceTime = (t) => {
  const [h, m] = t.split(":").map(Number);
  return (h % 12 || 12) + ":" + String(m).padStart(2, "0") + (h < 12 ? " am" : " pm");
};
function pickupMessage(lines = orderLines()) {
  const { total, noPrice, resize } = orderSum(lines);
  return [
    "Hi Seakings! I’d like to pick up:",
    ...lines.filter((l) => !l.soldOut).map((l) => l.qty + " × " + l.m.name + (l.size ? ", " + l.size : "") + (l.price ? " (₹" + l.qty * l.price.inr + ")" : " (price?)")),
    total ? "Shop total: ₹" + total + (noPrice + resize ? ", without the ones marked “price?”" : "") : "",
    "Pickup time: " + (pickupAt ? niceTime(pickupAt) : "please tell me when it can be ready"),
    "Please confirm. Thank you!",
  ]
    .filter(Boolean)
    .join("\n");
}
const pickupButtons = () =>
  whatsapp()
    ? `<label class="pickupTime">Pickup time <input type="time" id="pickupAt" value="${pickupAt}"></label><button class="btn" id="goWhatsApp">Send on WhatsApp ${icon("out")}</button><p class="small">You press Send there. The order is confirmed only when the shop replies.</p><a class="btn outline" href="${phoneLink}">Call the shop</a>`
    : `<a class="btn" href="${phoneLink}">Call the shop to order</a>`;
const orderAsText = () => orderLines().map((l) => l.qty + " × " + l.m.name + (l.size ? ", " + l.size : "")).join("\n");
const orderSheet = () => document.querySelector("#myOrder");
function drawSheet() {
  const sheet = orderSheet();
  const lines = orderLines();
  drawPopUp(lines);
  if (!sheet?.open) return;
  const at = sheet.querySelector(".lines")?.scrollTop;
  sheet.querySelector("#orderBody").innerHTML = sheetInside(lines);
  if (at) sheet.querySelector(".lines")?.scrollTo(0, at);
}
function openOrder() {
  history.pushState({ myOrder: true }, "");
  showOrder();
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
  if (b?.hasAttribute("data-undo") || (b?.id === "viewOrder" && cleared && !readOrder().length)) {
    undoClear();
    refreshOrder();
    if (sheet.open) sheet.querySelector("h2").focus();
    return sayOrder("Your order is back.");
  }
  if (b?.id === "viewOrder") return openOrder();
  // The words next to the round button do the same as the button.
  if (!inOrder && e.target.closest?.("#orderBar")) return helperButton().click();
  if (!b || !sheet.contains(b)) return;
  if (b.id === "goZomato") return goToZomato();
  if (b.id === "popUp") return openPopUp();
  if (b.id === "goWhatsApp") return goToWhatsApp();
  if (await lineAction(b)) return;
  if (b.hasAttribute("data-remove")) {
    const { id, size } = b.dataset;
    setQty(id, size, 0);
    openSizes.delete(id);
    refreshOrder(id);
    sayOrder(menu.find((m) => m.id === id).name + ": taken off my order.");
  } else if (b.hasAttribute("data-clear-order")) {
    clearWithUndo();
    openSizes.clear();
    refreshOrder();
    sheet.querySelector("[data-undo]").focus();
    sayOrder("Order cleared. Undo is available for 6 seconds.");
  } else if (b.hasAttribute("data-copy-order")) {
    const done = await navigator.clipboard.writeText(orderAsText()).then(() => "Copied", () => "Copy didn’t work");
    b.textContent = done;
    sayOrder(done + ".");
  }
});
// Copy, Undo and "Which size?": in the sheet, or in the small window beside Zomato.
async function lineAction(b) {
  const { id, size } = b.dataset, m = menu.find((m) => m.id === id);
  if (b.hasAttribute("data-copy-name")) {
    const view = b.ownerDocument.defaultView, words = zomatoWords(m);
    // Ask for the copy first: phones only allow it straight after a tap.
    const copied = await (view.navigator.clipboard?.writeText(words) ?? Promise.reject()).then(() => true, () => false);
    countAction("copy_name");
    countSent(orderLines().map((l) => l.id));
    if (!copied) {
      // Leave the name selected, so it can be copied by hand.
      const name = b.closest("li").querySelector("[data-words]");
      view.getSelection().selectAllChildren(name);
      sayOrder("Copy didn’t work here. The name is selected, so you can copy it yourself.");
      b.textContent = "Selected";
      return true;
    }
    saveLastList();
    tickLine(id, size, true);
    refreshOrder(id);
    if (view === globalThis) {
      // The next name is at the top now, ready for the next tap.
      orderSheet().querySelector(".lines")?.scrollTo(0, 0);
      orderSheet().querySelector("[data-copy-name], #goZomato")?.focus({ preventScroll: true });
    }
    sayOrder("Copied: " + words + ". Paste it in Zomato’s search.");
  } else if (b.hasAttribute("data-untick")) {
    tickLine(id, size, false);
    refreshOrder(id);
    sayOrder(m.name + ": back on the list.");
  } else if (b.hasAttribute("data-resize")) {
    changeSize(id, size, b.dataset.resize);
    refreshOrder(id);
    sayOrder(m.name + ": " + b.dataset.resize + ".");
  } else return false;
  return true;
}
document.addEventListener("change", (e) => {
  if (e.target.id === "pickupAt") pickupAt = /^\d\d:\d\d$/.test(e.target.value) ? e.target.value : "";
});
// An open page also forgets the order after 24 hours.
setInterval(() => inOrder && !readOrder().length && refreshOrder(), 60000);

// ---------- Off to Zomato ----------
// Phones only allow a new tab within about a second of a tap, so the wait is short.
// If one is still blocked, the same tab opens Zomato, and the list is here on the way back.
const zomatoWait = 700;
let goingToZomato = false;
const zomatoLabel = () => (goingToZomato ? "Getting your order ready…" : "Open Zomato " + icon("out"));
function goToZomato() {
  if (goingToZomato) return;
  const label = () => {
    const b = document.querySelector("#goZomato");
    if (b) b.innerHTML = zomatoLabel();
  };
  goingToZomato = true;
  label();
  sayOrder("Getting your order ready…");
  saveLastList();
  countAction("zomato");
  countSent(orderLines().map((l) => l.id));
  setTimeout(() => {
    goingToZomato = false;
    label();
    const tab = globalThis.open(zomatoLink(), "_blank");
    if (tab) tab.opener = null;
    else location.href = zomatoLink();
  }, zomatoWait);
}
function goToWhatsApp() {
  saveLastList();
  countAction("whatsapp");
  countSent(orderLines().map((l) => l.id));
  const url = whatsapp(pickupMessage());
  const tab = globalThis.open(url, "_blank");
  if (tab) tab.opener = null;
  else location.href = url;
}

// ---------- On laptops: the same list in a small window that stays on top of Zomato ----------
// Only where the browser can do it. One click may open one window, so "Open Zomato" is inside it.
let popUp = null;
async function openPopUp() {
  if (popUp) return popUp.focus();
  try {
    popUp = await documentPictureInPicture.requestWindow({ width: 380, height: 560 });
  } catch {
    return sayOrder("Your browser didn’t open the small window. The list still works here.");
  }
  countAction("popup");
  const style = popUp.document.createElement("style");
  style.textContent = [...document.styleSheets]
    .flatMap((sheet) => {
      try {
        return [...sheet.cssRules].map((rule) => rule.cssText.replace(/url\("?(?!data:|https?:|\/)([^")]+)"?\)/g, (_, path) => 'url("' + new URL(path, sheet.href || location.href) + '")'));
      } catch {
        return [];
      }
    })
    .join("\n");
  popUp.document.head.append(style);
  popUp.document.title = "My order";
  popUp.document.documentElement.lang = "en";
  popUp.document.body.className = "popUp";
  popUp.document.addEventListener("click", async (e) => {
    const b = e.target.closest("button,a");
    if (!b) return;
    if (b.matches("a")) {
      saveLastList();
      countAction("zomato");
      return countSent(orderLines().map((l) => l.id));
    }
    const { id, size, step } = b.dataset;
    if (await lineAction(b)) return;
    if (step) setQty(id, size, qtyOf(id, size) + Number(step));
    else if (b.hasAttribute("data-remove")) setQty(id, size, 0);
    refreshOrder(id);
  });
  popUp.addEventListener("pagehide", () => (popUp = null));
  drawPopUp(orderLines());
}
function drawPopUp(lines) {
  if (!popUp) return;
  const body = popUp.document.body, at = body.querySelector(".lines")?.scrollTop, { total } = orderSum(lines);
  body.innerHTML = lines.length
    ? `<div class="lines">${copyList(lines)}</div><div class="orderFoot"><div class="orderTotal"><span>Total on Zomato</span><strong>${total ? "₹" + total : "—"}</strong></div><div class="orderNotes"><p>Before Zomato’s fees. Estimated.</p></div>${zomatoLink() ? `<a class="btn" href="${zomatoLink()}" target="_blank" rel="noopener">Open Zomato ${icon("out")}</a>` : ""}</div>`
    : "<div class=lines><p>Your order is empty.</p></div>";
  if (at) body.querySelector(".lines")?.scrollTo(0, at);
}

// ---------- Your last list ----------
// Kept on this phone when they leave for Zomato or WhatsApp. We don't know if they paid, so it isn't called an order.
const lastKey = "seakings.last.v1";
function saveLastList() {
  const items = readOrder().map(({ id, size, qty }) => ({ id, size, qty }));
  try {
    if (items.length) localStorage.setItem(lastKey, JSON.stringify(items));
  } catch {}
}
function lastList() {
  try {
    const items = JSON.parse(localStorage.getItem(lastKey));
    return (Array.isArray(items) ? items : []).filter(
      (x) => menu.some((m) => m.id === x?.id) && Number.isInteger(x.qty) && x.qty >= 1 && x.qty <= mostOfOne && (x.size === "" || goodText.test(x.size)),
    );
  } catch {
    return [];
  }
}
const lastListButton = () => {
  const items = lastList(), some = items.slice(0, 3).map((x) => menu.find((m) => m.id === x.id).name.replace(" · Family Pack", ""));
  return items.length ? `<div class="lastList" data-via="again"><strong>Your last list</strong><p>${some.join(", ")}${items.length > 3 ? " and " + (items.length - 3) + " more" : ""}</p><button class="btn" data-again-list>Add it again</button></div>` : "";
};
// Adds many at once: the last list, a budget combo, a party list. Sold-out desserts stay out, and it says so.
function addMany(items, via) {
  const inStock = items.filter((x) => menu.find((m) => m.id === x.id).status !== "sold_out"), out = items.length - inStock.length;
  for (const { id, size, qty } of inStock) {
    setQty(id, size, qtyOf(id, size) + qty);
    countDessert("added", id, via);
  }
  refreshOrder();
  sayOrder(howMany(inStock.reduce((n, x) => n + x.qty, 0)) + " added to my order." + (out ? " " + out + " sold out, so left out." : ""));
  return out;
}
document.addEventListener("click", (e) => {
  if (!e.target.closest?.("[data-again-list]")) return;
  countAction("use_again");
  addMany(lastList(), "again");
  if (!orderSheet().open) openOrder();
});

// ---------- Order online: one small sheet with every way to order ----------
const onlineSheet = () => document.querySelector("#online");
function openOnline() {
  const hours = shopSettings?.opening_hours;
  onlineSheet().querySelector("#onlineBody").innerHTML = `${zomatoLink() ? `<a class="btn" data-online="zomato" href="${zomatoLink()}" target="_blank" rel="noopener">Zomato, for delivery ${icon("out")}</a>` : ""}
  ${whatsapp() ? `<a class="btn outline" data-online="whatsapp" href="${whatsapp("Hi Seakings! I’d like to order for pickup.")}" target="_blank" rel="noopener">WhatsApp, for pickup and parties ${icon("out")}</a>` : ""}
  <a class="btn outline" href="${phoneLink}">Call the shop</a>${hours ? `<p>Open ${hours.replace(/[<>&]/g, "")}</p>` : ""}
  <p>Add desserts to My order first, and you can copy each name into Zomato with one tap.</p>`;
  onlineSheet().showModal();
}
document.addEventListener("click", (e) => {
  const sheet = onlineSheet();
  if (!sheet?.open) return;
  const a = e.target.closest?.("[data-online]");
  if (a) countAction(a.dataset.online);
  if (a || e.target === sheet || e.target.closest?.("#closeOnline")) sheet.close();
});
addEventListener("hashchange", () => onlineSheet()?.open && onlineSheet().close());
// Every Order online button: with a list, straight to it. "true" means before anything else hears the tap.
document.addEventListener(
  "click",
  (e) => {
    if (!e.target.closest?.("a.order")) return;
    e.preventDefault();
    e.stopPropagation();
    if (readOrder().length) openOrder();
    else openOnline();
  },
  true,
);
