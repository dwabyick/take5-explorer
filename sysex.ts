export function decodeBank(input: Uint8Array) {
  const patches = [];
  for (let start = 0; start < input.length; ) {
    const end = input.indexOf(0xf7, start);
    const frame = input.slice(start, end + 1);
    const type = frame[3];
    if (
      end < 0 ||
      frame[0] !== 0xf0 ||
      frame[1] !== 1 ||
      frame[2] !== 0x35 ||
      ![2, 3].includes(type)
    )
      throw new Error(
        "Expected a complete Take 5 program or edit-buffer message.",
      );
    const packed = frame.subarray(type === 2 ? 6 : 4, -1);
    if (
      ![4682, 4688].includes(packed.length) ||
      frame.subarray(1, -1).some((value) => value > 127)
    )
      throw new Error("Invalid Take 5 message size or data byte.");
    if (type === 2 && (frame[4] > 31 || frame[5] > 15))
      throw new Error("Unrecognized program location.");
    const bytes = [];
    for (let i = 0; i < packed.length; i += 8) {
      for (let j = 0; j < 7 && i + j + 1 < packed.length; j++)
        bytes.push(packed[i + j + 1] | (((packed[i] >> j) & 1) << 7));
    }
    const name = String.fromCharCode(...bytes.slice(195, 215))
      .replace(/\0.*$/, "")
      .trim();
    patches.push({
      name: name || "Unnamed patch",
      bank: type === 2 ? frame[4] : null,
      slot: type === 2 ? frame[5] : null,
      frame,
      bytes: new Uint8Array(bytes),
    });
    start = end + 1;
  }
  if (!patches.length) throw new Error("This file is empty.");
  return patches;
}

export function auditionMessage(frame: Uint8Array) {
  if (decodeBank(frame).length !== 1)
    throw new Error("Audition requires exactly one program.");
  const packed = frame.slice(frame[3] === 2 ? 6 : 4);
  return new Uint8Array([0xf0, 1, 0x35, 3, ...packed]);
}

export function byteChanges(first: Uint8Array, second: Uint8Array) {
  if (first.length !== second.length)
    throw new Error("Different program formats.");
  return Array.from(first.keys())
    .filter((i) => first[i] !== second[i])
    .map((offset) => ({
      offset,
      before: first[offset],
      after: second[offset],
    }));
}
