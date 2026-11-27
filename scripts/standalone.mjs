import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
const dir = "dist";
let html = await readFile(join(dir, "index.html"), "utf8");
const scripts = [
  ...html.matchAll(/<script\b[^>]*?src="([^"]+)"[^>]*><\/script>/g),
];
for (const [tag, path] of scripts) {
  const js = await readFile(join(dir, path), "utf8");
  html = html.replace(
    tag,
    () =>
      '<script type="module">' +
      js.replace(/<\/script/gi, "<\\/script") +
      "</script>",
  );
}
const styles = [
  ...html.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g),
];
for (const [tag, path] of styles) {
  const css = await readFile(join(dir, path), "utf8");
  html = html.replace(tag, () => "<style>" + css + "</style>");
}
await writeFile(join(dir, "explorer.html"), html);
