// HOLOTYPE: card renderer. A card is a 75 × 110 cell grid drawn at an integer
// scale (pixels per cell); type is drawn on top at full resolution.
import { hash2 } from './vendor/agar.js';
import { PAPER, INKS, pad } from './holotype.js';

export const CW = 75, CH = 110;
const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const bay = (x, y) => (BAY[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
const rgb = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));
const PAPER_RGB = rgb(PAPER);
const INK_RGB = Object.fromEntries(Object.entries(INKS).map(([k, v]) => [k, rgb(v)]));
const MONO = 'ui-monospace, "SF Mono", Menlo, monospace';
const SERIF = 'Georgia, "Times New Roman", serif';

// paper with a little mottling, per cell
function paperCell(x, y, s) {
  const v = (hash2(x >> 3, y >> 3, s) - 0.5) * 6 + (hash2(x, y, s + 1) - 0.5) * 5;
  return PAPER_RGB.map((c) => c + v);
}
// multiply an ink over a colour (inks print like AGAR plates)
const mul = (a, b) => a.map((c, i) => (c * b[i]) / 255);

function grid() {
  const d = new Uint8ClampedArray(CW * CH * 4);
  const set = (x, y, c) => { if (x < 0 || y < 0 || x >= CW || y >= CH) return; const p = (y * CW + x) * 4; d[p] = c[0]; d[p + 1] = c[1]; d[p + 2] = c[2]; d[p + 3] = 255; };
  const get = (x, y) => { const p = (y * CW + x) * 4; return [d[p], d[p + 1], d[p + 2]]; };
  for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) set(x, y, paperCell(x, y, 7));
  return { d, set, get };
}

// Metal frame, 4 cells wide: a dithered bevel from dark edge to bright inner lip.
// Each metal also has its own finish, so the four read apart by value and by
// texture, even as a 34-pixel thumbnail in the album:
//   pewter  matte and dark, no shine
//   copper  warm, brushed along the rows
//   silver  bright and cool, with diagonal glints
//   gold    bright, sparkling, a second gold hairline and corner rosettes
function frame(G, rarity, n) {
  const [dk, md, lt] = rarity.metal.map(rgb), id = rarity.id;
  const LIGHT = { common: -0.12, uncommon: 0, rare: 0.12, gilded: 0.1 }[id];
  for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
    const ring = Math.min(x, y, CW - 1 - x, CH - 1 - y);
    if (ring > 3) continue;
    // light from the upper left: top/left sides brighter
    const side = (x < y ? 0.15 : 0) + (x + y < (CW - 1 - x) + (CH - 1 - y) ? 0.12 : -0.12);
    let t = [0.05, 0.55, 0.75, 0.3][ring] + side + LIGHT;
    if (id === 'uncommon') t += (hash2(0, y, n + 5) - 0.5) * 0.35;        // brushed rows
    if (id === 'rare' && ring > 0 && (x + y) % 19 < 2) t += 0.6;          // glints
    const d = (bay(x, y) - 0.5) * 0.5;
    let c = t + d < 0.35 ? dk : t + d < 0.8 ? md : lt;
    if (id === 'gilded' && ring > 0 && hash2(x, y, n) > 0.9) c = [255, 250, 220];
    G.set(x, y, c);
  }
  // inner hairline (gold gets a second one, in leaf)
  const line = (k, col) => {
    for (let x = k; x < CW - k; x++) { G.set(x, k, col); G.set(x, CH - 1 - k, col); }
    for (let y = k; y < CH - k; y++) { G.set(k, y, col); G.set(CW - 1 - k, y, col); }
  };
  line(5, dk);
  if (id === 'gilded') line(6, md);
  // corner marks at the inner corners: none, a square, two rivets, a rosette
  const corners = [[7, 7, 1, 1], [CW - 8, 7, -1, 1], [7, CH - 8, 1, -1], [CW - 8, CH - 8, -1, -1]];
  for (const [cx, cy, sx, sy] of corners) {
    if (id === 'uncommon') for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) G.set(cx + sx * i, cy + sy * j, md);
    if (id === 'rare') { G.set(cx, cy, lt); G.set(cx + sx * 2, cy, md); G.set(cx, cy + sy * 2, md); }
    if (id === 'gilded') {
      G.set(cx + sx, cy + sy, lt);
      for (const [i, j] of [[1, 0], [0, 1], [2, 1], [1, 2]]) G.set(cx + sx * i, cy + sy * j, md);
      G.set(cx + sx * 1, cy + sy * 1, [255, 250, 220]);
    }
  }
}

const SX = 9, SY = 15; // specimen well position, cells

