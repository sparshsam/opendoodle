import { crc32 } from './crc32';
import { deflateRaw, inflateRaw } from './png';

export interface ZipEntryInput {
  name: string;
  data: Uint8Array;
  /** Compress with deflate (default false — store). */
  compress?: boolean;
}

export class ZipError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ZipError';
  }
}

function writeU16(view: DataView, offset: number, value: number): void {
  view.setUint16(offset, value & 0xffff, true);
}

function writeU32(view: DataView, offset: number, value: number): void {
  view.setUint32(offset, value >>> 0, true);
}

function dosDateTime(date: Date): { time: number; date: number } {
  const year = Math.max(1980, date.getFullYear());
  return {
    time: (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2),
    date: ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
  };
}

/** Build a ZIP archive (store + optional deflate entries). UTF-8 filenames. */
export async function zipWrite(entries: ZipEntryInput[], opts: { date?: Date } = {}): Promise<Uint8Array> {
  const encoder = new TextEncoder();
  const stamp = dosDateTime(opts.date ?? new Date());
  const prepared: { name: Uint8Array; method: number; crc: number; comp: Uint8Array; rawSize: number }[] = [];
  for (const entry of entries) {
    const name = encoder.encode(entry.name);
    const crc = crc32(entry.data);
    let method = 0;
    let comp = entry.data;
    if (entry.compress) {
      try {
        comp = await deflateRaw(entry.data);
        method = 8;
        if (comp.length >= entry.data.length) {
          comp = entry.data;
          method = 0;
        }
      } catch {
        method = 0;
        comp = entry.data;
      }
    }
    prepared.push({ name, method, crc, comp, rawSize: entry.data.length });
  }
  let localSize = 0;
  let centralSize = 0;
  for (const p of prepared) {
    localSize += 30 + p.name.length + p.comp.length;
    centralSize += 46 + p.name.length;
  }
  const total = localSize + centralSize + 22;
  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  let pos = 0;
  const offsets: number[] = [];
  for (const p of prepared) {
    offsets.push(pos);
    writeU32(view, pos, 0x04034b50);
    writeU16(view, pos + 4, 20); // version needed
    writeU16(view, pos + 6, 0x0800); // UTF-8 flag
    writeU16(view, pos + 8, p.method);
    writeU16(view, pos + 10, stamp.time);
    writeU16(view, pos + 12, stamp.date);
    writeU32(view, pos + 14, p.crc);
    writeU32(view, pos + 18, p.comp.length);
    writeU32(view, pos + 22, p.rawSize);
    writeU16(view, pos + 26, p.name.length);
    writeU16(view, pos + 28, 0);
    out.set(p.name, pos + 30);
    out.set(p.comp, pos + 30 + p.name.length);
    pos += 30 + p.name.length + p.comp.length;
  }
  const centralStart = pos;
  for (let i = 0; i < prepared.length; i++) {
    const p = prepared[i];
    writeU32(view, pos, 0x02014b50);
    writeU16(view, pos + 4, 0x031e); // made by: unix, v3.0
    writeU16(view, pos + 6, 20);
    writeU16(view, pos + 8, 0x0800);
    writeU16(view, pos + 10, p.method);
    writeU16(view, pos + 12, stamp.time);
    writeU16(view, pos + 14, stamp.date);
    writeU32(view, pos + 16, p.crc);
    writeU32(view, pos + 20, p.comp.length);
    writeU32(view, pos + 24, p.rawSize);
    writeU16(view, pos + 28, p.name.length);
    writeU16(view, pos + 30, 0);
    writeU16(view, pos + 32, 0);
    writeU16(view, pos + 34, 0);
    writeU16(view, pos + 36, 0);
    writeU32(view, pos + 38, 0);
    writeU32(view, pos + 42, offsets[i]);
    out.set(p.name, pos + 46);
    pos += 46 + p.name.length;
  }
  writeU32(view, pos, 0x06054b50);
  writeU16(view, pos + 4, 0);
  writeU16(view, pos + 6, 0);
  writeU16(view, pos + 8, prepared.length);
  writeU16(view, pos + 10, prepared.length);
  writeU32(view, pos + 12, centralSize);
  writeU32(view, pos + 16, centralStart);
  writeU16(view, pos + 20, 0);
  return out;
}

/** Read a ZIP archive into a name → bytes map. Supports stored and deflate entries. */
export async function zipRead(bytes: Uint8Array): Promise<Map<string, Uint8Array>> {
  if (bytes.length < 22) throw new ZipError('File is too small to be a ZIP archive');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  const minPos = Math.max(0, bytes.length - 65557);
  for (let i = bytes.length - 22; i >= minPos; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new ZipError('Not a ZIP archive (missing end-of-central-directory)');
  const count = view.getUint16(eocd + 10, true);
  const cdSize = view.getUint32(eocd + 12, true);
  const cdOffset = view.getUint32(eocd + 16, true);
  if (cdOffset + cdSize > bytes.length) throw new ZipError('Corrupt ZIP central directory');
  const decoder = new TextDecoder();
  const out = new Map<string, Uint8Array>();
  let pos = cdOffset;
  for (let i = 0; i < count; i++) {
    if (pos + 46 > bytes.length || view.getUint32(pos, true) !== 0x02014b50) {
      throw new ZipError('Corrupt ZIP central directory entry');
    }
    const method = view.getUint16(pos + 10, true);
    const crc = view.getUint32(pos + 16, true);
    const compSize = view.getUint32(pos + 20, true);
    const uncompSize = view.getUint32(pos + 24, true);
    const nameLen = view.getUint16(pos + 28, true);
    const extraLen = view.getUint16(pos + 30, true);
    const commentLen = view.getUint16(pos + 32, true);
    const localOffset = view.getUint32(pos + 42, true);
    if (compSize === 0xffffffff || uncompSize === 0xffffffff || localOffset === 0xffffffff) {
      throw new ZipError('ZIP64 archives are not supported');
    }
    const name = decoder.decode(bytes.subarray(pos + 46, pos + 46 + nameLen));
    pos += 46 + nameLen + extraLen + commentLen;
    if (localOffset + 30 > bytes.length || view.getUint32(localOffset, true) !== 0x04034b50) {
      throw new ZipError(`Corrupt local header for ${name}`);
    }
    const localNameLen = view.getUint16(localOffset + 26, true);
    const localExtraLen = view.getUint16(localOffset + 28, true);
    const dataStart = localOffset + 30 + localNameLen + localExtraLen;
    if (dataStart + compSize > bytes.length) throw new ZipError(`Truncated entry ${name}`);
    const comp = bytes.subarray(dataStart, dataStart + compSize);
    let data: Uint8Array;
    if (method === 0) {
      data = new Uint8Array(comp);
    } else if (method === 8) {
      try {
        data = await inflateRaw(comp);
      } catch {
        throw new ZipError(`Could not decompress ${name}`);
      }
    } else {
      throw new ZipError(`Unsupported compression method ${method} for ${name}`);
    }
    if (data.length !== uncompSize) throw new ZipError(`Size mismatch for ${name}`);
    if (crc32(data) !== crc) throw new ZipError(`Checksum mismatch for ${name}`);
    out.set(name, data);
  }
  return out;
}
