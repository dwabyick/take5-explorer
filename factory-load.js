import { bankFiles } from "./archives.js";
import { decodeBank } from "./sysex.ts";
export const factoryUrls = [
  "https://sequential.com/wp-content/uploads/2023/09/Take5-Factory-Programs-Set1_v2.zip",
  "https://sequential.com/wp-content/uploads/2023/04/Take5-Factory-Programs-Set2.zip",
];
export function nameKey(name) {
  return name
    .normalize("NFKD")
    .replace(/[^a-z0-9]/gi, "")
    .toLowerCase();
}
export function matchStock(patch, stock) {
  const key = nameKey(patch.name);
  if (!key) return null;
  const matches = stock.filter((item) => nameKey(item.name) === key);
  return matches.length === 1 ? matches[0] : null;
}
export async function readStockZip(data, catalog, { official = false } = {}) {
  const results = [];
  for (const frame of await bankFiles(data))
    for (const patch of decodeBank(frame)) {
      const bank = patch.bank === null ? null : patch.bank % 16;
      const bankLabel = bank === null ? "" : (bank + 1).toString(36).toUpperCase();
      const slotId = bankLabel + String(patch.slot + 1).padStart(2, "0");
      const stock = official && bank !== null
        ? catalog.find(item => item.id === slotId)
        : matchStock(patch, catalog);
      if (stock) results.push({ ...patch, stockId: stock.id });
    }
  return results;
}
