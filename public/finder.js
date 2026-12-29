// Only match combinations present in the catalogue. No availability or dietary inference.
const tastes = [
  ["Chocolate", 1, /choco|brownie|cookies n cream|oreo|rocky road/i],
  ["Berries", 3, /berry|blackcurrant/i],
  ["Tropical", 4, /mango|lychee|pineapple|orange|peach|fruit|jelly/i],
  ["Classics", 0, /vanilla|butterscotch|caramel|pista|kesar|coffee/i],
];
const formats = [
  ["Scoops", 3],
  ["Faloodas", 0],
  ["Shakes", 6],
  ["Mix it up", 2],
];
let taste, format, most = 0; // most: the budget for one dessert, 0 for any
const finderShell =
  '<section id="flavour-quiz" aria-label="Flavour finder"></section>';
const waves =
  '<svg class="waves" aria-hidden="true" viewBox="0 0 1440 84" preserveAspectRatio="none"><path fill="currentColor" d="M0 36 Q160 -22 365 36 T745 36 T1115 36 T1440 36 V84 H0Z"/></svg>';
// The name says most of it. For names that don't, like Cloud 9, the scoops inside do (guideCombinations in
// shared.js). Vanilla goes with everything, so it only counts when it is in the name.
const flavourWords = (m) => [m.name, ...(guideCombinations.get(m.name) ?? []).filter((f) => f !== "vanilla")].join(" ");
// Classics also takes every dessert that fits no other taste, so nothing on the menu is left out.
const hasTaste = (m, t) =>
  tastes[t][2].test(flavourWords(m)) || (t === 3 && !tastes.some(([, , words]) => words.test(flavourWords(m))));
