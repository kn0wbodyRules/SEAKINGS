// Our Story: the shop's own page, kept as it was made, and fetched only when someone goes there.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const read = (file) => fs.readFileSync("public/" + file, "utf8").replaceAll("\r\n", "\n");
const { html, style, slides } = vm.runInNewContext(read("menu.js") + read("story.js") + ";({ html: storyHTML(), style: storyStyle, slides: storySlides })");

test("every chapter and section of the page is there", () => {
  for (const words of ["More than", "A scoop of joy.", "A story that", "A sweet beginning in Trichy.", "Finding the favourites.", "A place for little traditions.", "Still making room for joy.", "Made for the moments that matter.", "Flavours that", "The sweetest things are the moments we share.", "Here’s to the"])
    assert.ok(html.includes(words), words);
  assert.equal(html.match(/class="chapter"/g).length, 4);
  assert.equal(html.match(/class="flavour-card/g).length, 6);
  assert.equal(slides.length, 8);
});

test("every photo it asks for is a file of ours, and nothing comes from another site", () => {
  const used = new Set([...(html + style + JSON.stringify([...slides])).matchAll(/assets\/story\/[\w.-]+/g)].map((m) => m[0]));
  for (const file of used) assert.ok(fs.existsSync("public/" + file), file);
  assert.equal(used.size, fs.readdirSync("public/assets/story").length, "and no photo is there for nothing");
  assert.doesNotMatch(html + style, /https?:|data:image/);
});

test("Home doesn't pay for it: the script and its big photo wait until someone reaches for the link", () => {
  assert.doesNotMatch(read("index.html"), /story\.js/);
  assert.match(read("app.js"), /for \(const page of \["#menu", "#party"\]\)/);
  assert.match(read("app.js"), /if \(a\?\.hash === "#story"\) loadStory\(\);/);
});

test("it cleans up when someone leaves, and its links never change the address", () => {
  const js = read("story.js");
  for (const stop of ["seen.disconnect()", "watching.disconnect()", "clearInterval(timer)", 'removeEventListener("scroll", moved)']) assert.ok(js.includes(stop), stop);
  assert.match(read("app.js"), /menuLens\.clear\(\);\n  leaveStory\?\.\(\);/);
  for (const [, to] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(html.includes(`id="${to}"`), to);
});
