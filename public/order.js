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
