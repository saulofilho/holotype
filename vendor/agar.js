// AGAR — procedural culture specimens.
// A specimen is a KIND (a signed shape field) rendered by a STYLE (how the
// shape is inked) onto a small grid of ink indices (-1 = bare paper).
// Each ink is a plate; a plate can sit off register by a cell or two.

// ---------- inks ----------
export const INK = ['#2a292b', '#f1c92b', '#3c7ddc', '#2e9a4a', '#ea4933', '#fbfaf4'];
export const INK_NAMES = ['black', 'yellow', 'blue', 'green', 'red', 'white'];
export const PAPER = '#ebe9e1';
const K = 0, Y = 1, B = 2, G = 3, R = 4, W = 5;
const PLATE_ORDER = [Y, G, B, R, K, W];

// ---------- randomness & noise ----------
export function rng(seed) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hash2(x, y, s) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
export function vnoise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, y, s, oct = 3) {
  let v = 0, a = 0.5, f = 1, norm = 0;
  for (let i = 0; i < oct; i++) { v += a * vnoise(x * f, y * f, s + i * 31); norm += a; f *= 2; a *= 0.5; }
  return v / norm;
}
const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const bay = (x, y) => (BAY[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
const CLU = [12, 5, 6, 13, 4, 0, 1, 7, 11, 3, 2, 8, 15, 10, 9, 14];
const clu = (x, y) => (CLU[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const pick = (r, list) => list[Math.floor(r() * list.length)];
export function hashSeed(a, b) { return (Math.imul(a | 0, 2654435761) ^ Math.imul((b | 0) + 0x9e37, 1597334677)) | 0; }

// ---------- field helpers ----------
function chamfer(mask, N, inside) {
  // distance (in cells) from each cell of the chosen side to the other side
  const d = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) d[i] = (inside ? mask[i] : !mask[i]) ? 1e6 : 0;
  const at = (x, y) => (x < 0 || y < 0 || x >= N || y >= N ? (inside ? 0 : 1e6) : d[y * N + x]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x; if (!d[i]) continue;
    d[i] = Math.min(d[i], at(x - 1, y) + 3, at(x, y - 1) + 3, at(x - 1, y - 1) + 4, at(x + 1, y - 1) + 4);
  }
  for (let y = N - 1; y >= 0; y--) for (let x = N - 1; x >= 0; x--) {
    const i = y * N + x; if (!d[i]) continue;
    d[i] = Math.min(d[i], at(x + 1, y) + 3, at(x, y + 1) + 3, at(x + 1, y + 1) + 4, at(x - 1, y + 1) + 4);
  }
  for (let i = 0; i < N * N; i++) d[i] /= 3;
  return d;
}
function blur(src, N, rad, passes = 3) {
  let a = Float32Array.from(src), b = new Float32Array(N * N);
  const r = Math.max(1, Math.round(rad)), w = 2 * r + 1;
  for (let p = 0; p < passes; p++) {
    for (let y = 0; y < N; y++) {
      let s = 0;
      for (let k = -r; k <= r; k++) s += a[y * N + clamp(k, 0, N - 1)];
      for (let x = 0; x < N; x++) {
        b[y * N + x] = s / w;
        s += a[y * N + clamp(x + r + 1, 0, N - 1)] - a[y * N + clamp(x - r, 0, N - 1)];
      }
    }
    for (let x = 0; x < N; x++) {
      let s = 0;
      for (let k = -r; k <= r; k++) s += b[clamp(k, 0, N - 1) * N + x];
      for (let y = 0; y < N; y++) {
        a[y * N + x] = s / w;
        s += b[clamp(y + r + 1, 0, N - 1) * N + x] - b[clamp(y - r, 0, N - 1) * N + x];
      }
    }
  }
  return a;
}
function segDist(px, py, ax, ay, bx, by) {
  const ex = bx - ax, ey = by - ay, t = clamp(((px - ax) * ex + (py - ay) * ey) / (ex * ex + ey * ey), 0, 1);
  return Math.hypot(px - ax - ex * t, py - ay - ey * t);
}
function balls(list) {
  // smooth union of gaussian balls [x, y, radius]
  return (u, v) => {
    let s = 0;
    for (const [x, y, rr] of list) {
      const d2 = (u - x) * (u - x) + (v - y) * (v - y), q = rr * rr;
      if (d2 < 9 * q) s += Math.exp(-d2 / q);
    }
    return s - 0.5;
  };
}

// ---------- kinds: shape fields (positive inside) ----------
// Domain is u, v in about [-1.04, 1.04]; shapes keep inside ~0.85 so halos fit.
export const KINDS = {
  blobs: {
    styles: ['bands', 'halo', 'lit', 'lit', 'glow', 'spots', 'mosaic', 'topo'],
    make(r) {
      const list = [[(r() - 0.5) * 0.2, (r() - 0.5) * 0.2, 0.28 + r() * 0.12]];
      const n = 2 + Math.floor(r() * 6);
      for (let i = 0; i < n; i++) {
        const p = pick(r, list), a = r() * TAU, rad = 0.14 + r() * 0.2;
        let x = p[0] + Math.cos(a) * (p[2] + rad) * 0.75, y = p[1] + Math.sin(a) * (p[2] + rad) * 0.75;
        const m = Math.hypot(x, y) + rad;
        if (m > 0.85) { x *= (0.85 - rad) / (m - rad); y *= (0.85 - rad) / (m - rad); }
        list.push([x, y, rad]);
      }
      return balls(list);
    },
  },
  arms: {
    styles: ['bands', 'halo', 'halo', 'lit', 'spots', 'glow', 'topo'],
    make(r) {
      const list = [[0, 0, 0.2 + r() * 0.12]];
      const n = 4 + Math.floor(r() * 5), a0 = r() * TAU, w0 = 0.08 + r() * 0.06;
      for (let i = 0; i < n; i++) {
        const a = a0 + (i * TAU) / n + (r() - 0.5) * 0.6, L = 0.45 + r() * 0.35, bend = (r() - 0.5) * 1.6;
        for (let k = 1; k <= 18; k++) {
          const t = k / 18, ang = a + bend * t * t;
          list.push([Math.cos(ang) * L * t, Math.sin(ang) * L * t, w0 * (1 - 0.55 * t)]);
        }
      }
      return balls(list);
    },
  },
  star: {
    styles: ['bands', 'bands', 'halo', 'topo', 'lit'],
    make(r) {
      const k = 5 + Math.floor(r() * 5), a = 0.22 + r() * 0.25, ph = r() * TAU, R0 = 0.55 + r() * 0.1, s0 = (r() * 1e4) | 0;
      return (u, v) => {
        const th = Math.atan2(v, u);
        const rr = R0 * (1 + a * Math.cos(k * th + ph)) * (0.9 + 0.2 * fbm(Math.cos(th) * 1.5, Math.sin(th) * 1.5, s0));
        return rr - Math.hypot(u, v);
      };
    },
  },
  ring: {
    styles: ['bands', 'halo', 'topo', 'mosaic', 'lit'],
    make(r) {
      const R0 = 0.52 + r() * 0.14, w = 0.08 + r() * 0.1, s0 = (r() * 1e4) | 0, sq = 0.75 + r() * 0.25;
      return (u, v) => {
        const th = Math.atan2(v, u), rr = R0 * (1 + 0.28 * (fbm(Math.cos(th) * 1.3 + 2, Math.sin(th) * 1.3, s0) - 0.5));
        const ww = w * (0.7 + 0.6 * fbm(Math.cos(th) * 2, Math.sin(th) * 2, s0 + 5));
        return ww - Math.abs(Math.hypot(u, v / sq) - rr);
      };
    },
  },
  amoeba: {
    styles: ['bands', 'halo', 'lit', 'glow', 'mosaic', 'spots', 'lace'],
    make(r) {
      const s0 = (r() * 1e4) | 0, R0 = 0.5 + r() * 0.12, amp = 0.35 + r() * 0.35, f = 1.2 + r() * 1.4;
      return (u, v) => {
        const wx = u + 0.45 * (fbm(u * f + 3, v * f, s0) - 0.5), wy = v + 0.45 * (fbm(u * f, v * f + 7, s0 + 9) - 0.5);
        return R0 - Math.hypot(wx, wy) + amp * (fbm(wx * f * 1.8, wy * f * 1.8, s0 + 3) - 0.5);
      };
    },
  },
  colony: {
    styles: ['lit', 'glow', 'bands', 'spots'],
    make(r) {
      const n = 10 + Math.floor(r() * 26), list = [], spread = 0.4 + r() * 0.25;
      for (let i = 0; i < n; i++) {
        const a = r() * TAU, d = Math.sqrt(r()) * spread;
        list.push([Math.cos(a) * d, Math.sin(a) * d * (0.6 + r() * 0.4), 0.03 + r() * r() * 0.12]);
      }
      return (u, v) => { let s = -9; for (const [x, y, rr] of list) s = Math.max(s, rr - Math.hypot(u - x, v - y)); return s; };
    },
  },
  worm: {
    styles: ['bands', 'lit', 'glow', 'bands'],
    make(r) {
      const A = 0.04 + r() * 0.1, f = 3 + r() * 6, ph = r() * TAU, t0 = 0.06 + r() * 0.08, rot = (r() - 0.5) * 0.7, s0 = (r() * 1e4) | 0;
      const c = Math.cos(rot), s = Math.sin(rot);
      return (u0, v0) => {
        const u = u0 * c + v0 * s, v = -u0 * s + v0 * c;
        const yc = A * Math.sin(f * u + ph) + 0.06 * (fbm(u * 2, 0, s0) - 0.5);
        const th = t0 * (0.7 + 0.6 * fbm(u * 3, 1, s0 + 4)) * smooth(0.95, 0.6, Math.abs(u));
        return Math.min(th - Math.abs(v - yc), 0.9 - Math.abs(u));
      };
    },
  },
  shard: {
    styles: ['bands', 'lit', 'mosaic', 'stripes'],
    make(r) {
      const tris = [];
      const count = r() < 0.4 ? 2 : 1;
      for (let k = 0; k < count; k++) {
        const a0 = r() * TAU, rad = count === 2 ? 0.55 : 0.72, ox = count === 2 ? (r() - 0.5) * 0.4 : 0, oy = count === 2 ? (r() - 0.5) * 0.3 : 0;
        const pts = [0, 1, 2].map((i) => {
          const a = a0 + (i * TAU) / 3 + (r() - 0.5) * 0.5, rr = rad * (0.8 + r() * 0.3);
          return [ox + Math.cos(a) * rr, oy + Math.sin(a) * rr * (count === 2 ? 0.55 : 1)];
        });
        tris.push(pts);
      }
      const s0 = (r() * 1e4) | 0;
      return (u0, v0) => {
        const u = u0 + 0.06 * (fbm(u0 * 3, v0 * 3, s0) - 0.5), v = v0 + 0.06 * (fbm(u0 * 3 + 5, v0 * 3, s0) - 0.5);
        let best = -9;
        for (const [a, b, c] of tris) {
          const d = Math.min(segDist(u, v, ...a, ...b), segDist(u, v, ...b, ...c), segDist(u, v, ...c, ...a));
          const s1 = (b[0] - a[0]) * (v - a[1]) - (b[1] - a[1]) * (u - a[0]);
          const s2 = (c[0] - b[0]) * (v - b[1]) - (c[1] - b[1]) * (u - b[0]);
          const s3 = (a[0] - c[0]) * (v - c[1]) - (a[1] - c[1]) * (u - c[0]);
          const inside = (s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0);
          best = Math.max(best, inside ? d : -d);
        }
        return best;
      };
    },
  },
  cloud: {
    styles: ['glow', 'glow', 'mosaic', 'lace', 'halo'],
    make(r) {
      const s0 = (r() * 1e4) | 0, f = 1.8 + r() * 1.6, th = 0.34 + r() * 0.08, sq = 0.6 + r() * 0.4;
      return (u, v) => fbm(u * f, v * f, s0, 4) - th - 0.55 * (u * u + (v * v) / (sq * sq)) + 0.12;
    },
  },
  pill: {
    styles: ['glow', 'bands', 'stripes', 'lit'],
    make(r) {
      const L = 0.45 + r() * 0.25, w = 0.14 + r() * 0.12, rot = (r() - 0.5) * 0.4;
      const c = Math.cos(rot), s = Math.sin(rot);
      return (u0, v0) => { const u = u0 * c + v0 * s, v = -u0 * s + v0 * c; return w - segDist(u, v, -L, 0, L, 0); };
    },
  },
  disc: {
    styles: ['halftone', 'halftone', 'stripes', 'lit', 'glow', 'mosaic', 'bands', 'topo'],
    make(r) {
      const R0 = 0.58 + r() * 0.16, wob = r() * 0.08, s0 = (r() * 1e4) | 0, sq = 0.8 + r() * 0.2;
      return (u, v) => {
        const th = Math.atan2(v, u);
        return R0 * (1 + wob * (fbm(Math.cos(th) * 2, Math.sin(th) * 2, s0) - 0.5)) - Math.hypot(u, v / sq);
      };
    },
  },
};
export const KIND_IDS = Object.keys(KINDS);

// ---------- styles: how a shape gets inked ----------
const BAND_SETS = [
  [B, W, G, Y, K], [B, G, Y, K], [K, Y, K, R], [R, W, B, W, K], [B, W, B, G, K], [Y, R, K],
  [G, B, W, G, B], [K, R, Y, W], [R, Y, G, B], [K, W, R, W, K, B], [B, G, Y, K, Y], [Y, K, Y, G],
];
const HALO = [G, B, K, R, Y];
const LIT_RAMPS = [[K, R, Y, W], [K, B, W], [K, G, Y], [K, B, G, Y], [K, R, Y], [B, G, Y, W], [K, R, R, Y], [K, B, B, W]];
const GLOW_RAMPS = [[K, R, R, W], [G, G, Y], [B, Y, Y], [K, K, K], [B, B, W], [K, G, Y], [R, R, Y, W], [K, B, G]];
const MOSAIC_RAMPS = [[R, Y, G, B, W], [B, G, K, Y, W], [R, Y, B, G, R], [B, K, G, Y], [R, B, Y, W, G], [G, Y, R, K]];
const STRIPE_SETS = [[G, K, B, K], [Y, R, K], [B, W, B, K], [R, Y, G, Y], [K, W]];
const TOPO_SETS = [[R], [K], [R, K], [B, R], [G, K], [K, B, W], [R, G]];

const STYLES = {
  bands(c) {
    const { N, g, m, din, dout, r, sc } = c;
    const cs = pick(r, BAND_SETS), w = (1.4 + r() * 2.2) * sc, j = 0.5 + r() * 1;
    const eyes = r() < 0.5, eyeC = pick(r, [W, R, -1, Y]), ef = 4 + r() * 5, es = (r() * 1e4) | 0;
    const outline = r() < 0.35;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x;
      if (m[i]) {
        const k = clamp(Math.floor((din[i] + (bay(x, y) - 0.5) * j * w) / w), 0, cs.length - 1);
        let col = cs[k];
        if (eyes && k === cs.length - 1) {
          const n = fbm((x / N) * ef, (y / N) * ef, es);
          if (n > 0.6) col = eyeC === col ? -1 : eyeC; else if (n > 0.56 && col !== K) col = K;
        }
        g[i] = col;
      } else if (outline && dout[i] <= 1.01 * sc) g[i] = K;
    }
    return { inks: cs };
  },
  halo(c) {
    const out = STYLES.bands(c);
    const { N, g, m, dout, r, sc } = c;
    const hc = pick(r, HALO), gap = (1 + r() * 2) * sc, hw = (3 + r() * 4) * sc, lat = r() < 0.5;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x;
      if (m[i] || g[i] >= 0) continue;
      const d = dout[i] - gap;
      if (d <= 0 || d > hw) continue;
      const onLattice = lat ? (x % 2 === 0 && y % 2 === 0) : ((x + y) % 2 === 0 && y % 2 === 0);
      if (onLattice && hash2(x, y, 77) < 1.15 - d / hw) g[i] = hc;
    }
    return out;
  },
  lit(c) {
    const { N, g, m, din, dout, H, r, sc } = c;
    const ramp = pick(r, LIT_RAMPS), rim = pick(r, [K, K, B, null, G]), rw = (0.8 + r() * 1.8) * sc;
    const stochastic = r() < 0.5, k = c.hr * 1.8;
    const la = -2.2 + (r() - 0.5) * 0.8, lx = Math.cos(la) * 0.62, ly = Math.sin(la) * 0.62, lz = 0.78;
    const hx = lx, hy = ly, hz = lz + 1, hn = Math.hypot(hx, hy, hz);
    const shadow = r() < 0.4;
    for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
      const i = y * N + x;
      if (!m[i]) {
        if (shadow && dout[i] < 2.5 * sc && hash2(x, y, 5) < 0.5 - dout[i] / (6 * sc)) g[i] = K;
        continue;
      }
      const gx = (H[i + 1] - H[i - 1]) * 0.5 * k, gy = (H[i + N] - H[i - N]) * 0.5 * k;
      const nl = Math.hypot(gx, gy, 1), nx = -gx / nl, ny = -gy / nl, nz = 1 / nl;
      const diff = Math.max(0, nx * lx + ny * ly + nz * lz);
      const spec = Math.pow(Math.max(0, (nx * hx + ny * hy + nz * hz) / hn), 28);
      const t = clamp(0.04 + diff * 0.85 + spec * 0.55, 0, 0.999);
      const p = t * (ramp.length - 1), lo = Math.floor(p), th = stochastic ? hash2(x, y, 91) : bay(x, y);
      let col = ramp[p - lo > th ? lo + 1 : lo];
      if (rim !== null && din[i] < rw + (bay(x, y) - 0.5) * 1.2) col = rim;
      g[i] = col;
    }
    return { inks: ramp };
  },
  glow(c) {
    const { N, g, r, m } = c;
    const ramp = pick(r, GLOW_RAMPS), T = blur(m, N, c.hr * 1.3, 3);
    let mx = 0; for (let i = 0; i < N * N; i++) mx = Math.max(mx, T[i]);
    const s = (r() * 1e4) | 0, gam = 0.7 + r() * 0.6;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, t = Math.pow(T[i] / mx, gam);
      if (t < 0.02 || hash2(x, y, s) > smooth(0.03, 0.45, t)) continue;
      g[i] = ramp[clamp(Math.floor(t * ramp.length + (hash2(x, y, s + 1) - 0.5) * 1.1), 0, ramp.length - 1)];
    }
    return { inks: ramp };
  },
  topo(c) {
    const { N, g, m, din, H, r } = c;
    const cs = pick(r, TOPO_SETS), L = 4 + Math.floor(r() * 6), dotted = r() < 0.35, edge = r() < 0.7 ? pick(r, [K, cs[0]]) : null;
    let mx = 0; for (let i = 0; i < N * N; i++) if (m[i]) mx = Math.max(mx, H[i]);
    const lev = (i) => Math.floor((H[i] / mx) * L);
    for (let y = 0; y < N - 1; y++) for (let x = 0; x < N - 1; x++) {
      const i = y * N + x;
      if (!m[i]) continue;
      if (edge !== null && din[i] <= 1.01) { g[i] = edge; continue; }
      const a = lev(i);
      if (a !== lev(i + 1) || a !== lev(i + N)) {
        if (dotted && (x + y) % 2) continue;
        g[i] = cs[a % cs.length];
      }
    }
    return { inks: cs };
  },
  spots(c) {
    const { N, g, m, din, dout, r, sc } = c;
    const base = pick(r, [Y, Y, G, R, B]), sp = pick(r, [R, R, K, Y, W].filter((k) => k !== base));
    const f = 5 + r() * 5, th = 0.58 + r() * 0.06, s = (r() * 1e4) | 0, ow = (1.5 + r() * 2.5) * sc;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x;
      if (!m[i]) {
        if (dout[i] < 2.2 * sc && bay(x, y) < 0.55 - dout[i] / (4.4 * sc)) g[i] = K;
        continue;
      }
      if (din[i] / ow < bay(x, y) + 0.35) { g[i] = K; continue; }
      const n = fbm((x / N) * f, (y / N) * f, s);
      g[i] = n > th ? sp : n > th - 0.045 ? K : base;
      if (base !== G && n < 0.3 && hash2(x, y, s) < 0.18) g[i] = G;
    }
    return { inks: [base, sp, K] };
  },
  mosaic(c) {
    const { N, g, m, din, dout, r, sc } = c;
    const ramp = pick(r, MOSAIC_RAMPS), b = r() < 0.5 ? 1 : 2, f = 4 + r() * 6, s = (r() * 1e4) | 0;
    const rim = pick(r, [R, B, K, null]), fringe = r() < 0.5;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, bx = Math.floor(x / b), by = Math.floor(y / b);
      if (!m[i]) {
        if (fringe && dout[i] < 3 * sc && hash2(bx, by, s + 2) < 0.3 - dout[i] / (10 * sc)) g[i] = pick(() => hash2(bx, by, s + 3), ramp);
        else if (rim !== null && dout[i] <= b) g[i] = rim;
        continue;
      }
      const v = 0.6 * fbm((bx * b / N) * f, (by * b / N) * f, s) + 0.4 * (1 - Math.exp(-din[i] / (N * 0.08)));
      const q = clamp(v * 1.25 - 0.2 + (hash2(bx, by, s + 1) - 0.5) * 0.28, 0, 0.999);
      g[i] = ramp[Math.floor(q * ramp.length)];
    }
    return { inks: ramp };
  },
  lace(c) {
    const { N, g, m, din, r, sc } = c;
    const ink = pick(r, [K, K, B, G]), sp = (4 + r() * 4) * sc, edge = 0.18 + r() * 0.25, s = (r() * 1e4) | 0;
    const feat = (cx, cy) => [(cx + 0.15 + hash2(cx, cy, s) * 0.7) * sp, (cy + 0.15 + hash2(cx, cy, s + 1) * 0.7) * sp];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x;
      if (!m[i]) continue;
      if (din[i] < 1.5 * sc) { g[i] = ink; continue; }
      const cx = Math.floor(x / sp), cy = Math.floor(y / sp);
      let f1 = 1e9, f2 = 1e9;
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
        const [px, py] = feat(cx + ox, cy + oy), d = Math.hypot(x - px, y - py);
        if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
      }
      g[i] = (f2 - f1) / sp > edge ? -1 : ink;
    }
    return { inks: [ink] };
  },
  stripes(c) {
    const { N, g, m, din, r, sc } = c;
    const cs = pick(r, STRIPE_SETS), p = (4 + r() * 5) * sc, a = (r() < 0.5 ? 1 : -1) * (0.5 + r() * 0.6);
    const ca = Math.cos(a), sa = Math.sin(a), wav = r() * 3;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x;
      if (!m[i]) continue;
      if (din[i] < 1.2 * sc) { g[i] = K; continue; }
      const t = (x * ca + y * sa + wav * Math.sin(y * 0.15)) / p;
      g[i] = cs[((Math.floor(t + (bay(x, y) - 0.5) * 0.3) % cs.length) + cs.length) % cs.length];
    }
    return { inks: cs };
  },
  halftone(c) {
    const { N, g, m, H, r } = c;
    const ramp = pick(r, [[B, K, G, Y], [Y, K, K], [G, K, Y], [B, R, K], [R, Y, W], [B, G, Y]]);
    const invert = r() < 0.3, cell = r() < 0.5 ? 1 : 2;
    let mx = 0; for (let i = 0; i < N * N; i++) mx = Math.max(mx, H[i]);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x;
      if (H[i] < mx * 0.04) continue;
      const h = H[i] / mx, t = clamp(invert ? 1.2 - h : h * 1.35, 0, 1);
      if (t <= clu(Math.floor(x / cell), Math.floor(y / cell))) continue;
      g[i] = ramp[clamp(Math.floor(h * ramp.length), 0, ramp.length - 1)];
    }
    return { inks: ramp };
  },
};
export const STYLE_IDS = Object.keys(STYLES);

