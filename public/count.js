// Counting: daily totals only. One small packet when the page is put away, never who, never what order things happened in.
// Everything counts once per visit, so ten taps on + are one interested visitor.
const visitKey = "seakings.visit.v1",
  quietKey = "seakings.nocount.v1",
  visitGap = 30 * 60000; // after half an hour away it is a new visit
let quietNow = false; // when the browser blocks storage
function countingOff() {
  try {
    return localStorage.getItem(quietKey) === "1";
  } catch {
    return quietNow;
  }
}
function setCounting(on) {
  quietNow = !on;
  if (!on) packet = newPacket();
  try {
    if (on) localStorage.removeItem(quietKey);
    else localStorage.setItem(quietKey, "1");
  } catch {}
}
const mayCount = () => navigator.doNotTrack !== "1" && !navigator.globalPrivacyControl && !navigator.webdriver && !countingOff();
const newPacket = () => ({ t: [], d: [], p: [], s: [] });
let packet = newPacket();
let visit = (() => {
  try {
    return JSON.parse(sessionStorage.getItem(visitKey));
  } catch {}
})();
function thisVisit() {
  const now = Date.now();
  if (!visit?.done || !(now - visit.at < visitGap)) {
    visit = { at: now, done: {}, via: {} };
    visit.done.visit = 1;
    packet.t.push("visit");
  }
  visit.at = now;
  try {
    sessionStorage.setItem(visitKey, JSON.stringify(visit));
  } catch {}
  return visit;
}
// True the first time in this visit.
function first(key) {
  const v = thisVisit();
  return v.done[key] ? false : (v.done[key] = 1);
}
function countAction(event) {
  if (mayCount() && first(event)) packet.t.push(event);
}
// "via" is what brought them to this dessert first. It keeps the credit for the rest of the visit.
function countDessert(event, id, via) {
  if (!mayCount()) return;
  const v = thisVisit();
  v.via[id] ??= via || "link";
  if (!first(event + id)) return;
  packet.d.push([event, id, v.via[id]]);
  if (event !== "wanted") countAction("visit_" + event);
}
// The list they left with, and which desserts were in it together.
function countSent(ids) {
  if (!mayCount()) return;
  const list = [...new Set(ids)];
  list.forEach((id) => countDessert("sent", id));
  const few = list.slice(0, 8).sort();
  few.forEach((a, i) => few.slice(i + 1).forEach((b) => first("pair" + a + b) && packet.p.length < 28 && packet.p.push([a, b])));
}
// Counted once they stop typing, so "jig", "jiga" and "jigar" are not three searches.
let missTimer;
function countMiss(words) {
  clearTimeout(missTimer);
  const said = words.trim().toLowerCase();
  if (said.length < 3 || !mayCount()) return;
  missTimer = setTimeout(() => {
    packet.s = packet.s.filter((s) => !said.startsWith(s) && !s.startsWith(said));
    if (packet.s.length < 5 && first("miss" + said)) packet.s.push(said.slice(0, 60));
  }, 1200);
}
function sendPacket() {
  if (!Object.values(packet).some((list) => list.length)) return;
  const body = JSON.stringify({ ...packet, d: packet.d.slice(0, 120) });
  packet = { ...newPacket(), d: packet.d.slice(120) };
  try {
    if (!navigator.sendBeacon?.("/api/events", new Blob([body], { type: "application/json" })))
      fetch("/api/events", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {});
  } catch {} // Counting must never bother a customer.
}
document.addEventListener("visibilitychange", () => document.hidden && sendPacket());
addEventListener("pagehide", sendPacket);
addEventListener("DOMContentLoaded", () => mayCount() && thisVisit());

// Where on the page a tap happened.
function viaOf(node) {
  const marked = node.closest("[data-via]");
  if (marked) return marked.dataset.via;
  if (node.closest("#lens")) return "swipe";
  if (node.closest("#flavour-quiz")) return "finder";
  if (node.closest("#results")) return searchText.trim() && location.hash !== "#menu/3/family" ? "search" : "menu";
  if (node.closest("main")) return !location.hash || location.hash === "#home" ? "home" : "menu";
  return "link";
}
let cameVia = "link";
document.addEventListener(
  "click",
  (e) => {
    const a = e.target.closest?.('a[href^="#item/"]');
    if (a) cameVia = viaOf(a);
  },
  true,
);
// Someone opened a dessert's page. If it is sold out, the shop missed a sale.
function countOpened(m) {
  countDessert("opened", m.id, cameVia);
  cameVia = "link";
  if (m.status === "sold_out") countDessert("wanted", m.id);
}
