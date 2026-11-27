// The public factory downloads contain ordinary, single-disk ZIP archives.
export async function bankFiles(bytes) {
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) return [bytes];
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u16 = (i) => view.getUint16(i, true),
    u32 = (i) => view.getUint32(i, true);
  let footer = bytes.length - 22;
  while (
    footer >= Math.max(0, bytes.length - 65557) &&
    u32(footer) !== 0x06054b50
  )
    footer--;
  if (
    footer < 0 ||
    u32(footer) !== 0x06054b50 ||
    u16(footer + 4) ||
    u16(footer + 6)
  )
    throw new Error("Unsupported ZIP archive.");
  let cursor = u32(footer + 16),
    total = 0;
  const result = [];
  for (let n = 0; n < u16(footer + 10); n++) {
    if (u32(cursor) !== 0x02014b50) throw new Error("Invalid ZIP directory.");
    const nameLength = u16(cursor + 28),
      name = new TextDecoder().decode(
        bytes.slice(cursor + 46, cursor + 46 + nameLength),
      );
    const length = u32(cursor + 20),
      size = u32(cursor + 24),
      offset = u32(cursor + 42),
      method = u16(cursor + 10);
    cursor += 46 + nameLength + u16(cursor + 30) + u16(cursor + 32);
    if (
      !name.toLowerCase().endsWith(".syx") ||
      name.includes("__MACOSX/") ||
      name.split("/").pop().startsWith(".")
    )
      continue;
    total += size;
    if (total > 16 * 1024 * 1024 || u32(offset) !== 0x04034b50)
      throw new Error("Invalid or oversized bank archive.");
    const start = offset + 30 + u16(offset + 26) + u16(offset + 28);
    if (start + length > bytes.length)
      throw new Error("Truncated bank archive.");
    let payload = bytes.slice(start, start + length);
    if (method === 8) {
      const reader = new Blob([payload])
        .stream()
        .pipeThrough(new DecompressionStream("deflate-raw"))
        .getReader();
      const out = new Uint8Array(size);
      let used = 0;
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        if (used + value.length > size) {
          await reader.cancel();
          throw new Error("Invalid ZIP entry length.");
        }
        out.set(value, used);
        used += value.length;
      }
      if (used !== size) throw new Error("Incomplete ZIP entry.");
      payload = out;
    } else if (method !== 0 || size !== length)
      throw new Error("Unsupported ZIP compression.");
    result.push(payload);
  }
  if (!result.length) throw new Error("No .syx files found in this archive.");
  return result;
}
