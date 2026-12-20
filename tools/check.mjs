// Checks every card from 1 to 9999 and compares them with tools/golden.txt.
//   node tools/check.mjs           check (fails if any card changed)
//   node tools/check.mjs --update  rewrite golden.txt after a deliberate change
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { card, species, MAX, RARITIES, FLOOR, extent as extentOf } from '../holotype.js';
import { BLOCK, MAX_GENUS, MAX_EPITHET } from '../names.js';
import { packFor, dayKey, PACK_SIZE } from '../pack.js';
import { rarityOf } from '../holotype.js';
import { openPack } from '../album.js';
import { encode, decode } from '../share.js';
import { seals, newSeals } from '../seals.js';
import { rng } from '../vendor/agar.js';

const GOLDEN = new URL('./golden.txt', import.meta.url);
const update = process.argv.includes('--update');
const fails = [];
const fail = (msg) => fails.push(msg);

// FNV-1a over a card's data: everything that decides how it looks
function fnv(h, str) {
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}
const key = (c) => [c.n, c.seed, c.rarity.id, c.name, c.kind, c.style, c.span, c.inks.join('+'),
  JSON.stringify(c.off), c.g.map((k) => (k ? k[0] : '.')).join('')].join('|');

const t0 = Date.now();
const counts = {}, inkCount = {}, perCard = [];
let total = 2166136261, sparse = 0;
const names = new Map();
for (let n = 1; n <= MAX; n++) {
  const c = card(n);
  const k = key(c);
  if (key(card(n)) !== k) fail(`No. ${n}: two calls differ`);
  counts[c.rarity.id] = (counts[c.rarity.id] || 0) + 1;
  inkCount[`${c.rarity.id} ${c.inks.length}`] = (inkCount[`${c.rarity.id} ${c.inks.length}`] || 0) + 1;

  // blank: too few cells, or all of them in a small corner of the well
  const cover = c.g.filter(Boolean).length / c.g.length, extent = extentOf(c.g, c.N);
  if (cover < 0.02 || extent < 0.3) fail(`No. ${n}: nearly blank (${(cover * 100).toFixed(1)}% inked, extent ${extent.toFixed(2)})`);
  if (cover < FLOOR) sparse++;

  // names: unique, agree with the species, fit the card, not blocked
  const sp = species(n), [genus, epithet] = c.name.split(' ');
  if (sp.kind !== c.kind || sp.style !== c.style) fail(`No. ${n}: species() says ${sp.kind}/${sp.style}, AGAR drew ${c.kind}/${c.style}`);
  if (names.has(c.name)) fail(`No. ${n}: name "${c.name}" already used by No. ${names.get(c.name)}`);
  names.set(c.name, n);
  if (!genus || !epithet || genus.length > MAX_GENUS || epithet.length > MAX_EPITHET) fail(`No. ${n}: name "${c.name}" does not fit`);
  if (BLOCK.has(genus)) fail(`No. ${n}: blocked genus ${genus}`);
  if ((c.rarity.id === 'gilded') !== epithet.startsWith('aureo')) fail(`No. ${n}: "aureo-" must mark gilded cards only`);

  const want = { common: 1, uncommon: 2, rare: 2, gilded: 2 }[c.rarity.id];
  if (c.inks.length < want) fail(`No. ${n}: ${c.rarity.id} with ${c.inks.length} ink(s)`);
  if (c.rarity.id === 'gilded' && !c.inks.includes('gold')) fail(`No. ${n}: gilded without gold`);
  if (c.rarity.id !== 'gilded' && c.inks.includes('gold')) fail(`No. ${n}: gold on a ${c.rarity.id} card`);
  if ((c.rarity.id === 'rare' || c.rarity.id === 'gilded') !== Object.keys(c.off).length > 0) fail(`No. ${n}: register does not match rarity`);

  const h = fnv(2166136261, k);
  perCard.push(h.toString(16).padStart(8, '0'));
  total = fnv(total, h.toString(16));
}
for (const r of RARITIES) if (counts[r.id] !== r.count) fail(`${r.id}: ${counts[r.id]} cards, expected ${r.count}`);

// packs: ten years of days from 2026-01-01
const packRarity = {}, seen = new Set();
let packDays = 0;
for (let i = 0; i < 3653; i++) {
  const key = dayKey(new Date(2026, 0, 1 + i)), p = packFor(key);
  packDays++;
  if (p.length !== PACK_SIZE || new Set(p).size !== PACK_SIZE) fail(`pack ${key}: not ${PACK_SIZE} distinct cards`);
  if (p.some((n) => n < 1 || n > MAX)) fail(`pack ${key}: number out of range`);
  if (!p.some((n) => rarityOf(n).id !== 'common')) fail(`pack ${key}: no uncommon or better`);
  if (packFor(key).join() !== p.join()) fail(`pack ${key}: two calls differ`);
  for (const n of p) { packRarity[rarityOf(n).id] = (packRarity[rarityOf(n).id] || 0) + 1; seen.add(n); }
}
// album: opening a day twice adds nothing
{
  const a = { v: 1, got: {}, opened: [] };
  openPack(a, '2026-12-20');
  const before = JSON.stringify(a);
  if (openPack(a, '2026-12-20').some((c) => c.fresh) || JSON.stringify(a) !== before) fail('album: opening a pack twice changed the album');
}

