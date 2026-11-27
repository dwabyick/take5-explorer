import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { decodeFactoryMatrix } from "./factory-matrix.js";
import { decodeBank } from "./sysex.ts";

test("decodes nonzero modulation routes and preserves slot indices and polarity", () => {
  const bytes = new Uint8Array(4102);
  bytes.fill(127, 125, 141);
  bytes[109] = 10;
  bytes[125] = 166;
  bytes[157] = 29;
  bytes[110] = 9;
  bytes[158] = 30; // Assigned but zero amount.
  bytes[127] = 254;
  bytes[159] = 15; // No source.
  bytes[112] = 15;
  bytes[128] = 0; // No destination.
  bytes[124] = 14;
  bytes[140] = 0;
  bytes[172] = 55;

  assert.deepEqual(decodeFactoryMatrix(bytes), [
    { slot: 1, source: "Pressure", amount: 39, destination: "LFO 1 Amount" },
    { slot: 16, source: "Velocity", amount: -127, destination: "Vintage Amount" },
  ]);
});

test("returns null for incomplete or out-of-range matrix data", () => {
  assert.equal(decodeFactoryMatrix(new Uint8Array(172)), null);
  for (const [offset, value] of [[109, 20], [125, 255], [157, 56]]) {
    const bytes = new Uint8Array(4102);
    bytes[offset] = value;
    assert.equal(decodeFactoryMatrix(bytes), null);
  }
});

const factoryFile = new URL("./generated/factory.json", import.meta.url);
test("decodes modulation routes from Sequential's two factory sets", {
  skip: !existsSync(factoryFile),
}, () => {
  const programs = JSON.parse(readFileSync(factoryFile, "utf8"));
  if (!programs.length) return;

  let totalRoutes = 0;
  const routesById = new Map();
  for (const { id, frame } of programs) {
    const [program] = decodeBank(Buffer.from(frame, "base64"));
    const routes = decodeFactoryMatrix(program.bytes);
    assert.ok(routes, `Factory program ${id} has an invalid matrix`);
    totalRoutes += routes.length;
    routesById.set(id, routes);
  }
  assert.equal(programs.length, 256);
  assert.equal(totalRoutes, 1434);
  assert.deepEqual(routesById.get("101"), [
    { slot: 1, source: "Pressure", amount: 39, destination: "LFO 1 Amount" },
    { slot: 2, source: "Mod Wheel", amount: 33, destination: "LFO 1 Amount" },
    { slot: 3, source: "LFO 2", amount: 3, destination: "Reverb PreDelay" },
  ]);
  assert.deepEqual(routesById.get("902").at(-1), {
    slot: 16, source: "Note Number", amount: 48, destination: "Cutoff",
  });
});
