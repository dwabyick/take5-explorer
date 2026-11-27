import { readFile, mkdir, writeFile, rename } from "node:fs/promises";
import { createHash, randomUUID } from "node:crypto";
import { readStockZip, factoryUrls } from "../factory-load.js";

const root = new URL("../", import.meta.url);
const catalog = JSON.parse(await readFile(new URL("factory.json", root)));
const cache = new URL(".factory-cache/", root);
const generated = new URL("generated/", root);
await Promise.all([cache, generated].map(dir => mkdir(dir, {recursive:true})));
async function replaceFile(target, bytes) {
  const temp = new URL(target.href + "." + randomUUID());
  await writeFile(temp, bytes);
  await rename(temp, target);
}
const paths = process.argv.slice(2);
const results = new Map();
for (const source of paths.length ? paths : factoryUrls) {
  let data, downloaded = false;
  const cached = new URL(source.split("/").pop(), cache);
  if (paths.length) data = await readFile(source);
  else {
    try { data = await readFile(cached); }
    catch (error) {
      if (error.code !== "ENOENT") throw error;
      console.log("Downloading " + source);
      const response = await fetch(source, {signal:AbortSignal.timeout(45000)});
      if (!response.ok) throw new Error("Factory download failed: HTTP " + response.status);
      data = new Uint8Array(await response.arrayBuffer());
      downloaded = true;
    }
  }
  const official = factoryUrls.some(url => url.split("/").pop() === source.split("/").pop());
  const patches = await readStockZip(data, catalog, {official});
  if (!patches.length) throw new Error("No factory patches in " + source);
  for (const patch of patches) {
    if (results.has(patch.stockId)) continue;
    const normalized = patch.bytes.slice();
    normalized.fill(0,195,215);
    const hash = bytes => createHash("sha256").update(bytes).digest("hex");
    results.set(patch.stockId,{id:patch.stockId,hash:hash(patch.frame),soundHash:hash(normalized),frame:Buffer.from(patch.frame).toString("base64")});
  }
  if (downloaded || (paths.length && official)) await replaceFile(cached, data);
}
if (!paths.length && results.size !== catalog.length) throw new Error("Incomplete factory catalog: "+results.size+" of "+catalog.length);
await replaceFile(new URL("factory.json",generated),JSON.stringify([...results.values()]));
console.log("Prepared " + results.size + " factory programs.");
