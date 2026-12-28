// The curved card swipe on the menu pages. The middle card is flat, and cards bend and grow towards the edges.
// Plain-JavaScript version of "3D Curved Carousel" by @kedhareswer (21st.dev), in this site's colours and fonts.
// Swipe, drag, two fingers on a trackpad, arrow keys or the wave dial. It settles on a spring and goes round and round.
const lensWrap = (i, n) => (n > 0 ? ((i % n) + n) % n : 0);
// Where a flick comes to rest: the nearest whole card, at most three further on.
const lensRest = (pos, velocity, max = 3) => Math.round(pos + Math.max(-max, Math.min(max, velocity * 0.18)));
// One step of a spring that never bounces (cards, cards a second, seconds).
function lensSpring(pos, vel, target, dt, omega = 11) {
  const v = vel + ((target - pos) * omega * omega - vel * 2 * omega) * dt;
  return [pos + v * dt, v];
}
// Upright cards that fit the space above the name. A card near the side of the screen is 1.42 times as tall
// as the middle one, so that is what has to fit.
function lensCard(w, room) {
  const cw = Math.min(w * (w < 640 ? 0.56 : w < 1100 ? 0.32 : 0.22), room / 1.42 / 1.25);
  return [Math.round(cw), Math.round(cw * 1.25)];
}
// The places in the row that can be seen. Two desserts still fill a wide screen, because the row repeats.
function lensPlaces(pos, w, step) {
  const reach = w / 2 / step + 1.5, places = [];
  for (let k = Math.ceil(pos - reach); k <= pos + reach; k++) places.push(k);
  return places;
}
// Where the dial's orb is for a place in the row, from 0 to 1. Between the last card and the first it glides back.
function lensAlong(pos, n) {
  const p = lensWrap(pos, n);
  return n < 2 ? 0 : p <= n - 1 ? p / (n - 1) : n - p;
}
// The dial's wave: how high it is at each point along it, in pixels from the middle.
const lensRipple = (along) => 6 * Math.sin(along * 6 * Math.PI);
const lensTwo = (n) => String(n).padStart(2, "0");

