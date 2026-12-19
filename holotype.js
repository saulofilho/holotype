// HOLOTYPE: card data from a number (1..9999). Pure, no DOM: runs in Node too.
// Every choice hashes n with its own salt, so changing one part never moves another.
// Phase 0 draft: the rarity ladder is final in shape; ink map and names are drafts.

import { generate, rng, hashSeed } from './vendor/agar.js';

export const MAX = 9999;
export const PAPER = '#f2ead8';
export const INKS = { blue: '#1d3b8f', red: '#e0452e', green: '#2f7a4a', gold: '#e8c547' };
export const RARITIES = [
  { id: 'gilded', label: 'GILDED', count: 100, metal: ['#7a5a12', '#e8c547', '#fff1a8'] },
  { id: 'rare', label: 'RARE', count: 700, metal: ['#5f5f72', '#c9c9d6', '#f4f4fa'] },
  { id: 'uncommon', label: 'UNCOMMON', count: 2200, metal: ['#6b3a14', '#c27a3a', '#f0b47a'] },
  { id: 'common', label: 'COMMON', count: 6999, metal: ['#4a4a4a', '#8a8a8a', '#c4c4c4'] },
];
export const SPEC_N = 57; // specimen grid, in card cells

const SALT = { form: 0x401070, rarity: 0x7a11e7, ink: 0x1c3d0f, name: 0x0a3e5, slip: 0x5e11b };
const pick = (r, list) => list[Math.floor(r() * list.length)];

// Exact ladder: one seeded shuffle of 1..9999, cut into 100 / 700 / 2200 / 6999.
let RANK = null;
function rarityOf(n) {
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

// Draft binomial from syllables; phase 2 ties genus to kind and epithet to style.
const G1 = ['Glo', 'Ver', 'Stel', 'Cor', 'Lu', 'Ama', 'Pha', 'Ser', 'Tri', 'Mon', 'Ra', 'Cel', 'Fu', 'Ori', 'Pel', 'Xan'];
const G2 = ['meru', 'mi', 'la', 'ty', 'cu', 'no', 'si', 'ra', 'dio', 'pho', 'ce', 'ga'];
const G3 = ['la', 'lus', 'ria', 'ops', 'nema', 'phora', 'ella', 'ium', 'ites', 'ana'];
const E1 = ['vit', 'punc', 'stri', 'mac', 'ful', 'ocel', 'pal', 'ro', 'gem', 'tes', 'lam', 'ner'];
const E2 = ['ta', 'tu', 'la', 'gi', 'li', 'ces', 'si', 'mi'];
const E3 = ['ta', 'tus', 'lata', 'ensis', 'osa', 'ica', 'ina', 'aria', 'alis'];
function nameOf(n) {
  const r = rng(hashSeed(n, SALT.name));
  return `${pick(r, G1)}${pick(r, G2)}${pick(r, G3)} ${pick(r, E1)}${pick(r, E2)}${pick(r, E3)}`;
}

export function card(n) {
  n = Math.max(1, Math.min(MAX, Math.floor(n) || 1));
  const seed = hashSeed(n, SALT.form);
  const rarity = rarityOf(n);
  const ir = rng(hashSeed(n, SALT.ink));
  const plates = plateInks(rarity, ir);
  const el = generate(seed, { N: SPEC_N, slip: false });

  // AGAR ink index -> card plate name (or null = paper)
  const used = AGAR_DARK_TO_LIGHT.filter((k) => el.inks.includes(k));
  const map = new Array(6).fill(null);
  used.forEach((k, i) => { map[k] = plates[i % plates.length]; });
  if (rarity.id === 'gilded') used.forEach((k, i) => { map[k] = i === 0 && used.length > 1 ? plates[0] : 'gold'; });
  const g = Array.from(el.g, (k) => (k < 0 ? null : map[k]));
  const inks = [...new Set(g)].filter(Boolean);

  // off register: rare and gilded shift one plate by 1–2 cells
  const off = {};
  if ((rarity.id === 'rare' || rarity.id === 'gilded') && inks.length > 1) {
    const sr = rng(hashSeed(n, SALT.slip)), a = sr() * Math.PI * 2, amt = 1 + Math.floor(sr() * 2);
    off[pick(sr, inks)] = [Math.round(Math.cos(a) * amt), Math.round(Math.sin(a) * amt)];
  }
  return { n, seed, rarity, name: nameOf(n), kind: el.kind, style: el.style, N: SPEC_N, g, inks, off };
}

export const pad = (n) => String(n).padStart(4, '0');