// ---------- generate ----------
// Same seed gives the same specimen at any N (cell-based widths scale with N).
// Options: N, kind, style, span (zoom), inkSeed (re-ink the same shape),
// remap (ink index -> ink index), register (slip size), slip (true/false/undefined).
export function generate(seed, o = {}) {
  const r = rng(seed), N = o.N || 88, sc = N / 88;
  const kind = o.kind && KINDS[o.kind] ? o.kind : pick(r, KIND_IDS);
  const kr = rng(hashSeed(seed, 11)), sr = rng(o.inkSeed != null ? hashSeed(o.inkSeed, 23) : hashSeed(seed, 23));
  const field = KINDS[kind].make(kr);
  let style = pick(r, KINDS[kind].styles);
  if (o.style && STYLES[o.style]) style = o.style;
  const span = o.span || 1.04, m = new Uint8Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = (((x + 0.5) / N) * 2 - 1) * span, v = (((y + 0.5) / N) * 2 - 1) * span;
    m[y * N + x] = field(u, v) > 0 ? 1 : 0;
  }
  const din = chamfer(m, N, true), dout = chamfer(m, N, false);
  const hr = N * 0.045, H = blur(m, N, hr, 3);
  const g = new Int8Array(N * N).fill(-1);
  const info = STYLES[style]({ N, g, m, din, dout, H, hr, r: sr, sc });
  // misregistration: sometimes one or two plates slip
  const off = INK.map(() => [0, 0]);
  if (o.remap) for (let i = 0; i < N * N; i++) if (g[i] >= 0) g[i] = o.remap[g[i]];
  const used = [...new Set(g)].filter((k) => k >= 0);
  // o.slip: true always slips, false never, undefined leaves it to chance
  const slips = r() < 0.4;
  if (o.register !== 0 && o.slip !== false && used.length > 1 && (slips || o.slip === true)) {
    const n = r() < 0.7 ? 1 : 2, amt = Math.max(1, Math.round((o.register ?? 1) * (1 + r() * 1.5) * sc));
    for (let k = 0; k < n; k++) {
      const ink = pick(r, used), a = r() * TAU;
      off[ink] = [Math.round(Math.cos(a) * amt), Math.round(Math.sin(a) * amt)];
    }
  }
  return { seed, kind, style, N, g, off, inks: used, palette: info.inks };
}