// Each card is drawn a little larger than it is (lensHalo pixels all round), for its shadow and glow.
const lensHalo = 30;
const lensVertex = `attribute vec2 aPos;
uniform vec2 uRes,uSize;uniform float uX,uBend,uVel,uIntro,uLift;
varying vec2 vPx;varying float vX;
void main(){
  vPx=(aPos-.5)*(uSize+${2 * lensHalo}.);
  vec2 p=vec2(uX+vPx.x,vPx.y-(1.-uIntro)*uSize.y*.9);
  vec2 n=p/(uRes*.5);
  float x=clamp(n.x,-1.4,1.4);
  n.y*=1.+uBend*x*x;
  n.y+=uVel*.05*sin(aPos.x*3.14159)*(aPos.y-.5);
  n.x*=1.-.06*uBend*x*x;n.y+=uLift;
  vX=x;
  gl_Position=vec4(n,0.,1.);
}`;
// Liquid glass: the photo lies under a thick, rounded piece of glass. The glass bends it near the rim, splits its
// colours a little there, and catches a light that slides across as the card moves.
const lensFragment = `precision highp float;
uniform sampler2D uTex;uniform vec2 uSize;uniform float uAspect,uVelF,uIntroF,uShift,uReady,uFocus;
varying vec2 vPx;varying float vX;
float box(vec2 q,vec2 b,float r){vec2 d=abs(q)-b+r;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}
vec2 spot(vec2 px){
  vec2 uv=px/uSize;float a=uSize.x/uSize.y;
  if(uAspect>a)uv.x*=a/uAspect;else uv.y*=uAspect/a;
  uv=uv/.9+.5;uv.x+=uShift; /* nearly the whole height shows inside the rim */ return clamp(uv,.004,.996);
}
void main(){
  vec2 b=uSize*.5;float r=uSize.x*.15;
  float d=box(vPx,b,r);
  // The photo sits a little inside, with a rim of clear glass round it.
  float edge=max(5.,uSize.x*.042),in1=box(vPx,b-edge,r-edge);
  vec2 e=vec2(1.,0.);
  vec2 g=vec2(box(vPx+e.xy,b,r)-box(vPx-e.xy,b,r),box(vPx+e.yx,b,r)-box(vPx-e.yx,b,r));
  vec2 n=g/max(length(g),.001);
  // How steep the glass is here: flat in the middle, rounding off towards the rim.
  float w=uSize.x*.085,t=clamp(1.+in1/w,0.,1.),steep=t*t;
  vec2 bent=vPx-n*steep*w*.36;
  vec2 split=n*steep*w*.08+vec2((.25+1.1*vX*vX)*(1.+abs(uVelF)*1.2),0.);
  vec3 c=vec3(texture2D(uTex,spot(bent+split)).r,texture2D(uTex,spot(bent)).g,texture2D(uTex,spot(bent-split)).b);
  c=mix(vec3(.09,.27,.3),c,uReady);
  c*=1.-.12*smoothstep(-uSize.x*.04,0.,in1);
  // The rim picks up the photo's colours, blurred, and lets the background through.
  vec2 along=vec2(-n.y,n.x)*uSize.x*.05,deep=vPx-n*(edge*1.3);
  vec3 rim=(texture2D(uTex,spot(deep)).rgb*2.+texture2D(uTex,spot(deep+along)).rgb+texture2D(uTex,spot(deep-along)).rgb+texture2D(uTex,spot(deep-n*edge)).rgb)*.2;
  rim=mix(vec3(.09,.27,.3),rim,uReady);
  rim=max(mix(vec3(dot(rim,vec3(.3,.59,.11))),rim,1.5),0.)*.85+vec3(.03,.07,.07);
  float shade=1.-.42*min(1.,vX*vX);
  // Two lights: a bright one at the top left and a warm one opposite. They slide along the rim as the card travels.
  vec2 u=vPx/b,p1=u-vec2(-.72-vX*1.1-uVelF,1.),p2=u-vec2(.72-vX*1.1-uVelF,-1.);
  float cool=exp(-dot(p1,p1)*1.5),warm=exp(-dot(p2,p2)*1.8);
  float ph=smoothstep(.7,-.7,in1);
  float outer=smoothstep(1.5,.2,abs(d+1.)),inner=smoothstep(1.1,.1,abs(in1-.2));
  vec3 lit=outer*(vec3(.20)+cool*vec3(1.,.98,.94)+warm*vec3(1.,.66,.44)*.8);
  lit+=inner*(vec3(.05)+warm*vec3(1.,.8,.62)*.4+cool*.16);
  lit+=(1.-ph)*(vec3(.03)+cool*.30+warm*vec3(1.,.58,.34)*.26);
  // A soft gloss over the top, and a streak that crosses the card during a swipe.
  float dome=length(vec2(u.x*.62,u.y-1.6));
  lit+=ph*.10*smoothstep(1.3,.55,dome);
  float line=u.x*.9+u.y*.42+1.02+vX*2.6+uVelF*1.4;
  lit+=ph*(.12*exp(-line*line*24.)+.06*exp(-(line-.36)*(line-.36)*190.));
  float body=ph+(1.-ph)*.42;
  vec3 card=(c*ph+rim*(1.-ph)*.42)*shade+lit*(.55+.45*shade);
  float solid=max(body,min(1.,max(lit.r,max(lit.g,lit.b))*(1.-ph)));
  float al=smoothstep(.75,-.75,d);
  // Underneath: a soft shadow, and a warm glow round the card in the middle.
  float dark=box(vPx+vec2(0.,9.),b-4.,r),out1=max(d,0.);
  float fade=smoothstep(${lensHalo - 1}.,${lensHalo - 14}.,out1);
  float shadow=.42*smoothstep(22.,-6.,dark)*fade;
  float glow=uFocus*fade*(.15*exp(-out1*.13)+.09*exp(-out1*.045));
  vec4 under=vec4(vec3(0.,.05,.06)*shadow+vec3(1.,.50,.24)*glow,shadow+glow*.35);
  vec4 o=vec4(min(card,1.),solid)*al;
  o+=under*(1.-o.a);
  gl_FragColor=o*uIntroF;
}`;

