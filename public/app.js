const $ = (s) => document.querySelector(s),
  main = $("main"),
  header = $("header"),
  reduced = matchMedia("(prefers-reduced-motion: reduce)");
const order = $(".order").outerHTML,
  call = '<a class="btn outline" href="tel:+914314976731">Call the shop</a>';
const maps =
  `<a class="btn" href="https://www.google.com/maps/search/?api=1&query=Seakings+Ice+Creams+Montfort+School+Road+Kattur+Trichy" target="_blank" rel="noopener">Open in Maps ${icon("out")}</a>`;
const pages = {
  home: "Home",
  menu: "Menu",
  finder: "Flavour Finder",
  story: "Our Story",
  party: "Celebrations",
  visit: "Find Us",
  help: "Help & Privacy",
};
// Not in the top bar, where there is no room, but in the phone menu, the footer and links on the pages.
const morePages = { plan: "Plan by budget", media: "Our Media" },
  allPages = [...Object.keys(pages), ...Object.keys(morePages), "group"];
const pageLinks = Object.entries(pages)
  .map(([path, label]) => linkToPage(path, label))
  .join("");
function linkToPage(path, label) {
  return `<a href="#${path}">${label}</a>`;
}
const moreLinks = Object.entries(morePages)
  .map(([path, label]) => linkToPage(path, label))
  .join("");
$("nav").innerHTML = pageLinks;
$("#drawer").innerHTML = pageLinks + moreLinks;
function productImage(id, alt = "", eager = false) {
  return `<img src="assets/products/${id}.webp" alt="${alt}" loading="${eager ? 'eager" fetchpriority="high' : "lazy"}" decoding="sync" width="310" height="310">`;
}

// ---------- Photos ready before they're needed ----------
// Keeping each Image means the browser reuses it at once, without asking the server again.
const readyPhotos = new Map();
function getReady(ids, priority = "low") {
  return Promise.all(
    ids.map((id) => {
      if (!readyPhotos.has(id)) {
        const img = new Image();
        img.fetchPriority = priority;
        img.src = id.includes(".") ? "assets/" + id : `assets/${id}.webp`;
        readyPhotos.set(id, img);
      }
      return readyPhotos.get(id).decode().catch(() => readyPhotos.delete(id));
    }),
  );
}
// Our Story has its own script, fetched only when someone goes there.
let storyScript, leaveStory;
const loadStory = () =>
  (storyScript ??= new Promise((done, failed) => {
    const script = document.createElement("script");
    script.src = "story.js?v=1";
    script.onload = done;
    script.onerror = failed;
    document.head.append(script);
  }).catch((e) => {
    storyScript = null; // No connection? The next try loads it again.
    throw e;
  }));
function showStory() {
  main.innerHTML = '<div id="story"></div>';
  const host = $("#story");
  loadStory().then(
    () => host.isConnected && (leaveStory = openStory(host)),
    () => host.isConnected && (host.outerHTML = `<section class="page"><h1>Our Story</h1><p>This page didn’t load. Check your connection.</p><div class="actions"><button class="btn" data-story-again>Try again</button>${link("menu", "See the menu", "under")}</div></section>`),
  );
}
document.addEventListener("click", (e) => e.target.closest?.("[data-story-again]") && showStory());
// The photos someone sees first on a page.
function firstPhotos(hash) {
  const [page, id] = hash.slice(1).split("/");
  const ids =
    page === "menu"
      ? // The middle card of the swipe, then its neighbours. It goes round, so the last ones sit on the left.
        ((all) => [...new Set([0, 1, -1, 2, -2, 3].map((i) => all.at(i)?.id))].filter(Boolean))(menu.filter((m) => !id || String(m.c.id) === id))
      : page === "item" && menu.some((m) => m.id === id)
        ? [id]
        : ({ party: ["party"], finder: ["1-0", "berries", "tropical", "classics"] })[page] || [];
  return page === "story" ? ["story/hero.png"] : ids.map((id) => "products/" + id);
}
const readyLink = (e) => {
  const a = e.target.closest?.('a[href^="#"]');
  if (a) getReady(firstPhotos(a.hash), "high");
  if (a?.hash === "#story") loadStory();
};
const readyPages = async () => {
  // Two at most: the rest load as soon as someone reaches for the link. Our Story's big photo always waits for that.
  for (const page of ["#menu", "#party"])
    await getReady(firstPhotos(page).slice(0, 2));
};
["pointerover", "touchstart", "focusin"].forEach((type) =>
  addEventListener(type, readyLink, { passive: true }),
);
// Scrolling: fetch photos three screens before they're reached.
const nearPhotos = new IntersectionObserver(
  (entries) =>
    entries.forEach(({ target, isIntersecting }) => {
      if (!isIntersecting) return;
      nearPhotos.unobserve(target);
      const imgs = target.matches("img") ? [target] : target.querySelectorAll("img");
      imgs.forEach((img) => (img.loading = "eager"));
    }),
  { root: document, rootMargin: "50% 0px 300%" },
);
function watchPhotos() {
  if (document.readyState !== "complete") return; // The opening photo goes first.
  main
    .querySelectorAll('img[loading="lazy"]:not(.rmc-slide)')
    .forEach((img) => nearPhotos.observe(img.closest(".strip") || img));
}
// A photo that failed on a weak connection gets one more try, so no empty box stays behind.
addEventListener(
  "error",
  ({ target: img }) => {
    if (!img.matches?.("main img") || img.dataset.again || !img.getAttribute("src")) return;
    img.dataset.again = "1";
    setTimeout(() => (img.src = img.getAttribute("src")), 1500);
  },
  true,
);
addEventListener("load", () => {
  watchPhotos();
  // Then the first photos of the other pages, one page at a time. Not on data saver or a
  // slow connection: there it waits until someone opens the page list.
  const net = navigator.connection;
  if (!net?.saveData && !/2g|3g/.test(net?.effectiveType)) setTimeout(readyPages, 800);
});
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
  route;
