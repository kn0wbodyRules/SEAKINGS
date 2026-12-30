// Quick help: the round button in the corner and its small panel of shortcuts. No chat, no AI.
// Also the Forget me button on Help & Privacy, for anyone who used the old chat.
const quickPanel = () => document.querySelector("#quickHelp");

function openQuick() {
  history.pushState({ quick: true }, ""); // so the phone's back button closes the panel, not the page
  quickPanel().showModal();
}
function leaveQuick() {
  if (history.state?.quick) history.back();
  else quickPanel().close();
}
addEventListener("popstate", () => !history.state?.quick && quickPanel().open && quickPanel().close());

document.addEventListener("DOMContentLoaded", () => {
  document.querySelector("#quick").onclick = openQuick;
  quickPanel().addEventListener("cancel", (e) => {
    e.preventDefault();
    leaveQuick();
  });
});
// "true" means before the page's own link handling, which knows nothing about the panel's place in history.
document.addEventListener(
  "click",
  (e) => {
    const panel = quickPanel(),
      a = e.target.closest?.("#quickHelp a");
    if (e.target === panel || e.target.closest?.("#closeQuick")) return leaveQuick();
    if (!a) return;
    panel.close();
    if (!a.hash) return history.state?.quick && history.replaceState(null, ""); // Order online: the usual button takes over from here.
    e.preventDefault();
    e.stopImmediatePropagation();
    if (a.hash !== (location.hash || "#home")) return location.replace(a.hash); // takes the panel's place in history
    history.back();
    scrollTo(0, 0);
  },
  true,
);

// "Don't count my visits", on Help & Privacy. The shop's own phones should have this on.
const drawCounting = () => document.querySelectorAll("[data-counting]").forEach((b) => (b.textContent = countingOff() ? "Your visits are not counted. Count them again" : "Don’t count my visits on this device"));
document.addEventListener("click", (e) => {
  if (!e.target.closest?.("[data-counting]")) return;
  setCounting(countingOff());
  drawCounting();
});
document.addEventListener("click", async (e) => {
  const b = e.target.closest?.("[data-forget]");
  if (!b) return;
  const say = document.querySelector("#forgetSay"),
    had = !!(readVisitor() || readTasteCode());
  b.disabled = true;
  const done = await forgetVisitor();
  b.disabled = false;
  if (done)
    try {
      localStorage.removeItem(guideMemoryKey);
    } catch {}
  say.textContent = !done
    ? "We couldn’t reach the server, so nothing was deleted yet. Please try again in a moment."
    : had
      ? "Done. Your old chats, taste note and taste code are deleted."
      : "There are no old chats linked to this browser.";
});