// ---------- drawing ----------
const RGB = INK.map((h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16)));
export function plates(el) { return PLATE_ORDER.filter((k) => el.inks.includes(k)); }

// Grid-resolution canvas; scale it up with imageSmoothingEnabled = false.
export function compose(el, o = {}) {
  const { N, g, off } = el, cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const cx = cv.getContext('2d'), img = cx.createImageData(N, N), d = img.data;
  const only = o.only ?? null, shift = o.noOffset ? null : off;
  for (const ink of PLATE_ORDER) {
    if (only !== null && ink !== only) continue;
    const [dx, dy] = shift ? shift[ink] : [0, 0], [cr, cg, cb] = RGB[ink];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (g[y * N + x] !== ink) continue;
      const tx = x + dx, ty = y + dy;
      if (tx < 0 || ty < 0 || tx >= N || ty >= N) continue;
      const p = (ty * N + tx) * 4;
      d[p] = cr; d[p + 1] = cg; d[p + 2] = cb; d[p + 3] = 255;
    }
  }
  cx.putImageData(img, 0, 0);
  return cv;
}
export function drawEl(ctx, el, x, y, size, o) {
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(compose(el, o), x, y, size, size);
  ctx.restore();
}

export function toSVG(el, cell = 4) {
  const { N, g, off } = el, parts = [];
  for (const ink of PLATE_ORDER) {
    let d = '';
    const [dx, dy] = off[ink];
    for (let y = 0; y < N; y++) {
      let x = 0;
      while (x < N) {
        if (g[y * N + x] !== ink) { x++; continue; }
        let e = x; while (e < N && g[y * N + e] === ink) e++;
        d += `M${(x + dx) * cell} ${(y + dy) * cell}h${(e - x) * cell}v${cell}h${-(e - x) * cell}z`;
        x = e;
      }
    }
    if (d) parts.push(`<path fill="${INK[ink]}" d="${d}"/>`);
  }
  const s = N * cell;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${s} ${s}" width="${s}" height="${s}" shape-rendering="crispEdges">${parts.join('')}</svg>`;
}