const address =
  "Shop 1–2, Plot 5–6, L.K. Complex, Montfort School Road, Singaram Nagar, Kattur, Trichy";
const home = () => `<section class="journey"><div class="hero">
<div class="scene"><img class="dawn" fetchpriority="high" src="assets/dawn.webp" alt="Two scoops of ice cream in a waffle bowl floating on the sea at dawn"><img class="morning" src="assets/morning.webp" alt=""><canvas aria-hidden="true"></canvas></div>
<div class="shade"></div><div class="heroCopy"><div class="k">Near Montfort School · Trichy</div>
<div class="intro"><h1 aria-label="Scoops by the wave.">${strokeTitle()}</h1><p>Ice creams, faloodas and sundaes by the scoop, glass and bowl.</p></div>

${link("menu", "Explore the menu " + icon("down"), "btn light")}</div>
<button class="hint" data-explore><span>${icon("down")}</span> Scroll to explore</button>
</div></section><section id="collections"><div class="lead"><div class="k">Explore all seven collections</div><h2>What are you craving?</h2></div><div class="carousel"></div></section>
${localSections()}`;
function showcase(next, dir = 1) {
  const node = $(".carousel");
  slide = (next + 7) % 7;
  const c = categories[slide];
  node.style.background = c.color;
  node.innerHTML = `<div class="description" aria-live="polite"><div class="k">Collection 0${slide + 1} of 07 · ${c.name}</div><h2>${c.id === 4 ? "Fruit Salad with Ice Cream" : c.feature}</h2><p>${c.description}</p><div class="actions">${link("menu/" + slide, "Explore " + c.name.toLowerCase())}${link("menu", "Full menu", "under")}</div></div>
<div class="deck"><a href="#item/${slide}-0">${photo(c)}</a><button data-move="1" aria-label="Next collection">${photo(categories[(slide + 1) % 7])}</button></div>
<div class="controls">${tabs(c.name)}<div class="actions"><button class="arrow" aria-label="Previous collection" data-move="-1">${icon("left")}</button><button class="arrow" aria-label="Next collection" data-move="1">${icon("right")}</button></div></div>`;
  getReady([2, 6].map((n) => categories[(slide + n) % 7].image));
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
const placeHelper = () => {
  const helper = helperButton();
  helper.hidden =
    route === "home" &&
    scrollY < $(".journey").offsetHeight - innerHeight * 0.5;
  const tools = $(".menuTools");
  tools?.classList.toggle("stuck", tools.getBoundingClientRect().top <= parseFloat(getComputedStyle(tools).top) + 1);
  // The dessert strip on Home is as wide as the screen, so there's no margin beside it.
  const strip = $(".pickings")?.getBoundingClientRect();
  helper.classList.toggle("away", strip?.top < innerHeight && strip?.bottom > innerHeight - 110);
  placeBar();
};
function scrollUpdate() {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(() => {
    motion();
    placeHelper();
  });
}
addEventListener("scroll", scrollUpdate, { passive: true });
addEventListener("resize", scrollUpdate);
reduced.addEventListener("change", render);
const itemRow = (m) =>
  link(
    "item/" + m.id,
    `${productImage(m.id)}<span>${m.name}</span>`,
    "itemrow",
  );
// The menu's photo cards open to show a line about the dessert. That runs on React (morph.js, by far the biggest
// script), and a hundred of those cards at once made tablets and laptops stutter. So every card starts as cardFace,
// a plain link that looks the same, and only the one someone points at or taps wakes up.
const menuCards = (() => {
  let ready, shown, finger = false, resting, queue = Promise.resolve();
  const awake = new Set();
  const load = () =>
    (ready ??= new Promise((done, failed) => {
      const script = document.createElement("script");
      script.src = "morph.js?v=fit";
      script.fetchPriority = "low"; // The photos matter more.
      script.onload = done;
      script.onerror = failed;
      document.head.append(script);
    }).catch(() => {
      ready = null; // No connection? The plain links still work, and the next try loads it again.
    }));
  const allAsleep = () => {
    window.MenuMorph?.clear();
    awake.forEach((slot) => slot.classList.remove("live"));
    awake.clear();
  };
  async function wake(slot) {
    if (awake.has(slot) || !window.MenuMorph || !slot.isConnected) return;
    if (awake.size > 7) allAsleep();
    awake.add(slot);
    const card = slot.querySelector(".cardLive"), m = shown?.find((m) => m.id === card.dataset.card);
    if (!m) return;
    // mount() starts every card marked data-product, so only this one may be marked.
    card.dataset.product = m.id;
    window.MenuMorph.mount([m]);
    for (let n = 0; n < 30 && !card.firstChild; n++) await new Promise((done) => setTimeout(done, 16));
    delete card.dataset.product;
  }
  const inTurn = (slot) => (queue = queue.then(() => wake(slot)));
  addEventListener("pointerdown", (e) => (finger = e.pointerType !== "mouse"), { passive: true, capture: true });
  main.addEventListener("pointerover", (e) => {
    const slot = e.pointerType === "mouse" && e.target.closest(".morphSlot");
    if (!slot || awake.has(slot)) return;
    clearTimeout(resting); // Cards passing under a still mouse while scrolling don't count.
    resting = setTimeout(() => slot.matches(":hover") && inTurn(slot), 70);
  });
  main.addEventListener("click", (e) => {
    const slot = e.target.closest(".cardFace")?.parentNode;
    if (!slot || !finger || !e.detail || !window.MenuMorph) return; // Otherwise it's a link to the dessert.
    e.preventDefault();
    slot.dataset.tapped = "";
    countDessert("opened", slot.querySelector(".cardLive").dataset.card, viaOf(slot));
    inTurn(slot);
  });
  // Swap to the live card only once its photo can be drawn, so the photo never blinks.
  main.addEventListener(
    "load",
    ({ target }) => {
      if (!target.matches(".rmc-slide")) return;
      target.decoding = "sync";
      target
        .decode()
        .catch(() => {})
        .then(() => {
          const slot = target.closest(".morphSlot"), card = target.closest(".rmc-card");
          if (!slot) return;
          slot.classList.add("live");
          // Pass on what woke it: the tap, or the mouse that is already over it.
          const tapped = "tapped" in slot.dataset;
          delete slot.dataset.tapped;
          if (tapped) card.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, pointerType: "touch" }));
          else if (slot.matches(":hover")) card.dispatchEvent(new PointerEvent("pointerover", { bubbles: true, pointerType: "mouse" }));
        });
    },
    true,
  );
  return {
    clear() {
      shown = null;
      clearTimeout(resting);
      allAsleep();
    },
    mount(items) {
      shown = items;
      setTimeout(() => shown === items && load(), 1000); // After the page has opened. Until then a card is a plain link.
    },
  };
})();
function cardFace(m, first) {
  const [name, size] = m.name.split(" · ");
  return `<a class="cardFace" href="#item/${m.id}" style="--tint:${m.c.color}">${productImage(m.id, "", first)}<span>${name}<small>${size || m.c.name}</small></span><b aria-hidden="true">View</b></a>`;
}
// Opening the menu draws the first group at once. The others follow one by one, just after the page has appeared.
// Going back to a place further down needs them all straight away.
let wholeMenu = false, restOfMenu;
function results(category, query = "") {
  clearTimeout(restOfMenu);
  const matches = menu.filter(
    (m) =>
      (category < 0 || m.c.id === category) && menuMatches(m, query),
  );
  $(".count").textContent =
    matches.length + " " + (matches.length === 1 ? "item" : "items");
  menuCards.clear();
  // Someone typing wants the list, so the card swipe makes room for it.
  const typed = query.trim() && location.hash !== "#menu/3/family";
  if (typed && !matches.length) countMiss(query);
  menuLens.show(typed ? [] : matches, query && !typed ? "Family packs" : category < 0 ? "The full menu" : categories[category].name);
  const rows = phoneMenu().matches;
  const groups = categories
      .map((c) => {
        const items = matches.filter((m) => m.c === c);
        if (!items.length) return "";
        return `<section class="menugroup"><h2>${c.name}</h2><div class="${rows ? "menuRows" : "products"}">${items.map((m) => rows ? menuRow(m) : `<div><div class="morphSlot">${cardFace(m, matches.indexOf(m) < 2)}<div class="cardLive" data-card="${m.id}"></div></div><div class="cardLine"><strong data-stock="${m.id}" data-plain>${stockLabel(m, false, true)}</strong>${orderControl(m)}</div></div>`).join("")}</div></section>`;
      })
      .filter(Boolean);
  const box = $("#results");
  box.innerHTML =
    (wholeMenu ? groups.splice(0).join("") : groups.shift()) ||
    `<p>No matches for that. ${typed ? "These are the closest:" : "Try another flavour or select All."}</p>${typed ? `<div class="menuRows nearest" data-via="search">${closestDesserts(query).map(menuRow).join("")}</div>` : ""}<button class=under id=clearSearch>Clear filters</button>`;
  if (!rows) menuCards.mount(matches); // The big cards' script isn't needed on phones.
  watchPhotos();
  const next = () => {
    if (!groups.length || !box.isConnected) return;
    box.insertAdjacentHTML("beforeend", groups.shift());
    watchPhotos();
    restOfMenu = setTimeout(next, 30);
  };
  if (groups.length) restOfMenu = setTimeout(next, 450);
}
// A phone turned on its side, or a window made wider, changes between rows and cards.
phoneMenu().addEventListener("change", () => $("#search")?.oninput());
function split(image, title, body) {
  return `<section class="split"><div class="picture">${image}</div><div class="text">${title}${body}</div></section>`;
}
function info(page) {
  if (page === "visit") return visitPage();
  if (page === "party")
    return split(
      productImage(
        "party",
        "Illustration of a birthday cake with ice cream scoops",
        true,
      ),
      '<div class="k">Celebrations</div><h1>Planning a party?</h1>',
      `<p>Not sure what to get? ${link("plan", "Plan it by budget", "")} first.</p><p>Ask about options and pricing. Your email app will open a draft to <a href="mailto:tryseakings@gmail.com">tryseakings@gmail.com</a>. Review it and press Send there.</p><form id="party"><label>Occasion<input name="occasion" placeholder="Birthday" required maxlength="60"></label><label>Date<input name="date" type="date" required></label><label>Guests<input name="guests" type="number" min="1" required></label><label>Flavour<input name="flavour" maxlength="100" placeholder="Optional"></label><label>Budget, in rupees<input name="budget" type="number" inputmode="numeric" min="1" max="1000000" placeholder="Optional"></label><div class="actions" style="grid-column:1/-1">${whatsapp() ? `<button class="btn" value="whatsapp">Enquire on WhatsApp ${icon("out")}</button>` : ""}<button class="btn dark">Enquire by email</button><button class="under" value="copy">Copy enquiry</button></div></form><p id="summary" role="status"></p><textarea id="manual" aria-label="Enquiry to copy" hidden readonly rows="7"></textarea>${call}`,
    );
  return `<section class="page"><div class="k">Help & Privacy</div><h1>Before you order</h1>${[
    [
      "Where do I order?",
      "Tap + on the desserts you want, then open My order. For delivery, copy each name into Zomato with one tap. For pickup, call the shop. Zomato prices can differ from the shop.",
    ],
    [
      "What is My order?",
      "A list to help you order. Tap + on a dessert to add it, then add the same items on Zomato. We can’t add them for you, and nothing is ordered until you finish on Zomato. The total is an estimate, and Zomato prices can be different. My order is kept on this phone only, never on our server. It clears 24 hours after your last change, or when you tap Clear order. After you leave for Zomato, this phone also remembers that last list, so you can add it again.",
    ],
    ["Where is my Zomato order?", "Open your order in Zomato for status and support."],
    [
      "What about allergies?",
      "Call the shop to confirm ingredients and cross-contact before ordering.",
    ],
    // AGENT OFF START (uncomment to bring Ask Seakings back)
    // [
    //   "How is my information used?",
    //   "Ask Seakings remembers your ice cream tastes, not who you are. Your browser keeps a random ID. The shop\u2019s Cloudflare server keeps a short taste note for that ID (flavours you like or skip, usual group size, budget, language) and your recent chat messages, so the chat can pick up where you left off. When you introduce yourself or someone with you, the name is taken out before anything is saved. Messages with phone numbers, email addresses or links are not accepted. Allergy questions, and messages that mention an illness, are answered but not saved. Chat messages are deleted after 30 days, and taste notes after 6 months without a visit. Your question, recent messages and taste note go to Cloudflare Workers AI to write each reply. A taste code is optional: it lets you bring the same taste note to another phone, and anyone with the code can see those tastes. Tap Forget me in Ask Seakings to delete the note, the code and the chat at once. Your browser also remembers up to 24 menu requests for 30 days to rank picks. We count daily menu views, guide opens, finder results and contact or order clicks without saving chat text or visitor profiles. We use a temporary network fingerprint, and a count of your chat messages that is cleared after a day, for rate limiting. Direct enquiries, when enabled, go to the shop via an email provider with your consent. Opening an email draft passes your enquiry to your email app. You choose whether to send it. External services such as Zomato and Google Maps follow their own privacy policies.",
    // ],
    // AGENT OFF END
    // ONLY WHILE THE AGENT IS OFF START (delete when Ask Seakings is back)
    [
      "How is my information used?",
      "We don’t ask for your name or phone number. We count daily totals, once per visit: which desserts are opened, added and taken to Zomato, which are together in a list, what people choose in the flavour finder, busy hours, and searches that found nothing. They are only totals. We can’t see who you are or what one person did. Searches are deleted after 90 days. We use a temporary network fingerprint to stop misuse. My order stays on your phone, unless you share it with friends: then that list is on our server for 24 hours, without names.</p><p><button class='under' type='button' data-counting></button></p><p> If you write a celebration enquiry, it opens as a draft in your own email app, and you choose whether to send it. Zomato, Google Maps and your email app follow their own privacy policies.",
    ],
    [
      "What happened to the Ask Seakings chat?",
      `It’s switched off, and nothing new is saved. Old chats are deleted after 30 days, and old taste notes within 6 months. To delete yours now, open this page in the browser you chatted in and tap Forget me.</p><p><button class="under" type="button" data-forget>Forget me</button></p><p id="forgetSay" role="status">`,
    ],
    // ONLY WHILE THE AGENT IS OFF END
    [
      "Do the photos show the actual items?",
      "The food images are AI-generated illustrations. Actual portions, packaging, toppings and ingredients may differ. Please confirm dietary questions with the shop.",
    ],
  ]
    .map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`)
    .join("")}<div class="actions">${call}${order}</div></section>`;
}
function render() {
  menuCards.clear();
  menuLens.clear();
  leaveStory?.();
  leaveStory = null;
  ocean?.stop();
  ocean = null;
  header.classList.remove("arriving");
  const [page, id] = pageFor(location.hash, allPages);
  route = page;
  header.classList.toggle("solid", route !== "home");
  const brand = $(".brand");
  brand.removeAttribute("style");
  brand.tabIndex = 0;
  brand.classList.toggle("sunBrand", route === "home");
  brand.innerHTML =
    route === "home"
      ? solarMark()
      : '<img src="assets/seakings-logo.png" alt="Seakings">';
  const cat = categories.find((c) => String(c.id) === id);
  const selected = menu.find((m) => m.id === id);
  if (route === "home") {
    const opening = $(".opening .dawn");
    main.innerHTML = home();
    if (opening) $(".dawn").replaceWith(opening); // Already on screen, so keep it.
    ocean = startOcean($(".hero"));
    showcase(slide);
    drawPopular();
    motion();
    setupDrag();
  } else if (route === "menu") {
    countAction("menu");
    menuPage(cat);
  } else if (route === "finder") main.innerHTML = finderShell;
  else if (route === "item" && selected) {
    main.innerHTML = detailsPage(selected);
    countOpened(selected);
  } else if (route === "plan") openPlan();
  else if (route === "group") openGroup();
  else if (route === "story") showStory();
  else if (route === "media") main.innerHTML = mediaPage();
  else main.innerHTML = info(route);
  drawFinder();
  if ($("#loadMap")) $("#loadMap").onclick = showMap;
  if ($("#party")) {
    enableMail();
    const local = new Date();
    local.setMinutes(local.getMinutes() - local.getTimezoneOffset());
    $("#party input[type=date]").min = local.toISOString().slice(0, 10);
  }
  if ($("#party"))
    $("#party").onsubmit = async (e) => {
      e.preventDefault();
      if (e.submitter?.value === "send") return deliver(e.target, e.submitter);
      const f = new FormData(e.target);
      const date = new Date(f.get("date") + "T12:00:00").toLocaleDateString(
        "en-IN",
        { dateStyle: "long" },
      );
      const flavour = f.get("flavour").trim();
      const body = [
        "Hi Seakings!",
        "",
        "Could you share options, pricing and availability for my celebration?",
        "",
        "Occasion: " + f.get("occasion").trim(),
        "Date: " + date,
        "Guests: " + f.get("guests"),
        ...(flavour ? ["Preferred flavour: " + flavour] : []),
        ...(f.get("budget") ? ["Budget: ₹" + f.get("budget")] : []),
        "",
        "Thank you!",
      ].join("\r\n");
      const status = $("#summary"),
        manual = $("#manual");
      manual.hidden = true;
      if (e.submitter?.value === "whatsapp") {
        countAction("whatsapp");
        const tab = open(whatsapp(body.replaceAll("\r\n", "\n")), "_blank");
        if (tab) tab.opener = null;
        status.textContent = "WhatsApp opens with your message. Press Send there. Nothing is booked until the shop replies.";
        return;
      }
      if (e.submitter?.value === "copy") {
        try {
          await navigator.clipboard.writeText(body);
          status.textContent =
            "Copied. Paste into an email to tryseakings@gmail.com.";
        } catch {
          manual.hidden = false;
          manual.value = body;
          manual.select();
          status.textContent =
            "Copy this message and email it to tryseakings@gmail.com.";
        }
        return;
      }
      status.textContent =
        "If your email app didn’t open, use Copy enquiry and email tryseakings@gmail.com.";
      countAction("draft");
      location.href =
        "mailto:tryseakings@gmail.com?subject=" +
        encodeURIComponent("Celebration enquiry · " + date) +
        "&body=" +
        encodeURIComponent(body);
    };
  $("footer").innerHTML =
    `<div><h3>Seakings Ice Creams</h3><p>Montfort School Road · Kattur, Trichy</p></div><div>${pageLinks}${moreLinks}</div>`;
  document.querySelectorAll("nav a,#drawer a,footer a").forEach((a) => {
    if (a.hash === "#" + (route === "item" ? "menu" : route))
      a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  drawCounting();
  document.title = pageTitle(route, route === "story" ? "Our Story" : main.querySelector("h1")?.innerText);
  placeHelper();
  scrollUpdate();
  watchPhotos();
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
$("#skip").onclick = () => {
  const target = $("#results") || main;
  target.tabIndex = -1;
  target.focus({ preventScroll: true });
  target.scrollIntoView();
};
function drawer(open) {
  $("#drawer").hidden = !open;
  $("#toggle").setAttribute("aria-expanded", open);
  if (open) readyPages();
  header.classList.toggle("open", open);
}
$("#toggle").onclick = () => drawer($("#drawer").hidden);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !$("#drawer").hidden) {
    drawer(false);
    $("#toggle").focus();
  }
});
document.addEventListener("click", (e) => {
  const target = e.target.closest("a,button");
  if (!target) {
    drawer(false);
    return;
  }
  if (target.id === "clearSearch") {
    searchText = "";
    if (location.hash === "#menu") menuPage();
    else location.hash = "menu";
  }
  if (target.id !== "toggle") drawer(false);
  if (target.hasAttribute("data-explore"))
    $("#collections").scrollIntoView({
      behavior: reduced.matches ? "instant" : "smooth",
    });
  if (target.dataset.move)
    showcase(slide + Number(target.dataset.move), Number(target.dataset.move));
  if (target.dataset.cat) {
    const n = Number(target.dataset.cat);
    // "Family Pack" is filled in for them on that page. All keeps it, like any other text.
    if (n < 0 && currentPath === "#menu/3/family") currentPath = "#menu/3";
    if (route === "home") showcase(n, n < slide ? -1 : 1);
    else location.hash = n < 0 ? "menu" : "menu/" + n;
  }
  if (target.matches("a")) {
    if (target.hash) {
      // AGENT OFF START (uncomment to bring Ask Seakings back)
      // guide.close();
      // AGENT OFF END
      if (target.hash === location.hash) {
        if (target.hash === "#menu") {
          searchText = "";
          menuPage();
        }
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
  drawer(false);
  stopWave();
  const previous = route;
  const nextPath = location.hash;
  // AGENT OFF START (uncomment to bring Ask Seakings back)
  // guide.close();
  // AGENT OFF END
  if (previous !== "menu" || currentPath === "#menu/3/family") searchText = "";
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
    if (nextPath !== location.hash) return;
    scrollTo(0, 0);
    if (restore?.search) searchText = restore.search;
    wholeMenu = !!restore;
    render();
    wholeMenu = false;
    currentPath = nextPath;
    if (restore) {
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
      document.activeElement
        ?.closest('a[href="' + location.hash + '"]')
        ?.querySelector("img") ||
      document.querySelector('a[href="' + location.hash + '"] img');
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
  if (reduced.matches || fast || swipedBack) {
    swap();
    if (!swipedBack) main.animate([{ opacity: 0.4 }, { opacity: 1 }], { duration: 180 });
    return;
  }
  playWave(swap);
}
// ---------- Page change: the orange wave ----------
// The wave rolls over the screen, the page changes behind it, then it rolls away.
// While it covers everything it waits for the new page and its first photo to be drawn,
// so it never uncovers a half-built page.
let wave, waveTimer;
function stopWave() {
  cancelAnimationFrame(waveTimer);
  wave?.cancel();
  wave = null;
}
// Ready means drawn, with its first photo. On a slow connection it stops waiting after half a second.
const pageReady = (hash) =>
  Promise.race([
    Promise.all([getReady(firstPhotos(hash), "high"), hash === "#story" && loadStory().catch(() => {})]),
    new Promise((done) => setTimeout(done, 500)),
  ]).then(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
function playWave(swap) {
  getReady(firstPhotos(location.hash), "high");
  const run = (wave = $("#wipe").animate(
    [
      { transform: "translateX(-105%)" },
      { transform: "translateX(0)", offset: 0.46 },
      { transform: "translateX(0)", offset: 0.54 },
      { transform: "translateX(105%)" },
    ],
    { duration: 650, easing: "ease-in-out" },
  ));
  function waitForCover() {
    if (run.currentTime < 315) {
      waveTimer = requestAnimationFrame(waitForCover);
      return;
    }
    run.pause();
    run.currentTime = 325; // The middle, fully covered.
    try {
      swap();
    } catch (e) {
      console.error(e); // A page that fails to draw must not leave the wave over the whole screen.
    }
    pageReady(location.hash).then(() => wave === run && run.play());
  }
  waveTimer = requestAnimationFrame(waitForCover);
}
// A swipe back on some phones already animates, so the wave would be too much.
let swipedBack;
addEventListener("popstate", (e) => (swipedBack = e.hasUAVisualTransition));
addEventListener("hashchange", navigate);
// The WhatsApp button arrives with the shop's settings. Don't redraw a form someone is filling in.
document.addEventListener("prices", () => {
  if ($("#popular") && !$("#popular").contains(document.activeElement)) drawPopular();
  const form = $("form#party");
  if (form && whatsapp() && !form.querySelector('[value="whatsapp"]') && ![...form.elements].some((x) => x.name && x.value)) render();
  const hours = $("[data-hours]");
  if (hours) hours.textContent = shopSettings?.opening_hours ? "Open " + shopSettings.opening_hours : "";
});
render();
refreshOrder();
