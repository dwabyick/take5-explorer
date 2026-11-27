import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { decodeBank, auditionMessage, byteChanges } from "./sysex.ts";
import { encodeWav } from "./capture.js";
import { requestDump } from "./midi.js";
const factory = JSON.parse(
  readFileSync(new URL("./factory.json", import.meta.url)),
);
test("256 unique stock slots with known boundaries", () => {
  assert.equal(new Set(factory.map((p) => p.id)).size, 256);
  for (const [id, name] of [
    ["203", "Bandpassable Lead"],
    ["909", "Open Up"],
    ["E11", "Hollow Souls"],
    ["F16", "Snares"],
  ])
    assert.equal(factory.find((p) => p.id === id)?.name, name);
});
function example(name, bank = 0, slot = 0) {
  const raw = new Uint8Array(4102);
  raw.set(new TextEncoder().encode(name), 195);
  raw[6] = 244;
  const msg = [240, 1, 53, 2, bank, slot];
  for (let i = 0; i < raw.length; i += 7) {
    const group = raw.slice(i, i + 7);
    msg.push(
      group.reduce((m, v, j) => m | ((v >> 7) << j), 0),
      ...group.map((v) => v & 127),
    );
  }
  return Uint8Array.from([...msg, 247]);
}
test("bank decode, high-bit recovery and temporary audition retain every data byte", () => {
  const a = example("First"),
    b = example("Second", 1, 15);
  const patches = decodeBank(Uint8Array.from([...a, ...b]));
  assert.deepEqual(
    patches.map((p) => p.name),
    ["First", "Second"],
  );
  assert.equal(patches[0].bytes[6], 244);
  const [edit] = decodeBank(auditionMessage(b));
  assert.equal(edit.bank, null);
  assert.deepEqual(edit.bytes, patches[1].bytes);
  assert.deepEqual(byteChanges(edit.bytes, patches[1].bytes), []);
});
test("incomplete, empty, invalid and foreign frames rejected", () => {
  const frame = example("test");
  for (const bad of [
    frame.slice(0, -1),
    new Uint8Array(),
    frame.with(1, 3),
    frame.with(8, 129),
    frame.with(5, 16),
  ])
    assert.throws(() => decodeBank(bad));
});
test("request listener filters wrong location and releases after matching reply", async () => {
  const input = new EventTarget(),
    output = {
      send(bytes) {
        assert.deepEqual(bytes, [240, 1, 53, 5, 1, 5, 247]);
      },
    };
  const read = requestDump(input, output, 1, 5);
  for (const slot of [0, 5])
    input.dispatchEvent(
      Object.assign(new Event("midimessage"), {
        data: example("read", 1, slot),
      }),
    );
  assert.equal((await read)[5], 5);
});
test("stereo WAV has expected sample order and quality flags", async () => {
  const { blob, warning } = encodeWav(
    [[Float32Array.of(0.5, -0.25), Float32Array.of(-0.5, 0.25)]],
    48000,
  );
  const data = new DataView(await blob.arrayBuffer());
  assert.equal(warning, "");
  assert.equal(data.getUint32(24, true), 48000);
  assert.equal(data.getUint32(40, true), 8);
  assert.equal(data.getInt16(44, true), 16384);
  assert.equal(data.getInt16(46, true), -16384);
  assert.equal(
    encodeWav([[Float32Array.of(0), Float32Array.of(0)]], 44100).warning,
    "Silent recording",
  );
});
import { zipFiles } from "./bundle.js";
import { bankFiles } from "./archives.js";
import { explain } from "./understanding.js";
test("import an exported bank ZIP, ignore JSON and retain bytes", async () => {
  const patch = example("Archive check");
  const archive = await zipFiles([
    { name: "set/one.syx", blob: new Blob([patch]) },
    { name: "manifest.json", blob: new Blob(["{}"]) },
  ]);
  const files = await bankFiles(new Uint8Array(await archive.arrayBuffer()));
  assert.equal(files.length, 1);
  assert.deepEqual(files[0], patch);
});
test("unknown controls produce no sound claims", () => {
  assert.deepEqual(explain({}), []);
  assert.deepEqual(explain({ Noise: 20 }), []);
  assert.equal(explain({ Attack: 4 })[0].key, "Attack");
});
import { matchStock, readStockZip } from "./factory-load.js";
import { deflateRawSync } from "node:zlib";
test("stock linking ignores punctuation and rejects ambiguous names", async () => {
  assert.equal(matchStock({ name: "Chastains Organ" }, factory).id, "113");
  assert.equal(
    matchStock({ name: "aaa" }, [{ name: "a-aa" }, { name: "aaa" }]),
    null,
  );
  const raw = example("Bandpassable Lead");
  assert.equal((await readStockZip(raw, factory))[0].stockId, "203");
});
test("real-world ZIP compression supported with bounded inflated size", async () => {
  const raw = example("Compressed"),
    packed = deflateRawSync(raw);
  const file = new Uint8Array(
    await (
      await zipFiles([{ name: "set.syx", blob: new Blob([raw]) }])
    ).arrayBuffer(),
  );
  const nameSize = 7,
    dataStart = 30 + nameSize,
    central = dataStart + packed.length;
  const zip = new Uint8Array(file.length - raw.length + packed.length);
  zip.set(file.slice(0, dataStart));
  zip.set(packed, dataStart);
  zip.set(file.slice(dataStart + raw.length), central);
  const view = new DataView(zip.buffer);
  view.setUint16(8, 8, true);
  view.setUint32(18, packed.length, true);
  view.setUint16(central + 10, 8, true);
  view.setUint32(central + 20, packed.length, true);
  view.setUint32(zip.length - 6, central, true);
  assert.deepEqual((await bankFiles(zip))[0], raw);
  view.setUint32(central + 24, 100, true);
  await assert.rejects(bankFiles(zip));
});
import { soundFingerprint } from "./midi.js";
test("renames match identical sounds while unknown sound bytes remain significant", async () => {
  const [a] = decodeBank(example("Original")),
    [b] = decodeBank(example("Renamed", 1, 5));
  assert.equal(
    await soundFingerprint(a.bytes),
    await soundFingerprint(b.bytes),
  );
  b.bytes[308]++;
  assert.notEqual(
    await soundFingerprint(a.bytes),
    await soundFingerprint(b.bytes),
  );
});

test("audition cannot carry a second stored-program message", () => {
  const first = example("one"), next = example("two");
  assert.throws(() => auditionMessage(Uint8Array.from([...first, ...next])));
});
