// HOLOTYPE: seals, small marks of a growing album. Pure, no DOM.
// Worked out from the album alone (which numbers, and which days were opened):
// nothing extra is stored, so a seal can't drift from the album it describes.
import { rarityOf, species, MAX } from './holotype.js';
import { KIND_IDS, STYLE_IDS } from './vendor/agar.js';
const PER_PAGE = 30;

// longest run of consecutive pack days in a sorted list of "YYYY-MM-DD"
function longestRun(days) {
  const num = days.map((d) => { const [y, m, dd] = d.split('-').map(Number); return Date.UTC(y, m - 1, dd) / 864e5; }).sort((a, b) => a - b);
  let best = 0, run = 0;
  num.forEach((v, i) => { run = i && v === num[i - 1] + 1 ? run + 1 : 1; best = Math.max(best, run); });
  return best;
}

// Each seal: id, mark (2–3 letters on the seal), title, how to earn it,
// ink (blue, red, green or gold) and progress [have, need].
export const SEALS = [
  { id: 'first', mark: 'I', title: 'First specimen', how: 'Open a pack.', ink: 'blue', need: 1, count: (s) => s.size },
  { id: 'week', mark: 'XXVIII', title: 'A week of packs', how: 'Hold 28 different cards.', ink: 'blue', need: 28, count: (s) => s.size },
  { id: 'hundred', mark: 'C', title: 'Centuria', how: 'Hold 100 different cards.', ink: 'blue', need: 100, count: (s) => s.size },
  { id: 'thousand', mark: 'M', title: 'Millenaria', how: 'Hold 1,000 different cards.', ink: 'blue', need: 1000, count: (s) => s.size },
  { id: 'copper', mark: 'Cu', title: 'Copper', how: 'Find an uncommon card.', ink: 'red', need: 1, count: (s, r) => r.uncommon },
  { id: 'silver', mark: 'Ag', title: 'Silver', how: 'Find a rare card.', ink: 'red', need: 1, count: (s, r) => r.rare },
  { id: 'gold', mark: 'Au', title: 'Gold leaf', how: 'Find a gilded card.', ink: 'gold', need: 1, count: (s, r) => r.gilded },
  { id: 'page', mark: 'XXX', title: 'A full page', how: 'Fill all 30 slots of one album page.', ink: 'green', need: PER_PAGE, count: (s) => {
    const pages = new Map();
    for (const n of s) { const p = Math.ceil(n / PER_PAGE); pages.set(p, (pages.get(p) || 0) + 1); }
    // the last page holds only 9 numbers (9,991–9,999), so it fills at 9
    let best = 0;
    for (const [p, c] of pages) best = Math.max(best, Math.ceil(MAX / PER_PAGE) === p ? Math.round(c * PER_PAGE / (MAX % PER_PAGE)) : c);
    return best;
  } },
  { id: 'kinds', mark: 'XI', title: 'Every form', how: `Hold one card of each of the ${KIND_IDS.length} kinds.`, ink: 'green', need: KIND_IDS.length, count: (s, r, k) => k.kinds.size },
  { id: 'styles', mark: 'X', title: 'Every hand', how: `Hold one card of each of the ${STYLE_IDS.length} styles.`, ink: 'green', need: STYLE_IDS.length, count: (s, r, k) => k.styles.size },
  { id: 'streak7', mark: 'VII', title: 'Seven days', how: 'Open the packs of 7 days in a row (missed days caught up count).', ink: 'gold', need: 7, count: (s, r, k, a) => longestRun(a.opened) },
  { id: 'streak30', mark: 'XXX', title: 'A month of days', how: 'Open the packs of 30 days in a row.', ink: 'gold', need: 30, count: (s, r, k, a) => longestRun(a.opened) },
];

// album: { got, opened } as album.js keeps it. Returns every seal with
// `have` (progress, capped at need) and `earned`.
export function seals(album) {
  const s = new Set(Object.keys(album.got).map(Number));
  const r = { common: 0, uncommon: 0, rare: 0, gilded: 0 };
  const k = { kinds: new Set(), styles: new Set() };
  for (const n of s) {
    r[rarityOf(n).id]++;
    const sp = species(n);
    k.kinds.add(sp.kind); k.styles.add(sp.style);
  }
  return SEALS.map((x) => {
    const have = Math.min(x.need, x.count(s, r, k, album));
    return { id: x.id, mark: x.mark, title: x.title, how: x.how, ink: x.ink, need: x.need, have, earned: have >= x.need };
  });
}

// ids earned in `after` but not in `before`
export function newSeals(before, after) {
  const had = new Set(seals(before).filter((x) => x.earned).map((x) => x.id));
  return seals(after).filter((x) => x.earned && !had.has(x.id));
}
