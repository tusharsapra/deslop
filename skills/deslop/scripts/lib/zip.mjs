// Minimal ZIP reader and writer, so .docx files can be edited with Node alone.
// Entries that are not changed are copied byte for byte.
import zlib from 'node:zlib';

const MAX_ENTRY = 200 * 1024 * 1024; // refuse absurdly large parts (zip bombs)
// Node before 20.15 and 22.2 has no zlib.crc32
const TABLE = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
export const crc32slow = (d) => { let c = 0xffffffff; for (let i = 0; i < d.length; i++) c = TABLE[(c ^ d[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const crc32 = zlib.crc32 ?? crc32slow;

export function readZip(buf) {
  let e = buf.length - 22;
  while (e >= 0 && buf.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0) throw new Error('Not a ZIP-based file (it may be password protected, or an old .doc saved as .docx).');
  const total = buf.readUInt16LE(e + 10);
  let p = buf.readUInt32LE(e + 16);
  const entries = [];
  for (let i = 0; i < total; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('Damaged ZIP directory.');
    const flags = buf.readUInt16LE(p + 8), method = buf.readUInt16LE(p + 10);
    const time = buf.readUInt32LE(p + 12), crc = buf.readUInt32LE(p + 16);
    const csize = buf.readUInt32LE(p + 20), size = buf.readUInt32LE(p + 24);
    const nl = buf.readUInt16LE(p + 28), xl = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32);
    const lo = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nl);
    const start = lo + 30 + buf.readUInt16LE(lo + 26) + buf.readUInt16LE(lo + 28);
    if (flags & 1) throw new Error('The file is password protected.');
    if (!name.endsWith('/')) entries.push({ name, method, time, crc, size, raw: buf.subarray(start, start + csize) });
    p += 46 + nl + xl + cl;
  }
  return entries;
}

export function entryData(entry) {
  if (entry.size > MAX_ENTRY) throw new Error(`${entry.name} is too large to open safely.`);
  if (entry.method === 0) return Buffer.from(entry.raw);
  if (entry.method === 8) return zlib.inflateRawSync(entry.raw, { maxOutputLength: MAX_ENTRY });
  throw new Error(`${entry.name} uses an unsupported compression method.`);
}

export function setEntry(entry, data) {
  const d = Buffer.isBuffer(data) ? data : Buffer.from(data, 'utf8');
  entry.size = d.length; entry.crc = crc32(d) >>> 0; entry.method = 8; entry.raw = zlib.deflateRawSync(d);
}

export function writeZip(entries) {
  const local = [], central = [];
  let off = 0;
  for (const e of entries) {
    const name = Buffer.from(e.name, 'utf8');
    const h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x0800, 6); h.writeUInt16LE(e.method, 8);
    h.writeUInt32LE(e.time >>> 0, 10); h.writeUInt32LE(e.crc >>> 0, 14); h.writeUInt32LE(e.raw.length, 18); h.writeUInt32LE(e.size, 22); h.writeUInt16LE(name.length, 26);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x0800, 8); c.writeUInt16LE(e.method, 10);
    c.writeUInt32LE(e.time >>> 0, 12); c.writeUInt32LE(e.crc >>> 0, 16); c.writeUInt32LE(e.raw.length, 20); c.writeUInt32LE(e.size, 24); c.writeUInt16LE(name.length, 28); c.writeUInt32LE(off, 42);
    local.push(h, name, e.raw); central.push(c, name);
    off += 30 + name.length + e.raw.length;
  }
  const cd = Buffer.concat(central), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16);
  return Buffer.concat([...local, cd, end]);
}
