// Optional editorial content stays absent until supplied and approved by the shop.
const seasonalIds = [],
  reviews = [];
function localSections() {
  const fresh = menu.filter((m) => seasonalIds.includes(m.id));
  return (
    finderShell +
    `<section class="page popular" id="popular" data-via="popular" hidden></section><section class="page planCall"><div class="k">On a budget?</div><h2>₹300 for two? Easy.</h2><p>Tell us what you want to spend, and get three ready combos.</p><div class="actions">${link("plan", "Plan by budget", "btn")}</div></section>` +
    (fresh.length
      ? `<section class="page"><div class="k">In season</div><h2>Fresh at Seakings.</h2>${fresh.map(itemRow).join("")}</section>`
      : "") +
    `<section class="local"><div class="postcard">${productImage("3-41", "Strawberry family pack")}${productImage("3-35", "Cookies and cream family pack")}</div>
   <div><div class="k">Family packs</div><h2>Room for one more spoon?</h2><p>Bring home a tub of strawberry or cookies and cream to share.</p>${link("menu/3/family", "Explore family packs", "btn light")}</div></section>` +
    (reviews.length
      ? `<section class="page"><h2>Love from Trichy.</h2>${reviews.map(({ quote, author }) => `<blockquote>“${quote}” — ${author}</blockquote>`).join("")}</section>`
      : "") +
    `<section class="hello">${waves}<div class="k">Montfort School Road · Kattur</div><h2>Come say hello.</h2><p>${address}</p><div class="actions">${maps}${link("visit", "Plan your visit", "under")}${call}</div></section>`
  );
}
// Real taps from the last 7 days, once there are enough of them. Taps aren't sales, so it never says best selling.
function drawPopular() {
  const box = $("#popular"), items = popularIds.map((id) => menu.find((m) => m.id === id)).filter((m) => m && m.status !== "sold_out");
  if (!box) return;
  box.hidden = items.length < 3;
  if (!box.hidden) box.innerHTML = `<div class="k">Popular this week</div><h2>What people picked.</h2><p>Added to the most lists in the last 7 days.</p><div class="menuRows">${items.map(menuRow).join("")}</div>`;
}
const quietOrder = () => order.replace("btn order", "under order");
function detailsPage(m) {
  const { c, name } = m;
  const related = menu
    .filter((x) => x !== m && x.c === c)
    .sort(
      (a, b) =>
        Number(b.name.startsWith(name.split(" ")[0])) -
        Number(a.name.startsWith(name.split(" ")[0])),
    )
    .slice(0, 3);
  return split(
    productImage(m.id, name, true),
    link("menu/" + c.id, icon("left") + " " + c.name, "under") + `<h1>${name}</h1>${modeBar("item")}<strong data-stock="${m.id}">${stockLabel(m)}</strong>`,
    `<p>${name === c.feature ? c.description : "Explore this selection from the " + c.name.toLowerCase() + " menu."}</p>
  <div class="actions">${orderControl(m, true)}${quietOrder()}</div>
  <p class="small">Illustrative image · Prices can change. Check with the shop or on Zomato before you order.</p>
  <details><summary>Ingredients & allergies</summary><p>Check ingredients and possible cross-contact directly with the shop before ordering.</p>${call}</details>
  <h3>More from ${c.name}</h3><div data-via="more">${related.map(itemRow).join("")}</div>`,
  );
}
function visitPage() {
  return split(
    `<div class="map"><button class="btn dark" id="loadMap">Load Google Map ${icon("out")}</button><small>Connects to Google Maps</small></div>`,
    `<div class="k">Find us · Trichy</div><h1>Meet in Kattur.</h1><p data-hours>${shopSettings?.opening_hours ? "Open " + shopSettings.opening_hours : ""}</p>`,
    `<p>Near Montfort School</p><address>${address}</address><p>Call <a href="tel:+914314976731">0431 497 6731</a> for today’s hours.</p><div class="actions">${maps}${call}</div><h3>Staying in?</h3><p>Check delivery to your address on Zomato.</p>${order}`,
  );
}
function showMap() {
  $(".map").innerHTML =
    '<iframe title="Seakings, Montfort School Road" referrerpolicy="no-referrer-when-downgrade" src="https://www.google.com/maps?q=Seakings+Ice+Creams+Montfort+School+Road+Kattur+Trichy&output=embed" allowfullscreen></iframe>';
}
function pageTitle(route, heading) {
  if (route === "home") return "Seakings Ice Creams · Kattur, Trichy"; // The same as in index.html.
  return heading ? heading.replace(/\s+/g, " ").trim() + " · Seakings Ice Creams" : "Seakings Ice Creams";
}
// Which page an address opens. Old or mistyped dessert links go to the menu, anything else unknown to Home.
function pageFor(hash, known) {
  const [page, id = ""] = hash.slice(1).split("/");
  if (page === "item") return menu.some((m) => m.id === id) ? ["item", id] : ["menu", ""];
  return known.includes(page) ? [page, id] : ["home", ""];
}
const menuWords = (m) => (m.name + " " + m.c.name).toLowerCase();
// How many letters must be added, dropped or changed to turn one word into the other.
function lettersApart(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++)
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
// "browny" for "brownie": one slip in a short word, two in a longer one, and the first letter right.
function nearly(word, other) {
  return word.length > 3 && word[0] === other[0] && lettersApart(word, other) <= (word.length < 6 ? 1 : 2);
}
// Every word has to be there, in any order. Only a word found nowhere on the menu is treated as a slip.
// Tamil, Tanglish and short forms come from words.js, also only when the menu itself doesn't have the word.
let searched = { query: null };
function searchWords(query) {
  if (searched.query === query) return searched.words;
  const onMenu = (word) => menu.some((x) => menuWords(x).includes(word)),
    meant = (word) => (typeof menuWordMap === "undefined" ? null : menuWordMap.get(word));
  const words = query
    .toLowerCase()
    .split(/\s+/)
    .flatMap((word) => (onMenu(word) || !meant(word) ? [word] : meant(word).split(" ")))
    .map((word) => ({ word, slip: !onMenu(word) }));
  searched = { query, words };
  return words;
}
function menuMatches(m, query) {
  const text = menuWords(m);
  return searchWords(query).every(({ word, slip }) => text.includes(word) || (slip && text.split(/[^\p{L}]+/u).some((other) => nearly(word, other))));
}
// Phones get one short row for each dessert. Laptops keep the big photo cards.
const phoneMenu = () => matchMedia("(max-width: 767px)");
const menuRow = (m) => `<div class="menuRow"><a href="#item/${m.id}">${productImage(m.id)}<span>${m.name}</span></a><strong data-stock="${m.id}" data-short>${stockLabel(m, true)}</strong>${orderControl(m)}</div>`;
function menuPage(cat) {
  main.innerHTML = `<section class="page catalogue"><div class="k">Seakings · Kattur</div><h1>The full menu.</h1>${modeBar("menu")}
 <div class="menuTools"><div class="actions"><input id="search" type="search" aria-label="Search menu" placeholder="Search for a flavour or dessert">${link("finder", "Find my flavour " + icon("out"), "under")}${link("plan", "Plan by budget " + icon("out"), "under")}</div>
 ${tabs(cat?.name || "All", true)}</div><section id="lens" aria-roledescription="carousel" hidden></section><div class="count" role="status"></div><small>Illustrative images. Prices can change. Check with the shop or on Zomato before you order.</small><div id="results"></div></section>`;
  const search = $("#search");
  if (location.hash === "#menu/3/family") searchText = "Family Pack";
  search.value = searchText;
  const show = () => results(cat?.id ?? -1, searchText);
  search.oninput = () => {
    searchText = search.value;
    // Typing looks through the whole menu. Tapping a category afterwards narrows it again.
    if (cat && searchText.trim()) {
      cat = null;
      history.replaceState(history.state, "", "#menu");
      currentPath = "#menu";
      document.querySelectorAll(".tabs [data-cat]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.cat === "-1")));
      $(".tabs [aria-pressed=true]").parentElement.scrollLeft = 0;
    }
    show();
    // On phones the box stays on screen, so bring the first result up under it.
    const top = $(".count");
    if (phoneMenu().matches && top?.getBoundingClientRect().top < 0) top.scrollIntoView();
  };
  show();
  const tab = $(".tabs [aria-pressed=true]");
  tab.parentElement.scrollLeft = tab.offsetLeft - 12;
}
let searchText = "";
