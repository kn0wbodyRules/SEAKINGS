// Ask Seakings memory in the browser: only a random visitor token and, if asked for, a taste code.
// The taste note itself lives on the Worker. See worker/memory.js.
const visitorKey = "seakings.visitor.v1",
  tasteCodeKey = "seakings.tastecode.v1";
let visitorFallback = null,
  tasteCodeFallback = null,
  chatTouched = false,
  chatNickname = "";

function readVisitor() {
  try {
    return localStorage.getItem(visitorKey) || visitorFallback;
  } catch {
    return visitorFallback;
  }
}
function writeVisitor(token) {
  visitorFallback = token || null;
  try {
    if (token) localStorage.setItem(visitorKey, token);
    else localStorage.removeItem(visitorKey);
  } catch {
    // This page still remembers the token until it closes.
  }
}
function readTasteCode() {
  try {
    return localStorage.getItem(tasteCodeKey) || tasteCodeFallback;
  } catch {
    return tasteCodeFallback;
  }
}
function writeTasteCode(code) {
  tasteCodeFallback = code || null;
  try {
    if (code) localStorage.setItem(tasteCodeKey, code);
    else localStorage.removeItem(tasteCodeKey);
  } catch {}
}
// A name is only kept on this page, so Ask Seakings can use it in this chat. It is never saved.
function noteNickname(text) {
  const match = text.match(/\b(?:my name is|my name's|call me|en peru)\s+([\p{L}\p{M}]{2,20})/iu);
  if (match) chatNickname = match[1][0].toUpperCase() + match[1].slice(1);
}
async function memoryCall(route, data = {}) {
  const response = await fetch("/api/memory/" + route, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ visitor: readVisitor(), ...data }),
  });
  return { status: response.status, body: response.ok ? await response.json() : null };
}
// Ask the Worker to fold this conversation into the taste note once, when the chat closes.
function endConversation() {
  const visitor = readVisitor();
  if (!visitor || !chatTouched) return;
  chatTouched = false;
  fetch("/api/memory/end", {
    method: "POST",
    keepalive: true,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ visitor }),
  }).catch(() => {});
}
addEventListener("pagehide", endConversation);

async function forgetMe() {
  let ok = true;
  if (readVisitor()) {
    try {
      ok = (await memoryCall("forget")).status === 200;
    } catch {
      ok = false;
    }
  }
  if (ok) {
    writeVisitor(null);
    writeTasteCode(null);
  }
  chatNickname = "";
  chatTouched = false;
  return ok;
}

