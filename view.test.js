import { existsSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { renderToString } from "react-dom/server";
import { createElement } from "react";
import { createServer } from "vite";

test("direct links render the right library, evidence and hardware-independent controls", async () => {
  const server = await createServer({
    server: { middlewareMode: true, hmr: false, watch: null },
    appType: "custom",
    logLevel: "silent",
  });
  try {
    const { App } = await server.ssrLoadModule("/main.jsx");
    const view = (id) => renderToString(createElement(App, { initialId: id }));
    assert.match(view("wheel-study"), /Wheel vibrato/);
    assert.match(view("pressure-study"), /Pressure brass/);
    assert.match(view("203"), /<h1>Bandpassable Lead<\/h1>/);
    const hasFactoryPrograms = existsSync(new URL("./generated/factory.json", import.meta.url));
    assert.match(view("203"), hasFactoryPrograms ? /Saved patch settings/ : /Open factory ZIP/);
    assert.match(view("bad-link"), /<h1>Wheel vibrato<\/h1>/);
  } finally {
    await server.close();
  }
});
