// HOLOTYPE: small DOM helpers shared by the pages.
import { card, MAX } from './holotype.js';
import { drawFront, drawBack, CW, CH } from './render.js';

export const dpr = () => Math.max(1, Math.round(window.devicePixelRatio || 1));

// a canvas with one side drawn at `cell` CSS pixels per card cell
export function cardCanvas(c, cell, side = 'front') {
  const s = cell * dpr(), cv = document.createElement('canvas');
  cv.width = CW * s; cv.height = CH * s;
  const ctx = cv.getContext('2d');
  if (side === 'front') drawFront(ctx, c, s); else drawBack(ctx, s);
  cv.className = side;
  return cv;
}

// a .card that turns over on click; starts face down when faceDown is true
export function flipCard(n, cell, { faceDown = false, label = '' } = {}) {
  const c = card(n), el = document.createElement('div'), inner = document.createElement('div');
  el.className = 'card' + (faceDown ? ' flipped' : '');
  el.style.width = `${CW * cell}px`; el.style.height = `${CH * cell}px`;
  el.tabIndex = 0;
  el.setAttribute('role', 'button');
  el.setAttribute('aria-label', label || `No. ${n}, press to turn over`);
  inner.className = 'inner';
  inner.append(cardCanvas(c, cell, 'front'), cardCanvas(c, cell, 'back'));
  el.append(inner);
  el.card = c;
  return el;
}

export function navCount(album) {
  const el = document.getElementById('count');
  if (el) el.textContent = `${Object.keys(album.got).length} / ${MAX.toLocaleString('en')} in album`;
}

// one seal as a figure: the mark, the title, and progress while not earned
export function sealEl(x, fresh = false) {
  const f = document.createElement('figure');
  f.className = `seal ${x.earned ? 'on' : 'off'} ink-${x.ink}${fresh ? ' fresh' : ''}`;
  f.title = x.how;
  const size = x.mark.length > 4 ? ' style="font-size:10px"' : x.mark.length > 3 ? ' style="font-size:12px"' : '';
  f.innerHTML = `<i aria-hidden="true"${size}>${x.mark}</i><b>${x.title}</b>${x.earned ? '' : `${x.have.toLocaleString('en')} / ${x.need.toLocaleString('en')}`}`;
  f.setAttribute('aria-label', `${x.title}: ${x.earned ? 'earned' : `${x.have} of ${x.need}`}. ${x.how}`);
  return f;
}
