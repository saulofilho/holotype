// HOLOTYPE: the daily pack. Pure, no DOM, no clock: pass the date in.
// The same date gives the same 4 cards on every device.
import { rng, hashSeed } from './vendor/agar.js';
import { MAX, rarityOf } from './holotype.js';

export const PACK_SIZE = 4;
export const CATCH_UP = 7; // today and the 6 days before can be opened

// "YYYY-MM-DD" for a Date, in local time
export function dayKey(d = new Date()) {
  const p = (v) => String(v).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
// the n days ending today, newest first
export function recentDays(today = new Date(), n = CATCH_UP) {
  return Array.from({ length: n }, (_, i) => dayKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() - i)));
}
const dayNumber = (key) => {
  const [y, m, d] = key.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 864e5);
};

// Four distinct numbers, drawn evenly from 1..9999, so each rarity turns up at
// its share of the collection. If all four are common, the last card is drawn
// again from uncommon or better: every pack has at least one.
export function packFor(key) {
  const r = rng(hashSeed(dayNumber(key), 0x9ac4));
  const draw = (ok) => { for (;;) { const n = 1 + Math.floor(r() * MAX); if (ok(n)) return n; } };
  const cards = [];
  while (cards.length < PACK_SIZE) cards.push(draw((n) => !cards.includes(n)));
  if (cards.every((n) => rarityOf(n).id === 'common')) {
    cards[PACK_SIZE - 1] = draw((n) => !cards.includes(n) && rarityOf(n).id !== 'common');
  }
  // best card last, so it is revealed last
  const rank = { common: 0, uncommon: 1, rare: 2, gilded: 3 };
  return cards.sort((a, b) => rank[rarityOf(a).id] - rank[rarityOf(b).id] || a - b);
}
