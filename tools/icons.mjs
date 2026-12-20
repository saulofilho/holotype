// Writes the favicons from the collection itself: the specimen of one card
// inside a blue frame on paper, like a card seen from far away.
//   node tools/icons.mjs
// Outputs: assets/icon.svg, assets/icon-32.png, assets/icon-180.png
// PNGs are encoded here with node:zlib, so there are no dependencies.
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { card, PAPER, INKS } from '../holotype.js';

const NUMBER = 4; // No. 0004, Actinylaria vittata: a banded star in red and blue
const OUT = new URL('../assets/', import.meta.url);
mkdirSync(OUT, { recursive: true });
const rgb = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));
const c = card(NUMBER);

// crop the specimen to its inked box (plus a cell), so it fills the icon
let x0 = c.N, y0 = c.N, x1 = 0, y1 = 0;
c.g.forEach((k, i) => { if (!k) return; const x = i % c.N, y = (i / c.N) | 0; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); });
const side = Math.max(x1 - x0, y1 - y0) + 3, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
const sample = (u, v) => { // u, v in 0..1 over the crop
  const x = Math.floor(cx - side / 2 + u * side), y = Math.floor(cy - side / 2 + v * side);
  return x < 0 || y < 0 || x >= c.N || y >= c.N ? null : c.g[y * c.N + x];
};

function png(w, h, d) {
  const crcT = Array.from({ length: 256 }, (_, n) => { let v = n; for (let k = 0; k < 8; k++) v = v & 1 ? 0xedb88320 ^ (v >>> 1) : v >>> 1; return v >>> 0; });
  const crc = (buf) => { let v = 0xffffffff; for (const b of buf) v = crcT[(v ^ b) & 255] ^ (v >>> 8); return (v ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]), cr = Buffer.alloc(4); cr.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, cr]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) d.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

// size px; frame px of blue; cells across the specimen area
function icon(size, frame, cells) {
  const d = Buffer.alloc(size * size * 4), paper = rgb(PAPER), blue = rgb(INKS.blue);
  const inner = size - frame * 2 - 2, cell = Math.floor(inner / cells), o = Math.floor((size - cell * cells) / 2);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const ring = Math.min(x, y, size - 1 - x, size - 1 - y);
    let col = ring < frame ? blue : paper;
    const u = (x - o) / (cell * cells), v = (y - o) / (cell * cells);
    if (ring >= frame && u >= 0 && v >= 0 && u < 1 && v < 1) {
      const k = sample(u, v);
      if (k) col = rgb(INKS[k]);
    }
    const p = (y * size + x) * 4;
    d[p] = col[0]; d[p + 1] = col[1]; d[p + 2] = col[2]; d[p + 3] = 255;
  }
  return png(size, size, d);
}

function svg() {
  const n = side, parts = [];
  for (const ink of ['green', 'red', 'blue', 'gold']) {
    let path = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (sample((x + 0.5) / n, (y + 0.5) / n) === ink) path += `M${x + 4} ${y + 4}h1v1h-1z`;
    if (path) parts.push(`<path fill="${INKS[ink]}" d="${path}"/>`);
  }
  const s = n + 8;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${s} ${s}" width="32" height="32" shape-rendering="crispEdges">` +
    `<rect width="${s}" height="${s}" fill="${INKS.blue}"/><rect x="2" y="2" width="${s - 4}" height="${s - 4}" fill="${PAPER}"/>${parts.join('')}</svg>`;
}

writeFileSync(new URL('icon-32.png', OUT), icon(32, 2, 26));
writeFileSync(new URL('icon-180.png', OUT), icon(180, 10, Math.min(side, 50)));
writeFileSync(new URL('icon.svg', OUT), svg());
console.log(`wrote assets/icon.svg, icon-32.png, icon-180.png from No. ${NUMBER} (${c.name})`);
