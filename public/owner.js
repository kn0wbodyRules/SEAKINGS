// The shop's private page: prices, sold out, WhatsApp number, hours, and a diary with undo.
// The secret is typed once and never kept here. The server answers with a cookie that scripts can't read.
const box = document.querySelector("#owner"), bar = document.querySelector("#say");
let data, tab = "stock", find = "", channel = "zomato", quiet;
const say = (text) => {
  bar.textContent = text;
  clearTimeout(quiet);
  quiet = setTimeout(() => (bar.textContent = ""), 6000);
};
const safe = (text) => String(text ?? "").replace(/[&<>"]/g, (c) => "&#" + c.charCodeAt(0) + ";");
async function ask(path, body) {
  const res = await fetch("/api/owner/" + path, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {});
  if (!res.ok) throw Object.assign(Error("owner"), { status: res.status });
  return res.json();
}
const problem = (e) =>
  say(e.status === 401 ? "You’re signed out. Please sign in again." : e.status === 409 ? "That doesn’t fit any more. It may have been changed since." : e.status === 503 ? "The new database isn’t ready yet." : e.status === 400 ? "Something in that doesn’t look right. Please check it." : "That didn’t save. Check your connection and try again.");
function signIn() {
  document.querySelector("#signOut").hidden = true;
  box.innerHTML = `<h1>Sign in</h1><form class="ownerForm"><label>Shop secret<input name="secret" type="password" autocomplete="current-password" required></label><button class="btn">Sign in</button></form><p class="small">You stay signed in for 7 days on this phone.</p>`;
  box.querySelector("form").onsubmit = async (e) => {
    e.preventDefault();
    try {
      await ask("login", { secret: e.target.elements.secret.value });
      await start();
    } catch (x) {
      say(x.status === 429 ? "Too many tries. Wait a minute." : x.status === 403 ? "That isn’t the right secret." : "Couldn’t sign in. Try again.");
    }
  };
}
const when = (at) => new Date(at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
const day = (d) => new Date(d + "T00:00:00+05:30").toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
const shown = () => data.products.filter((p) => (p.name + " " + p.category).toLowerCase().includes(find.toLowerCase().trim()));
const views = {
  stock: () =>
    shown().map((p) => `<div class="ownerRow"><div><span><strong>${safe(p.name)}</strong><small>${safe(p.category)}</small></span><button class="stock" data-stock-of="${p.id}" aria-pressed="${p.status === "sold_out"}">${p.status === "sold_out" ? "Sold out" : "Selling"}</button></div></div>`).join(""),
  prices() {
    const rows = shown().slice(0, 60), from = channel === "zomato" ? "Zomato" : "the shop";
    return `<div class="ownerTabs" role="group" aria-label="Prices for">${[["zomato", "Zomato"], ["shop", "Shop"]].map(([c, n]) => `<button data-channel="${c}" aria-pressed="${c === channel}">${n}</button>`).join("")}</div>
    <p>Look at each price for ${from}. If all of these are right, tap Checked today. Only the ${rows.length} on this screen get today’s date.</p><p><button class="btn dark" data-checked>Checked today: these ${rows.length}</button></p>
    ${rows.map((p) => {
      const prices = data.prices.filter((x) => x.id === p.id && x.channel === channel), pack = p.name.endsWith("· Family Pack");
      const sizes = pack ? (channel === "zomato" ? ["Serves 4", "Serves 8"] : ["500 ml", "1 L"]) : prices.length ? prices.map((x) => x.size) : [""];
      return `<div class="ownerRow"><strong>${safe(p.name)}</strong>${sizes.map((size) => {
        const now = prices.find((x) => x.size === size);
        return `<div><span>${safe(size || "Price")}<small>${now ? "checked " + day(now.checked) : "no price yet"}</small></span><form data-price="${p.id}" data-size="${safe(size)}"><input name="inr" type="number" inputmode="numeric" min="1" max="100000" value="${now?.inr ?? ""}" aria-label="${safe(p.name + " " + size)}, in rupees" required> <button class="under">Save</button></form></div>`;
      }).join("")}</div>`;
    }).join("")}${shown().length > 60 ? "<p>Search to see the others.</p>" : ""}`;
  },
  settings: () => `
    <form class="ownerForm" data-setting="whatsapp_number"><label>WhatsApp number<input name="value" inputmode="tel" placeholder="98765 43210" value="${safe((data.settings.whatsapp_number || "").replace(/^91/, ""))}"></label><small>10 digits. Empty hides every WhatsApp button.</small><button class="btn">Save</button></form>
    <form class="ownerForm" data-setting="opening_hours"><label>Opening hours<input name="value" maxlength="80" placeholder="10:30 am to 10:30 pm, every day" value="${safe(data.settings.opening_hours)}"></label><small>Shown on Find Us and Order online. Empty hides it.</small><button class="btn">Save</button></form>
    <form class="ownerForm" data-setting="zomato_link"><label>Zomato link<input name="value" value="${safe(data.settings.zomato_link)}"></label><button class="btn">Save</button></form>`,
  diary: () =>
    data.changes.length
      ? data.changes.map((c) => `<div class="ownerRow"><div><span><strong>${safe(c.what === "setting" ? c.detail.replaceAll("_", " ") : c.name)}</strong><small>${safe(c.what === "price" ? c.detail + ": " + (c.old ? "₹" + c.old : "none") + " to " + (c.new ? "₹" + c.new : "none") : (c.old || "empty").replace("sold_out", "sold out").replace(/^(unknown|available)$/, "selling") + " to " + (c.new || "empty").replace("sold_out", "sold out").replace(/^(unknown|available)$/, "selling"))} · ${when(c.at)}</small></span><button class="under" data-undo="${c.id}">Undo</button></div></div>`).join("")
      : "<p>No changes yet.</p>",
};
function draw() {
  document.querySelector("#signOut").hidden = false;
  const typing = document.activeElement?.id === "find";
  box.innerHTML = `<h1>${{ stock: "Sold out?", prices: "Prices", settings: "Shop details", diary: "What changed" }[tab]}</h1>
  <div class="ownerTabs">${[["stock", "Stock"], ["prices", "Prices"], ["settings", "Details"], ["diary", "Changes"]].map(([t, n]) => `<button data-tab="${t}" aria-pressed="${t === tab}">${n}</button>`).join("")}</div>
  ${["stock", "prices"].includes(tab) ? `<input id="find" type="search" placeholder="Find a dessert" aria-label="Find a dessert" value="${safe(find)}">` : ""}<div id="view">${views[tab]()}</div>`;
  if (typing) document.querySelector("#find").focus();
}
async function change(body, done) {
  try {
    data = await ask("change", body);
    draw();
    say(done);
  } catch (e) {
    problem(e);
    if (e.status === 401) signIn();
  }
}
document.addEventListener("input", (e) => {
  if (e.target.id !== "find") return;
  find = e.target.value;
  document.querySelector("#view").innerHTML = views[tab]();
});
document.addEventListener("click", async (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.id === "signOut") {
    await ask("logout", {}).catch(() => {});
    return signIn();
  }
  if (b.dataset.tab) (tab = b.dataset.tab), draw();
  else if (b.dataset.channel) (channel = b.dataset.channel), draw();
  else if (b.dataset.stockOf) {
    const p = data.products.find((p) => p.id === b.dataset.stockOf), out = p.status !== "sold_out";
    change({ do: "stock", id: p.id, status: out ? "sold_out" : "available" }, p.name + (out ? " is marked sold out." : " is selling again."));
  } else if (b.dataset.undo) change({ do: "undo", change: Number(b.dataset.undo) }, "Undone.");
  else if (b.hasAttribute("data-checked")) {
    const ids = shown().slice(0, 60).map((p) => p.id);
    if (ids.length && confirm("Did you look at all " + ids.length + " prices on this screen today?")) change({ do: "checked", channel, ids }, "Dated today: " + ids.length + " desserts.");
  }
});
document.addEventListener("submit", (e) => {
  const { price, size, setting } = e.target.dataset;
  if (price === undefined && !setting) return;
  e.preventDefault();
  if (setting) {
    let value = e.target.elements.value.value.trim();
    if (setting === "whatsapp_number" && value) value = "91" + value.replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "");
    return change({ do: "setting", key: setting, value }, "Saved. Customers see it within a minute.");
  }
  change({ do: "price", id: price, channel, size, inr: Number(e.target.elements.inr.value) }, "Price saved, with today’s date.");
});
async function start() {
  try {
    data = await ask("data");
    draw();
  } catch (e) {
    if (e.status === 401) signIn();
    else {
      box.innerHTML = "<h1>Not ready</h1><p>Please try again in a moment.</p>";
      problem(e);
    }
  }
}
start();