// sharing: every album survives the trip through the URL, and stays short
const shareLen = {};
{
  const r = rng(4242);
  const cases = { empty: [], one: [1], last: [9999], full: Array.from({ length: MAX }, (_, i) => i + 1) };
  for (const size of [28, 120, 400, 2000, 5000, 9000]) {
    const set = new Set();
    while (set.size < size) set.add(1 + Math.floor(r() * MAX));
    cases[size] = [...set].sort((a, b) => a - b);
  }
  for (const [k, list] of Object.entries(cases)) {
    const s = encode(list);
    shareLen[k] = s.length;
    if (decode(s).join() !== list.join()) fail(`share: album "${k}" does not round-trip`);
    if (!/^[rb][A-Za-z0-9_-]*$/.test(s)) fail(`share: album "${k}" is not URL-safe`);
  }
  for (const bad of ['', 'x', 'rA', 'b' + 'A'.repeat(10), 'r!!']) {
    let threw = false;
    try { decode(bad); } catch { threw = true; }
    if (!threw) fail(`share: damaged string "${bad}" was accepted`);
  }
}

// seals: known albums earn exactly what they should
{
  const earned = (a) => seals(a).filter((x) => x.earned).map((x) => x.id).sort().join(' ');
  const album = (nums, opened = []) => ({ v: 1, got: Object.fromEntries(nums.map((n) => [n, ['2026-12-20', 1]])), opened });
  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  const expect = (name, a, want) => { if (earned(a) !== want) fail(`seals: ${name} earned "${earned(a)}", expected "${want}"`); };
  expect('empty album', album([]), '');
  // one plain common card (the first common number)
  const common = range(1, MAX).find((n) => rarityOf(n).id === 'common');
  expect('one common', album([common], ['2026-12-20']), 'first');
  const gilded = range(1, MAX).find((n) => rarityOf(n).id === 'gilded');
  if (!earned(album([gilded])).includes('gold')) fail('seals: a gilded card did not earn gold');
  if (!earned(album(range(31, 60))).includes('page')) fail('seals: page 2 full did not earn a full page');
  if (earned(album(range(31, 59))).includes('page')) fail('seals: 29 of 30 earned a full page');
  if (!earned(album(range(9991, 9999))).includes('page')) fail('seals: the short last page full did not earn a full page');
  const week = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20'];
  if (!earned(album([1], week)).includes('streak7')) fail('seals: 7 days in a row did not earn seven days');
  if (earned(album([1], week.filter((d) => d !== '2026-12-17'))).includes('streak7')) fail('seals: a gap still earned seven days');
  if (!earned(album([1], ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04', '2027-01-05'])).includes('streak7')) fail('seals: a streak across new year broke');
  const all = album(range(1, MAX));
  if (seals(all).some((x) => !x.earned && !x.id.startsWith('streak'))) fail('seals: a full album misses a seal');
  if (newSeals(album([]), album([common])).map((x) => x.id).join() !== 'first') fail('seals: newSeals wrong');
}

const head = `# HOLOTYPE golden hashes: one line per card (No. 1 first), then the total.\n# Regenerate only for a deliberate change: node tools/check.mjs --update\n`;
const golden = head + perCard.join('\n') + `\ntotal ${total.toString(16).padStart(8, '0')}\n`;
if (update) writeFileSync(GOLDEN, golden);
else if (!existsSync(GOLDEN)) fail('tools/golden.txt is missing: run with --update once');
else {
  const old = readFileSync(GOLDEN, 'utf8').split('\n').filter((l) => /^[0-9a-f]{8}$/.test(l));
  const changed = perCard.map((h, i) => (h !== old[i] ? i + 1 : 0)).filter(Boolean);
  if (changed.length) fail(`${changed.length} card(s) changed since golden.txt, e.g. No. ${changed.slice(0, 8).join(', ')}`);
}

console.log(`${MAX} cards in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
console.log('rarity  ', RARITIES.map((r) => `${r.id} ${counts[r.id]}`).join(' · '));
console.log('inks    ', Object.entries(inkCount).sort().map(([k, v]) => `${k}: ${v}`).join(' · '));
const genera = new Set([...names.keys()].map((k) => k.split(' ')[0]));
console.log(`names    ${names.size} unique, ${genera.size} genera`);
const pc = packDays * PACK_SIZE;
console.log(`packs    ${packDays} days · ` + RARITIES.slice().reverse().map((r) => `${r.id} ${((packRarity[r.id] || 0) / pc * 100).toFixed(1)}%`).join(' · ') + ` · ${seen.size} different cards`);
console.log('share    ' + Object.entries(shareLen).map(([k, v]) => `${k}: ${v}`).join(' · ') + ' characters');
console.log(`sparse   ${sparse} under ${FLOOR * 100}% inked (allowed: thin forms such as worms and topo lines)`);
console.log(`total    ${total.toString(16).padStart(8, '0')}${update ? '  (golden.txt written)' : ''}`);
if (fails.length) { console.error(`\nFAIL ${fails.length}\n  ` + fails.slice(0, 20).join('\n  ')); process.exit(1); }
console.log('\nOK');
