// HOLOTYPE: PNG downloads. Cards are drawn at 16 px per cell: 4× their
// on-screen size (4 px per cell), 1200 × 1760 for one side.
import { card, pad, PAPER, INKS } from './holotype.js';
import { drawFront, drawBack, CW, CH } from './render.js';
import { packFor } from './pack.js';

export const EXPORT_CELL = 16;

function side(c, which, s) {
  const cv = document.createElement('canvas');
  cv.width = CW * s; cv.height = CH * s;
  const ctx = cv.getContext('2d');
  if (which === 'back') drawBack(ctx, s); else drawFront(ctx, c, s);
  return cv;
}

function download(cv, name) {
  return new Promise((resolve) => cv.toBlob((blob) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    resolve(name);
  }, 'image/png'));
}

// which: 'front', 'back' or 'both' (front and back side by side on paper)
export function cardPNG(n, which = 'front') {
  const c = card(n), s = EXPORT_CELL;
  if (which !== 'both') return download(side(c, which, s), `holotype-${pad(n)}-${which}.png`);
  const gap = 8 * s, w = CW * s * 2 + gap * 3, h = CH * s + gap * 2;
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#1a1612';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(side(c, 'front', s), gap, gap);
  ctx.drawImage(side(c, 'back', s), gap * 2 + CW * s, gap);
  return download(cv, `holotype-${pad(n)}-both.png`);
}

// The day's four cards fanned out on paper, with the date: 2400 × 1500.
export function packPNG(day) {
  const W = 2400, H = 1500, s = 8, cw = CW * s, ch = CH * s; // cards 600 × 880
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);
  // ruled herbarium lines and a blue border, like the card's back
  ctx.strokeStyle = INKS.blue + '22';
  ctx.lineWidth = 3;
  for (let x = -H; x < W; x += 36) { ctx.beginPath(); ctx.moveTo(x, H); ctx.lineTo(x + H, 0); ctx.stroke(); }
  ctx.strokeStyle = INKS.blue;
  ctx.lineWidth = 24;
  ctx.strokeRect(12, 12, W - 24, H - 24);

  const nums = packFor(day), R = [-8, -2.5, 2.5, 8], DX = [-1.5, -0.5, 0.5, 1.5], DY = [40, 0, 0, 40];
  nums.forEach((n, i) => {
    ctx.save();
    ctx.translate(W / 2 + DX[i] * (cw - 60), 650 + DY[i]);
    ctx.rotate((R[i] * Math.PI) / 180);
    ctx.shadowColor = '#0006'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 18;
    ctx.imageSmoothingEnabled = true; // rotation needs it; the card itself is drawn crisp at 8 px a cell
    ctx.drawImage(side(card(n), 'front', s), -cw / 2, -ch / 2);
    ctx.restore();
  });

  ctx.fillStyle = INKS.blue;
  ctx.textAlign = 'center';
  ctx.font = 'bold 54px ui-monospace, Menlo, monospace';
  ctx.fillText('H O L O T Y P E', W / 2, 1330);
  ctx.font = 'italic 40px Georgia, serif';
  const pretty = new Date(day + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  ctx.fillText(`Specimina diei · ${pretty} · Nos. ${nums.map(pad).join(', ')}`, W / 2, 1425);
  return download(cv, `holotype-pack-${day}.png`);
}
