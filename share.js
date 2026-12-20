// HOLOTYPE: an album as a short string for the URL hash. Pure, no DOM.
// Only which numbers are in it travels: no dates, no counts.
//
// Two encodings; the shorter one is used, marked by its first character:
//   "r" runs: the lengths of alternating runs (absent, present, absent…)
//          over 1..9999, as base-128 varints. A few cards or a nearly full
//          album take a few bytes each.
//   "b" bits: the raw 9,999-bit set, 1,250 bytes. The ceiling for any album.
// The bytes are then base64url (no padding).
import { MAX } from './holotype.js';

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function toB64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i], b = bytes[i + 1] ?? 0, c = bytes[i + 2] ?? 0, n = (a << 16) | (b << 8) | c;
    s += B64[n >> 18 & 63] + B64[n >> 12 & 63];
    if (i + 1 < bytes.length) s += B64[n >> 6 & 63];
    if (i + 2 < bytes.length) s += B64[n & 63];
  }
  return s;
}
function fromB64(s) {
  const out = [];
  for (let i = 0; i < s.length; i += 4) {
    const v = [0, 1, 2, 3].map((k) => (i + k < s.length ? B64.indexOf(s[i + k]) : 0));
    if (v.some((x) => x < 0)) throw new Error('bad character');
    const n = (v[0] << 18) | (v[1] << 12) | (v[2] << 6) | v[3], left = s.length - i;
    out.push(n >> 16 & 255);
    if (left > 2) out.push(n >> 8 & 255);
    if (left > 3) out.push(n & 255);
  }
  return out;
}

// numbers: any iterable of 1..9999. Returns the string for "#a=…".
export function encode(numbers) {
  const has = new Uint8Array(MAX + 1);
  for (const n of numbers) if (n >= 1 && n <= MAX) has[n] = 1;
  // runs
  const runs = [], bytes = [];
  let cur = 0, len = 0;
  for (let n = 1; n <= MAX; n++) {
    if (has[n] === cur) len++;
    else { runs.push(len); cur = has[n]; len = 1; }
  }
  runs.push(len);
  for (let v of runs) { while (v >= 128) { bytes.push((v & 127) | 128); v >>= 7; } bytes.push(v); }
  // bits
  const bits = new Array(Math.ceil(MAX / 8)).fill(0);
  for (let n = 1; n <= MAX; n++) if (has[n]) bits[(n - 1) >> 3] |= 1 << ((n - 1) & 7);
  return bytes.length <= bits.length ? 'r' + toB64(bytes) : 'b' + toB64(bits);
}

// Returns a sorted array of numbers, or throws on a damaged string.
export function decode(s) {
  const kind = s[0], bytes = fromB64(s.slice(1)), out = [];
  if (kind === 'b') {
    if (bytes.length !== Math.ceil(MAX / 8)) throw new Error('wrong length');
    for (let n = 1; n <= MAX; n++) if (bytes[(n - 1) >> 3] & (1 << ((n - 1) & 7))) out.push(n);
    return out;
  }
  if (kind !== 'r') throw new Error('unknown encoding');
  let n = 1, present = false;
  for (let i = 0; i < bytes.length;) {
    let v = 0, shift = 0, b;
    do { if (i >= bytes.length) throw new Error('cut short'); b = bytes[i++]; v |= (b & 127) << shift; shift += 7; } while (b & 128);
    if (present) for (let k = 0; k < v; k++) out.push(n + k);
    n += v;
    present = !present;
  }
  if (n !== MAX + 1) throw new Error('runs do not cover 1..9999');
  return out;
}
