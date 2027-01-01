// Проверка сложности ботами: node tools/balance.js warrior mage ranger mage+warrior …
// SEEDS=12 — точнее, но втрое дольше. Боты не уворачиваются и не тратят золото. Печатает по глубинам: полосок здоровья потеряно на игрока / падений на игрока / секунд.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { availableParallelism } from 'node:os';
import * as D from '../js/data.js'; import * as H from '../js/hero.js'; import * as M from '../js/map.js'; import { Sim } from '../js/sim.js'; import { pathTo } from '../js/tree.js';
const GOAL = { mage: ['0s0', '0c0n', '0c1n', '0c3n', '5c2n', '0c2n', '4c1n', '5c0n'], ranger: ['2s0', '2c0n', '2c1n', '2c3n', '2c2n', '3c2n', '2k0', '1c0n'], warrior: ['4s0', '4c1n', '4c0n', '4c2n', '3c1n', '3c2n', '4c3n', '5c0n'] }, T = 48, dt = 1 / 30;
function play(team, seed, maxD, budget) {
  const t0 = Date.now(), bots = team.map((c, i) => ({ id: 'b' + i, h: H.newHero('b', c), r: D.CLASSES[c].basic.range }));
  const info = (b) => ({ name: 'b', cls: b.h.cls, level: b.h.level, s: H.derive(b.h), slots: b.h.slots, runes: b.h.runes });
  for (let d = 1; d <= maxD; d++) {
    const m = M.makeMap(d * 77 + seed, d), s = new Sim(m); let taken = 0, downs = 0, t = 0, flow = null, ft = 0; for (const b of bots) { b.p = s.addPlayer(b.id, info(b)); b.pot = b.mp = 3; b.k = 0; }
    for (; t < 400 && !s.finished; t += dt) {
      if (Date.now() - t0 > budget) return;
      const lead = bots.find((b) => !b.p.down)?.p; if (lead && t > ft) { ft = t + .5; let g = null; const hurt = bots.find((b) => b.p.down); if (hurt) g = [hurt.p.x, hurt.p.y]; else if (s.portal) g = [s.portal.x, s.portal.y]; else { g = m.end; const f = M.field(m, [[lead.x / T | 0, lead.y / T | 0]]); let best = 1e9; for (const e of s.enemies.values()) { let v = f[(e.y / T | 0) * m.N + (e.x / T | 0)]; if (v >= 0 && (v += e.boss ? 500 : 0) < best) { best = v; g = [e.x, e.y]; } } } flow = g && { g, f: M.field(m, [[g[0] / T | 0, g[1] / T | 0]]) }; }
      for (const b of bots) {
        const p = b.p; if (p.down) continue; let e = null, bd = 1e9; for (const q of s.enemies.values()) { if (q.bur) continue; const v = Math.hypot(q.x - p.x, q.y - p.y); if (v < bd && v < 520 && M.sees(m, p.x, p.y, q.x, q.y)) { bd = v; e = q; } }
        const dry = b.h.cls === 'mage' && p.res < Math.min(...b.h.slots.filter(Boolean).map((k) => H.skillCost(D.SKILLS[k].cost, b.h.level))), melee = b.h.cls === 'warrior' || dry, rg = (b.h.cls === 'mage' && !dry ? 380 : b.r) * (!melee && t % 20 > 12 ? .6 : 1), sp = p.s.speed * dt * (1 + (p.bt?.ms || 0)); let x = 0, y = 0;
        if (e && bd < rg * 1.05) { if (!melee && bd < 200) { const w = Math.atan2(p.y - e.y, p.x - e.x) + Math.sin(t) * .9; x = Math.cos(w); y = Math.sin(w); } else if (melee && bd > e.r + 45) { x = (e.x - p.x) / bd; y = (e.y - p.y) / bd; } }
        else if (flow) { const i = p.x / T | 0, j = p.y / T | 0, v = flow.f[j * m.N + i]; if (v > 0) for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (flow.f[(j + c) * m.N + i + a] === v - 1) { const X = (i + a) * T + 24 - p.x, Y = (j + c) * T + 24 - p.y, l = Math.hypot(X, Y) || 1; x = X / l; y = Y / l; break; } if (v === 0) { x = (flow.g[0] - p.x) / 20; y = (flow.g[1] - p.y) / 20; } }
        const o = { x: p.x, y: p.y }; if (!(p.leap > 0)) M.move(m, o, x * sp, y * sp, 13); s.input(b.id, { x: o.x, y: o.y, ax: e?.x ?? p.x + x, ay: e?.y ?? p.y + y, atk: !!e && bd < rg * 1.1 });
        if (e && bd < 360 && Math.random() < .35) s.cast(b.id, Math.random() * 4 | 0); if (p.hp < p.s.maxHp * .4 && b.pot > 0) { b.pot--; s.potion(b.id); } if (p.res < p.s.resMax * .25 && e && b.mp > 0) { b.mp--; s.manaPotion(b.id); }
      }
      s.step(dt); const o = s.drain(); for (const f of o.fx) if (f[0] === 'h') taken += f[2] / s.players.get(f[1]).s.maxHp;
      for (const [to, e] of o.ev) { if (e.k === 'down') downs++; for (const b of bots) if (!to || to === b.id) {
        const got = (k) => b.h.bag.push(...H.rollDrops(k, d, 0, b.h.cls)); if (e.k === 'leap' || e.k === 'warp') { b.p.x = e.x; b.p.y = e.y; if (e.k === 'warp') b.pot = b.mp = 3; } if (e.k === 'chest') { got('chest'); b.pot = Math.min(3, b.pot + 1); b.mp = Math.min(3, b.mp + 1); }
        if (e.k === 'clear') { got('guard'); if (H.addXp(b.h, D.mobXp(d) * 14)) s.setInfo(b.id, info(b)); }
        if (e.k === 'kill') { if (++b.k % H.KILLS_PER_POTION === 0) { b.pot = Math.min(3, b.pot + 1); b.mp = Math.min(3, b.mp + 1); } got(e.b > 1 ? 'boss' : e.b ? 'guard' : e.el ? 'elite' : 'mob'); if (H.addXp(b.h, D.mobXp(d) * D.ENEMIES[e.t].xp * (e.b ? (e.b > 1 ? 30 : 14) : e.el ? 5 : 1))) s.setInfo(b.id, info(b)); }
      } }
    }
    console.log(d, taken / bots.length, downs / bots.length, t);
    for (const { h } of bots) { H.autoAttr(h); for (const i of h.bag) if (H.itemScore(i, h.cls) > H.itemScore(h.eq[i.slot], h.cls)) h.eq[i.slot] = i; h.bag = []; while (H.points(h) > 0) { const g = GOAL[h.cls].find((x) => !h.talents.includes(x)); if (!g) break; h.talents.push(pathTo(h.cls, h.talents, g)[0]); } for (const k of D.CLASSES[h.cls].skills) for (let i = 0; i < 3; i++) if (H.runeOpen(h, k, i)) h.runes[k] = i; }
  }
}
if (process.argv[2] === '--one') play(process.argv[3].split('+'), +process.argv[4], 8, 25000);
else {
  const teams = process.argv.slice(2).length ? process.argv.slice(2) : ['warrior', 'mage', 'ranger'], jobs = teams.flatMap((t) => [5, 900, 77, 4242, 31, 612, 1999, 8080, 123, 456, 789, 1011].slice(0, +process.env.SEEDS || 4).map((s) => [t, s])), res = {};
  const work = async () => { for (let j; (j = jobs.shift());) await new Promise((ok) => { let out = ''; const c = spawn(process.execPath, [fileURLToPath(import.meta.url), '--one', j[0], j[1]], { stdio: ['ignore', 'pipe', 'inherit'] }); c.stdout.on('data', (x) => out += x); c.on('close', () => { for (const l of out.trim().split('\n').filter(Boolean)) { const [d, ...v] = l.split(' ').map(Number); ((res[j[0]] ||= {})[d] ||= []).push(v); } ok(); }); }); };
  await Promise.all(Array.from({ length: Math.max(2, availableParallelism() - 2) }, work));
  for (const t of teams) console.log(t.padEnd(22), Object.entries(res[t] || {}).map(([d, r]) => `${d}: ${r[0].map((_, i) => (r.reduce((s, x) => s + x[i], 0) / r.length).toFixed(i === 2 ? 0 : 1)).join('/')}`).join(' | '));
}
