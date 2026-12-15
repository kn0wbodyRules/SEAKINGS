const $ = (s) => document.querySelector(s),
  main = $("main"),
  header = $("header"),
  reduced = matchMedia("(prefers-reduced-motion: reduce)");
const order = $(".order").outerHTML,
  call = '<a class="btn outline" href="tel:+914314976731">Call the shop</a>';
const maps =
  '<a class="btn" href="https://www.google.com/maps/search/?api=1&query=Seakings+Ice+Creams+Montfort+School+Road+Kattur+Trichy" target="_blank" rel="noopener">Open in Maps ↗</a>';
const photo = (c) =>
  `<img src="assets/${c.image}.webp" alt="${c.feature}" loading="lazy">`;
const link = (path, name, cls = "btn dark") =>
  `<a class="${cls}" href="#${path}">${name}</a>`;
const tabs = (active, all = false) =>
  `<div class="tabs">${(all ? ["All"] : [])
    .concat(categories.map((c) => c.name))
    .map(
      (n) =>
        `<button aria-pressed="${active === n}" data-cat="${categories.findIndex((c) => c.name === n)}">${n}</button>`,
    )
    .join("")}</div>`;
let slide = 0,
  frame,
  route,
  navTimer;
const address =
  "Shop 1–2, Plot 5–6, L.K. Complex, Montfort School Road, Singaram Nagar, Kattur, Trichy";
