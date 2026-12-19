const $ = (s) => document.querySelector(s),
  main = $("main"),
  header = $("header"),
  reduced = matchMedia("(prefers-reduced-motion: reduce)");
const order = $(".order").outerHTML,
  call = '<a class="btn outline" href="tel:+914314976731">Call the shop</a>';
const maps =
  '<a class="btn" href="https://www.google.com/maps/search/?api=1&query=Seakings+Ice+Creams+Montfort+School+Road+Kattur+Trichy" target="_blank" rel="noopener">Open in Maps ↗</a>';
const pages = {
  home: "Home",
  menu: "Menu",
  finder: "Flavour Finder",
  story: "Our Story",
  party: "Celebrations",
  visit: "Find Us",
  help: "Help & Privacy",
};
const pageLinks = Object.entries(pages)
  .map(([path, label]) => linkToPage(path, label))
  .join("");
function linkToPage(path, label) {
  return `<a href="#${path}">${label}</a>`;
}
$("nav").innerHTML = $("#drawer").innerHTML = pageLinks;
function productImage(id, alt = "", eager = false) {
  return `<img src="assets/products/${id}.webp" alt="${alt}" loading="${eager ? "eager" : "lazy"}" decoding="async" width="310" height="310">`;
}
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
<div class="scene"><img class="dawn" fetchpriority="high" src="assets/dawn.webp" alt="Two scoops of ice cream in a waffle bowl floating on the sea at dawn"><img class="morning" src="assets/morning.webp" alt=""><canvas aria-hidden="true"></canvas></div>
<div class="shade"></div><div class="heroCopy"><div class="k">Near Montfort School · Trichy</div>
<div class="intro"><h1 aria-label="Scoops by the wave.">${strokeTitle()}</h1><p>Ice creams, faloodas and sundaes by the scoop, glass and bowl.</p></div>

