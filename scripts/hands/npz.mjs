/** numpy가 저장한 .npz(압축하지 않은 zip 안의 .npy, 실수 배열)를 읽는다. */
import { readFile } from 'node:fs/promises';

function parseNpy(bytes, name) {
  if (bytes.toString('latin1', 1, 6) !== 'NUMPY') throw new Error(`${name}: npy 형식이 아닙니다`);
  const headerLength = bytes[6] === 1 ? bytes.readUInt16LE(8) : bytes.readUInt32LE(8);
  const start = (bytes[6] === 1 ? 10 : 12) + headerLength;
  const header = bytes.toString('latin1', 10, start);
  if (!header.includes("'descr': '<f8'")) throw new Error(`${name}: 실수(float64) 배열만 읽습니다`);
  const count = (bytes.length - start) / 8;
  return Array.from({ length: count }, (_, index) => bytes.readDoubleLE(start + index * 8));
}

/** { 이름: 숫자 배열 } */
export async function readNpz(path) {
  const zip = await readFile(path);
  const end = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (end < 0) throw new Error(`${path}: zip 파일이 아닙니다`);
  const entries = {};
  let cursor = zip.readUInt32LE(end + 16);
  for (let remaining = zip.readUInt16LE(end + 10); remaining > 0; remaining -= 1) {
    const method = zip.readUInt16LE(cursor + 10);
    const size = zip.readUInt32LE(cursor + 24);
    const [nameLength, extraLength, commentLength] = [28, 30, 32].map((offset) => zip.readUInt16LE(cursor + offset));
    const local = zip.readUInt32LE(cursor + 42);
    const name = zip.toString('utf8', cursor + 46, cursor + 46 + nameLength).replace(/\.npy$/, '');
    if (method !== 0) throw new Error(`${path}: 압축된 항목은 읽지 못합니다 (${name})`);
    const data = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
    entries[name] = parseNpy(zip.subarray(data, data + size), name);
    cursor += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
}