// The drawing part. Returns null when the browser can't do WebGL.
function lensPainter(canvas) {
  const gl = canvas.getContext("webgl", { premultipliedAlpha: true, antialias: true, alpha: true });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, lensVertex], [gl.FRAGMENT_SHADER, lensFragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  // A fine grid of triangles, so each card can bend.
  const grid = [];
  for (let y = 0; y < 12; y++)
    for (let x = 0; x < 36; x++) {
      const x0 = x / 36, x1 = (x + 1) / 36, y0 = y / 12, y1 = (y + 1) / 12;
      grid.push(x0, y0, x1, y0, x0, y1, x0, y1, x1, y0, x1, y1);
    }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(grid), gl.STATIC_DRAW);
  const at = gl.getAttribLocation(program, "aPos");
  gl.enableVertexAttribArray(at);
  gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  const spots = {};
  const set = (name, ...values) => gl["uniform" + values.length + "f"]((spots[name] ??= gl.getUniformLocation(program, name)), ...values);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  return {
    gl,
    set,
    photo(img) {
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      if (img) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([9, 47, 53, 255]));
      for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]])
        gl.texParameteri(gl.TEXTURE_2D, name, value);
      return texture;
    },
    card(texture) {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.drawArrays(gl.TRIANGLES, 0, grid.length / 2);
    },
  };
}

// Each letter of the name rises on its own. Screen readers get the whole name from the link instead.
function lensLetters(text) {
  let i = 0;
  return text
    .split(" ")
    .map((word) => {
      const letters = [...word].map((ch) => `<span class="lensLetter" style="transition-delay:${60 + i++ * 24}ms">${ch}</span>`).join("");
      i++;
      return `<span class="lensWord">${letters}</span>`;
    })
    .join(" ");
}
function lensCopy(m) {
  const [name, size] = m.name.split(" · ");
  return `<span class="lensKicker">${m.c.name}${size ? " · " + size : ""}</span>
<h2 class="lensTitle${name.length > 22 ? " long" : name.length > 17 ? " mid" : ""}"><a href="#item/${m.id}" aria-label="${m.name}" draggable="false"><span class="lensLine" aria-hidden="true">${lensLetters(name)}</span></a></h2>
<div class="lensBuy"><strong data-stock="${m.id}">${stockLabel(m)}</strong>${orderControl(m)}</div>`;
}
// One edge of the section: a glowing line on a slow wave, with a softer wave behind it. Each drawing is two equal
// halves, so it can slide by one half and start again without a jump.
function lensWave(phase, tall) {
  const points = [];
  for (let x = 0; x <= 2400; x += 15) {
    const turn = (x / 1200) * 2 * Math.PI;
    points.push(x + " " + (46 + tall * (0.72 * Math.sin(2 * turn + phase) + 0.28 * Math.sin(3 * turn + 2 * phase))).toFixed(1));
  }
  return "M" + points.join("L");
}
// A soft glow from many thin layers, faint outside and strong at the line. Each step is too small to see.
const lensGlow = (line) =>
  Array.from({ length: 22 }, (_, i) => `<path class="glow" d="${line}" stroke-width="${48 - i * 2}" stroke-opacity="${(0.012 + 0.075 * (i / 21) ** 2).toFixed(3)}"/>`).join("");