const home = () => `<section class="journey"><div class="hero">
<div class="scene"><img class="dawn" fetchpriority="high" src="assets/dawn.webp" alt="Two scoops of ice cream in a waffle bowl floating on the sea at dawn"><img class="morning" src="assets/morning.webp" alt=""><div class="horizon"><img class="sun" src="assets/sun.webp" alt=""></div></div>
<div class="shade"></div><div class="heroCopy"><div class="k">Near Montfort School · Trichy</div>
<div class="intro"><h1>Scoops<br>by the wave.</h1><p>Ice creams, faloodas and sundaes by the scoop, glass and bowl.</p></div>
<div class="name"><h1>Seakings</h1><p>Ice Creams · Kattur</p></div>
${link("menu", "Explore the menu ↓", "btn light")}</div>
<button class="hint" data-explore><span>↓</span> Scroll to explore</button>
</div></section><section id="collections"><div class="lead"><div class="k">Explore all seven collections</div><h2>What are you craving?</h2></div><div class="carousel"></div></section>
<section class="section"><div class="k">Menu · Kattur</div><h2>Find your favourite.</h2><div class="cards">${[0, 1, 2, 6].map((i) => card(categories[i])).join("")}</div>${link("menu", "See the full menu")}</section>`;
function card(c) {
  return `<a class="card" href="#item/${c.id}-0">${photo(c)}<h3>${c.feature} <span>↗</span></h3></a>`;
}
function showcase(next, dir = 1) {
  const node = $(".carousel");
  slide = (next + 7) % 7;
  const c = categories[slide];
  node.style.background = c.color;
  node.innerHTML = `<div class="description" aria-live="polite"><div class="k">Collection 0${slide + 1} of 07 · ${c.name}</div><h2>${c.id === 4 ? "Fruit Salad with Ice Cream" : c.feature}</h2><p>${c.description}</p><div class="actions">${link("menu/" + slide, "Explore " + c.name.toLowerCase())}${link("menu", "Full menu", "under")}</div></div>
<div class="deck"><a href="#item/${slide}-0">${photo(c)}</a><button data-move="1" aria-label="Next collection">${photo(categories[(slide + 1) % 7])}</button></div>
<div class="controls">${tabs(c.name)}<div class="actions"><button class="arrow" aria-label="Previous collection" data-move="-1">←</button><button class="arrow" aria-label="Next collection" data-move="1">→</button></div></div>`;
  if (!reduced.matches) {
    $(".deck a").animate(
      [
        {
          transform: `translateX(${dir * 35}%) rotate(${dir * 12}deg) scale(.77)`,
          opacity: 0.3,
        },
        { transform: "none", opacity: 1 },
      ],
      { duration: 530, easing: "cubic-bezier(.2,.8,.2,1)" },
    );
    $(".description").animate(
      [
        { opacity: 0, transform: "translateY(18px)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 380 },
    );
  }
  const sel = node.querySelector("[aria-pressed=true]");
  sel.parentNode.scrollLeft = sel.offsetLeft - sel.parentNode.offsetLeft - 15;
}
function motion() {
  const hero = $(".hero");
  if (!hero) return;
  const h = hero.clientHeight,
    w = hero.clientWidth;
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const p = reduced.matches
    ? 0.58
    : clamp(scrollY / Math.max(1, $(".journey").clientHeight - h));
  const at = (start, end) => clamp((p - start) / (end - start));
  const mobile = w < 760,
    sh = mobile ? Math.max(h * 0.62, w * 0.563) : Math.max(h, w * 0.563),
    sw = sh * 1.777;
  const x =
      (w - sw) * (mobile ? 0.76 : w <= 1000 && w <= h ? 0.7 : 0.64) +
      sw * 0.566,
    y = h - sh * 0.426 - (mobile ? 0 : (h - sh) / 2);
  const size = sw * 0.12;
  const top = y - sh * 0.144 * at(0.04, 0.46);
  const style = hero.style;
  style.setProperty("--horizon", y + "px");
  style.setProperty("--sunX", x + "px");
  style.setProperty("--sunY", top + "px");
  style.setProperty("--diam", size + "px");
  style.setProperty("--light", at(0.02, 0.48));
  style.setProperty("--sun", at(0.01, 0.15) * (1 - at(0.59, 0.68)));
  style.setProperty("--intro", 1 - at(0.4, 0.52));
  style.setProperty("--name", at(0.48, 0.58));
  const travel = reduced.matches ? 1 : at(0.68, 0.9),
    t = travel * travel * (3 - 2 * travel);
  const brand = $(".brand"),
    endX = header.offsetLeft + brand.offsetLeft + brand.offsetWidth / 2,
    endY = header.offsetTop + brand.offsetTop + brand.offsetHeight / 2;
  header.classList.toggle("solid", p >= 0.88 || reduced.matches);
  brand.style.opacity = reduced.matches ? 1 : at(0.6, 0.67);
  const arc = Math.sin(t * Math.PI);
  const sideTravel = mobile ? arc * w * 0.67 : 0;
  brand.style.transform = `translate(${(x - endX) * (1 - t) + sideTravel}px,${(top - endY) * (1 - t) - arc * h * (mobile ? 0.07 : 0.13)}px) scale(${1 + (1 - t) * (Math.min(102, w * 0.18) / brand.offsetWidth - 1)})`;
  brand.style.pointerEvents = t === 1 ? "auto" : "none";
}
function scrollUpdate() {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(() => {
    motion();
    $("#ask").hidden =
      (route === "home" &&
        scrollY < $(".journey").offsetHeight - innerHeight * 0.5) ||
      route === "owner";
  });
}
addEventListener("scroll", scrollUpdate, { passive: true });
addEventListener("resize", scrollUpdate);
reduced.addEventListener("change", render);
const itemRow = (m) =>
  link("item/" + m.id, `<span>${m.name}</span><span>↗</span>`, "itemrow");
function results(category, query = "") {
  const matches = menu.filter(
    (m) =>
      (category < 0 || m.c.id === category) &&
      (m.name + " " + m.c.name)
        .toLowerCase()
        .includes(query.toLowerCase().trim()),
  );
  $("#results").innerHTML =
    categories
      .map((c) => {
        const items = matches.filter((m) => m.c === c);
        if (!items.length) return "";
        return `<section class="menugroup"><div>${photo(c)}<h3>${c.name}</h3></div><div class="items">${items.map(itemRow).join("")}</div></section>`;
      })
      .join("") || "<p>No matches. Try another flavour or select All.</p>";
}
function split(image, title, body) {
  return `<section class="split"><div class="picture">${image}</div><div class="text">${title}${body}</div></section>`;
}
function info(page) {
  const story = '<img src="assets/morning.webp" alt="Waffle bowl at sunrise">';
  if (page === "story")
    return split(
      story,
      '<div class="k">Our Story</div><h1>A scoop in Kattur.</h1>',
      `<p>We’re Seakings Ice Creams, a neighbourhood ice cream parlour near Montfort School in Trichy.</p><p>Start with a scoop of mango, share a waffle bowl sundae, or take your time with a tall falooda.</p><div class="actions">${link("menu", "Explore the menu")}${link("visit", "Find Us", "under")}</div>`,
    );
  if (page === "visit")
    return split(
      story,
      '<div class="k">Find Us · Kattur</div><h1>Near Montfort School.</h1>',
      `<p>${address}</p><p>Call 0431 497 6731 to check today’s hours.</p><div class="actions">${maps}${call}</div>`,
    );
  if (page === "party")
    return split(
      photo(categories[1]),
      '<div class="k">Cakes & Parties</div><h1>Planning a party?</h1>',
      `<p>Keep the details handy for a call about flavours, timing and availability.</p><form id="party"><label>Occasion<input name="occasion" placeholder="Birthday" required maxlength="60"></label><label>Date<input name="date" type="date" required></label><label>Guests<input name="guests" type="number" min="1" required></label><label>Flavour<input name="flavour" placeholder="Optional"></label><button class="btn dark">Prepare enquiry</button></form><p id="summary" aria-live="polite"></p>${call}`,
    );
  return `<section class="page"><div class="k">Help & Privacy</div><h1>Before you order</h1>${[
    [
      "Where do I order?",
      "Choose items, check prices and complete your order on Zomato.",
    ],
    ["Where is my order?", "Open your order in Zomato for status and support."],
    [
      "What about allergies?",
      "Call the shop to confirm ingredients and cross-contact before ordering.",
    ],
    [
      "How is my information used?",
      "The menu guide and enquiry form run in this browser. Your text stays here. External services such as Zomato and Google Maps follow their own privacy policies.",
    ],
    [
      "Do the photos show the actual items?",
      "Photos illustrate the categories. Ingredients and serving styles can vary.",
    ],
  ]
    .map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`)
    .join("")}<div class="actions">${call}${order}</div></section>`;
}
function owner() {
  return `<section class="page"><div class="k">Owner preview · This browser only</div><h1>Shop workspace</h1><p>Try menu changes locally. Zomato availability and the public menu are managed separately.</p><div class="tools"><section><h3>Menu visibility</h3><select id="product">${menu.map((m) => `<option value="${m.id}">${m.name}</option>`).join("")}</select><button class="btn dark" id="update">Preview change</button><div id="pending"></div><p id="hiddenItems"></p></section><section><h3>Website activity</h3><p>Actions during this visit</p>${["Zomato taps", "Directions", "Calls", "Menu views"].map((n, i) => `<div class="itemrow">${n}<b>${counts[i]}</b></div>`).join("")}</section><section><h3>Caption draft</h3><p>Choose a menu item and edit the caption before copying.</p><textarea id="draft" rows="4"></textarea><button class="btn dark" id="copy">Copy draft</button></section></div></section>`;
}
const counts = [0, 0, 0, 0],
  hidden = new Set();
function ownerEvents() {
  const select = $("#product");
  function sync() {
    $("#pending").replaceChildren();
    $("#draft").value =
      `In the mood for ${select.selectedOptions[0].text}? Explore the menu at Seakings Ice Creams, Kattur.`;
    $("#hiddenItems").textContent =
      "Hidden in preview: " +
      (menu
        .filter((m) => hidden.has(m.id))
        .map((m) => m.name)
        .join(", ") || "None");
  }
  select.onchange = sync;
  sync();
  $("#update").onclick = () => {
    const id = select.value;
    $("#pending").innerHTML =
      `<p>${hidden.has(id) ? "Show" : "Hide"} ${select.selectedOptions[0].text} in this preview?</p><button class="btn">Confirm</button> <button class="under">Cancel</button>`;
    $("#pending button").onclick = () => {
      if (hidden.has(id)) hidden.delete(id);
      else hidden.add(id);
      sync();
    };
    $("#pending .under").onclick = sync;
  };
  $("#copy").onclick = async (e) => {
    try {
      await navigator.clipboard.writeText($("#draft").value);
      e.target.textContent = "Copied";
    } catch {
      $("#draft").select();
      e.target.textContent = "Select and copy";
    }
  };
}
function render() {
  let [page = "home", id] = location.hash.slice(1).split("/");
  route = page || "home";
  header.classList.toggle("solid", route !== "home");
  $(".brand").removeAttribute("style");
  const cat = categories.find((c) => String(c.id) === id);
  const selected = menu.find((m) => m.id === id);
  if (route === "home") {
    main.innerHTML = home();
    showcase(slide);
    motion();
    setupDrag();
  } else if (route === "menu") {
    counts[3]++;
    main.innerHTML = `<section class="page"><div class="k">Menu · Kattur</div><h1>Find your favourite.</h1><input id="search" type="search" aria-label="Search menu" placeholder="Search for a flavour or dessert">${tabs(cat?.name || "All", true)}<div id="results"></div></section>`;
    results(cat?.id ?? -1);
    $("#search").oninput = (e) => results(cat?.id ?? -1, e.target.value);
  } else if (route === "item" && selected) {
    const { c, name } = selected;
    main.innerHTML = split(
      photo(c),
      link("menu/" + c.id, "‹ " + c.name, "under") + `<h1>${name}</h1>`,
      `<p>${name === c.feature ? c.description : "From our " + c.name.toLowerCase() + " selection."}</p><p class="small">Category image · Check prices and availability on Zomato.</p>${order}<h3>Also in ${c.name}</h3>${menu
        .filter((m) => m.c === c && m !== selected)
        .slice(0, 2)
        .map(itemRow)
        .join("")}`,
    );
  } else if (route === "owner") {
    main.innerHTML = owner();
    ownerEvents();
  } else main.innerHTML = info(route);
  if ($("#party")) {
    const local = new Date();
    local.setMinutes(local.getMinutes() - local.getTimezoneOffset());
    $("#party input[type=date]").min = local.toISOString().slice(0, 10);
  }
  if ($("#party"))
    $("#party").onsubmit = (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      $("#summary").textContent =
        `I’m planning a ${f.get("occasion")} for ${f.get("guests")} people on ${f.get("date")}. ${f.get("flavour") || ""} What options are available?`;
    };
  $("footer").innerHTML =
    `<div><h3>Seakings Ice Creams</h3><p>Montfort School Road · Kattur, Trichy</p></div><div>${link("story", "Our Story", "")}${link("visit", "Find Us", "")}${link("party", "Cakes & Parties", "")}${link("help", "Help & Privacy", "")}</div>`;
  document.title =
    (main.querySelector("h1")?.innerText.replace(/\n/g, " ") || "Seakings") +
    " · Seakings Ice Creams";
  scrollUpdate();
}
function setupDrag() {
  const node = $(".carousel");
  node.addEventListener("dragstart", (e) => e.preventDefault());
  let start = null,
    dragged = false;
  node.onpointerdown = (e) => {
    dragged = false;
    if (!e.target.closest(".deck")) return;
    start = e.clientX;
    dragged = false;
  };
  node.onpointermove = (e) => {
    if (start === null) return;
    const dx = e.clientX - start;
    if (Math.abs(dx) > 10) {
      dragged = true;
      node.setPointerCapture(e.pointerId);
      $(".deck").style.transform = `translateX(${dx * 0.5}px)`;
    }
  };
  node.onpointercancel = () => {
    start = null;
    $(".deck").style.transform = "";
  };
  node.onpointerup = (e) => {
    if (start === null) return;
    const dx = e.clientX - start;
    start = null;
    $(".deck").style.transform = "";
    if (Math.abs(dx) > 42) showcase(slide - Math.sign(dx), -Math.sign(dx));
  };
  node.onclick = (e) => {
    if (dragged && e.detail) {
      e.preventDefault();
      e.stopPropagation();
    }
    dragged = false;
  };
}
const guide = $("#guide");
$("#ask").onclick = () => {
  guide.showModal();
  $("#query input").focus();
};
$("#messages").innerHTML =
  "<p>Search the menu by flavour, or ask about orders and directions.</p>";
$("#query").onsubmit = (e) => {
  e.preventDefault();
  const input = $("#query input"),
    q = input.value.trim().toLowerCase();
  if (!q) return;
  const messages = $("#messages"),
    p = document.createElement("p");
  p.textContent = input.value;
  p.className = "mine";
  messages.append(p);
  input.value = "";
  const words = q
    .replace(/சாக்லேட்/g, "chocolate")
    .replace(/மாம்பழம்/g, "mango")
    .replace(/பாலூடா/g, "falooda")
    .split(/[^a-z]+/)
    .filter(
      (w) =>
        w.length > 2 &&
        ![
          "the",
          "any",
          "for",
          "with",
          "ice",
          "cream",
          "and",
          "you",
          "have",
          "what",
          "can",
        ].includes(w),
    );
  const hits = menu
    .filter((m) => words.some((w) => m.name.toLowerCase().includes(w)))
    .slice(0, 4);
  const reply = /allerg|nuts? free|gluten|ingredient/.test(q)
    ? "Please confirm ingredients with the shop." + call
    : /order|price|delivery|cost|rate/.test(q)
      ? "Check prices and order on Zomato." + order
      : /where|location|direction|address|enga|near/.test(q)
        ? maps
        : /hour|open|closing/.test(q)
          ? "Please call for today’s hours." + call
          : hits.length
            ? hits.map(itemRow).join("") + order
            : "Try “chocolate”, “mango” or “falooda”. " +
              link("menu", "Browse the menu", "under");
  messages.insertAdjacentHTML("beforeend", `<div class="reply">${reply}</div>`);
  messages.scrollTop = messages.scrollHeight;
};
function drawer(open) {
  $("#drawer").hidden = !open;
  $("#toggle").setAttribute("aria-expanded", open);
  header.classList.toggle("open", open);
}
$("#toggle").onclick = () => drawer($("#drawer").hidden);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") drawer(false);
});
document.addEventListener("click", (e) => {
  const target = e.target.closest("a,button");
  if (!target) return;
  if (target.id !== "toggle") drawer(false);
  if (target.hasAttribute("data-explore"))
    $("#collections").scrollIntoView({
      behavior: reduced.matches ? "instant" : "smooth",
    });
  if (target.dataset.move)
    showcase(slide + Number(target.dataset.move), Number(target.dataset.move));
  if (target.dataset.cat) {
    const n = Number(target.dataset.cat);
    if (route === "home") showcase(n, n < slide ? -1 : 1);
    else location.hash = n < 0 ? "menu" : "menu/" + n;
  }
  if (target.matches("a")) {
    if (target.matches(".order")) counts[0]++;
    if (target.href.includes("google.com/maps")) counts[1]++;
    if (target.protocol === "tel:") counts[2]++;
    if (target.hash) {
      guide.close();
      if (target.hash === location.hash) {
        e.preventDefault();
        scrollTo(0, 0);
      }
    }
  }
});
history.scrollRestoration = "manual";
let currentPath = location.hash;
let returnPoint;
function navigate() {
  clearTimeout(navTimer);
  const wipe = $("#wipe");
  wipe.getAnimations().forEach((a) => a.cancel());
  const previous = route;
  const nextPath = location.hash;
  const restore =
    previous === "item" && returnPoint?.path === nextPath ? returnPoint : null;
  if (nextPath.startsWith("#item/") && previous !== "item") {
    returnPoint = {
      path: currentPath,
      scroll: scrollY,
      search: $("#search")?.value,
    };
  }
  const fast =
    reduced.matches ||
    (/item|menu/.test(location.hash) && ["menu", "item"].includes(route));
  function swap() {
    scrollTo(0, 0);
    render();
    currentPath = nextPath;
    if (restore) {
      if (restore.search && $("#search")) {
        $("#search").value = restore.search;
        $("#search").dispatchEvent(new Event("input"));
      }
      scrollTo(0, restore.scroll);
      motion();
    }
    main.focus({ preventScroll: true });
  }
  if (
    !reduced.matches &&
    document.startViewTransition &&
    /^#item\/\d+-\d+$/.test(location.hash) &&
    previous !== "item"
  ) {
    const img =
      document.querySelector('a[href="' + location.hash + '"] img') ||
      document
        .querySelector('a[href="' + location.hash + '"]')
        ?.closest(".menugroup")
        ?.querySelector("img");
    if (
      img &&
      img.getBoundingClientRect().bottom > 0 &&
      img.getBoundingClientRect().top < innerHeight
    ) {
      img.style.viewTransitionName = "dessert";
      document.startViewTransition(() => {
        swap();
        const next = $(".picture img");
        if (next) {
          next.loading = "eager";
          next.style.viewTransitionName = "dessert";
        }
      });
      return;
    }
  }
  if (fast) {
    swap();
    main.animate([{ opacity: 0.4 }, { opacity: 1 }], { duration: 180 });
    return;
  }
  wipe.animate(
    [
      { transform: "translateX(-105%)" },
      { transform: "translateX(0)", offset: 0.46 },
      { transform: "translateX(0)", offset: 0.54 },
      { transform: "translateX(105%)" },
    ],
    { duration: 650, easing: "ease-in-out" },
  );
  navTimer = setTimeout(swap, 320);
}
addEventListener("hashchange", navigate);
render();
