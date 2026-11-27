// Store WAV and JSON entries unchanged in a standard ZIP for a portable capture session.
const crcTable = Uint32Array.from({ length: 256 }, (_, n) => {
  let value = n;
  for (let j = 0; j < 8; j++)
    value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  return value >>> 0;
});
function crc32(data) {
  let crc = 0xffffffff;
  for (const b of data) crc = (crc >>> 8) ^ crcTable[(crc ^ b) & 255];
  return (crc ^ 0xffffffff) >>> 0;
}
function header(size, signature) {
  const bytes = new Uint8Array(size),
    view = new DataView(bytes.buffer);
  view.setUint32(0, signature, true);
  return {
    bytes,
    u16: (at, n) => view.setUint16(at, n, true),
    u32: (at, n) => view.setUint32(at, n, true),
  };
}
export async function zipFiles(files) {
  const blocks = [],
    directory = [];
  let length = 0,
    dirSize = 0;
  for (const file of files) {
    const name = new TextEncoder().encode(file.name);
    const data = new Uint8Array(await file.blob.arrayBuffer());
    const crc = crc32(data),
      local = header(30, 0x04034b50),
      entry = header(46, 0x02014b50);
    local.u16(4, 20);
    local.u16(6, 0x800);
    local.u32(14, crc);
    local.u32(18, data.length);
    local.u32(22, data.length);
    local.u16(26, name.length);
    entry.u16(4, 20);
    entry.u16(6, 20);
    entry.u16(8, 0x800);
    entry.u32(16, crc);
    entry.u32(20, data.length);
    entry.u32(24, data.length);
    entry.u16(28, name.length);
    entry.u32(42, length);
    blocks.push(local.bytes, name, data);
    directory.push(entry.bytes, name);
    length += 30 + name.length + data.length;
    dirSize += 46 + name.length;
    if (length + dirSize > 0xffffffff)
      throw new Error("Export a smaller recording session.");
  }
  const end = header(22, 0x06054b50);
  end.u16(8, files.length);
  end.u16(10, files.length);
  end.u32(12, dirSize);
  end.u32(16, length);
  return new Blob([...blocks, ...directory, end.bytes], {
    type: "application/zip",
  });
}
