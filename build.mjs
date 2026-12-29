import {createHash} from 'node:crypto';
import fs from "node:fs";
import vm from "node:vm";
// memory.js stays: the nightly cleanup and Forget me need it, and it needs guide-menu.js and sales.js.
const workerSource = [
  "public/shared.js",
  "public/guide-menu.js",
  "public/sales.js",
  "worker/memory.js",
  "worker/shop.js",
  // AGENT OFF START (uncomment to bring Ask Seakings back)
  // "worker/chat.js",
  // AGENT OFF END
  "worker/api.js",
].map(file => fs.readFileSync(file, "utf8")).join("\n");
const files = {};
for (const file of fs.readdirSync("public", { recursive: true })) {
  const path = "public/" + file;
  // _headers is an instruction for Cloudflare, not a page to serve.
  if (file !== "_headers" && fs.statSync(path).isFile())
    files["/" + file.replaceAll("\\", "/")] = fs
      .readFileSync(path)
      .toString("base64");
}
const products = vm.runInNewContext(
  fs.readFileSync("public/menu.js", "utf8") +
    ";menu.map(m=>[m.id,m.name,m.c.name])",
);
if (
  products.length !== 109 ||
  products.some(([id]) => !files["/assets/products/" + id + ".webp"])
)
  throw Error("Incomplete menu");
fs.mkdirSync("dist/server", { recursive: true });
fs.mkdirSync("dist/.openai", { recursive: true });
fs.copyFileSync(".openai/hosting.json", "dist/.openai/hosting.json");
fs.writeFileSync(
  "dist/server/index.js",
  "const files=" +
    JSON.stringify(files) +
    ",tags="+JSON.stringify(Object.fromEntries(Object.entries(files).map(([k,v])=>[k,'"'+createHash('sha256').update(v).digest('hex').slice(0,24)+'"'])))+
    ",seed=" +
    JSON.stringify(products) +
    ";\n" +
    workerSource,
);

// On standalone Cloudflare, static assets are delivered separately from API requests.
if(process.argv.includes("--cloudflare")){
 fs.writeFileSync("dist/cloudflare.mjs",
 "const seed="+JSON.stringify(products)+",files={},tags={};\n"+workerSource)
}
