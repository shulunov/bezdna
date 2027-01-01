// Подземелье: одинаковое у всех игроков, потому что строится из числа seed.
import { ENEMIES } from './data.js';
import { levelOf } from './story.js';
export const T = 48; // размер клетки
export const rng = (a) => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// Постоянные места сюжета: комнаты [x, y, ширина, высота], первая — начало, последняя — конец; связи; стены внутри
const PLANS = {
  chapel: { rooms: [[26, 50, 10, 8], [22, 18, 18, 27], [5, 22, 12, 12], [45, 22, 12, 12], [24, 3, 14, 10]], links: [[0, 1], [1, 2], [1, 3], [1, 4]], packs: [0, 3, 2, 2, 0], altars: [[31, 20], [11, 28], [51, 28]],
    blocks: [23, 26, 35, 38, 41].flatMap((y) => [[24, y, 5, 1], [33, y, 5, 1]]) }, // скамьи
  yard: { rooms: [[26, 50, 10, 9], [8, 33, 15, 11], [39, 33, 15, 11], [20, 5, 23, 20]], links: [[0, 1], [0, 2], [1, 3], [2, 3]], packs: [0, 3, 3, 0], urns: [[25, 9], [37, 9], [31, 13]], blocks: [[30, 9, 3, 2]], tree: [31, 10] },
};
export function makeMap(seed, depth) {
  const st = levelOf(depth); return st ? storyMap(seed, depth, st) : wildMap(seed, depth);
}
function wildMap(seed, depth) {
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
  const m = { seed, depth, g, N, rooms, start: [c(start.cx), c(start.cy)], end: [c(end.cx), c(end.cy)], props: props.map((p) => ({ k: p.k, b: p.b, x: p.p[0], y: p.p[1] })), packs, graves: [], decor: [] }; m.check = gate(m, end); return m;
}
// Место перед комнатой босса: сюда возвращается погибшая группа
function gate(m, end) {
  const { N } = m, cell = (p) => [Math.floor(p[0] / T), Math.floor(p[1] / T)], f = field(m, [cell(m.end)]); let [x, y] = cell(m.start), ok = [x, y];
  const inside = (a, b) => a >= end.x - 2 && b >= end.y - 2 && a < end.x + end.w + 2 && b < end.y + end.h + 2;
  for (let v = f[y * N + x]; v > 0; v--) { const n = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [x + a, y + b]).find(([a, b]) => f[b * N + a] === v - 1); if (!n || inside(...n)) break; [x, y] = n; ok = n; }
  return [ok[0] * T + T / 2, ok[1] * T + T / 2];
}
// Уровень сюжета: открытые места шире обычных, у конца всегда большая площадка
function storyMap(seed, depth, st) {
  const r = rng(seed), ri = (a, b) => a + Math.floor(r() * (b - a + 1)), plan = PLANS[st.plan], N = plan ? 62 : 68, g = new Uint8Array(N * N), half = st.open ? 2 : 1, flip = plan && r() < .5, fx = (x, w = 1) => flip ? N - x - w : x;
  const room = (x, y, w, h) => ({ x, y, w, h, cx: x + (w >> 1), cy: y + (h >> 1) }), dig = (x, y) => { if (x > 0 && y > 0 && x < N - 1 && y < N - 1) g[y * N + x] = 1; }; let rooms = [];
  if (plan) rooms = plan.rooms.map(([x, y, w, h]) => room(fx(x, w), y, w, h));
  else {
    const put = (w, h) => { const x = ri(2, N - w - 3), y = ri(2, N - h - 3); if (!rooms.some((o) => x < o.x + o.w + 4 && o.x < x + w + 4 && y < o.y + o.h + 4 && o.y < y + h + 4)) rooms.push(room(x, y, w, h)); };
    put(18, 16); for (let k = 0; k < 700 && rooms.length < 8; k++) put(ri(10, 15), ri(10, 13));
    const far = (o) => Math.abs(o.cx - rooms[0].cx) + Math.abs(o.cy - rooms[0].cy), a = rooms[0], s = rooms.slice(1).reduce((p, q) => far(q) > far(p) ? q : p); rooms = [s, ...rooms.filter((o) => o !== a && o !== s), a];
  }
  for (const o of rooms) for (let y = o.y; y < o.y + o.h; y++) for (let x = o.x; x < o.x + o.w; x++) dig(x, y);
  const hall = (a, b) => { let x = a.cx, y = a.cy; const X = () => { while (x !== b.cx) { x += Math.sign(b.cx - x); for (let k = -half; k <= half; k++) dig(x, y + k); } for (let k = -half; k <= half; k++) for (let l = -half; l <= half; l++) dig(x + k, y + l); }, Y = () => { while (y !== b.cy) { y += Math.sign(b.cy - y); for (let k = -half; k <= half; k++) dig(x + k, y); } for (let k = -half; k <= half; k++) for (let l = -half; l <= half; l++) dig(x + k, y + l); }; if (r() < .5) { X(); Y(); } else { Y(); X(); } };
  if (plan) for (const [a, b] of plan.links) hall(rooms[a], rooms[b]);
  else { const inn = [rooms[0]], left = rooms.slice(1), D = (a, b) => Math.abs(a.cx - b.cx) + Math.abs(a.cy - b.cy); while (left.length) { let best = null; for (const a of inn) for (const b of left) if (!best || D(a, b) < D(...best)) best = [a, b]; hall(...best); inn.push(best[1]); left.splice(left.indexOf(best[1]), 1); } }
  const start = rooms[0], end = rooms.at(-1), c = (v) => v * T + T / 2, props = [], packs = [], graves = [], decor = [];
  for (const [x, y, w, h] of plan?.blocks || []) for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) g[(y + j) * N + fx(x + i)] = 0;
  if (!plan && st.boss) for (const [a, b] of [[4, 4], [13, 4], [4, 11], [13, 11]]) { g[(end.y + b) * N + end.x + a] = 0; decor.push({ k: 'cage', x: c(end.x + a), y: c(end.y + b) }); }
  const spot = (o) => { for (let k = 0; k < 60; k++) { const x = ri(o.x + 1, o.x + o.w - 2), y = ri(o.y + 1, o.y + o.h - 2); if (g[y * N + x]) return [c(x), c(y)]; } return [c(o.cx), c(o.cy)]; };
  const kinds = Object.entries(st.kinds), total = kinds.reduce((s, [, w]) => s + w, 0), kind = () => { let v = r() * total; for (const [k, w] of kinds) if ((v -= w) <= 0) return k; return kinds[0][0]; };
  const DEAD = ['zombie', 'rotter', 'crawler'];
  rooms.forEach((o, i) => {
    if (st.open && o !== start) for (let y = o.y + 1; y < o.y + o.h - 1; y += 3) for (let x = o.x + 1; x < o.x + o.w - 1; x += 3) if (r() < (o === end && Math.hypot(x - o.cx, y - o.cy) < 5 ? 0 : .5) && g[y * N + x]) { const q = { x: c(x), y: c(y) }; graves.push(q); decor.push({ k: 'grave', ...q, b: ri(0, 3) }); }
    if (o === start) return; if (o !== end) { if (r() < .5) { const [x, y] = spot(o); props.push({ k: 'chest', x, y }); } if (r() < .28) { const [x, y] = spot(o); props.push({ k: 'shrine', x, y, b: ri(0, 3) }); } }
    for (let k = ri(1, 3); k--;) { const [x, y] = spot(o); props.push({ k: 'crate', x, y, b: ri(0, 2) }); }
    for (let k = plan ? plan.packs[i] : o === end ? 0 : 2 + (r() < .7); k--;) { // стая: либо обычная, либо лежит в могилах и встаёт при подходе
      const [x, y] = spot(o), bury = r() < st.bury, elite = !bury && r() < .16 + depth * .006, main = kind(), list = []; for (let n = ri(6, 8); n--;) { let q = r() < .6 ? main : kind(); if (bury && !DEAD.includes(q)) q = 'zombie'; list.push(q); } packs.push({ x, y, elite, list, bury });
    }
  });
  for (const [i, [x, y]] of (plan?.altars || []).entries()) packs.push({ x: c(fx(x)), y: c(y), list: ['altar'], altar: i + 1 });
  for (const [x, y] of plan?.urns || []) props.push({ k: 'urn', x: c(fx(x)), y: c(y) });
  if (plan?.tree) decor.push({ k: 'bigtree', x: c(fx(plan.tree[0])), y: c(plan.tree[1]) });
  if (st.tale === 'guards') for (let i = 0; i < 4; i++) decor.push({ k: 'body', x: c(end.cx) + (i - 1.5) * 52, y: c(end.cy) + (i % 2 ? 40 : -34) });
  const m = { seed, depth, g, N, rooms, start: [c(start.cx), c(start.cy)], end: [c(end.cx), c(end.cy)], props, packs, graves, decor, open: !!st.open }; m.check = gate(m, end); return m;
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
