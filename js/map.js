// Подземелье: одинаковое у всех игроков, потому что строится из числа seed.
import { ENEMIES } from './data.js';
export const T = 48; // размер клетки
export const rng = (a) => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export function makeMap(seed, depth) {
  const r = rng(seed), ri = (a, b) => a + Math.floor(r() * (b - a + 1)), N = 62, g = new Uint8Array(N * N); // 1 — пол
  const rooms = [], want = 9 + Math.min(4, Math.floor(depth / 4));
  for (let tries = 0; tries < 600 && rooms.length < want; tries++) {
    const w = ri(8, 14), h = ri(8, 13), x = ri(2, N - w - 3), y = ri(2, N - h - 3);
    if (rooms.some((o) => x < o.x + o.w + 3 && o.x < x + w + 3 && y < o.y + o.h + 3 && o.y < y + h + 3)) continue;
    rooms.push({ x, y, w, h, cx: x + (w >> 1), cy: y + (h >> 1) });
  }
  const dig = (x, y) => { if (x > 0 && y > 0 && x < N - 1 && y < N - 1) g[y * N + x] = 1; };
  for (const o of rooms) for (let y = o.y; y < o.y + o.h; y++) for (let x = o.x; x < o.x + o.w; x++) dig(x, y);
  const hall = (a, b) => {
    let x = a.cx, y = a.cy; const horiz = r() < .5;
    const goX = () => { while (x !== b.cx) { x += Math.sign(b.cx - x); for (let k = -1; k <= 1; k++) dig(x, y + k); } };
    const goY = () => { while (y !== b.cy) { y += Math.sign(b.cy - y); for (let k = -1; k <= 1; k++) dig(x + k, y); } };
    if (horiz) { goX(); goY(); } else { goY(); goX(); }
  };
  const inTree = [rooms[0]], left = rooms.slice(1), D = (a, b) => Math.abs(a.cx - b.cx) + Math.abs(a.cy - b.cy);
  while (left.length) {
    let best = null; for (const a of inTree) for (const b of left) if (!best || D(a, b) < D(best[0], best[1])) best = [a, b];
    hall(...best); inTree.push(best[1]); left.splice(left.indexOf(best[1]), 1);
  }
  for (let i = 0; i < 2; i++) hall(rooms[ri(0, rooms.length - 1)], rooms[ri(0, rooms.length - 1)]);
  const start = rooms[0], dist = field({ g, N }, [[start.cx, start.cy]]);
  const at = (o) => dist[o.cy * N + o.cx], end = rooms.reduce((a, b) => at(b) > at(a) ? b : a);
  for (const o of rooms) if (o !== start && o !== end && r() < .75) { // колонны
    for (const [x, y] of [[o.x + 2, o.y + 2], [o.x + o.w - 3, o.y + 2], [o.x + 2, o.y + o.h - 3], [o.x + o.w - 3, o.y + o.h - 3]]) {
      let free = true; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (!g[(y + a) * N + x + b]) free = false;
      if (free && Math.abs(x - o.cx) > 1 && Math.abs(y - o.cy) > 1) g[y * N + x] = 0;
    }
  }
  const c = (v) => v * T + T / 2, props = [], packs = [];
  const spot = (o) => { for (let k = 0; k < 40; k++) { const x = ri(o.x + 1, o.x + o.w - 2), y = ri(o.y + 1, o.y + o.h - 2); if (g[y * N + x]) return [c(x), c(y)]; } return [c(o.cx), c(o.cy)]; };
  const kinds = Object.keys(ENEMIES).filter((k) => ENEMIES[k].min <= depth), total = kinds.reduce((s, k) => s + ENEMIES[k].w, 0);
  const kind = () => { let v = r() * total; for (const k of kinds) if ((v -= ENEMIES[k].w) <= 0) return k; return kinds[0]; };
  for (const o of rooms) {
    if (o === start) continue;
    if (r() < .55) props.push({ k: 'chest', p: spot(o) });
    if (o !== end && r() < .28) props.push({ k: 'shrine', p: spot(o), b: ri(0, 3) });
    const n = o === end ? 1 : ri(2, 3);
    for (let i = 0; i < n; i++) { const [x, y] = spot(o), elite = o !== end && r() < .16 + Math.min(.14, depth * .006), main = kind(), list = []; for (let k = ri(4, 6); k--;) list.push(r() < .65 ? main : kind()); packs.push({ x, y, elite, list }); }
  }
  return { seed, depth, g, N, rooms, start: [c(start.cx), c(start.cy)], end: [c(end.cx), c(end.cy)], props: props.map((p) => ({ k: p.k, b: p.b, x: p.p[0], y: p.p[1] })), packs };
}
// Поле расстояний до источников в клетках (волна), по нему враги обходят стены.
export function field({ g, N }, src, max = 1e9) {
  const d = new Int16Array(N * N).fill(-1), q = [];
  for (const [x, y] of src) { const i = y * N + x; if (d[i] < 0) { d[i] = 0; q.push(i); } }
  for (let h = 0; h < q.length; h++) { const i = q[h], v = d[i] + 1; if (v > max) continue; for (const o of [1, -1, N, -N]) { const j = i + o; if (g[j] && d[j] < 0) { d[j] = v; q.push(j); } } }
  return d;
}
export const solid = (m, x, y) => { const a = Math.floor(x / T), b = Math.floor(y / T); return a < 0 || b < 0 || a >= m.N || b >= m.N || !m.g[b * m.N + a]; };
// Сдвигает круг с учётом стен, скользит вдоль них.
export function move(m, o, dx, dy, r) {
  r = Math.min(r, 20); const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 12)); let hit = false; dx /= n; dy /= n;
  const free = (x, y) => !solid(m, x - r, y - r) && !solid(m, x + r, y - r) && !solid(m, x - r, y + r) && !solid(m, x + r, y + r);
  for (let k = n; k--;) { if (free(o.x + dx, o.y)) o.x += dx; else hit = true; if (free(o.x, o.y + dy)) o.y += dy; else hit = true; }
  return hit;
}
export function sees(m, x0, y0, x1, y1) {
  const d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d / 7); for (let i = 1; i < n; i++) if (solid(m, x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n)) return false; return true;
}
