// Used by the menu, the finder and My order, and by Ask Seakings when it is on.
// Keep it here, so the site works without the chat's files.
// The shop's printed menu, filled in when prices load.
let printedRows = [];
// The round button in the corner: Ask Seakings when it is on, Quick help when it is off.
const helperButton = () => document.querySelector("#ask") ?? document.querySelector("#quick");

// Scoop flavours from published descriptions for the Kattur outlet.
// https://indiarestros.com/r/seakings-ice-creams-kattur-dtsg3tmz3e/menu
// Sauces and toppings do not count as scoop flavours.
const guideCombinations = new Map([
  ["Falooda Fiesta", ["rocky road", "butterscotch"]],
  ["Nut Corner", ["vanilla", "chocolate"]],
  ["Cloud 9", ["vanilla", "chocolate", "raspberry"]],
  ["Colour Plus", ["vanilla", "pista", "chocolate", "mango"]],
  ["Big Ben", ["caramel", "vanilla"]],
  ["Peach Cardinal", ["kesar", "vanilla", "chocolate"]],
  ["Lychee Wonder", ["lychee", "vanilla"]],
  ["Coffee Carnival", ["coffee", "vanilla"]],
  ["Butterscotch Nutties", ["butterscotch", "rocky road"]],
  ["Blackcurrant Nutties", ["blackcurrant", "raisin nut"]],
  ["Golden Galaxy", ["rocky road", "caramel"]],
  ["Chococino", ["coffee", "chocolate"]],
]);

// ---------- What Ask Seakings kept on this phone ----------
// Only a random ID and, if asked for, a taste code. Help & Privacy can still erase them.
const visitorKey = "seakings.visitor.v1",
  tasteCodeKey = "seakings.tastecode.v1";
const guideMemoryKey = "seakings.guide.preferences.v1";
let visitorFallback = null,
  tasteCodeFallback = null;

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

async function memoryCall(route, data = {}) {
  const response = await fetch("/api/memory/" + route, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ visitor: readVisitor(), ...data }),
  });
  return { status: response.status, body: response.ok ? await response.json() : null };
}
// Deletes the taste note, the taste code and the chat on the server, then the ID on this phone.
async function forgetVisitor() {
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
  return ok;
}
