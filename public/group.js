// Group list: one link, friends add their picks, one person orders for everyone. No login, no names, gone after 24 hours.
// The code is after the # in the link, so it never reaches a server log. The database keeps only its SHA-256.
let groupItems = null, groupTimer, groupFind = "";
const groupCode = () => location.hash.match(/^#group\/([0-9a-f]{32})$/)?.[1];
const askGroup = async (what, data) => {
  const res = await fetch("/api/group/" + what, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data), signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw Object.assign(Error("group"), { status: res.status });
  return res.json();
};
async function startGroup(button) {
  button.disabled = true;
  try {
    const { code } = await askGroup("new", { items: readOrder().map(({ id, size, qty }) => ({ id, size, qty })) });
    countAction("use_group");
    if (orderSheet().open) orderSheet().close();
    if (history.state?.myOrder) location.replace("#group/" + code);
    else location.hash = "group/" + code;
  } catch (e) {
    sayOrder(e.status === 429 ? "Too many new lists. Wait a minute, then try again." : "We couldn’t make the list right now. Please try again.");
    button.textContent = "Try again";
  }
  button.disabled = false;
}
const groupPage = () => `<section class="page group"><div class="k">Order together</div><h1>Our list.</h1><p>Send the link to your friends. Everyone adds what they want, then one of you orders it all. Don’t write names here. The list is deleted after 24 hours.</p>
  <div class="actions"><button class="btn" data-share-link>Share the link</button><button class="btn outline" data-take-group>Put it all in My order</button></div><p id="groupSay" role="status"></p>${modeBar("group")}<div id="groupList" data-via="group"><p>Opening the list…</p></div>
  <h2>Add something</h2><input id="groupFind" type="search" aria-label="Find a dessert to add" placeholder="Search for a flavour or dessert"><div id="groupPicks" data-via="group"></div></section>`;
const groupRow = (m, size, qty) => `<li><span><strong>${m.name}</strong><small>${size ? size + " · " : ""}${priceOf(m, size) ? "₹" + priceOf(m, size).inr : noPriceText()}</small></span><span class="qty" role="group" aria-label="${m.name} in our list">${qty ? `<button data-group-step="-1" data-id="${m.id}" data-size="${size}" aria-label="One less ${m.name}">−</button><b>${qty}</b>` : ""}<button data-group-step="1" data-id="${m.id}" data-size="${size}" aria-label="One more ${m.name}"${m.status === "sold_out" || qty >= mostOfOne ? " disabled" : ""}>+</button></span></li>`;
function drawGroup() {
  const box = $("#groupList");
  if (!box || !groupItems) return;
  const rows = groupItems.map((x) => ({ ...x, m: menu.find((m) => m.id === x.id) })).filter((x) => x.m),
    total = rows.reduce((n, x) => n + (priceOf(x.m, x.size)?.inr ?? 0) * x.qty, 0);
  box.innerHTML = rows.length ? `<ul>${rows.map((x) => groupRow(x.m, x.size, x.qty)).join("")}</ul><p><strong>About ₹${total}</strong> ${siteMode() === "pickup" ? "at the shop" : "on Zomato, before fees"}</p>` : "<p>Nothing here yet. Add the first dessert below.</p>";
  $("[data-take-group]").disabled = !rows.length;
  const picks = groupFind.trim() ? menu.filter((m) => menuMatches(m, groupFind)).slice(0, 8) : [];
  $("#groupPicks").innerHTML = picks.length ? `<ul>${picks.flatMap((m) => (sizesOf(m).length ? sizesOf(m) : [""]).map((size) => groupRow(m, size, 0))).join("")}</ul>` : groupFind.trim() ? "<p>No match. Try another word.</p>" : "";
}
const saySome = (text) => $("#groupSay") && ($("#groupSay").textContent = text);
async function seeGroup() {
  clearTimeout(groupTimer);
  const code = groupCode();
  if (!code) return;
  if (!document.hidden)
    try {
      const { items } = await askGroup("see", { code });
      if (groupCode() !== code) return;
      if (JSON.stringify(items) !== JSON.stringify(groupItems)) {
        groupItems = items;
        drawGroup();
      }
      if (/connection/.test($("#groupSay")?.textContent)) saySome("");
    } catch (e) {
      if (e.status === 404 || e.status === 400) {
        $("#groupList").innerHTML = `<p>This list is over. Lists are deleted after 24 hours. ${link("menu", "See the menu", "under")}</p>`;
        return;
      }
      saySome("No connection right now. We’ll keep trying.");
    }
  groupTimer = setTimeout(seeGroup, 8000);
}
function openGroup() {
  main.innerHTML = groupPage();
  groupItems = null;
  groupFind = "";
  $("#groupFind").oninput = (e) => {
    groupFind = e.target.value;
    drawGroup();
  };
  if (!groupCode()) $("#groupList").innerHTML = `<p>This link isn’t complete. Ask your friend to send it again.</p>`;
  seeGroup();
}
document.addEventListener("visibilitychange", () => !document.hidden && groupCode() && seeGroup());
document.addEventListener("prices", drawGroup);
document.addEventListener("click", async (e) => {
  const b = e.target.closest?.("button");
  if (!b) return;
  if (b.hasAttribute("data-share-group")) return startGroup(b);
  if (b.dataset.groupStep) {
    const { id, size, groupStep } = b.dataset;
    b.disabled = true;
    try {
      ({ items: groupItems } = await askGroup("set", { code: groupCode(), item: { id, size, step: Number(groupStep) } }));
      if (groupStep === "1") countDessert("added", id, "group");
      saySome(menu.find((m) => m.id === id).name + (groupStep === "1" ? " added." : " taken off."));
    } catch (x) {
      saySome(x.status === 409 ? "The list is full." : x.status === 404 ? "This list is over." : "That didn’t work. Please try again.");
    }
    return drawGroup();
  }
  if (b.hasAttribute("data-share-link")) {
    const url = location.href;
    if (navigator.share)
      try {
        return await navigator.share({ title: "Our Seakings list", text: "Add what you want from Seakings:", url });
      } catch (x) {
        if (x.name === "AbortError") return;
      }
    saySome(await navigator.clipboard.writeText(url).then(() => "Link copied. Paste it in your group chat.", () => "Copy didn’t work. The link is in the address bar."));
  }
  if (b.hasAttribute("data-take-group")) {
    addMany(groupItems, "group");
    openOrder();
  }
});
