// HOLOTYPE: card data from a number (1..9999). Pure, no DOM: runs in Node too.
// Every choice hashes n with its own salt, so changing one part never moves another.
// Phase 0 draft: the rarity ladder is final in shape; ink map and names are drafts.

import { generate, rng, hashSeed, hash2, KINDS, KIND_IDS } from './vendor/agar.js';
import { makeName } from './names.js';

export const MAX = 9999;
export const PAPER = '#f2ead8';
export const INKS = { blue: '#1d3b8f', red: '#e0452e', green: '#2f7a4a', gold: '#e8c547' };
export const RARITIES = [
  { id: 'gilded', label: 'GILDED', count: 100, metal: ['#6e4c0a', '#e0b83a', '#fff3b0'] },
  { id: 'rare', label: 'RARE', count: 700, metal: ['#4a5068', '#c9cede', '#ffffff'] },
  { id: 'uncommon', label: 'UNCOMMON', count: 2200, metal: ['#5a2c10', '#b8682c', '#f0a868'] },
  { id: 'common', label: 'COMMON', count: 6999, metal: ['#3e3c3a', '#6e6a65', '#98938b'] },
];
export const SPEC_N = 57; // specimen grid, in card cells

const SALT = { form: 0x401070, rarity: 0x7a11e7, ink: 0x1c3d0f, name: 0x0a3e5, slip: 0x5e11b };
const pick = (r, list) => list[Math.floor(r() * list.length)];

