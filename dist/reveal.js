// Scroll-controlled adaptation of the supplied handwriting and stroke-fill effects.
const stages = (v, start, end) =>
  Math.max(0, Math.min(1, (v - start) / (end - start)));
const ease = (t) => t * t * (3 - 2 * t);
const strokes = [
  "M92 151 Q55 131 53 158 C51 175 100 174 84 193 Q64 211 42 182",
  "M99 190 Q128 175 118 165 C108 161 88 202 107 198 L126 185",
  "M151 168 C148 156 119 195 132 198 Q143 191 154 169 L147 202",
  "M194 135 Q163 174 166 204 M166 195 Q192 151 193 169 Q194 179 181 185 L192 208",
  "M214 161 L220 145 M213 166 L200 204",
  "M233 162 L219 197 Q265 148 247 181 Q235 209 257 191",
  "M290 167 Q282 153 261 188 Q257 215 286 172 Q263 244 240 216",
  "M318 174 Q300 145 306 189 Q301 211 290 201 Q289 184 319 185",
];
function solarMark() {
  // Clamp near-black blue values to zero before the shadow amplifies them.
  return `<span class="radiance"></span><img class="solar" src="assets/sun.webp" alt=""><svg class="script" viewBox="35 125 290 110" aria-hidden="true">
 <defs><filter id="ink" color-interpolation-filters="sRGB" filterUnits="userSpaceOnUse" x="36" y="128" width="288" height="104"><feColorMatrix values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 1.16 0 -0.16"/><feMorphology operator="dilate" radius="0.8"/></filter>
 <mask id="hand" maskUnits="userSpaceOnUse" x="35" y="125" width="290" height="110">
 ${strokes.map((d) => `<path d="${d}" pathLength="1" fill="none" stroke="white" stroke-width="22" stroke-linecap="round" stroke-dasharray="1 1" stroke-dashoffset="1"/>`).join("")}
 </mask></defs>
 <g mask="url(#hand)"><image href="assets/seakings-logo.png" width="360" height="360" filter="url(#ink)"/></g></svg>`;
}
function strokeTitle() {
  return ["Scoops", "by the wave."]
    .map((line, row) => {
      const width = row ? 540 : 330;
      return `<svg aria-hidden="true" viewBox="0 0 ${width} 106" style="width:${width / 100}em"><defs><clipPath id="fill${row}"><path/></clipPath></defs>
<text x="2" y="78" fill="none" stroke="currentColor" stroke-width="1.25" stroke-dasharray="700" textLength="${width - 6}" lengthAdjust="spacingAndGlyphs">${line}</text>
<text x="2" y="78" fill="currentColor" clip-path="url(#fill${row})" textLength="${width - 6}" lengthAdjust="spacingAndGlyphs">${line}</text></svg>`;
    })
    .join("");
}
function revealCopy(hero, p) {
  const copy = hero.querySelector(".heroCopy");
  copy.inert = p < 0.95;
  copy.style.visibility = p <= 0.715 ? "hidden" : "visible";
  const show = (selector, start, end) => {
    const el = copy.querySelector(selector),
      t = ease(stages(p, start, end));
    el.style.opacity = t;
    el.style.transform = "translateY(" + 12 * (1 - t) + "px)";
  };
  show(".k", 0.715, 0.77);
  show("p", 0.855, 0.945);
  show(".btn", 0.9, 0.97);
  copy.querySelectorAll("svg").forEach((svg, i) => {
    const q = p - i * 0.04;
    const line = svg.querySelector("text");
    const draw = stages(q, 0.74, 0.85);
    line.style.strokeDashoffset = 700 * (1 - draw);
    line.style.opacity = draw;
    const height = 112 - 125 * ease(stages(q, 0.79, 0.9));
    const ripple = 7 * Math.sin(q * 53);
    svg
      .querySelector("path")
      .setAttribute(
        "d",
        `M0 ${height} q45 ${ripple} 90 0 t90 0 90 0 90 0 90 0 90 0 V115 H0Z`,
      );
  });
}
let ocean;
function motion() {
  const hero = $(".hero");
  if (!hero) return;
  const w = hero.clientWidth,
    h = hero.clientHeight;
  const fit = heroFit(hero);
  const p = reduced.matches
    ? 1
    : stages(scrollY, 0, $(".journey").clientHeight - h);
  const at = (a, b) => ease(stages(p, a, b));
  const brightness = at(0, 0.37);
  hero.style.setProperty("--light", brightness);
  ocean?.update(brightness);
  const brand = $(".brand"),
    sun = brand.querySelector(".solar"),
    script = brand.querySelector(".script");
  const endX = header.offsetLeft + brand.offsetLeft + brand.offsetWidth / 2;
  const endY = header.offsetTop + brand.offsetTop + brand.offsetHeight / 2;
  const flight = at(0.39, 0.645),
    join = at(0.46, 0.685);
  const horizon = fit.top + 0.574 * fit.height;
  const diameter = Math.min(fit.height * 0.098, w * 0.125);
  const radius = diameter / 2;
  const sunX = fit.left + fit.width * 0.566;
  const sunY = horizon + radius - (radius + fit.height * 0.155) * at(0, 0.36);
  const fly = (el, x, y, size) => {
    el.style.transform = `translate(${x - endX}px,${y - endY}px) scale(${size / brand.offsetWidth})`;
  };
  const arc = Math.sin(flight * Math.PI);
  const y = sunY + (endY - sunY) * flight - arc * h * 0.105;
  const x = sunX + (endX - sunX) * flight + arc * w * (w < 760 ? 0.31 : 0.035);
  const width = diameter + (brand.offsetWidth - diameter) * flight;
  const halo = brand.querySelector(".radiance");
  fly(halo, x, y, width);
  halo.style.opacity = at(0, 0.11) * (1 - flight);
  fly(sun, x, y, width);
  sun.style.clipPath = `inset(0 0 ${Math.max(0, 50 - ((horizon - y) * 100) / width)}% 0)`;
  sun.style.opacity = at(0.002, 0.04);
  sun.style.filter = `brightness(${1.52 - 0.7 * flight}) saturate(${0.84 + 0.25 * flight})`;
  const phone = w < 760;
  const wordWidth = Math.min(w * (phone ? 0.75 : 0.398), 640);
  const wordX = phone ? w * 0.5 : w * 0.07 + wordWidth / 2;
  const wordY = h * (phone ? 0.264 : 0.465);
  const target = brand.offsetWidth * 0.91;
  fly(
    script,
    wordX + (endX - wordX) * join,
    wordY + (endY - wordY) * join,
    wordWidth + (target - wordWidth) * join,
  );
  const write = stages(p, 0.06, 0.362) * strokes.length;
  script.querySelectorAll("path").forEach((path, i) => {
    const amount = stages(write, i, i + 1);
    path.style.strokeDashoffset = 1 - amount;
    path.style.opacity = amount ? 1 : 0;
  });
  const group = script.querySelector("g");
  if (write >= strokes.length) group.removeAttribute("mask");
  else group.setAttribute("mask", "url(#hand)");
  script.style.opacity = at(0.06, 0.09);
  header.classList.toggle("solid", p >= 0.7);
  header.classList.toggle("arriving", p < 0.7);
  brand.style.pointerEvents = p >= 0.7 ? "auto" : "none";
  brand.tabIndex = p >= 0.7 ? 0 : -1;
  revealCopy(hero, p);
}
