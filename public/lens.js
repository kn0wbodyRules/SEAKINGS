// The curved card swipe on the menu pages. The middle card is flat, and cards bend and grow towards the edges.
// Plain-JavaScript version of "3D Curved Carousel" by @kedhareswer (21st.dev), in this site's colours and fonts.
// Drag, flick, arrow keys or the buttons. It settles on a spring and goes round and round.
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
const lensTwo = (n) => String(n).padStart(2, "0");

const lensVertex = `attribute vec2 aPos;
uniform vec2 uRes,uSize;uniform float uX,uBend,uVel,uIntro,uLift;
varying vec2 vUv;varying float vX;
void main(){
  vec2 p=vec2(uX+(aPos.x-.5)*uSize.x,(aPos.y-.5)*uSize.y);
  p.y-=(1.-uIntro)*uSize.y*.9;
  vec2 n=p/(uRes*.5);
  float x=clamp(n.x,-1.4,1.4);
  n.y*=1.+uBend*x*x;
  n.y+=uVel*.05*sin(aPos.x*3.14159)*(aPos.y-.5);
  n.x*=1.-.06*uBend*x*x;n.y+=uLift;
  vUv=aPos;vX=x;
  gl_Position=vec4(n,0.,1.);
}`;
const lensFragment = `precision highp float;
uniform sampler2D uTex;uniform vec2 uSize;uniform float uAspect,uVelF,uIntroF,uShift,uReady;
varying vec2 vUv;varying float vX;
float box(vec2 q,vec2 b,float r){vec2 d=abs(q)-b+r;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}
void main(){
  float a=uSize.x/uSize.y;vec2 uv=vUv-.5;
  if(uAspect>a)uv.x*=a/uAspect;else uv.y*=uAspect/a;
  uv=uv/1.12+.5;uv.x+=uShift;
  float ca=(.0012+.0045*vX*vX)*(1.+abs(uVelF)*1.2);
  vec3 c=vec3(texture2D(uTex,uv+vec2(ca,0.)).r,texture2D(uTex,uv).g,texture2D(uTex,uv-vec2(ca,0.)).b);
  c=mix(vec3(.09,.27,.3),c,uReady);
  c*=1.-.42*min(1.,vX*vX);
  float d=box((vUv-.5)*uSize,uSize*.5,14.);
  c+=smoothstep(-5.,0.,d)*.10;
  c+=.07*smoothstep(.55,1.,vUv.y)*(1.-abs(vX));
  float al=smoothstep(.75,-.75,d)*uIntroF;
  gl_FragColor=vec4(c*al,al);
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
<h2 class="lensTitle${name.length > 22 ? " long" : name.length > 17 ? " mid" : ""}"><a href="#item/${m.id}" aria-label="${m.name}"><span class="lensLine" aria-hidden="true">${lensLetters(name)}</span></a></h2>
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
const lensDrawing = (cls, inside) => `<svg class="${cls}" viewBox="0 0 2400 100" preserveAspectRatio="none">${inside}</svg>`;
function lensEdge(side) {
  const front = lensWave(side === "top" ? 0 : 2, 20), back = lensWave(side === "top" ? 2.4 : 4.6, 24);
  return `<div class="lensEdge ${side}" aria-hidden="true">${lensDrawing("back", `<path class="mist" d="${back}V0H0Z"/><path class="thin" d="${back}"/>`)}${lensDrawing("front", `<path class="glow" d="${front}"/><path class="land" d="${front}V-5H0Z"/><path class="line" d="${front}"/>`)}</div>`;
}
const lensShell = (label) => `<div class="lensGlow" aria-hidden="true"></div>
<canvas aria-hidden="true"></canvas>
<img class="lensStill" alt="" width="310" height="310" hidden>
<div class="lensGrain" aria-hidden="true"></div>
${lensEdge("top")}${lensEdge("bottom")}
<div class="lensTop" aria-hidden="true"><b>${label}</b><span>Drag to explore</span></div>
<div class="lensRoom"></div>
<div class="lensCopy"></div>
<div class="lensSide">
<div class="lensMeter" aria-hidden="true"><span class="lensCount"></span><span class="lensBar"><i></i></span></div>
<div class="lensButtons"><button type="button" data-turn="-1" aria-label="Previous dessert"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><button type="button" data-turn="1" aria-label="Next dessert"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button></div></div>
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
  root.innerHTML = lensShell(label);
  root.setAttribute("aria-label", label + ", " + items.length + " desserts");
  const $in = (s) => root.querySelector(s);
  const canvas = $in("canvas"), still = $in(".lensStill"), n = items.length;
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const done = new AbortController(), on = { signal: done.signal };
  let painter = lensPainter(canvas), blank;
  let photos = new Map(); // place in the list → its photo on the graphics card
  let W = 1, H = 1, cw = 0, ch = 1, step = 1, lift = 0;
  let fit = { cw: 1, lift: 0 }; // The size and place the cards are moving to.
  let pos = start, vel = 0, target = start, current = -1;
  let intro = calm.matches ? 1.5 : 0, introStart = -1;
  let drag = null, raf = 0, before = 0, visible = false, stopped = false, touched = false;

  function describe(index) {
    current = index;
    const m = items[index];
    moved(index);
    const copy = $in(".lensCopy");
    copy.classList.remove("in");
    copy.innerHTML = lensCopy(m);
    requestAnimationFrame(() => requestAnimationFrame(() => visible && copy.classList.add("in")));
    $in(".lensCount").innerHTML = `${lensTwo(index + 1)} <i>/ ${lensTwo(n)}</i>`;
    $in(".lensBar i").style.transform = `scaleX(${(index + 1) / n})`;
    if (!painter) still.src = `assets/products/${m.id}.webp`;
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
    img.onerror = () => photos.get(index) === entry && photos.delete(index); // The next move tries again.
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
    for (const k of lensPlaces(pos, W, step)) {
      const d = k - pos, index = lensWrap(k, n), entry = photoOf(index);
      near.add(index);
      const t = Math.max(0, Math.min(1, (intro - Math.abs(d) * 0.12) / 0.6)), up = 1 - (1 - t) ** 3;
      set("uX", d * step);
      set("uIntro", up);
      set("uIntroF", up);
      set("uAspect", entry.aspect);
      set("uReady", entry.texture ? 1 : 0);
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
  function tick(time) {
    raf = 0;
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
    if (rested) {
      before = 0;
      if (touched) $in(".lensSay").textContent = items[index].name + ", " + (index + 1) + " of " + n;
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

  canvas.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    drag = { x: e.clientX, y: e.clientY, from: pos, lastX: e.clientX, lastT: e.timeStamp, flick: 0, far: 0, still: Math.abs(vel) < 0.5 };
    canvas.setPointerCapture(e.pointerId);
    kick();
  }, on);
  canvas.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const seconds = Math.max(1, e.timeStamp - drag.lastT) / 1000;
    drag.flick = drag.flick * 0.6 + (-(e.clientX - drag.lastX) / step / seconds) * 0.4;
    drag.far = Math.max(drag.far, Math.abs(e.clientX - drag.x));
    drag.lastX = e.clientX;
    drag.lastT = e.timeStamp;
    vel = drag.flick;
    pos = drag.from - (e.clientX - drag.x) / step;
    kick();
  }, on);
  const letGo = (e) => {
    if (!drag) return;
    const { flick, far, still: wasStill } = drag;
    drag = null;
    if (e.type === "pointerup" && far < 6) {
      // A tap: the middle card opens its dessert, any other card comes to the middle.
      const box = canvas.getBoundingClientRect();
      const place = Math.round(pos + (e.clientX - box.left - W / 2) / step);
      const onCard = Math.abs(e.clientY - box.top - (H / 2) * (1 - lift)) < ch * 0.75;
      vel = 0;
      if (!onCard) goTo(Math.round(pos));
      else if (place === Math.round(pos) && wasStill) location.hash = "item/" + items[lensWrap(place, n)].id;
      else goTo(place);
      return;
    }
    vel = flick;
    goTo(lensRest(pos, flick));
  };
  canvas.addEventListener("pointerup", letGo, on);
  canvas.addEventListener("pointercancel", letGo, on);
  root.addEventListener("click", (e) => {
    const turn = e.target.closest("[data-turn]");
    if (turn) goTo(Math.round(target) + Number(turn.dataset.turn));
  }, on);
  root.addEventListener("keydown", (e) => {
    const turn = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!turn) return;
    e.preventDefault();
    goTo(Math.round(target) + turn);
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
    if (changed) {
      const sharp = Math.min(2, devicePixelRatio || 1);
      canvas.width = Math.round(W * sharp);
      canvas.height = Math.round(H * sharp);
      painter?.gl.viewport(0, 0, canvas.width, canvas.height);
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
    sizes.disconnect();
    seen.disconnect();
    done.abort();
    painter?.gl.getExtension("WEBGL_lose_context")?.loseContext(); // Browsers allow only a few at a time.
  };
}
