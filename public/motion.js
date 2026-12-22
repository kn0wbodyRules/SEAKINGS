// Motion layer from the XENTARA animated frontend toolkit.
// Loads after app.js and adds to it without changing how pages are built:
// - GSAP ScrollTrigger reveals for sections below the hero
// - GSAP SplitText "wave" headlines
// - a swipeable product showcase (pinned and scrolled sideways on laptops)
// - Lenis smooth scroll on laptops only (phones keep native touch scroll)
// - tap ripples and soft presses on buttons
// The hero (sunrise, logo flight, WebGL sea) is left to reveal.js and ocean.js.
(() => {
  if (!window.gsap || !window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger, window.SplitText);
  const laptop = matchMedia("(min-width: 900px) and (pointer: fine)");
  const picks = ["0-0", "1-14", "2-1", "0-9", "1-0", "6-8", "4-0", "5-0"];
  const skip = ".journey, .carousel, .morphSlot, #flavour-quiz";
  const revealable = [
    ".lead > .k",
    ".page > :not(h1):not(h2)",
    ".split .picture",
    ".split .text > :not(h1)",
    ".local > *",
    ".hello > :not(svg):not(h2)",
    ".pickHead > :not(h2)",
    "footer > div",
  ].join(",");
  const headlines = "main h2, .split h1, .page > h1";
  let ctx = null,
    lenis = null;

  // ---------- Smooth scroll (laptops only) ----------
  const tick = (time) => lenis?.raf(time * 1000);
  function startLenis() {
    if (lenis || !window.Lenis || reduced.matches || !laptop.matches) return;
    lenis = new Lenis({
      autoRaf: false,
      lerp: 0.09,
      allowNestedScroll: true,
      // Chat, drawer and sideways lists keep their own native scrolling.
      prevent: (node) =>
        node.matches?.("dialog, #drawer, .tabs, .strip, #messages"),
    });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
  }
  function stopLenis() {
    if (!lenis) return;
    gsap.ticker.remove(tick);
    gsap.ticker.lagSmoothing(500, 33);
    lenis.destroy();
    lenis = null;
  }
  const syncLenis = () => (reduced.matches || !laptop.matches ? stopLenis() : startLenis());
  laptop.addEventListener("change", syncLenis);
  reduced.addEventListener("change", () => {
    syncLenis();
    enhance();
  });
  // Pause page scrolling while Ask Seakings is open.
  new MutationObserver(() => {
    if (!lenis) return;
    $("#guide").open ? lenis.stop() : lenis.start();
  }).observe($("#guide"), { attributes: true, attributeFilter: ["open"] });

  // ---------- Product showcase ----------
  function showcaseSection() {
    const cards = picks
      .map((id) => menu.find((m) => m.id === id))
      .filter(Boolean)
      .map(
        (m) =>
          `<li><a class="pick" href="#item/${m.id}" style="--tint:${m.c.color}">${productImage(m.id, "")}<span class="pickCat">${m.c.name}</span><strong>${m.name}</strong></a></li>`,
      )
      .join("");
    return `<section class="pickings" aria-labelledby="pickTitle"><div class="pickHead"><div class="k">A few to start with</div><h2 id="pickTitle">Scoops worth the swipe.</h2>
<p class="rotator" aria-label="Start with a falooda, a brownie sundae or a mango shake.">Start with a <span class="rot" aria-hidden="true"><span>falooda</span><span>brownie sundae</span><span>mango shake</span></span></p></div>
<div class="strip" role="region" aria-label="Desserts to start with. Scroll sideways for more."><ol class="track">${cards}</ol></div>
${link("menu", "See all 109 on the menu", "under")}</section>`;
  }
  function animateShowcase(section) {
    const words = gsap.utils.toArray(".rot span", section);
    if (words.length && !reduced.matches) {
      gsap.set(words, { yPercent: 110 });
      const loop = gsap.timeline({ repeat: -1 });
      words.forEach((word) =>
        loop
          .to(word, { yPercent: 0, duration: 0.6, ease: "back.out(1.6)" })
          .to(word, { yPercent: -110, duration: 0.5, ease: "power2.in" }, "+=1.6"),
      );
    }
    const strip = section.querySelector(".strip"),
      track = section.querySelector(".track");
    const cards = gsap.utils.toArray(".pick", section);
    gsap.from(cards, {
      opacity: 0,
      y: 60,
      rotate: (i) => (i % 2 ? 4 : -4),
      duration: 0.9,
      ease: "power3.out",
      stagger: 0.07,
      clearProps: "opacity,transform",
      scrollTrigger: { trigger: strip, start: "top 85%", once: true },
    });
    const mm = gsap.matchMedia();
    mm.add("(min-width: 900px) and (pointer: fine)", () => {
      // Laptops: pin the section and turn vertical scroll into a sideways glide.
      section.classList.add("pinned");
      const distance = () => Math.max(0, track.scrollWidth - strip.clientWidth);
      const glide = gsap.to(track, {
        x: () => -distance(),
        ease: "none",
        scrollTrigger: {
          trigger: section,
          start: "top top",
          end: () => "+=" + distance(),
          pin: true,
          scrub: 0.6,
          invalidateOnRefresh: true,
        },
      });
      // Each card sways like a boat on a swell as it crosses the screen.
      cards.forEach((card, i) =>
        gsap.fromTo(
          card.parentNode,
          { rotate: -5, y: i % 2 ? 34 : -10 },
          {
            rotate: 5,
            y: i % 2 ? -10 : 34,
            ease: "sine.inOut",
            scrollTrigger: {
              trigger: card,
              containerAnimation: glide,
              start: "left right",
              end: "right left",
              scrub: true,
            },
          },
        ),
      );
      // Keyboard users: bring a focused card into view along the glide.
      const follow = (e) => {
        const card = e.target.closest(".pick");
        const st = glide.scrollTrigger;
        if (!card || !st) return;
        strip.scrollLeft = 0;
        const share = Math.min(1, card.parentNode.offsetLeft / (distance() || 1));
        scrollTo(0, st.start + (st.end - st.start) * share);
      };
      strip.addEventListener("focusin", follow);
      return () => {
        section.classList.remove("pinned");
        strip.removeEventListener("focusin", follow);
      };
    }, section);
    return mm;
  }

  // ---------- Reveals and headlines ----------
  function enhance() {
    ctx?.revert();
    ctx = null;
    // Leave a stale showcase out if reduced motion was just switched on.
    if (reduced.matches) return;
    ctx = gsap.context(() => {
      const collections = $("#collections");
      if (route === "home" && collections && !$(".pickings"))
        collections.insertAdjacentHTML("afterend", showcaseSection());
      const section = $(".pickings");
      if (section) animateShowcase(section);

      const titles = [...document.querySelectorAll(headlines)].filter(
        (el) => !el.closest(skip),
      );
      if (window.SplitText)
        titles.forEach((el) =>
          SplitText.create(el, {
            type: "words,chars",
            mask: "words",
            autoSplit: true,
            onSplit: (self) =>
              gsap.from(self.chars, {
                yPercent: 115,
                rotate: 7,
                duration: 0.75,
                ease: "back.out(1.7)",
                stagger: 0.022,
                scrollTrigger: { trigger: el, start: "top 88%", once: true },
              }),
          }),
        );

      const items = [...new Set(document.querySelectorAll(revealable))].filter(
        (el) => !el.closest(skip),
      );
      gsap.set(items, { opacity: 0, y: 34 });
      ScrollTrigger.batch(items, {
        start: "top 90%",
        once: true,
        onEnter: (batch) =>
          gsap.to(batch, {
            opacity: 1,
            y: 0,
            duration: 0.85,
            ease: "power3.out",
            stagger: 0.08,
            overwrite: true,
            clearProps: "opacity,transform",
          }),
      });
    });
    requestAnimationFrame(() => ScrollTrigger.refresh());
  }

  // Run after every page render; app.js calls the global render() on each route.
  const baseRender = render;
  render = function () {
    ctx?.revert();
    ctx = null;
    // navigate() has just jumped to the top; keep Lenis in step with it.
    lenis?.scrollTo(scrollY, { immediate: true, force: true });
    baseRender();
    enhance();
  };

  // ---------- Tap ripple ----------
  document.addEventListener(
    "pointerdown",
    (e) => {
      const target = e.target.closest(".btn, .arrow, .pick");
      if (!target || reduced.matches) return;
      const box = target.getBoundingClientRect(),
        size = Math.max(box.width, box.height) * 2.2;
      const ripple = document.createElement("span");
      ripple.className = "ripple";
      ripple.setAttribute("aria-hidden", "true");
      ripple.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - box.left - size / 2}px;top:${e.clientY - box.top - size / 2}px`;
      target.append(ripple);
      ripple.addEventListener("animationend", () => ripple.remove());
    },
    { passive: true },
  );

  // ---------- Page transition: the tide ----------
  // Three waves (coral, orange, deep sea) roll across, the page changes while
  // the sea covers it, the scoop orb bobs up with the page name, then the tide
  // rolls out and the new page rises in. Phones: the tide rises from below.
  // Laptops: it sweeps sideways, forward or back depending on where you go.
  const order = ["home", "menu", "item", "finder", "story", "party", "visit", "help"];
  const phone = matchMedia("(max-width: 759px)");
  const tide = document.createElement("div");
  tide.id = "tide";
  tide.setAttribute("aria-hidden", "true");
  tide.innerHTML =
    '<div class="band b1"></div><div class="band b2"></div><div class="band b3"></div>' +
    '<div class="tideMark"><img src="assets/orb.webp" alt="" decoding="async"><span></span></div>';
  document.body.append(tide);
  const bands = [...tide.querySelectorAll(".band")],
    mark = tide.querySelector(".tideMark"),
    label = tide.querySelector(".tideMark span");
  let tideRun = null;
  const routeOf = (hash) => hash.replace(/^#/, "").split("/")[0] || "home";
  function placeName(hash) {
    const [page, id] = hash.replace(/^#/, "").split("/");
    if (page === "item") return menu.find((m) => m.id === id)?.name ?? "Seakings";
    return pages[page] ?? "Seakings";
  }
  function cancelTide() {
    if (!tideRun) return;
    tideRun.kill();
    tideRun = null;
    gsap.set([...bands, mark, main], { clearProps: "all" });
    tide.className = "";
  }
  function playTide(swap, previous, nextPath) {
    cancelTide();
    const up = phone.matches;
    const forward = order.indexOf(routeOf(nextPath)) >= order.indexOf(previous ?? "home");
    const axis = up ? "yPercent" : "xPercent";
    const start = up ? 118 : forward ? -118 : 118;
    tide.className = "on" + (up ? " up" : "");
    label.textContent = placeName(nextPath);
    gsap.set(bands, { xPercent: 0, yPercent: 0, [axis]: start, "--roll": "0px" });
    gsap.set(mark, { autoAlpha: 0, scale: 0.55, y: 26, rotate: -8 });
    tideRun = gsap
      .timeline({
        defaults: { ease: "power3.inOut" },
        onComplete: () => {
          tide.className = "";
          tideRun = null;
        },
      })
      .to(bands, { [axis]: 0, duration: 0.4, stagger: 0.05 })
      .to(bands, { "--roll": "220px", duration: 1.15, ease: "none" }, 0)
      .to(mark, { autoAlpha: 1, scale: 1, y: 0, rotate: 0, duration: 0.34, ease: "back.out(2.2)" }, 0.3)
      // Swap only once the last wave fully covers the screen.
      .add(() => {
        // Building a page can block for a moment. Hold the tide while it does,
        // so the waves carry on smoothly instead of jumping ahead afterwards.
        const run = tideRun;
        run.pause();
        swap();
        requestAnimationFrame(() => requestAnimationFrame(() => tideRun === run && run.resume()));
        gsap.fromTo(
          main,
          up ? { y: 46, opacity: 0 } : { x: forward ? 70 : -70, opacity: 0 },
          { x: 0, y: 0, opacity: 1, duration: 0.75, ease: "power3.out", delay: 0.2, clearProps: "all" },
        );
      }, 0.5)
      .to(mark, { autoAlpha: 0, y: -18, scale: 1.06, duration: 0.22, ease: "power2.in" }, 0.64)
      .to([...bands].reverse(), { [axis]: -start, duration: 0.44, stagger: 0.05 }, 0.66);
  }
  window.SeakingsTide = { play: playTide, cancel: cancelTide };

  // ---------- Warm the next picture before it's needed ----------
  // A hovered or touched dessert link decodes its photo early, so the page swap shows it at once.
  const warmed = new Set();
  function warm(e) {
    const a = e.target.closest?.('a[href^="#item/"]');
    const id = a?.hash.slice(6);
    if (!id || warmed.has(id) || !/^\d+-\d+$/.test(id)) return;
    warmed.add(id);
    const img = new Image();
    img.decoding = "async";
    img.src = "assets/products/" + id + ".webp";
    img.decode?.().catch(() => {});
  }
  document.addEventListener("pointerover", warm, { passive: true });
  document.addEventListener("touchstart", warm, { passive: true });

  startLenis();
  enhance();
  document.fonts?.ready.then(() => ScrollTrigger.refresh());
  addEventListener("load", () => ScrollTrigger.refresh());
})();