const lensDrawing = (cls, inside) => `<svg class="${cls}" viewBox="0 0 2400 100" preserveAspectRatio="none">${inside}</svg>`;
function lensEdge(side) {
  const front = lensWave(side === "top" ? 0 : 2, 20), back = lensWave(side === "top" ? 2.4 : 4.6, 24);
  return `<div class="lensEdge ${side}" aria-hidden="true">${lensDrawing("back", `<path class="mist" d="${back}V0H0Z"/><path class="thin" d="${back}"/>`)}${lensDrawing("front", `${lensGlow(front)}<path class="land" d="${front}V-5H0Z"/><path class="line" d="${front}"/>`)}</div>`;
}
function lensDial(n) {
  const points = Array.from({ length: 101 }, (_, i) => i * 3 + " " + (14 - lensRipple(i / 100)).toFixed(1));
  const wave = (cls) => `<svg class="${cls}" viewBox="0 0 300 28" preserveAspectRatio="none">${cls === "lit" ? `<path class="halo" d="M${points.join("L")}"/>` : ""}<path d="M${points.join("L")}"/></svg>`;
  return `<div class="lensDial" role="slider" tabindex="0" aria-label="Move through the desserts" aria-valuemin="1" aria-valuemax="${n}">
<b class="lensNow"></b><div class="lensRail">${wave("sea")}${wave("lit")}<span class="lensOrb"></span></div><span class="lensAll">${lensTwo(n)}</span></div>`;
}
const lensShell = (label, n) => `<div class="lensGlow" aria-hidden="true"></div>
<canvas aria-hidden="true"></canvas>
<img class="lensStill" alt="" width="310" height="310" hidden>
<div class="lensGrain" aria-hidden="true"></div>
${lensEdge("top")}${lensEdge("bottom")}
<div class="lensTop" aria-hidden="true"><b>${label}</b><span>Swipe to explore</span></div>
<div class="lensRoom"></div>
<div class="lensCopy"></div>
${lensDial(n)}
<p class="orderSay lensSay" role="status"></p>`;

const menuLens = (() => {
  let now, last;
  function clear() {
    now?.stop();
    now = null;
  }
  // No desserts hides it. The same ones again leave it alone, unless the page was drawn again.
  function show(items, label) {
    const root = document.querySelector("#lens");
    const key = label + "|" + items.map((m) => m.id).join();
    if (now?.root === root && now?.key === key) return;
    clear();
    if (!root) return;
    root.hidden = !items.length;
    root.innerHTML = "";
    if (!items.length) return;
    // Back from a dessert's page: the same card is in the middle again.
    const start = last?.key === key ? last.index : 0;
    now = { root, key, stop: startLens(root, items, label, start, (index) => (last = { key, index })) };
  }
  return { show, clear };
})();