export function drawFront(ctx, c, s = 4) {
  const G = grid(), metal = c.rarity.metal;
  frame(G, c.rarity, c.n);
  // specimen well: a faint ruled box
  const well = rgb('#d9cfb8');
  for (let i = -1; i <= c.N; i++) { G.set(SX + i, SY - 1, well); G.set(SX + i, SY + c.N, well); G.set(SX - 1, SY + i, well); G.set(SX + c.N, SY + i, well); }
  // plates, in print order; gold first so dark ink prints over the leaf
  const order = ['gold', 'green', 'red', 'blue'].filter((k) => c.inks.includes(k));
  for (const ink of order) {
    const [dx, dy] = c.off[ink] || [0, 0];
    for (let y = 0; y < c.N; y++) for (let x = 0; x < c.N; x++) {
      if (c.g[y * c.N + x] !== ink) continue;
      const tx = SX + x + dx, ty = SY + y + dy;
      if (tx < SX - 1 || ty < SY - 1 || tx > SX + c.N || ty > SY + c.N) continue;
      let col = INK_RGB[ink];
      if (ink === 'gold') { // leaf: a fine stochastic sheen
        const h = hash2(tx, ty, c.n + 3);
        col = h > 0.85 ? [255, 244, 190] : h < 0.15 ? [176, 136, 40] : col;
        G.set(tx, ty, col);
      } else G.set(tx, ty, mul(G.get(tx, ty), col));
    }
  }
  // plate key: one swatch per ink, bottom right
  c.inks.forEach((ink, i) => {
    for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) G.set(CW - 12 - i * 5 + x, CH - 13 + y, INK_RGB[ink]);
  });
  blit(ctx, G, s);

  // type
  const ink = '#2a2118', u = s; // one cell in px
  ctx.fillStyle = ink;
  ctx.textBaseline = 'alphabetic';
  ctx.font = `${6 * u}px ${MONO}`;
  ctx.fillText(`No. ${pad(c.n)}`, 9 * u, 12.5 * u);
  ctx.font = `${3.4 * u}px ${MONO}`;
  ctx.textAlign = 'right';
  ctx.fillStyle = metal[0];
  ctx.fillText(c.rarity.label, (CW - 9) * u, 11.6 * u);
  ctx.textAlign = 'center';
  ctx.fillStyle = ink;
  ctx.font = `italic ${5.6 * u}px ${SERIF}`;
  const [genus, epithet] = c.name.split(' ');
  ctx.fillText(genus, (CW / 2) * u, 82 * u);
  ctx.fillText(epithet, (CW / 2) * u, 88.5 * u);
  ctx.fillStyle = '#8a7a62';
  ctx.font = `${3 * u}px ${MONO}`;
  ctx.fillText(`${c.kind} · ${c.style}`.toUpperCase(), (CW / 2) * u, 94 * u);
  ctx.textAlign = 'left';
  ctx.fillText('HOLOTYPE', 9 * u, (CH - 10.4) * u);
  ctx.textAlign = 'left';
}

// the back is the same for every card: a herbarium sheet in blue
export function drawBack(ctx, s = 4) {
  const G = grid(), blue = INK_RGB.blue;
  const ink = (x, y) => G.set(x, y, mul(G.get(x, y), blue));
  for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
    const ring = Math.min(x, y, CW - 1 - x, CH - 1 - y);
    if (ring < 3 || ring === 4) ink(x, y);
    else if (ring > 5 && (x + y) % 4 === 0) ink(x, y); // diagonal hatch
  }
  // label: paper box with ruled lines
  const lx = 12, ly = 64, lw = CW - 24, lh = 30;
  for (let y = ly; y < ly + lh; y++) for (let x = lx; x < lx + lw; x++) {
    const edge = x === lx || y === ly || x === lx + lw - 1 || y === ly + lh - 1;
    G.set(x, y, paperCell(x, y, 9));
    if (edge || ((y - ly) % 6 === 0 && y > ly + 8)) ink(x, y);
  }
  // stamp: dotted ring
  const cx = CW / 2 - 0.5, cy = 34;
  for (let y = 18; y < 52; y++) for (let x = 18; x < CW - 18; x++) {
    const r = Math.hypot(x - cx, y - cy);
    if (r < 15.5) G.set(x, y, paperCell(x, y, 11));
    if ((r > 13.5 && r < 15.5) || (r > 10.5 && r < 11.5 && (x + y) % 2 === 0)) ink(x, y);
  }
  blit(ctx, G, s);
  const u = s;
  ctx.fillStyle = INKS.blue;
  ctx.textAlign = 'center';
  ctx.font = `${3.6 * u}px ${MONO}`;
  ctx.fillText('HOLOTYPE', cx * u, 32.5 * u);
  ctx.font = `${2.6 * u}px ${MONO}`;
  ctx.fillText('1 · 9999', cx * u, 37.5 * u);
  ctx.textAlign = 'left';
  ctx.font = `${2.8 * u}px ${MONO}`;
  ['SPECIMEN No.', 'GENUS', 'COLL.'].forEach((t, i) => ctx.fillText(t, (lx + 2) * u, (ly + 11 + i * 6) * u));
  ctx.font = `italic ${3.2 * u}px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.fillText('Herbarium of numbers', cx * u, (ly + 6) * u);
}

function blit(ctx, G, s) {
  const cv = new OffscreenCanvas(CW, CH);
  cv.getContext('2d').putImageData(new ImageData(G.d, CW, CH), 0, 0);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(cv, 0, 0, CW * s, CH * s);
  ctx.restore();
}
