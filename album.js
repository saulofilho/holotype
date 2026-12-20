// HOLOTYPE: the album, kept in this browser's localStorage. Nothing leaves the device.
//   { v: 1, got: { "42": ["2026-12-20", 2] }, opened: ["2026-12-20"] }
// got[n] = [the day it first came out of a pack, how many times it came out]
import { packFor } from './pack.js';

const KEY = 'holotype.album.v1';

export function load(store = globalThis.localStorage) {
  try {
    const a = JSON.parse(store.getItem(KEY));
    if (a && a.v === 1 && a.got && Array.isArray(a.opened)) return a;
  } catch { /* a damaged album starts over rather than breaking the page */ }
  return { v: 1, got: {}, opened: [] };
}
export function save(album, store = globalThis.localStorage) {
  store.setItem(KEY, JSON.stringify(album));
}

export const has = (album, n) => Boolean(album.got[n]);
export const isOpened = (album, day) => album.opened.includes(day);

// Open one day's pack: returns its cards with a `fresh` flag (first time in the album).
// Opening a day twice changes nothing and reports nothing fresh.
export function openPack(album, day) {
  const cards = packFor(day);
  if (isOpened(album, day)) return cards.map((n) => ({ n, fresh: false, again: true }));
  const out = cards.map((n) => {
    const had = album.got[n];
    album.got[n] = had ? [had[0], had[1] + 1] : [day, 1];
    return { n, fresh: !had };
  });
  album.opened.push(day);
  album.opened.sort();
  return out;
}
