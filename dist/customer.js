// Optional editorial content stays absent until supplied and approved by the shop.
const seasonalIds = [],
  reviews = [];
function localSections() {
  const fresh = menu.filter((m) => seasonalIds.includes(m.id));
  return (
    finderShell +
    (fresh.length
      ? `<section class="page"><div class="k">In season</div><h2>Fresh at Seakings.</h2>${fresh.map(itemRow).join("")}</section>`
      : "") +
    `<section class="local"><div class="postcard">${photo(categories[2])}${photo(categories[0])}</div>
   <div><div class="k">Our story · Kattur</div><h2>A little scoop of Trichy.</h2><p>One spoon for a sundae, two for a shared falooda. Come find us near Montfort School.</p>${link("story", "Meet Seakings ↗", "btn light")}</div></section>` +
    (reviews.length
      ? `<section class="page"><h2>Love from Trichy.</h2>${reviews.map(({ quote, author }) => `<blockquote>“${quote}” — ${author}</blockquote>`).join("")}</section>`
      : "") +
    `<section class="hello">${waves}<div class="k">Montfort School Road · Kattur</div><h2>Come say hello.</h2><p>${address}</p><div class="actions">${maps}${link("visit", "Plan your visit", "under")}${call}</div></section>`
  );
}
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
    photo(c),
    link("menu/" + c.id, "← " + c.name, "under") + `<h1>${name}</h1>`,
    `<p>${name === c.feature ? c.description : "Explore this selection from the " + c.name.toLowerCase() + " menu."}</p>
  <div class="actions">${order}${pickButton(m)}</div>
  <p class="small">Collection photo · Check today’s prices and availability on Zomato.</p>
  <details><summary>Ingredients & allergies</summary><p>Check ingredients and possible cross-contact directly with the shop before ordering.</p>${call}</details>
  <h3>More from ${c.name}</h3>${related.map(itemRow).join("")}${shortlist()}`,
  );
}
function visitPage() {
  return split(
    `<div class="map"><button class="btn dark" id="loadMap">Load Google Map ↗</button><small>Connects to Google Maps</small></div>`,
    '<div class="k">Find us · Trichy</div><h1>Meet in Kattur.</h1>',
    `<p>Near Montfort School</p><address>${address}</address><p>Call <a href="tel:+914314976731">0431 497 6731</a> for today’s hours.</p><div class="actions">${maps}${call}</div><h3>Staying in?</h3><p>Check delivery to your address on Zomato.</p>${order}`,
  );
}
function showMap() {
  $(".map").innerHTML =
    '<iframe title="Seakings, Montfort School Road" referrerpolicy="no-referrer-when-downgrade" src="https://www.google.com/maps?q=Seakings+Ice+Creams+Montfort+School+Road+Kattur+Trichy&output=embed" allowfullscreen></iframe>';
}
function menuPage(cat) {
  main.innerHTML = `<section class="page catalogue"><div class="k">Seakings · Kattur</div><h1>The full menu.</h1>
 <div class="actions"><input id="search" type="search" aria-label="Search menu" placeholder="Search for a flavour or dessert">${link("finder", "Find my flavour ↗", "under")}</div>
 ${tabs(cat?.name || "All", true)}<div class="count" role="status"></div>${shortlist()}<div id="results"></div></section>`;
  const search = $("#search");
  search.value = searchText;
  search.oninput = () => {
    searchText = search.value;
    results(cat?.id ?? -1, searchText);
  };
  search.oninput();
  $(".tabs [aria-pressed=true]").scrollIntoView({
    block: "nearest",
    inline: "nearest",
  });
}
let searchText = "";