${link("menu", "Explore the menu ↓", "btn light")}</div>
<button class="hint" data-explore><span>↓</span> Scroll to explore</button>
</div></section><section id="collections"><div class="lead"><div class="k">Explore all seven collections</div><h2>What are you craving?</h2></div><div class="carousel"></div></section>
${localSections()}`;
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
function scrollUpdate() {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(() => {
    motion();
    $("#ask").hidden =
      route === "home" &&
      scrollY < $(".journey").offsetHeight - innerHeight * 0.5;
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
function results(category, query = "") {
  const matches = menu.filter(
    (m) =>
      (category < 0 || m.c.id === category) &&
      (m.name + " " + m.c.name)
        .toLowerCase()
        .includes(query.toLowerCase().trim()),
  );
  $(".count").textContent =
    matches.length + " " + (matches.length === 1 ? "item" : "items");
  MenuMorph.clear();
  $("#results").innerHTML =
    categories
      .map((c) => {
        const items = matches.filter((m) => m.c === c);
        if (!items.length) return "";
        return `<section class="menugroup"><h2>${c.name}</h2><div class="products">${items.map((m) => `<div><div class="morphSlot" data-product="${m.id}"></div><strong data-stock="${m.id}">${stockLabel(m)}</strong></div>`).join("")}</div></section>`;
      })
      .join("") ||
    "<p>No matches. Try another flavour or select All.</p><button class=under id=clearSearch>Clear filters</button>";
  MenuMorph.mount(matches);
}
function split(image, title, body) {
  return `<section class="split"><div class="picture">${image}</div><div class="text">${title}${body}</div></section>`;
}
function info(page) {
  const story = productImage(
    "story",
    "A freshly drawn scoop of mango ice cream",
    true,
  );
  if (page === "story")
    return split(
      story,
      '<div class="k">Our Story</div><h1>A scoop in Kattur.</h1>',
      `<p>We’re Seakings Ice Creams, a neighbourhood ice cream parlour near Montfort School in Trichy.</p><p>A quick mango scoop after school, a long catch-up over falooda, or a family pack to take home. There’s more than one way to enjoy a little time together.</p><div class="actions">${link("menu", "Explore the menu")}${link("visit", "Find Us", "under")}</div><h3>Getting together?</h3><p>Have a birthday or a gathering in mind?</p>${link("party", "Plan a celebration ↗", "under")}`,
    );
  if (page === "visit") return visitPage();
  if (page === "party")
    return split(
      productImage(
        "party",
        "Illustration of a birthday cake with ice cream scoops",
        true,
      ),
      '<div class="k">Celebrations</div><h1>Planning a party?</h1>',
      `<p>Ask about options and pricing. Your email app will open a draft to <a href="mailto:tryseakings@gmail.com">tryseakings@gmail.com</a>. Review it and press Send there.</p><form id="party"><label>Occasion<input name="occasion" placeholder="Birthday" required maxlength="60"></label><label>Date<input name="date" type="date" required></label><label>Guests<input name="guests" type="number" min="1" required></label><label>Flavour<input name="flavour" maxlength="100" placeholder="Optional"></label><div class="actions" style="grid-column:1/-1"><button class="btn dark">Enquire by email</button><button class="under" value="copy">Copy enquiry</button></div></form><p id="summary" role="status"></p><textarea id="manual" aria-label="Enquiry to copy" hidden readonly rows="7"></textarea>${call}`,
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
      "Ask Seakings sends your question, up to three recent exchanges and matching product IDs to Cloudflare Workers AI for replies. Clearing chat or reloading removes the conversation from this page. Your browser remembers up to 24 menu requests in that browser for 30 days, using only recognised flavours, dessert types and product IDs. Clear chat and memory in Ask Seakings to remove them. We count daily menu views, guide opens, finder results and contact or order clicks without saving chat text or visitor profiles. We use a temporary network fingerprint for rate limiting. Direct enquiries, when enabled, go to the shop via an email provider with your consent. Opening an email draft passes your enquiry to your email app. You choose whether to send it. External services such as Zomato and Google Maps follow their own privacy policies.",
    ],
    [
      "Do the photos show the actual items?",
      "The food images are AI-generated illustrations. Actual portions, packaging, toppings and ingredients may differ. Please confirm dietary questions with the shop.",
    ],
  ]
    .map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`)
    .join("")}<div class="actions">${call}${order}</div></section>`;
}
function render() {
  MenuMorph.clear();
  ocean?.stop();
  ocean = null;
  header.classList.remove("arriving");
  let [page = "home", id] = location.hash.slice(1).split("/");
  route = Object.hasOwn(pages, page) || page === "item" ? page : "home";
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
    main.innerHTML = home();
    ocean = startOcean($(".hero"));
    showcase(slide);
    motion();
    setupDrag();
  } else if (route === "menu") {
    countAction("menu");
    menuPage(cat);
  } else if (route === "finder") main.innerHTML = finderShell;
  else if (route === "item" && selected) {
    main.innerHTML = detailsPage(selected);
  } else main.innerHTML = info(route);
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
        "",
        "Thank you!",
      ].join("\r\n");
      const status = $("#summary"),
        manual = $("#manual");
      manual.hidden = true;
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
    `<div><h3>Seakings Ice Creams</h3><p>Montfort School Road · Kattur, Trichy</p></div><div>${pageLinks}</div>`;
  document.querySelectorAll("nav a,#drawer a,footer a").forEach((a) => {
    if (a.hash === "#" + (route === "item" ? "menu" : route))
      a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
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
$("#messages").innerHTML = guideIntro;
initAssistant();
$("#clearGuide").onclick = () => {
  lastSalesQuestion = "";
  choosePrices("shop");
  conversation.length = 0;
  chatTaste = freshTaste();
  chatRequest?.abort();
  chatRequest = null;
  setSending(false);
  recentGuideItems = [];
  chatLanguage = "en";
  clearGuideMemory();
  $("#messages").innerHTML = guideIntro;
  const status = document.createElement("p");
  status.textContent = "Chat and saved preferences cleared.";
  $("#messages").append(status);
  $("#query input").focus();
};

function guideMenuReply(query) {
  const { kind, items, reused, personalised } = recommendWithGuideMemory(query, menu);
  if (kind === "match") {
    const intro = personalised
      ? chatLine("Based on your earlier picks, I’d try these.", "முன்பு கேட்ட சுவைகளில் சில தேர்வுகள்.", "Neenga ketta flavours la idha try pannunga.")
      : reused ? chatLine("Keeping your earlier choice in mind, I found these.", "நீங்கள் முன்பு சொன்னதை வைத்து இவை பொருந்தும்.", "Neenga munnadi ketta maari idhu match aagum.")
      : chatLine("I found " + items[0].name + " for you.", items[0].name + " முயற்சி பண்ணலாமா?", items[0].name + " try pannalama?");
    return showGuideItems(items, intro);
  }
  if (kind !== "unknown") recentGuideItems = [];
  if (kind === "soldOut") return "The matching items are marked sold out.";
  if (kind === "noMatch") {
    return chatLine("I couldn’t find a menu item with that combination. ", "அந்தக் கலவை மெனுவில் கிடைக்கவில்லை. ", "Indha combination menu la illa. ") +
      link("menu", "Browse the menu", "under");
  }
  if (kind === "clarify") {
    return "Tell me which flavours you want together and whether you prefer a falooda, shake, sundae or scoop.";
  }
  return null;
}
$("#query").onsubmit = async (e) => {
  if (chatRequest) {
    e.preventDefault();
    return;
  }
  e.preventDefault();
  const input = $("#query input"),
    q = input.value.trim().toLowerCase();
  if (!q) return;
  const messages = $("#messages"),
    p = document.createElement("p");
  p.textContent = input.value;
  p.className = "mine";
  messages.querySelector(".welcome")?.remove();
  messages.append(p);
  input.value = "";

  const question=salesQuestion(q);
  if (question === q) lastSalesQuestion = "";
  const channel=purchaseChannel(question,$("#purchase").value);
  choosePrices(channel);
  if (channel !== "zomato" && !printedRows.length && initialCatalogue) {
    const controller = new AbortController();
    chatRequest = controller;
    const pending = document.createElement("div");
    const finish = waitForReply(pending, controller.signal, null, channel);
    messages.append(pending);
    messages.scrollTop = messages.scrollHeight;
    try {
      await initialCatalogue;
    } finally {
      finish();
      pending.remove();
      if (chatRequest === controller) {
        chatRequest = null;
        setSending(false);
      }
    }
    if (controller.signal.aborted) return;
    initialCatalogue = null;
  }
  const catalog=channel==="zomato"?menu:shopCatalogue(menu,printedRows);
  const previousRows=recentGuideItems.map(p=>catalog.find(row=>row.id===p.id)).filter(Boolean);
  const line = tasteReply(q, catalog, previousRows);
  const bubble = document.createElement("span");
  if (line) bubble.textContent = line;
  const sales = line ? null : channelRequest(question,catalog,previousRows,channel);
  const direct =
    /allerg|alerg|intoleran|peanut|cashew|nut[ -]?free|diabet|அலர்ஜ|முந்திரி|வேர்க்கடலை|nuts? free|gluten|ingredient|egg|dairy|\bveg\b|\bsafe\b|sugar|lactose|ஒவ்வாம|முட்டை|muttai|othuk/.test(q)
      ? "Please confirm ingredients with the shop." + call
      : /party|birthday|bulk/.test(q)
        ? link("party", "Plan a celebration")
        : sales || channel!=="zomato" && /price|cost|rate/.test(q) ? null : /\b(?:order|zomato|price|delivery|cost|rate)\b/.test(q)
          ? "Check prices and order on Zomato." + order
          : /\b(?:where|location|directions?|address|enga|near)\b/.test(q)
            ? maps
            : /\b(?:hours?|open|closing)\b/.test(q)
              ? "Please call for today’s hours." + call
              : null;
  let reply = direct || bubble.innerHTML;
  if (!direct && !line) {
    const previous = recentGuideItems;
    if(sales && (sales.tool==="budget"||sales.tool==="group"))lastSalesQuestion=question;
    reply = sales || channel!=="zomato" ? null : chatFollowUp(q) ?? guideMenuReply(q);
    const refersToPicks = /\b(?:why|compare|difference|that one|those|which one|it|this|that|adhu|idhu|edhu|yen)\b|ஏன்|வித்தியாசம்|அது|இது/.test(q);
    const picks = sales ? previousRows.slice(0,3).map(item=>item.id) : recentGuideItems === previous && !refersToPicks
      ? [] : recentGuideItems.filter(item=>item && item.status !== "sold_out").slice(0,3).map(item=>item.id);
    const exactMiss = reply && !picks.length && /couldn’t find|menu la illa|கிடைக்கவில்லை|sold out/.test(reply);
    if (!exactMiss) {
      const controller = new AbortController();
      chatRequest = controller;
      const pending = document.createElement("div");
      const finish = waitForReply(pending, controller.signal, sales, channel);
      messages.append(pending);
      messages.scrollTop = messages.scrollHeight;
      try {
        reply = await cloudGuideReply(question, controller.signal, reply, picks, sales, channel, catalog);
      } catch {
        reply = "I couldn’t load your picks. Please try again.";
      } finally {
        finish();
        pending.remove();
        if (chatRequest === controller) {
          chatRequest = null;
          setSending(false);
        }
      }
      if (controller.signal.aborted) return;
    }
  }
  messages.insertAdjacentHTML("beforeend", `<div class="reply">${reply}</div>`);
  if (!direct) {
    const lastReply = messages.lastElementChild;
    rememberExchange(q, lastReply.innerText || lastReply.textContent);
  }
  messages.scrollTop = Math.min(messages.scrollHeight, messages.lastElementChild.offsetTop - 8);
};
function drawer(open) {
  $("#drawer").hidden = !open;
  $("#toggle").setAttribute("aria-expanded", open);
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
    if (route === "home") showcase(n, n < slide ? -1 : 1);
    else location.hash = n < 0 ? "menu" : "menu/" + n;
  }
  if (target.matches("a")) {
    if (target.hash) {
      guide.close();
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
  cancelAnimationFrame(navTimer);
  const wipe = $("#wipe");
  wipe.getAnimations().forEach((a) => a.cancel());
  const previous = route;
  const nextPath = location.hash;
  guide.close();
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
  if (reduced.matches) {
    swap();
    return;
  }
  if (fast) {
    swap();
    main.animate([{ opacity: 0.4 }, { opacity: 1 }], { duration: 180 });
    return;
  }
  const transition = wipe.animate(
    [
      { transform: "translateX(-105%)" },
      { transform: "translateX(0)", offset: 0.46 },
      { transform: "translateX(0)", offset: 0.54 },
      { transform: "translateX(105%)" },
    ],
    { duration: 650, easing: "ease-in-out" },
  );
  // Swap only while the wave fully covers the viewport.
  function waitForCover() {
    if (transition.playState === "idle" || nextPath !== location.hash) return;
    if (transition.currentTime >= 315) swap();
    else navTimer = requestAnimationFrame(waitForCover);
  }
  navTimer = requestAnimationFrame(waitForCover);
}
addEventListener("hashchange", navigate);
render();