function tasteLink(code) {
  return location.origin + location.pathname + "#taste-" + code;
}
// A pending code from a scanned QR or shared link waits until the chat is open.
let pendingTasteCode = null;
{
  const match = location.hash.match(/^#taste-(SEA-?[A-Z0-9]{6})$/i);
  if (match) {
    pendingTasteCode = match[1].toUpperCase();
    history.replaceState(history.state, "", location.pathname + location.search);
  }
}

// Minimal QR code encoder (byte mode, error correction level M, versions 1 to 10).
// Based on the public QR specification; enough for a short link.
function qrMatrix(text) {
  const data = [...new TextEncoder().encode(text)];
  const eccPer = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26];
  const blocks = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
  const rawModules = (v) => {
    let r = (16 * v + 128) * v + 64;
    if (v >= 2) {
      const n = Math.floor(v / 7) + 2;
      r -= (25 * n - 10) * n - 55;
      if (v >= 7) r -= 36;
    }
    return r;
  };
  let ver = 1;
  for (; ver <= 10; ver++) {
    const capacity = Math.floor(rawModules(ver) / 8) - eccPer[ver] * blocks[ver];
    if (4 + (ver < 10 ? 8 : 16) + data.length * 8 <= capacity * 8) break;
  }
  if (ver > 10) return null;
  const totalCodewords = Math.floor(rawModules(ver) / 8);
  const dataCodewords = totalCodewords - eccPer[ver] * blocks[ver];
  // Bit stream: mode 0100, length, bytes, terminator and padding.
  const bits = [];
  const put = (value, length) => {
    for (let i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1);
  };
  put(4, 4);
  put(data.length, ver < 10 ? 8 : 16);
  data.forEach((b) => put(b, 8));
  put(0, Math.min(4, dataCodewords * 8 - bits.length));
  put(0, (8 - (bits.length % 8)) % 8);
  for (let pad = 0xec; bits.length < dataCodewords * 8; pad ^= 0xec ^ 0x11) put(pad, 8);
  const codewords = [];
  for (let i = 0; i < bits.length; i += 8)
    codewords.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));
  // Reed-Solomon error correction over GF(256).
  const mul = (x, y) => {
    let z = 0;
    for (let i = 7; i >= 0; i--) {
      z = (z << 1) ^ ((z >>> 7) * 0x11d);
      z ^= ((y >>> i) & 1) * x;
    }
    return z;
  };
  const degree = eccPer[ver];
  const divisor = Array(degree).fill(0);
  divisor[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < degree; j++) {
      divisor[j] = mul(divisor[j], root);
      if (j + 1 < degree) divisor[j] ^= divisor[j + 1];
    }
    root = mul(root, 2);
  }
  const remainder = (block) => {
    const out = Array(degree).fill(0);
    for (const b of block) {
      const factor = b ^ out.shift();
      out.push(0);
      divisor.forEach((coef, i) => (out[i] ^= mul(coef, factor)));
    }
    return out;
  };
  const numBlocks = blocks[ver],
    shortLen = Math.floor(totalCodewords / numBlocks),
    numShort = numBlocks - (totalCodewords % numBlocks);
  const split = [];
  for (let i = 0, k = 0; i < numBlocks; i++) {
    const take = shortLen - degree + (i < numShort ? 0 : 1);
    const dat = codewords.slice(k, k + take);
    k += take;
    const ecc = remainder(dat);
    if (i < numShort) dat.push(0);
    split.push(dat.concat(ecc));
  }
  const final = [];
  for (let i = 0; i < split[0].length; i++)
    split.forEach((block, j) => {
      if (i !== shortLen - degree || j >= numShort) final.push(block[i]);
    });
  // Modules.
  const size = ver * 4 + 17;
  const grid = Array.from({ length: size }, () => Array(size).fill(false));
  const fixed = Array.from({ length: size }, () => Array(size).fill(false));
  const set = (x, y, dark) => {
    grid[y][x] = dark;
    fixed[y][x] = true;
  };
  for (let i = 0; i < size; i++) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }
  const finder = (x, y) => {
    for (let dy = -4; dy <= 4; dy++)
      for (let dx = -4; dx <= 4; dx++) {
        const d = Math.max(Math.abs(dx), Math.abs(dy)),
          xx = x + dx,
          yy = y + dy;
        if (xx >= 0 && xx < size && yy >= 0 && yy < size) set(xx, yy, d !== 2 && d !== 4);
      }
  };
  finder(3, 3);
  finder(size - 4, 3);
  finder(3, size - 4);
  if (ver > 1) {
    const n = Math.floor(ver / 7) + 2,
      step = Math.ceil((ver * 4 + 4) / (n * 2 - 2)) * 2;
    const pos = [6];
    for (let p = size - 7; pos.length < n; p -= step) pos.splice(1, 0, p);
    pos.forEach((y, i) =>
      pos.forEach((x, j) => {
        if ((i === 0 && j === 0) || (i === 0 && j === n - 1) || (i === n - 1 && j === 0)) return;
        for (let dy = -2; dy <= 2; dy++)
          for (let dx = -2; dx <= 2; dx++) set(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
      }),
    );
  }
  const drawFormat = (mask) => {
    const value = (0 << 3) | mask; // level M is 00
    let rem = value;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    const f = ((value << 10) | rem) ^ 0x5412;
    const bit = (i) => ((f >>> i) & 1) === 1;
    for (let i = 0; i <= 5; i++) set(8, i, bit(i));
    set(8, 7, bit(6));
    set(8, 8, bit(7));
    set(7, 8, bit(8));
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i));
    set(8, size - 8, true);
  };
  drawFormat(0);
  if (ver >= 7) {
    let rem = ver;
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
    const v = (ver << 12) | rem;
    for (let i = 0; i < 18; i++) {
      const dark = ((v >>> i) & 1) === 1,
        a = size - 11 + (i % 3),
        b = Math.floor(i / 3);
      set(a, b, dark);
      set(b, a, dark);
    }
  }
  // Data in the zigzag order.
  let index = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++)
      for (let j = 0; j < 2; j++) {
        const x = right - j,
          upward = ((right + 1) & 2) === 0,
          y = upward ? size - 1 - vert : vert;
        if (!fixed[y][x] && index < final.length * 8) {
          grid[y][x] = ((final[index >>> 3] >>> (7 - (index & 7))) & 1) === 1;
          index++;
        }
      }
  }
  const masks = [
    (x, y) => (x + y) % 2 === 0,
    (x, y) => y % 2 === 0,
    (x) => x % 3 === 0,
    (x, y) => (x + y) % 3 === 0,
    (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
    (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
    (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
    (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
  ];
  const applyMask = (m) => {
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) if (!fixed[y][x] && masks[m](x, y)) grid[y][x] = !grid[y][x];
  };
  // Simple penalty: long runs plus dark/light balance, enough to avoid a bad mask.
  const penalty = () => {
    let score = 0,
      dark = 0;
    for (let a = 0; a < size; a++)
      for (const line of [grid[a], grid.map((row) => row[a])]) {
        let run = 1;
        for (let i = 1; i <= size; i++) {
          if (i < size && line[i] === line[i - 1]) run++;
          else {
            if (run >= 5) score += run - 2;
            run = 1;
          }
        }
      }
    grid.forEach((row) => row.forEach((c) => (dark += c)));
    return score + Math.floor(Math.abs(dark * 20 - size * size * 10) / (size * size)) * 10;
  };
  let best = 0,
    bestScore = Infinity;
  for (let m = 0; m < 8; m++) {
    applyMask(m);
    drawFormat(m);
    const s = penalty();
    if (s < bestScore) {
      best = m;
      bestScore = s;
    }
    applyMask(m);
  }
  applyMask(best);
  drawFormat(best);
  return grid;
}
function qrSvg(text) {
  const grid = qrMatrix(text);
  if (!grid) return "";
  const size = grid.length + 8;
  let path = "";
  grid.forEach((row, y) =>
    row.forEach((dark, x) => {
      if (dark) path += "M" + (x + 4) + " " + (y + 4) + "h1v1h-1z";
    }),
  );
  return `<svg class="tasteQr" viewBox="0 0 ${size} ${size}" role="img" aria-label="QR code for your taste code" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="#fff"/><path d="${path}" fill="#092F35"/></svg>`;
}