function startLens(root, items, label, start, moved) {
  root.innerHTML = lensShell(label, items.length);
  root.setAttribute("aria-label", label + ", " + items.length + " desserts");
  const $in = (s) => root.querySelector(s);
  const canvas = $in("canvas"), dial = $in(".lensDial"), orb = $in(".lensOrb"), lit = $in(".lit"), still = $in(".lensStill"), n = items.length;
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const done = new AbortController(), on = { signal: done.signal };
  let painter = lensPainter(canvas), blank;
  let photos = new Map(); // place in the list → its photo on the graphics card
  let W = 1, H = 1, railWidth = 1, cw = 0, ch = 1, step = 1, lift = 0;
  let fit = { cw: 1, lift: 0 }; // The size and place the cards are moving to.
  let pos = start, vel = 0, target = start, current = -1;
  let intro = calm.matches ? 1.5 : 0, introStart = -1;
  let drag = null, raf = 0, before = 0, visible = false, stopped = false, touched = false;
  let slid = false, wheelEnds = 0;
  let sharp = Math.min(2, devicePixelRatio || 1), late = 0;

  function describe(index) {
    current = index;
    const m = items[index];
    moved(index);
    const copy = $in(".lensCopy");
    copy.classList.remove("in");
    copy.innerHTML = lensCopy(m);
    requestAnimationFrame(() => requestAnimationFrame(() => visible && copy.classList.add("in")));
    $in(".lensNow").innerHTML = `<i>${lensTwo(index + 1)}</i>`; // A new number rolls up into place.
    dial.setAttribute("aria-valuenow", index + 1);
    dial.setAttribute("aria-valuetext", m.name);
    if (!painter) still.src = `assets/products/${m.id}.webp`;
  }
  // The orb rides the wave exactly as far as the cards have moved.
  function drawDial() {
    const along = lensAlong(pos, n);
    orb.style.transform = `translate(${(along * railWidth).toFixed(1)}px,${(-lensRipple(along)).toFixed(1)}px)`;
    lit.style.clipPath = `inset(-12px ${((1 - along) * 100).toFixed(2)}% -12px -12px)`;
  }
  const photoOf = (index) => {
    let entry = photos.get(index);
    if (entry) return entry;
    entry = { texture: null, aspect: 1 };
    photos.set(index, entry);
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      if (stopped || !painter || photos.get(index) !== entry) return;
      entry.texture = painter.photo(img);
      entry.aspect = img.naturalWidth / img.naturalHeight;
      kick();
    };
    img.onerror = () => photos.get(index) === entry && photos.delete(index) && setTimeout(kick, 1500); // Then try again.
    img.src = `assets/products/${items[index].id}.webp`;
    return entry;
  };
  // The full menu has over a hundred photos. Only the ones nearby stay on the graphics card.
  function tidy(near) {
    if (photos.size <= near.size + 12) return;
    for (const [index, { texture }] of photos)
      if (!near.has(index)) {
        if (texture) painter.gl.deleteTexture(texture);
        photos.delete(index);
      }
  }
  function draw() {
    const { gl, set, card } = painter;
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const speed = calm.matches ? 0 : Math.max(-1, Math.min(1, vel * 0.12));
    set("uRes", W, H);
    set("uSize", cw, ch);
    set("uBend", 0.55);
    set("uVel", speed);
    set("uVelF", speed);
    set("uLift", lift);
    const near = new Set();
    // From the sides to the middle, so the middle card's shadow falls on its neighbours.
    const places = lensPlaces(pos, W, step).sort((a, b) => Math.abs(b - pos) - Math.abs(a - pos));
    for (const k of places) {
      const d = k - pos, index = lensWrap(k, n), entry = photoOf(index);
      near.add(index);
      const t = Math.max(0, Math.min(1, (intro - Math.abs(d) * 0.12) / 0.6)), up = 1 - (1 - t) ** 3;
      set("uX", d * step);
      set("uIntro", up);
      set("uIntroF", up);
      set("uAspect", entry.aspect);
      set("uReady", entry.texture ? 1 : 0);
      set("uFocus", Math.max(0, 1 - Math.abs(d) * 1.4));
      set("uShift", Math.max(-0.05, Math.min(0.05, -d * 0.035)));
      card(entry.texture ?? (blank ??= painter.photo()));
    }
    tidy(near);
  }
  // The cards glide to a new size, when a Family Pack asks which size and needs another line.
  function settle(part) {
    cw += (fit.cw - cw) * part;
    lift += (fit.lift - lift) * part;
    const there = Math.abs(fit.cw - cw) < 0.2 && Math.abs(fit.lift - lift) < 0.0005;
    if (there) ({ cw, lift } = fit);
    ch = cw * 1.25;
    step = cw * 1.14;
    return there;
  }
  function sizeCanvas() {
    canvas.width = Math.round(W * sharp);
    canvas.height = Math.round(H * sharp);
    painter?.gl.viewport(0, 0, canvas.width, canvas.height);
  }
  // A slow phone draws a slightly softer picture instead of a jerky one. Ten late frames in a row-ish decide it.
  function keepUp(gap) {
    late = gap > 24 && gap < 400 ? late + 1 : Math.max(0, late - 0.5);
    if (late < 10 || sharp <= 1) return;
    late = 0;
    sharp = Math.max(1, sharp * 0.75);
    sizeCanvas();
  }
  function tick(time) {
    raf = 0;
    if (before) keepUp(time - before);
    const dt = before ? Math.min(0.05, (time - before) / 1000) : 1 / 60;
    before = time;
    const fits = settle(calm.matches ? 1 : Math.min(1, dt * 10));
    // It runs a little past 1, so the cards furthest out finish rising too.
    if (intro < 1.5) {
      if (introStart < 0) introStart = time;
      intro = Math.min(1.5, (time - introStart) / 1100);
    }
    if (!drag) {
      if (calm.matches || !painter) [pos, vel] = [target, 0];
      else [pos, vel] = lensSpring(pos, vel, target, dt);
    }
    const rested = !drag && fits && Math.abs(target - pos) < 0.0005 && Math.abs(vel) < 0.001 && (intro >= 1.5 || !painter);
    if (rested) pos = target;
    const index = lensWrap(Math.round(pos), n);
    if (index !== current) describe(index);
    if (painter) draw();
    drawDial();
    if (rested) {
      before = 0;
      if (touched && !dial.contains(document.activeElement)) $in(".lensSay").textContent = items[index].name + ", " + (index + 1) + " of " + n;
      touched = false;
    } else if (visible) raf = requestAnimationFrame(tick);
  }
  function kick() {
    if (!raf && visible && !stopped) raf = requestAnimationFrame(tick);
  }
  function goTo(place) {
    touched = true;
    target = place;
    kick();
  }

  // A swipe can start anywhere in the section, on the name too. Up and down still scrolls the page.
  root.addEventListener("pointerdown", (e) => {
    slid = false;
    if (e.button !== 0 || !e.isPrimary || e.target.closest("button,.lensDial")) return;
    clearTimeout(wheelEnds);
    drag = { x: e.clientX, from: pos, lastX: e.clientX, lastT: e.timeStamp, flick: 0, far: 0, still: Math.abs(vel) < 0.5 };
    kick();
  }, on);
  root.addEventListener("pointermove", (e) => {
    if (!drag || drag.wheel || !e.isPrimary) return;
    const seconds = Math.max(1, e.timeStamp - drag.lastT) / 1000;
    drag.flick = drag.flick * 0.6 + (-(e.clientX - drag.lastX) / step / seconds) * 0.4;
    drag.far = Math.max(drag.far, Math.abs(e.clientX - drag.x));
    if (drag.far >= 6 && !slid) {
      slid = true;
      root.setPointerCapture(e.pointerId); // Keeps hold when the finger or mouse leaves the section.
      root.classList.add("held");
    }
    drag.lastX = e.clientX;
    drag.lastT = e.timeStamp;
    vel = drag.flick;
    pos = drag.from - (e.clientX - drag.x) / step;
    kick();
  }, on);
  const letGo = (e) => {
    if (!drag || drag.wheel || !e.isPrimary) return;
    const { far, still: wasStill } = drag;
    const flick = e.timeStamp - drag.lastT > 90 ? 0 : drag.flick; // Held still before letting go: no throw.
    drag = null;
    root.classList.remove("held");
    if (e.type === "pointerup" && far < 6) {
      // A tap: the middle card opens its dessert, any other card comes to the middle.
      const box = canvas.getBoundingClientRect();
      const place = Math.round(pos + (e.clientX - box.left - W / 2) / step);
      const onCard = Math.abs(e.clientY - box.top - (H / 2) * (1 - lift)) < ch * 0.75;
      vel = 0;
      if (!onCard || e.target.closest("a")) goTo(Math.round(pos));
      else if (place === Math.round(pos) && wasStill) location.hash = "item/" + items[lensWrap(place, n)].id;
      else goTo(place);
      return;
    }
    vel = flick;
    goTo(lensRest(pos, flick));
  };
  addEventListener("pointerup", letGo, on);
  addEventListener("pointercancel", letGo, on);
  // Letting go of a swipe on the name must not open the dessert.
  root.addEventListener("click", (e) => {
    if (!slid || !e.target.closest("a") || !e.detail) return;
    e.preventDefault();
    e.stopPropagation();
  }, { ...on, capture: true });

  // Two fingers sideways on a laptop's trackpad. Even a small one moves on by a card.
  root.addEventListener("wheel", (e) => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || e.ctrlKey) return;
    e.preventDefault(); // Also stops the browser from going back a page.
    e.stopPropagation();
    if (drag && !drag.wheel) return;
    drag ??= { wheel: true, from: Math.round(pos) };
    vel = 0;
    pos += (e.deltaX * (e.deltaMode ? 16 : 1)) / step;
    kick();
    clearTimeout(wheelEnds);
    wheelEnds = setTimeout(() => {
      const gone = pos - drag.from;
      const cards = Math.abs(gone) < 0.08 ? 0 : Math.sign(gone) * Math.max(1, Math.round(Math.abs(gone)));
      goTo(drag.from + cards);
      drag = null;
    }, 110);
  }, { ...on, passive: false });

  // The dial: hold the orb and travel through the desserts, or tap anywhere along the wave.
  let dialling = false;
  const dialTo = (e, whole) => {
    const box = $in(".lensRail").getBoundingClientRect();
    const along = Math.max(0, Math.min(1, (e.clientX - box.left) / box.width)) * (n - 1);
    goTo(Math.floor(Math.round(pos) / n) * n + (whole ? Math.round(along) : along));
  };
  dial.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    dialling = true;
    dial.setPointerCapture(e.pointerId);
    dial.classList.add("held");
    dialTo(e);
  }, on);
  dial.addEventListener("pointermove", (e) => dialling && dialTo(e), on);
  const dialDone = (e) => {
    if (!dialling) return;
    dialling = false;
    dial.classList.remove("held");
    if (e.type === "pointerup") dialTo(e, true);
    else goTo(Math.round(target));
  };
  dial.addEventListener("pointerup", dialDone, on);
  dial.addEventListener("pointercancel", dialDone, on);
  root.addEventListener("keydown", (e) => {
    const onDial = e.target === dial, first = Math.floor(Math.round(target) / n) * n;
    const turn = { ArrowRight: 1, ArrowLeft: -1, ...(onDial && { ArrowUp: 1, ArrowDown: -1 }) }[e.key];
    if (turn) goTo(Math.round(target) + turn);
    else if (onDial && e.key === "Home") goTo(first);
    else if (onDial && e.key === "End") goTo(first + n - 1);
    else return;
    e.preventDefault();
  }, on);
  // A phone may take the graphics card away from a page in the background, then give it back.
  canvas.addEventListener("webglcontextlost", (e) => {
    if (stopped) return;
    e.preventDefault();
    painter = blank = null;
    photos = new Map();
    showStill();
  }, on);
  canvas.addEventListener("webglcontextrestored", () => {
    painter = lensPainter(canvas);
    showStill();
    kick();
  }, on);
  function showStill() {
    still.hidden = !!painter;
    if (!painter && current >= 0) still.src = `assets/products/${items[current].id}.webp`;
  }

  const room = $in(".lensRoom");
  const sizes = new ResizeObserver(() => {
    const w = Math.max(1, root.clientWidth), h = Math.max(1, root.clientHeight), changed = w !== W || h !== H;
    [W, H] = [w, h];
    fit = { cw: lensCard(W, room.offsetHeight)[0], lift: 1 - (room.offsetTop + room.offsetHeight / 2) / (H / 2) };
    still.style.cssText = `top:${room.offsetTop}px;height:${room.offsetHeight}px`;
    railWidth = $in(".lensRail").clientWidth;
    drawDial();
    if (changed) {
      sizeCanvas();
      settle(1);
      if (visible && painter) draw(); // Setting the size wipes the picture, so draw it again at once.
    }
    kick();
  });
  const seen = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    root.classList.toggle("seen", visible); // The waves only move while someone can see them.
    if (!visible) return;
    $in(".lensCopy").classList.add("in");
    before = 0;
    kick();
  });
  showStill();
  describe(lensWrap(start, n));
  sizes.observe(root);
  sizes.observe(room);
  seen.observe(root);

  return () => {
    stopped = true;
    cancelAnimationFrame(raf);
    clearTimeout(wheelEnds);
    sizes.disconnect();
    seen.disconnect();
    done.abort();
    painter?.gl.getExtension("WEBGL_lose_context")?.loseContext(); // Browsers allow only a few at a time.
  };
}
