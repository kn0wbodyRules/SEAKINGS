// Only match combinations present in the catalogue. No availability or dietary inference.
const tastes = [
  ["Chocolate", 1, /choco|brownie/i],
  ["Berries", 3, /berry|blackcurrant/i],
  ["Tropical", 4, /mango|lychee|pineapple|fruit salad/i],
  ["Classics", 0, /vanilla|butterscotch|caramel/i],
];
const formats = [
  ["Scoops", 3],
  ["Faloodas", 0],
  ["Shakes", 6],
  ["Mix it up", 2],
];
let taste, format;
const finderShell =
  '<section id="flavour-quiz" aria-label="Flavour finder"></section>';
const waves =
  '<svg class="waves" aria-hidden="true" viewBox="0 0 1440 84" preserveAspectRatio="none"><path fill="currentColor" d="M0 36 Q160 -22 365 36 T745 36 T1115 36 T1440 36 V84 H0Z"/></svg>';
function suggestions() {
  const options = menu.filter(
    (m) =>
      m.status !== "sold_out" &&
      tastes[taste][2].test(m.name) &&
      !m.name.includes("·"),
  );
  const cat = formats[format][1];
  if (format !== 3) return options.filter((m) => m.c.id === cat).slice(0, 3);
  return [2, 1, 4, 3, 0, 6]
    .map((id) => options.find((m) => m.c.id === id))
    .filter(Boolean)
    .slice(0, 3);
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
let finderObserver;
function drawFinder(interactive = false) {
  finderObserver?.disconnect();
  const host = $("#flavour-quiz");
  if (!host) return;
  const stage = taste == null ? 0 : format == null ? 1 : 2;
  const title = ["Find your flavour.", "How do you like it?", "Your picks."][
    stage
  ];
  const heading = route === "finder" ? "h1" : "h2";
  const choices = stage ? formats : tastes;
  if (interactive && stage === 2) countAction("finder");
  const results = stage === 2 ? suggestions() : [];
  host.innerHTML = `<div class="finderInner">
    <div class="k">Flavour finder · ${stage === 2 ? "Your matches" : stage + 1 + " of 2"}</div>
    <${heading} tabindex="-1">${title}</${heading}>
    <p>${stage === 0 ? "Pick a taste to get started." : stage === 1 ? tastes[taste][0] + " it is. Pick a style or try a mix." : tastes[taste][0] + " · " + formats[format][0] + " · Illustrative images."}</p>
    <div class="choices ${stage === 2 ? "matches" : ""}">
    ${stage === 2 ? (!results.length ? "No matches right now. Try another flavour." : results.map((m) => `<article><a href="#item/${m.id}">${productImage(m.id)}<small>${m.c.name}</small><h3>${m.name} ↗</h3></a><strong data-stock="${m.id}">${stockLabel(m)}</strong>${orderControl(m)}</article>`).join("")) : choices.map(([label, id], i) => `<button data-choice="${i}" style="--tint:${categories[id].color}"><span>${choicePhoto(stage, i)}</span><strong>${label}</strong><b aria-hidden="true">↗</b></button>`).join("")}
    </div><div class="actions">
    ${stage ? '<button class="under" data-back>← Back</button>' : ""}
    ${stage === 2 ? '<button data-reset class="under">Start again</button>' : '<button data-surprise class="under">Surprise me</button>'}
    ${link("menu", "Full menu", "under")}</div>
    ${stage === 2 ? '<div class="actions">' + order + maps + "</div>" : ""}</div>`;
  if (interactive) {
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
  } else if (b.hasAttribute("data-reset")) taste = format = null;
  else if (b.hasAttribute("data-surprise")) {
    taste ??= Math.floor(Math.random() * tastes.length);
    format = 3;
  } else return;
  drawFinder(true);
});