// A tub to share isn't a scoop. It still comes up in the mix.
const isTub = (m) => /· (Family Pack|3 Pack|8 servings)$/.test(m.name);
function shuffled(list) {
  const cards = [...list];
  for (let i = cards.length - 1; i > 0; i--) {
    const k = Math.floor(Math.random() * (i + 1));
    [cards[i], cards[k]] = [cards[k], cards[i]];
  }
  return cards;
}
const forThem = (m) => hasTaste(m, taste) && (format === 3 || (m.c.id === formats[format][1] && !isTub(m)));
const lowest = (m) => Math.min(...["", ...sizesOf(m)].map((size) => priceOf(m, size)?.inr ?? Infinity));
const canPick = () => menu.filter((m) => forThem(m) && m.status !== "sold_out" && (!most || lowest(m) <= most));
// Why this one: only things we know. The taste they chose if the name or the scoops say so, and a round price above the real one.
function reason(m) {
  const price = lowest(m), said = tastes[taste][2].test(flavourWords(m)) ? tastes[taste][0].replace("Classics", "A classic") : m.c.name;
  return said + (Number.isFinite(price) ? " and under ₹" + (Math.floor(price / 50) + 1) * 50 : "");
}
// Only the taste and style they chose, dealt like a shuffled pack of cards, three at a time.
// Nothing comes back until all of them have been shown.
let pile = [], picks = [], pileFor = "";
function deal() {
  if (pileFor !== [taste, format, most].join()) {
    pileFor = [taste, format, most].join();
    pile = [];
    picks = [];
  }
  const last = picks, all = canPick();
  picks = [];
  pile = pile.filter((m) => all.includes(m));
  while (picks.length < Math.min(3, all.length)) {
    if (!pile.length) pile = shuffled(all.filter((m) => !picks.includes(m)));
    // Different kinds together where possible, and after a new shuffle not the ones just shown.
    const m = pile.find((m) => !last.includes(m) && !picks.some((p) => p.c === m.c)) ?? pile.find((m) => !last.includes(m)) ?? pile[0];
    pile.splice(pile.indexOf(m), 1);
    picks.push(m);
  }
  getReady(pile.slice(0, 6).map((m) => "products/" + m.id)); // The next photos, ready before they're asked for.
}
function choicePhoto(stage, index) {
  const ids = [
    ["1-0", "berries", "tropical", "classics"],
    ["3-25", "0-7", "6-0", "1-0"],
    ["3-0", "0-0", "6-4", "2-3"],
    ["3-28", "0-9", "6-8", "1-11"],
    ["3-14", "0-6", "6-2", "1-1"],
  ];
  return productImage(ids[stage ? taste + 1 : 0][index]);
}
const swirl =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 12.6c.9-1.2 2.6-.3 2.3 1.2-.4 2-3.200 2.300-4.500.700C8 12.300 9.600 8.900 12.600 8.900c3.700 0 5.500 4.200 3.500 7.100-2.500 3.500-8 3-10-.8C3.700 10.600 7 5 12.200 4.800"/><path d="m10 2.300 2.700 2.500L10.200 7.500"/></svg>';
const temptButton = `<button class="tempt" data-again>${swirl}Tempt me again</button>`;
let finderObserver;
function drawFinder(interactive = false, again = false) {
  finderObserver?.disconnect();
  const host = $("#flavour-quiz");
  if (!host) return;
  const stage = taste == null ? 0 : format == null ? 1 : 2;
  const title = ["Find your flavour.", "How do you like it?", "Your picks."][
    stage
  ];
  const heading = route === "finder" ? "h1" : "h2";
  const choices = stage ? formats : tastes;
  if (interactive && !again && stage === 2) {
    countAction("finder");
    countAction("taste_" + tastes[taste][0].toLowerCase());
    countAction("style_" + ["scoops", "faloodas", "shakes", "mix"][format]);
  }
  if (stage === 2 && (again || !picks.length || pileFor !== [taste, format, most].join())) deal();
  const results = stage === 2 ? picks : [];
  const few = stage === 2 && canPick().length <= 3; // Nothing new to shuffle in.
  host.innerHTML = `<div class="finderInner">
    <div class="k">Flavour finder · ${stage === 2 ? "Your matches" : stage + 1 + " of 2"}</div>
    <${heading} tabindex="-1">${title}</${heading}>
    <p>${stage === 0 ? "Pick a taste to get started." : stage === 1 ? tastes[taste][0] + " it is. Pick a style or try a mix." : tastes[taste][0] + " · " + formats[format][0] + " · " + (few && results.length ? "That’s every one we have. " : "") + "Illustrative images."}</p>${stage === 2 ? modeBar("finder") + `<div class="spend" role="group" aria-label="Most for one dessert">${[0, 150, 200, 250].map((n) => `<button data-most="${n}" aria-pressed="${n === most}">${n ? "Under ₹" + n : "Any price"}</button>`).join("")}</div>` : ""}
    <div class="choices ${stage === 2 ? "matches" : ""}">
    ${stage === 2 ? (!results.length ? (most ? "Nothing in this choice under ₹" + most + " right now. Try Any price." : "No matches right now. Try another flavour.") : results.map((m) => `<article><a href="#item/${m.id}">${productImage(m.id)}<small>${reason(m)}</small><h3>${m.name} ${icon("out")}</h3></a><strong data-stock="${m.id}">${stockLabel(m)}</strong>${orderControl(m)}</article>`).join("")) : choices.map(([label, id], i) => `<button data-choice="${i}" style="--tint:${categories[id].color}"><span>${choicePhoto(stage, i)}</span><strong>${label}</strong><b aria-hidden="true">${icon("out")}</b></button>`).join("")}
    </div><div class="actions">
    ${stage ? `<button class="under" data-back>${icon("left")} Back</button>` : ""}
    ${stage === 2 ? '<button data-reset class="under">Start again</button>' : '<button data-surprise class="under">Surprise me</button>'}
    ${link("menu", "Full menu", "under")}${stage !== 2 ? "" : !few ? temptButton : format !== 3 ? `<button class="tempt" data-more>${swirl}More ${tastes[taste][0].toLowerCase()}</button>` : ""}</div>
    ${stage === 2 ? '<div class="actions">' + order + maps + "</div>" : ""}</div>`;
  if (again) {
    // Stay where they are, on the same button, so they can tap again.
    (host.querySelector(".tempt") ?? host.querySelector(heading)).focus({ preventScroll: true });
    sayOrder("New picks: " + picks.map((m) => m.name).join(", ") + ".");
  } else if (interactive) {
    host.querySelector(heading).focus({ preventScroll: true });
    host.scrollIntoView({
      behavior: reduced.matches ? "instant" : "smooth",
      block: "start",
    });
  }
  if (reduced.matches) return;
  function enter() {
    host.querySelectorAll(".choices > *").forEach((node, i) =>
      node.animate(
        [
          {
            transform: `translateY(26px) rotate(${i % 2 ? 4 : -4}deg) scale(.94)`,
          },
          { transform: "none" },
        ],
        {
          duration: 460,
          delay: i * 55,
          fill: "backwards",
          easing: "cubic-bezier(.17,.8,.25,1)",
        },
      ),
    );
  }
  if (interactive || route === "finder") enter();
  else {
    finderObserver = new IntersectionObserver(
      ([entry], observer) => {
        if (entry.isIntersecting) {
          enter();
          observer.disconnect();
        }
      },
      { threshold: 0.14 },
    );
    finderObserver.observe(host.querySelector(".choices"));
  }
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (!b.closest("#flavour-quiz")) return;
  if (b.hasAttribute("data-choice")) {
    if (taste == null) taste = Number(b.dataset.choice);
    else format = Number(b.dataset.choice);
  } else if (b.hasAttribute("data-back")) {
    if (format != null) format = null;
    else taste = null;
  } else if (b.dataset.most) {
    most = Number(b.dataset.most);
    drawFinder();
    return document.querySelector(`#flavour-quiz [data-most="${most}"]`)?.focus({ preventScroll: true });
  } else if (b.hasAttribute("data-reset")) {
    taste = format = null;
    most = 0;
  }
  else if (b.hasAttribute("data-surprise")) {
    taste ??= Math.floor(Math.random() * tastes.length);
    format = 3;
  } else if (b.hasAttribute("data-more")) format = 3;
  else if (!b.hasAttribute("data-again")) return;
  drawFinder(true, b.hasAttribute("data-again"));
});