// Exact ladder: one seeded shuffle of 1..9999, cut into 100 / 700 / 2200 / 6999.
let RANK = null;
export function rarityOf(n) {
  if (!RANK) {
    const order = Array.from({ length: MAX }, (_, i) => i + 1), r = rng(SALT.rarity);
    for (let i = MAX - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    RANK = new Uint16Array(MAX + 1);
    order.forEach((num, i) => { RANK[num] = i; });
  }
  let at = RANK[n];
  for (const ra of RARITIES) { if (at < ra.count) return ra; at -= ra.count; }
}

// AGAR inks from dark to light: black, blue, green, red, yellow (white = paper).
const AGAR_DARK_TO_LIGHT = [0, 2, 3, 4, 1];

function plateInks(rarity, r) {
  const trio = ['blue', 'red', 'green'];
  for (let i = 2; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [trio[i], trio[j]] = [trio[j], trio[i]]; }
  if (rarity.id === 'common') return [trio[0], null];          // ink, paper, ink…
  if (rarity.id === 'uncommon') return [trio[0], trio[1]];     // A, B, A…
  if (rarity.id === 'rare') return [trio[0], trio[1], trio[2]];
  return [pick(r, ['blue', 'green']), 'gold'];                 // gilded
}

// Kind and style are AGAR's first two draws from the seed, made before any shape
// is drawn, so every name can be settled in one cheap pass (tools/check.mjs
// confirms they match generate()).
export function species(n) {
  const r = rng(hashSeed(n, SALT.form));
  const kind = KIND_IDS[Math.floor(r() * KIND_IDS.length)];
  const styles = KINDS[kind].styles;
  return { kind, style: styles[Math.floor(r() * styles.length)] };
}

// Names: drawn in number order; a name already taken (or blocked) is drawn again,
// so all 9,999 are unique and No. 1 always keeps the first claim.
let NAMES = null;
function nameOf(n) {
  if (!NAMES) {
    NAMES = new Array(MAX + 1);
    const taken = new Set();
    for (let i = 1; i <= MAX; i++) {
      const { kind, style } = species(i), gilded = rarityOf(i).id === 'gilded';
      for (let a = 0; ; a++) {
        const name = makeName(rng(hashSeed(hashSeed(i, SALT.name), a)), kind, style, gilded);
        if (name && !taken.has(name)) { taken.add(name); NAMES[i] = name; break; }
      }
    }
  }
  return NAMES[n];
}

// Cells counted as "inked" in the well; a card under FLOOR reads as blank.
export const FLOOR = 0.04;
const SPANS = [1.04, 0.84, 0.68, 0.56]; // zoom in on specimens that are small by nature
const coverage = (g) => { let c = 0; for (const k of g) if (k) c++; return c / g.length; };
// any ink in the outer cell of the well: zoomed too far, the form is cut
function touchesEdge(g, N) {
  for (let i = 0; i < N; i++) if (g[i] || g[(N - 1) * N + i] || g[i * N] || g[i * N + N - 1]) return true;
  return false;
}
// the larger side of the inked bounding box, as a share of the well
export function extent(g, N) {
  let x0 = N, x1 = -1, y0 = N, y1 = -1;
  for (let i = 0; i < g.length; i++) if (g[i]) {
    const x = i % N, y = (i / N) | 0;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return x1 < 0 ? 0 : Math.max(x1 - x0, y1 - y0) / N;
}

// map AGAR ink indices to card plates. used: AGAR inks dark → light.
// alternate=true lets paper take every other rank (the one-ink look).
function mapInks(el, used, plates, rarity, alternate) {
  const map = new Array(6).fill(null);
  const list = alternate ? plates : plates.filter(Boolean);
  used.forEach((k, i) => { map[k] = list[i % list.length]; });
  if (rarity.id === 'gilded') used.forEach((k, i) => { map[k] = i === 0 && used.length > 1 ? plates[0] : 'gold'; });
  return Array.from(el.g, (k) => (k < 0 ? null : map[k]));
}

// inside distance (chamfer 3-4, in cells) of the inked mask
function insideDist(g, N) {
  const d = new Float32Array(N * N), BIG = 1e6;
  for (let i = 0; i < N * N; i++) d[i] = g[i] ? BIG : 0;
  const at = (x, y) => (x < 0 || y < 0 || x >= N || y >= N ? 0 : d[y * N + x]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x; if (!d[i]) continue;
    d[i] = Math.min(d[i], at(x - 1, y) + 3, at(x, y - 1) + 3, at(x - 1, y - 1) + 4, at(x + 1, y - 1) + 4);
  }
  for (let y = N - 1; y >= 0; y--) for (let x = N - 1; x >= 0; x--) {
    const i = y * N + x; if (!d[i]) continue;
    d[i] = Math.min(d[i], at(x + 1, y) + 3, at(x, y + 1) + 3, at(x + 1, y + 1) + 4, at(x - 1, y + 1) + 4);
  }
  return d.map((v) => v / 3);
}

// A card that wants several plates but got one: split that plate into bands
// by depth (rim, then inwards), with a Bayer edge so the bands interlock.
const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
function splitBands(g, N, plates, rarity) {
  const d = insideDist(g, N);
  // gilded: dark rim, gold leaf inside; others: rank bands through the plates
  const order = rarity.id === 'gilded' ? [plates[0], 'gold'] : plates.filter(Boolean);
  const deep = Math.max(...d), bay = (i) => BAY[((i / N | 0) & 3) * 4 + (i % N & 3)] / 16;
  // stochastic, not Bayer: dotted line styles sit on a 2-cell lattice that Bayer would alias
  const mix = () => g.map((k, i) => (k ? order[Math.floor(hash2(i % N, i / N | 0, 77) * order.length)] : k));
  // thin forms (one or two cells across) can't hold bands: mix the plates by dither
  if (deep < 2.5) return mix();
  const bw = Math.max(1.2, Math.min(3, deep / (order.length + 0.5)));
  const out = g.map((k, i) => {
    if (!k) return k;
    const t = (d[i] - 1) / bw + (bay(i) - 0.5) * 0.6;
    return order[Math.min(order.length - 1, Math.max(0, Math.floor(t)))];
  });
  // bands that left a plate nearly empty (a few deep cells only): mix instead
  const tally = order.map((p) => out.filter((k) => k === p).length);
  return Math.min(...tally) < 12 ? mix() : out;
}

export function card(n) {
  n = Math.max(1, Math.min(MAX, Math.floor(n) || 1));
  const seed = hashSeed(n, SALT.form);
  const rarity = rarityOf(n);
  const ir = rng(hashSeed(n, SALT.ink));
  const plates = plateInks(rarity, ir);
  const want = new Set(plates.filter(Boolean)).size;

  // zoom in until the specimen, all dark inks inked, fills enough of the well
  // but never so far that the form runs off the edge of the well
  let el, used, g, span;
  for (const s of SPANS) {
    const e = generate(seed, { N: SPEC_N, slip: false, span: s });
    const u = AGAR_DARK_TO_LIGHT.filter((k) => e.inks.includes(k));
    const m = mapInks(e, u, plates, rarity, false);
    if (el && touchesEdge(m, SPEC_N)) break;
    [el, used, g, span] = [e, u, m, s];
    if (coverage(g) >= FLOOR * 1.6 && extent(g, SPEC_N) >= 0.45) break;
  }
  // the one-ink look (paper every other band) only when it keeps the form
  if (rarity.id === 'common') {
    const alt = mapInks(el, used, plates, rarity, true);
    if (coverage(alt) >= Math.max(FLOOR * 1.6, coverage(g) * 0.45)) g = alt;
  }
  let inks = [...new Set(g)].filter(Boolean);
  if (inks.length < Math.min(want, 2) || (rarity.id === 'gilded' && inks.length < 2)) {
    g = splitBands(g, SPEC_N, plates, rarity);
    inks = [...new Set(g)].filter(Boolean);
  }

  // off register: rare and gilded shift one plate by 1–2 cells
  const off = {};
  if ((rarity.id === 'rare' || rarity.id === 'gilded') && inks.length > 1) {
    const sr = rng(hashSeed(n, SALT.slip)), a = sr() * Math.PI * 2, amt = 1 + Math.floor(sr() * 2);
    off[pick(sr, inks)] = [Math.round(Math.cos(a) * amt), Math.round(Math.sin(a) * amt)];
  }
  return { n, seed, rarity, name: nameOf(n), kind: el.kind, style: el.style, span, N: SPEC_N, g, inks, off };
}

export const pad = (n) => String(n).padStart(4, '0');
