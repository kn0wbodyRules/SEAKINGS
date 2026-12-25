const orbArt = '<div class="scoop"><img src="assets/orb.webp" alt=""></div>';
const guideIntro = `<div class="welcome">
  ${orbArt}
  <h2>What’s your<br>scoop?</h2>
  <div class="prompts">
    <button data-prompt="3 friends, ₹500 budget, two chocolate and one mango"><svg viewBox="0 0 24 24"><circle cx="9" cy="7" r="4"/><path d="M2 21v-2q0-5 7-5t7 5v2M16 4q6 3 0 7m2 4q4 0 4 6"/></svg>Plan for friends</button>
    <button data-prompt="2 Strawberry Faloodas under ₹450?" data-compare><svg viewBox="0 0 24 24"><path d="M12 2v19M8 21h8M3 5h18M6 5l-5 10q5 4 10 0ZM18 5l-5 10q5 4 10 0Z"/></svg>Compare prices</button>
  </div>
</div>`;

function choosePrices(mode) {
  $("#purchase").value = mode;
  for (const button of document.querySelectorAll("[data-mode]"))
    button.setAttribute("aria-pressed", String(button.dataset.mode === mode));
}

function initAssistant() {
  const panel = $("#guide");
  const more = $("#guideMore");
  const options = $("#guideOptions");
  function toggleOptions(open) {
    options.hidden = !open;
    more.setAttribute("aria-expanded", String(open));
  }
  function show() {
    const start = $("#ask").getBoundingClientRect();
    panel.showModal();
    sizePanel();
    if (reduced.matches) return;
    const orb = panel.querySelector(".welcome .scoop");
    const x = start.x + start.width / 2,
      y = start.y + start.height / 2;
    const origin = x + "px " + y + "px";
    const rim = document.createElement("i");
    rim.className = "opening-rim";
    rim.style.left = x + "px";
    rim.style.top = y + "px";
    panel.append(rim);
    const radius = Math.hypot(innerWidth, innerHeight);
    const timing = { duration: 700, easing: "cubic-bezier(.45,0,.18,1)" };
    rim
      .animate(
        [
          { transform: "scale(0)" },
          { transform: "scale(" + radius / 100 + ")" },
        ],
        timing,
      )
      .finished.finally(() => rim.remove());
    panel.animate(
      [
        { clipPath: "circle(0px at " + origin + ")" },
        {
          clipPath:
            "circle(" +
            Math.hypot(innerWidth, innerHeight) +
            "px at " +
            origin +
            ")",
        },
      ],
      timing,
    );
    if (orb) {
      const end = orb.getBoundingClientRect();
      orb.animate(
        [
          {
            transform:
              "translate(" +
              (x - end.x - end.width / 2) +
              "px," +
              (y - end.y - end.height / 2) +
              "px) scale(" +
              start.width / end.width +
              ")",
          },
          { transform: "none" },
        ],
        { duration: 760, easing: "cubic-bezier(.42,0,.16,1)" },
      );
    }
  }
  function sizePanel() {
    if (!panel.open || !window.visualViewport) return;
    panel.style.height = visualViewport.height + "px";
    panel.style.top = visualViewport.offsetTop + "px";
  }
  window.visualViewport?.addEventListener("resize", sizePanel);
  window.visualViewport?.addEventListener("scroll", sizePanel);
  $("#ask").onclick = () => {
    history.pushState({ assistant: true }, "");
    show();
  };
  function leave() {
    if (history.state?.assistant) history.back();
    else panel.close();
  }
  $("#closeGuide").onclick = leave;
  panel.oncancel = (e) => {
    e.preventDefault();
    if (options.hidden) leave();
    else {
      toggleOptions(false);
      more.focus();
    }
  };
  window.addEventListener("popstate", () => {
    if (history.state?.assistant) {
      if (!panel.open) show();
    } else if (panel.open) panel.close();
  });
  panel.onclose = () => toggleOptions(false);
  panel.addEventListener("click", (e) => {
    if (more.contains(e.target)) return toggleOptions(options.hidden);
    if (!options.contains(e.target) || e.target.closest("button,a"))
      toggleOptions(false);
    const mode = e.target.closest("[data-mode]");
    if (mode) choosePrices(mode.dataset.mode);
    const prompt = e.target.closest("[data-prompt]");
    if (prompt) {
      if (prompt.hasAttribute("data-compare")) choosePrices("both");
      $("#query input").value = prompt.dataset.prompt;
      $("#query input").focus();
      $("#query input").select();
    }
  });
  $("#query button").onclick = (e) => {
    if (!chatRequest) return;
    e.preventDefault();
    chatRequest.abort();
    chatRequest = null;
    $("#messages .waiting")?.remove();
    setSending(false);
    $("#query input").focus();
  };
  if (history.state?.assistant) requestAnimationFrame(show);
}

function setSending(busy) {
  $("#query").classList.toggle("busy", busy);
  $("#query button").setAttribute(
    "aria-label",
    busy ? "Stop reply" : "Send message",
  );
}
function waitForReply(node, signal, sales, mode) {
  setSending(true);
  node.className = "waiting";
  node.innerHTML =
    orbArt +
    '<div class="status"><span>Catching your drift…</span><svg viewBox="0 0 48 20"><path d="M1 11Q7 1 13 11T25 11T37 11T49 11T61 11T73 11"/></svg></div>';
  const label = node.querySelector("span");
  const stages = [
    mode === "both" && sales
      ? "Comparing prices…"
      : sales?.tool === "group"
        ? "Planning your scoops…"
        : sales
          ? "Harpooning a few picks…"
          : "Putting your reply together…",
    "Just a moment longer…",
    "Still working on it…",
  ];
  const timers = stages.map((line, i) =>
    setTimeout(() => {
      label.textContent = line;
      if (!reduced.matches)
        label.animate(
          [
            { opacity: 0, transform: "translateY(5px)" },
            { opacity: 1, transform: "none" },
          ],
          { duration: 300 },
        );
    }, [1350, 5400, 10500][i]),
  );
  function finish() {
    timers.forEach(clearTimeout);
  }
  signal.addEventListener("abort", finish, { once: true });
  return finish;
}