// ---------- paper & print ----------
export function makePaper(w, h, seed = 1) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const cx = cv.getContext('2d'), img = cx.createImageData(w, h), d = img.data;
  const base = [235, 233, 225];
  const folds = [0.33 + hash2(1, 2, seed) * 0.1, 0.62 + hash2(3, 4, seed) * 0.1].map((f) => Math.floor(f * w));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = (vnoise(x / 220, y / 220, seed) - 0.5) * 9 + (vnoise(x / 40, y / 40, seed + 3) - 0.5) * 4 + (hash2(x, y, seed) - 0.5) * 9;
    for (const f of folds) if (Math.abs(x - f) < 2) v -= 3 * (1 - Math.abs(x - f) / 2) * vnoise(x, y / 60, seed + 8);
    if (hash2(x, y, seed + 9) < 0.00025) v -= 90;
    const p = (y * w + x) * 4;
    d[p] = base[0] + v; d[p + 1] = base[1] + v; d[p + 2] = base[2] + v; d[p + 3] = 255;
  }
  cx.putImageData(img, 0, 0);
  return cv;
}
let grainTile = null;
export function grain(ctx, w, h, amount = 1) {
  if (!grainTile) {
    grainTile = document.createElement('canvas'); grainTile.width = grainTile.height = 256;
    const cx = grainTile.getContext('2d'), img = cx.createImageData(256, 256), d = img.data;
    for (let i = 0; i < 256 * 256; i++) {
      const v = 255 - hash2(i & 255, i >> 8, 4) * 34 - (hash2(i & 255, i >> 8, 5) < 0.01 ? 60 : 0);
      d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255;
    }
    cx.putImageData(img, 0, 0);
  }
  ctx.save();
  ctx.globalAlpha = amount;
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = ctx.createPattern(grainTile, 'repeat');
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

// Typewriter mark field: runs of x / à / 5 / e in loose blocks.
export function drawMarks(ctx, w, h, seed, o = {}) {
  const cw = o.cw || 15, ch = o.ch || 25, dens = o.density ?? 0.42;
  ctx.save();
  ctx.font = `${o.size || 13}px "Space Mono", ui-monospace, monospace`;
  ctx.fillStyle = o.color || 'rgba(42,41,43,0.82)';
  ctx.textBaseline = 'top';
  const marks = ['x', 'x', 'x', 'x', 'x', 'à', '5', 'e'];
  for (let row = 0; row * ch < h; row++) for (let col = 0; col * cw < w; col++) {
    const n = fbm(col * 0.085, row * 0.42, seed, 2) * 0.75 + vnoise(col * 0.6, row * 0.9, seed + 4) * 0.25;
    if (n < 1 - dens * 0.82) continue;
    const t = vnoise(col * 0.07, row * 0.25, seed + 7);
    const k = t < 0.12 ? 5 : t > 0.9 ? 6 + Math.floor(hash2(col, row, seed) * 2) : Math.floor(hash2(col, row, seed + 1) * 5);
    ctx.fillText(marks[k], col * cw + (o.x || 0), row * ch + (o.y || 0));
  }
  ctx.restore();
}
