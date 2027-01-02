// Симуляция боя. Работает только у ведущего (и в одиночной игре); гости получают снимки.
import { CLASSES, ENEMIES, BOSSES, POTION, QUIVER, ELITE, biomeOf, BIOMES, isBossDepth, mobHp, mobDmg } from './data.js';
import { skillAt } from './hero.js';
import { levelOf } from './story.js';
import { STORY_BOSS, foeZone } from './bosses.js';
import { T, field, solid, move, sees } from './map.js';

const rnd = (a = 1, b = 0) => b + Math.random() * (a - b), pick = (a) => a[Math.floor(Math.random() * a.length)];
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), R = Math.round;
export const SHRINES = [['Святилище силы', { dmg: .3 }], ['Святилище ветра', { ms: .25 }], ['Святилище ярости', { aspd: .3, cdr: .3 }], ['Святилище камня', { armor: .6 }]];

// Кооператив: за каждого игрока сверх первого у врагов +100% здоровья и +40% урона.
export const COOP = { hp: 1, dmg: .4 };

export class Sim {
  constructor(map) {
    Object.assign(this, { map, depth: map.depth, t: 0, players: new Map(), enemies: new Map(), projs: new Map(), zones: [], traps: [], queue: [], fx: [], ev: [], props: map.props.map((p) => ({ ...p, open: 0 })), portal: null, next: 1, field: null, fieldT: 0, scale: 1, power: 1, done: false, wipeT: 0, boss: null, check: null, mark: null, corpses: [], lvl: levelOf(map.depth), wave: 0, broke: 0 });
    this.goal = this.lvl?.goal || { k: 'boss' };
    if (this.lvl) { for (const p of map.packs) this.pack(p); if (this.lvl.boss) this.spawnStoryBoss(this.lvl.boss); return; }
    for (const p of map.packs) {
      const boss = p === map.packs.find((q) => q.x === p.x && q.y === p.y) && Math.hypot(p.x - map.end[0], p.y - map.end[1]) < 8 * T && !this.boss && this.isEndRoom(p);
      if (boss) { this.spawnBoss(); continue; }
      const pack = this.next++; p.list.forEach((k, i) => this.spawn(k, p.x + rnd(60, -60), p.y + rnd(60, -60), { pack, elite: p.elite && i === 0 }));
    }
    if (!this.boss) this.spawnBoss();
  }
  pack(p) {
    if (p.altar) { const e = this.spawn('altar', p.x, p.y, { awake: true }); e.altar = p.altar; return; }
    const pack = this.next++; p.list.forEach((k, i) => { let x = p.x + rnd(60, -60), y = p.y + rnd(60, -60); if (p.bury) { const g = this.map.graves.filter((q) => dist(q, p) < 260); if (g.length) { const q = pick(g); x = q.x + rnd(14, -14); y = q.y + 18; } } const e = this.spawn(k, x, y, { pack, elite: p.elite && i === 0 }); if (p.bury) e.bur = 1; });
  }
  spawnStoryBoss(id) {
    const b = STORY_BOSS[id], [x, y] = this.map.end, e = this.spawn('zombie', x, y);
    Object.assign(e, { k: id, boss: b.lvl, story: id, name: b.n, art: b.art, sp: b.sp, r: b.r, size: 1, ai: 'boss', dt: b.dt, dmg: mobDmg(this.depth) * b.dmg * this.power, mh: mobHp(this.depth) * b.hp * this.scale, cd: 1.5, melee: 0 }); e.hp = e.mh; this.boss = e;
  }
  // Мертвец выбирается из земли: сначала шевелится могила, потом он встаёт
  rise(k, x, y, o = {}) { const e = this.spawn(k, x, y, { awake: true, home: [x, y], ...o }); e.bur = 2; e.riseT = this.t + rnd(1.5, .9); return e; }
  tale(id) { this.ev.push([null, { k: 'tale', id }]); }
  pull(p, x, y, t) { p.leap = t; this.ev.push([p.id, { k: 'leap', x, y, t }]); }
  isEndRoom(p) { const o = this.map.rooms.find((q) => q.cx * T + T / 2 === this.map.end[0] && q.cy * T + T / 2 === this.map.end[1]); return o && p.x >= o.x * T && p.x <= (o.x + o.w) * T && p.y >= o.y * T && p.y <= (o.y + o.h) * T; }
  spawn(k, x, y, o = {}) {
    const d = ENEMIES[k], e = { id: this.next++, k, x, y, r: d.r, sp: d.sp * rnd(1.1, .9), ai: d.ai, dt: d.dt || 'phys', look: d.look, flank: d.flank && (Math.random() < .5 ? 1 : -1), guard: d.guard, face: 0, dmg: mobDmg(this.depth) * d.dmg * this.power * (this.lvl?.dmg || 1), mh: mobHp(this.depth) * d.hp * this.scale, cd: rnd(1), wind: 0, chill: 0, froz: 0, stun: 0, shock: 0, dots: [], pack: o.pack, awake: !!o.awake, look2: rnd(.3), aff: [], size: 1, minion: o.minion };
    if (solid(this.map, x, y)) { [e.x, e.y] = o.home || this.map.end; if (o.pack && this.enemies.size) { const f = [...this.enemies.values()].find((q) => q.pack === o.pack); if (f) { e.x = f.x; e.y = f.y; } } }
    if (o.elite) {
      const pool = Object.keys(ELITE); for (let n = 1 + (this.depth > 4) + (this.depth > 14); n--;) e.aff.push(...pool.splice(Math.floor(rnd(pool.length)), 1));
      e.elite = 1; e.size = 1.5; e.r *= 1.35; e.mh *= 4.5 * (e.aff.includes('tough') ? 1.7 : 1); e.dmg *= 1.35; if (e.aff.includes('swift')) e.sp *= 1.45; if (e.aff.includes('shielded')) e.sh = e.mh * .4;
    }
    e.hp = e.mh; this.enemies.set(e.id, e); return e;
  }
  spawnBoss() {
    const big = isBossDepth(this.depth), i = BIOMES.indexOf(biomeOf(this.depth)), b = BOSSES[i], [x, y] = this.map.end;
    const k = pick(['zombie', 'brute', 'archer']), e = this.spawn(k, x, y);
    Object.assign(e, { boss: big ? 2 : 1, name: big ? b.n : `Страж глубины: ${ENEMIES[k].n}`, art: big ? b.art : null, sp: big ? b.sp : 78, r: big ? b.r : 26, size: big ? 1 : 2, ai: 'boss', dt: big ? b.dt : 'phys', moves: big ? b.moves : [pick(['charge', 'slam']), pick(['ring', 'spray', 'summon'])], dmg: mobDmg(this.depth) * (big ? 1.7 : 1.4) * this.power, mh: mobHp(this.depth) * (big ? 46 : 20) * this.scale, cd: 2, melee: 0 });
    e.hp = e.mh; this.boss = e;
  }
  rescale() { const n = Math.max(1, this.players.size) - 1, s = 1 + COOP.hp * n, w = 1 + COOP.dmg * n, q = s / this.scale, u = w / this.power; this.scale = s; this.power = w; for (const e of this.enemies.values()) { e.dmg *= u; e.mh *= q; e.hp *= q; if (e.sh) e.sh *= q; } }

  addPlayer(id, info) {
    const [x, y] = this.map.start, p = { id, x: x + rnd(30, -30), y: y + rnd(30, -30), ax: x, ay: y, atk: false, cds: {}, atkT: 0, buffs: {}, auras: [], inv: 2, still: 0, phantom: 0, down: false, rev: 0, dashCd: 0, wind2: 0, fg: 0, arr: info.arr ?? 1e9 };
    this.players.set(id, p); this.setInfo(id, info); p.hp = p.s.maxHp; p.res = p.s.resMax; this.rescale(); return p;
  }
  removePlayer(id) { if (this.players.delete(id) && this.players.size) this.rescale(); }
  setInfo(id, { name, cls, level, s, slots, runes, sk }) {
    const p = this.players.get(id); if (!p) return; const k = p.s ? p.hp / p.s.maxHp : 1;
    Object.assign(p, { name, cls, level, s, slots, runes, sk }); p.hp = Math.min(s.maxHp, k * s.maxHp || 0); p.t = { ...s.t };
  }
  input(id, i) {
    const p = this.players.get(id); if (!p || p.down) return;
    if (Number.isFinite(i.x) && Number.isFinite(i.y) && !solid(this.map, i.x, i.y)) { if (Math.hypot(i.x - p.x, i.y - p.y) > .5) p.still = 0; p.x = i.x; p.y = i.y; }
    if (Number.isFinite(i.ax) && Number.isFinite(i.ay)) { p.ax = i.ax; p.ay = i.ay; } p.atk = !!i.atk;
  }
  later(t, f) { this.queue.push([this.t + t, f]); }
  buff(p, src, k, v, dur) { p.buffs[src + k] = { k, v, end: this.t + dur * (1 + p.s.t.buff) }; }
  near(x, y, r, f) { for (const e of this.enemies.values()) if (!e.dead && !e.bur && Math.hypot(e.x - x, e.y - y) < r + e.r) f(e); }
  smash(x, y, r) { for (const o of this.props) if (o.k === 'crate' && !o.open && Math.hypot(o.x - x, o.y - y) < r + 12) this.crack(o); }
  crack(o) { o.open = 1; this.ev.push([null, { k: 'crate', x: o.x, y: o.y, d: this.depth }]); }

  // ───── действия игрока
  dash(id) {
    const p = this.players.get(id); if (!p || p.down || p.dashCd > 0) return; p.dashCd = 1.8; p.inv = Math.max(p.inv, .32); if (p.s.pw.phantom) p.phantom = this.t + 2.2;
    if (p.s.pw.firedash) for (let i = 0; i < 5; i++) this.later(i * .05, () => this.ground(p, p.x, p.y, 42, 2.5, 'fire', .35));
  }
  potion(id, z = 0) {
    const p = this.players.get(id); if (!p || p.down || p.sipH > this.t) return; const all = p.s.pw.twinpotion, heal = POTION.sizes[z]?.heal || .15;
    for (const q of all ? this.players.values() : [p]) if (!q.down) { q.sipH = this.t + POTION.sec; q.healH = heal; q.hp = Math.min(q.s.maxHp, q.hp + q.s.maxHp * heal * POTION.now); this.fx.push(['heal', R(q.x), R(q.y)]); if (all) this.buff(q, 'pot', 'dmg', .3, 5); }
  }
  manaPotion(id, z = 0) { const p = this.players.get(id); if (!p || p.down || p.sipM > this.t) return; p.sipM = this.t + POTION.sec; p.healM = POTION.sizes[z]?.heal || .15; p.res = Math.min(p.s.resMax, p.res + p.s.resMax * p.healM * POTION.now); this.fx.push(['up', R(p.x), R(p.y)]); }
  arrows(id, n) { const p = this.players.get(id); if (p) p.arr = Math.min(QUIVER.max, p.arr + Math.max(0, n | 0)); }
  cast(id, slot) {
    const p = this.players.get(id), sk = p && p.slots[slot]; if (!sk || p.down || p.leap > 0) return;
    const a = skillAt(p, sk); if (p.cds[sk] > 0 || p.sk && !p.sk[sk] || a.ar > p.arr) return;
    const gift = p.s.pw.insight && ((p.casts || 0) + 1) % 5 === 0;
    if (gift) a.mul *= 1.5; else if (p.s.pw.bloodcast) { const c = p.s.maxHp * .04; if (p.hp <= c + 1) return; p.hp -= c; } else { const c = a.cost; if (p.res < c) return; p.res -= c; }
    if (a.ar) p.arr -= a.ar; p.casts = (p.casts || 0) + 1; if (p.s.pw.runeblade) p.rune = 1;
    p.cds[sk] = a.cd / (p.s.cdr + (p.bt?.cdr || 0)); this.exec(p, a); if (p.s.pw.echo && Math.random() < .2) this.later(.22, () => !p.down && this.exec(p, a, true));
  }
  exec(p, a, echo) {
    const aoe = 1 + p.t.aoe, r = (a.r || 0) * aoe, atk = { ...a, p }, ang = Math.atan2(p.ay - p.y, p.ax - p.x);
    const tgt = (range) => { const d = Math.min(range, Math.hypot(p.ax - p.x, p.ay - p.y)); return [p.x + Math.cos(ang) * d, p.y + Math.sin(ang) * d]; };
    if (a.selfBuff) this.buff(p, a.id, ...a.selfBuff);
    switch (a.kind) {
      case 'cone': { this.smash(p.x, p.y, r); this.fx.push(['cone', R(p.x), R(p.y), +ang.toFixed(2), R(r), a.arc]); this.near(p.x, p.y, r, (e) => { let d = Math.atan2(e.y - p.y, e.x - p.x) - ang; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) < a.arc || dist(e, p) < e.r + 20) this.hit(e, atk); }); break; }
      case 'proj': { const n = a.n1 + (a.tags.includes('proj') ? R(p.t.projN) : 0); for (let i = 0; i < n; i++) { const w = ang + (i - (n - 1) / 2) * a.spread; this.shoot({ x: p.x + Math.cos(w) * 14, y: p.y + Math.sin(w) * 14, w, a: atk, sp: a.speed, life: a.life, size: a.size * (a.tags.includes('area') ? 1 + p.t.aoe / 2 : 1), look: a.look, pierce: (a.pierce || 0) + R(p.t.pierce) }); } break; }
      case 'nova': { const go = () => { this.smash(p.x, p.y, r); this.fx.push(['nova', R(p.x), R(p.y), R(r), a.dt]); this.near(p.x, p.y, r, (e) => this.hit(e, atk)); }; go(); if (a.again) this.later(.5, go); break; }
      case 'spin': case 'aura': p.auras = p.auras.filter((u) => u.id !== a.id || echo); p.auras.push({ id: a.id, a: atk, r, end: this.t + a.dur * (a.kind === 'aura' ? 1 + p.s.t.buff : 1), next: 0 }); this.fx.push(['aura', p.id, a.kind === 'spin' ? 0 : a.strike ? 2 : 1, R(r), a.dur, a.dt]); break;
      case 'buff': for (const q of this.players.values()) if (!q.down && (q === p || !a.self && dist(p, q) < a.r)) { for (const [k, v, d] of a.buffs) this.buff(q, a.id, k, v, d); if (a.heal) q.hp = Math.min(q.s.maxHp, q.hp + q.s.maxHp * a.heal); this.fx.push(['up', R(q.x), R(q.y)]); }
        if (a.scare) this.near(p.x, p.y, 260 * aoe, (e) => this.stun(e, a.scare)); this.fx.push(['nova', R(p.x), R(p.y), 200, 'up']); break;
      case 'leap': {
        let [x, y] = tgt(a.range); const d = Math.hypot(x - p.x, y - p.y), n = Math.ceil(d / 10); const box = (u, v) => solid(this.map, u - 14, v - 14) || solid(this.map, u + 14, v - 14) || solid(this.map, u - 14, v + 14) || solid(this.map, u + 14, v + 14);
        const x0 = p.x, y0 = p.y; for (let i = n; i >= 0; i--) { const u = x0 + (x - x0) * (n ? i / n : 0), v = y0 + (y - y0) * (n ? i / n : 0); if (!box(u, v)) { x = u; y = v; break; } if (!i) { x = x0; y = y0; } }
        p.leap = .42; p.inv = Math.max(p.inv, .55); this.ev.push([p.id, { k: 'leap', x, y, t: .42 }]);
        const land = () => { this.fx.push(['nova', R(x), R(y), R(r), a.dt]); this.near(x, y, r, (e) => this.hit(e, atk)); }; this.later(.42, land); if (a.again) this.later(.95, land); break;
      }
      case 'chain': {
        const [x, y] = tgt(a.range); let best = null, bd = 1e9; this.near(x, y, 170, (e) => { const d = Math.hypot(e.x - x, e.y - y); if (d < bd && dist(e, p) < a.range * 1.25) { bd = d; best = e; } });
        let from = p, cur = best; const seen = new Set(); if (!cur) { this.fx.push(['bolt', R(p.x), R(p.y), R(x), R(y)]); break; }
        for (let i = 0; i <= a.jumps + R(p.t.projN) && cur; i++) { this.fx.push(['bolt', R(from.x), R(from.y), R(cur.x), R(cur.y)]); seen.add(cur.id); from = cur; const c = cur; cur = null; bd = 1e9; this.near(c.x, c.y, a.hop, (e) => { const d = dist(e, c); if (!seen.has(e.id) && d < bd) { bd = d; cur = e; } }); this.hit(c, atk); } break;
      }
      case 'drop': { const [x, y] = tgt(a.range); for (let i = 0; i < (a.count || 1); i++) { const u = x + (i ? rnd(130, -130) : 0), v = y + (i ? rnd(130, -130) : 0); this.later(i * .16, () => { this.fx.push(['fall', R(u), R(v), R(r), a.delay, a.dt]); this.later(a.delay, () => { this.boom(u, v, r, atk); if (a.ground) this.ground(p, u, v, r * .8, a.ground, a.dt, .35); }); }); } break; }
      case 'zone': { const [x, y] = tgt(a.range); this.zones.push({ x, y, r, a: atk, end: this.t + a.dur, tick: a.tick, next: 0 }); this.fx.push(['zone', R(x), R(y), R(r), a.dur, a.dt, 1]); break; }
      case 'trap': for (let i = 0, n = a.count || 1; i < n; i++) { const w = i * 6.28 / n, o = n > 1 ? 48 : 0, x = p.x + Math.cos(w) * o, y = p.y + Math.sin(w) * o; if (!solid(this.map, x, y)) this.traps.push({ id: this.next++, x, y, r, a: atk, arm: this.t + .4, end: this.t + a.life, dt: a.dt }); } if (this.traps.length > 18) this.traps.splice(0, this.traps.length - 18); break;
    }
  }
  shoot(o) { const q = { id: this.next++, x: o.x, y: o.y, vx: Math.cos(o.w) * o.sp, vy: Math.sin(o.w) * o.sp, life: o.life, max: o.life, size: o.size, look: o.look, a: o.a, foe: o.foe, pierce: o.pierce || 0, hits: new Set(), bounce: o.a?.bounce || 0, sub: o.sub, home: o.home, nextS: 0 }; this.projs.set(q.id, q); this.sendProj(q); return q; }
  sendProj(q) { this.fx.push(['p', q.id, R(q.x), R(q.y), R(q.vx), R(q.vy), +q.life.toFixed(2), q.look, R(q.size)]); }
  boom(x, y, r, a) { this.smash(x, y, r); this.fx.push(['boom', R(x), R(y), R(r), a.dt]); this.near(x, y, r, (e) => this.hit(e, a)); }
  ground(p, x, y, r, dur, dt, mul) { this.zones.push({ x, y, r, a: { p, dt, tags: ['area'], mul, soft: 1 }, end: this.t + dur, tick: .5, next: this.t + .2 }); this.fx.push(['zone', R(x), R(y), R(r), dur, dt, 0]); }
  stun(e, t) { if (e.altar) return; e.stun = Math.max(e.stun, t * (e.boss ? .25 : e.elite ? .6 : 1)); if (!e.boss) e.wind = 0; }

  // ───── урон по врагам
  hit(e, a) {
    if (e.dead || e.bur) return; const p = a.p, t = p.t, w = p.s.pw; this.wake(e);
    let v = p.s.w * (a.basic ? p.s.atk : 1) * a.mul * rnd(1.1, .9) * Math.max(.1, 1 + t.dmg + t[a.dt] + a.tags.reduce((s, k) => s + t[k], 0));
    if (w.glass) v *= 1.5; if (w.barrage && a.tags.includes('proj')) v *= .75; if (w.berserk) v *= 1 + .7 * (1 - p.hp / p.s.maxHp); if (w.iceheart && (e.chill > 0 || e.froz > 0)) v *= 1.4;
    if (w.sniper) v *= .8 + .8 * Math.min(1, Math.max(0, (dist(e, p) - 110) / 330)); if (w.statue && p.still > 1) v *= 1.4; if (p.phantom > this.t) v *= 1.6; if (w.execute && e.hp < e.mh * .25) v *= 2; if (w.gianthunter && (e.boss || e.elite)) v *= 1.4; if (p.led) v *= 1.15; if (e.shock > 0) v *= 1.2; if (w.firststrike && e.hp >= e.mh) v *= 1.6; if (w.rupture && e.dots.some((d) => d.dt === 'phys')) v *= 1.2;
    if (e.guard && !(e.stun > 0) && !(e.froz > 0)) { let q = Math.atan2(p.y - e.y, p.x - e.x) - e.face; q = Math.atan2(Math.sin(q), Math.cos(q)); if (Math.abs(q) < 1) { v *= .35; if (!(e.blT > this.t)) { e.blT = this.t + .6; this.fx.push(['t', R(e.x), R(e.y - 30), 'щит']); } } }
    const crit = Math.random() < p.s.crit + (p.bt?.crit || 0); if (crit) v *= p.s.critm; const over = crit && w.overload; if (crit && w.critmana && !(p.cmT > this.t)) { p.cmT = this.t + .33; p.res = Math.min(p.s.resMax, p.res + 3); }
    if (a.basic && w.frenzy) { p.fz = p.buffs.fraspd ? Math.min(10, p.fz + 1) : 1; this.buff(p, 'fr', 'aspd', .03 * p.fz, 3); }
    const ch = (k) => Math.random() < (a[k] || 0) + (a.soft ? 0 : t[k] || 0);
    if (a.dt === 'fire' && ch('burn') || over) this.dot(e, p, v * .3, 'fire'); if (a.dt === 'phys' && ch('bleed')) this.dot(e, p, v * .32, 'phys');
    if (ch('shock') && (a.dt === 'light' || a.shock) || over) e.shock = 3;
    if (a.dt === 'cold' || a.slow || over) { e.chill = 2; e.chp = Math.min(.75, .3 + t.chill * .4 + (a.slow || 0) * .2); }
    if (a.freeze) e.froz = Math.max(e.froz, a.freeze * (e.boss ? .15 : e.elite ? .5 : 1)); if (a.stun) this.stun(e, a.stun);
    const lee = t.leech + (a.leech || 0) + (w.hunger && p.hp < p.s.maxHp * .35 ? .04 : 0); if (lee && !p.down) p.hp = Math.min(p.s.maxHp, p.hp + Math.min(v * lee, p.s.maxHp * .04));
    this.raw(e, v, p, crit);
    if (w.storm && !a.proc && Math.random() < .15) { this.fx.push(['bolt', R(e.x + rnd(30, -30)), R(e.y - 160), R(e.x), R(e.y)]); this.hit(e, { p, dt: 'light', tags: [], mul: 1.1, proc: 1, shock: .3 }); }
  }
  dot(e, p, dps, dt) { const o = e.dots.find((d) => d.dt === dt && d.p === p); dps *= 1 + p.t.dot; if (o) { o.dps = Math.max(o.dps, dps); o.end = this.t + 3; } else e.dots.push({ dt, p, dps, end: this.t + 3 }); }
  raw(e, v, p, crit, quiet) {
    if (e.dead) return; if (e.sh > 0) { const s = Math.min(e.sh, v); e.sh -= s; v -= s; if (!v) return; }
    e.hp -= v; if (e.boss) { const k = Math.floor((1 - e.hp / e.mh) * 12); if (k > (e.qv || 0)) { e.qv = k; this.ev.push([null, { k: 'quiver', x: R(e.x), y: R(e.y) }]); } } // из босса выпадают застрявшие стрелы
    if (!quiet) this.fx.push(['d', R(e.x), R(e.y - e.r), R(v), crit ? 1 : 0, p?.id]); if (e.hp <= 0) this.kill(e, p);
  }
  kill(e, p) {
    e.dead = 1; this.enemies.delete(e.id); this.fx.push(['die', R(e.x), R(e.y), e.size]); if (!e.minion) this.ev.push([null, { k: 'kill', t: e.story ? 'zombie' : e.k, x: R(e.x), y: R(e.y), el: e.elite ? 1 : 0, b: e.boss || 0, d: this.depth }]);
    if (p?.s && !p.down) {
      if (p.t.hpKill) p.hp = Math.min(p.s.maxHp, p.hp + p.t.hpKill); const w = p.s.pw; if (w.killrush) { this.buff(p, 'kr', 'ms', .25, 3); this.buff(p, 'kr', 'aspd', .25, 3); } if (w.refund) for (const k in p.cds) p.cds[k] -= .4;
      if (w.soul) p.res = Math.min(p.s.resMax, p.res + p.s.resMax * .04);
      if (w.icicle && (e.chill > 0 || e.froz > 0)) for (let i = 0; i < 6; i++) this.shoot({ x: e.x, y: e.y, w: i * 1.047 + rnd(.5), a: { p, dt: 'cold', tags: ['proj'], mul: .35, proc: 1 }, sp: 360, life: .5, size: 6, look: 5 });
      const fire = w.spread && e.dots.find((d) => d.dt === 'fire' && d.p === p); if (fire) { const l = []; this.near(e.x, e.y, 150, (q) => l.push(q)); for (const q of l.sort((u, v) => dist(u, e) - dist(v, e)).slice(0, 2)) { this.wake(q); this.dot(q, p, fire.dps / (1 + p.t.dot), 'fire'); this.fx.push(['bolt', R(e.x), R(e.y), R(q.x), R(q.y), 'fire']); } }
      if (w.explode) this.later(.08, () => { this.fx.push(['boom', R(e.x), R(e.y), 85, 'fire']); this.near(e.x, e.y, 85, (q) => { this.wake(q); this.raw(q, e.mh * .12, p); }); });
    }
    if (this.lvl && !e.minion && !e.boss && !e.altar) { this.corpses.push({ x: e.x, y: e.y, t: this.t }); if (this.corpses.length > 12) this.corpses.shift(); }
    if (ENEMIES[e.k]?.burst) { const { x, y, dmg } = e; this.tele(x, y, 84, .75, dmg * 1.5, 'poison', null, () => foeZone(this, x, y, 62, 4, dmg * .35, 'poison')); }
    if (e.altar) this.altarDown(e);
    if (e.aff.includes('molten')) this.tele(e.x, e.y, 110, 1, mobDmg(this.depth) * 2.2 * this.power, 'fire');
    if (e.story) { this.tale(e.story + 'End'); this.mark = null; if (e.story === 'palach') { const { x, y, dmg } = e; this.later(.01, () => this.tele(x, y, 150, 1.5, dmg, 'poison', null, () => { for (let i = 0; i < 4; i++) this.spawn('crawler', x + rnd(50, -50), y + rnd(50, -50), { awake: true, minion: true, home: [x, y] }); })); } }
    if (e.boss) { this.done = true; this.portal = { x: e.x, y: e.y, n: 0 }; for (const q of [...this.enemies.values()]) if (q.minion) { q.dead = 1; this.enemies.delete(q.id); this.fx.push(['die', R(q.x), R(q.y), 1]); } this.zones = this.zones.filter((z) => !z.foe); for (const [i, q] of this.projs) if (q.foe) { this.projs.delete(i); this.fx.push(['pd', i]); } }
  }
  // ───── цели уровня
  waveIn(list, x, y, spread = 330) {
    const g = this.map.graves.filter((q) => Math.hypot(q.x - x, q.y - y) < spread); list.forEach((k, i) => { const q = g.length ? g.splice(Math.floor(rnd(g.length)), 1)[0] : null, w = i / list.length * 6.28 + rnd(.5); let a = q ? q.x : x + Math.cos(w) * 175, b = q ? q.y + 18 : y + Math.sin(w) * 175; if (solid(this.map, a, b)) { a = x + rnd(70, -70); b = y + rnd(70, -70); } this.rise(k, a, b).wave = 1; });
  }
  altarDown(e) { this.broke++; this.fx.push(['boom', R(e.x), R(e.y), 110, 'fire']); if (this.broke === 1) this.tale('altar1'); this.waveIn(this.goal.waves[Math.min(this.broke, this.goal.waves.length) - 1], e.x, e.y); }
  quest(alive) {
    if (this.done || this.goal.k === 'boss') return; const [x, y] = this.map.end, busy = () => [...this.enemies.values()].some((e) => e.wave);
    if (this.goal.k === 'ambush') {
      if (!this.wave) { if (alive.some((p) => Math.hypot(p.x - x, p.y - y) < 190)) { this.wave = 1; this.check = this.map.check; if (!this.told) { this.told = 1; this.tale(this.lvl.tale); } if (this.goal.ghost) this.fx.push(['ghost', R(x), R(y - 60), this.goal.ghost]); this.later(1.6, () => this.waveIn(this.goal.waves[0], x, y, 420)); this.waveT = this.t + 3; } }
      else if (this.t > this.waveT && !busy()) { if (this.wave < this.goal.waves.length) { this.waveIn(this.goal.waves[this.wave++], x, y, 420); this.waveT = this.t + 1; } else this.clear(); }
    } else if (this.broke >= 3 && !busy()) { this.tale('altar3'); this.clear(); }
  }
  // Уровень без босса пройден: открыть портал и выдать награду стража
  clear() { const [x, y] = this.map.end; this.done = true; this.portal = { x, y, n: 0 }; this.ev.push([null, { k: 'clear', x, y, d: this.depth }]); this.fx.push(['nova', R(x), R(y), 140, 'up']); }
  hint() { const g = this.goal; if (!g.t) return ''; if (this.done) return g.done || 'Войдите в портал'; return g.k === 'altars' ? `${g.t}: ${this.broke} из 3` : g.k === 'ambush' && this.wave ? 'Отбейтесь от мертвецов' : g.t; }
  wake(e) { if (e.awake) return; e.awake = true; if (e.boss) { this.check = this.map.check; if (e.story && !e.met) { e.met = 1; this.tale(e.story); } } if (e.pack) for (const q of this.enemies.values()) if (q.pack === e.pack) q.awake = true; }

  // ───── урон по игрокам
  hurt(p, v, dt, src) {
    if (p.down || p.inv > 0) return; const t = p.t, w = p.s.pw; if (Math.random() < p.s.dodge + (p.bt?.dodge || 0)) { this.fx.push(['t', R(p.x), R(p.y - 24), 'мимо']); if (w.reflex) this.buff(p, 'rx', 'aspd', .3, 3); return; }
    v *= rnd(1.1, .9) * (CLASSES[p.cls].take || 1); if (dt === 'phys') { const a = p.s.armor * (1 + (p.bt?.armor || 0)); v *= 1 - Math.min(.8, a / (a + 7 * v)); } else v *= 1 - p.s.res; if (w.statue && p.still > 1) v *= .8;
    if (w.manashield) { const m = Math.min(p.res * p.s.maxHp / 250, v * .35); p.res -= m * 250 / p.s.maxHp; v -= m; }
    if (w.unbroken) v = Math.min(v, p.s.maxHp * .3);
    p.calm = this.t; if (p.bar > 0) { const m = Math.min(p.bar, v); p.bar -= m; v -= m; this.fx.push(['t', R(p.x), R(p.y - 24), 'щит']); if (v < 1) return; }
    if (w.retaliate && !(p.ret > this.t)) { p.ret = this.t + 2; this.around(p, 110, 1.2); }
    p.hp -= v; this.fx.push(['h', p.id, R(v)]); if (src && !src.dead) { if (t.thorns) this.raw(src, v * t.thorns, p); if (src.aff.includes('vampire')) src.hp = Math.min(src.mh, src.hp + src.mh * .06); }
    if (w.frostguard && p.fg < this.t) { p.fg = this.t + 5; this.fx.push(['nova', R(p.x), R(p.y), 150, 'cold']); this.near(p.x, p.y, 150, (e) => { e.froz = Math.max(e.froz, e.boss ? .3 : 1.5); e.chill = 3; e.chp = .4; }); }
    if (p.hp <= 0) {
      if (w.secondwind && p.wind2 < this.t) { p.wind2 = this.t + 60; p.hp = p.s.maxHp * .3; p.inv = 1.5; this.fx.push(['nova', R(p.x), R(p.y), 160, 'up']); return; }
      p.hp = 0; p.down = true; p.rev = 0; p.auras = []; p.atk = false; this.ev.push([null, { k: 'down', id: p.id, n: p.name }]);
    }
  }
  // Удар по всем вокруг игрока
  around(p, r, mul) { r *= 1 + p.t.aoe; this.fx.push(['cone', R(p.x), R(p.y), 0, R(r), 3.14]); this.near(p.x, p.y, r, (e) => this.hit(e, { p, dt: 'phys', tags: ['melee', 'area'], mul, proc: 1 })); }
  passives(p) { // навыки, которые срабатывают сами по времени
    const w = p.s.pw; if (w.barrier && !(p.bar > 0) && this.t - (p.calm ?? -9) > 5) { p.bar = p.s.maxHp * .15; p.calm = this.t; }
    if (p.autoT > this.t || !w.blades && !w.ghostarrow) return; p.autoT = this.t + .5; p.autoN = (p.autoN || 0) + 1;
    if (w.blades && p.autoN % 2) { let on = 0; this.near(p.x, p.y, 92, () => { on = 1; }); if (on) this.around(p, 92, .45); }
    if (w.ghostarrow && p.autoN % 3 === 0) { let b = null, bd = 400; for (const e of this.enemies.values()) { const d = dist(e, p); if (e.awake && d < bd && sees(this.map, p.x, p.y, e.x, e.y)) { bd = d; b = e; } } if (b) this.shoot({ x: p.x, y: p.y, w: Math.atan2(b.y - p.y, b.x - p.x), a: { p, dt: 'phys', tags: ['proj'], mul: .75, proc: 1 }, sp: 640, life: .8, size: 7, look: 5 }); }
  }
  // Обычная атака с учётом навыков «третий удар», «рунный клинок», «грозовой заряд»
  strike(p) {
    const w = p.s.pw, b = { ...CLASSES[p.cls].basic, basic: 1 }, n = p.swings = (p.swings || 0) + 1;
    if (p.cls === 'ranger' && p.arr < 1) Object.assign(b, { kind: 'cone', tags: ['melee'], mul: .5, r: 84, arc: .9 }); else if (p.cls === 'ranger') p.arr--; // колчан пуст — бьёт ножом
    if (w.third && n % 3 === 0) { b.mul *= 2; b.stun = .5; if (b.r) b.r *= 1.2; } if (p.rune) { b.mul *= 2; p.rune = 0; }
    this.exec(p, b); if (w.arc && n % 4 === 0) this.exec(p, { kind: 'chain', dt: 'light', tags: [], mul: .8, jumps: 3, range: 360, hop: 210, shock: .25, proc: 1 }); this.fx.push(['sw', p.id]);
  }
  // Предупреждение на земле, затем удар по игрокам в круге.
  tele(x, y, r, t, dmg, dt, src, f) { this.fx.push(['tele', R(x), R(y), R(r), t]); this.later(t, () => { if (src?.dead) return; this.fx.push(['boom', R(x), R(y), R(r), dt]); for (const p of this.players.values()) if (Math.hypot(p.x - x, p.y - y) < r + 8) this.hurt(p, dmg, dt, src); f?.(); }); }
  foeShot(e, w, mul = 1, sp = 235, o = {}) { this.shoot({ x: e.x, y: e.y, w, sp, life: o.life || 2.4, size: o.size || 8, look: o.look || e.look || 9, foe: { dmg: e.dmg * mul, dt: e.dt, e }, home: o.home }); }

  step(dt) {
    this.t += dt; const alive = [...this.players.values()].filter((p) => !p.down);
    if (this.queue.length) { const due = this.queue.filter((q) => q[0] <= this.t); if (due.length) { this.queue = this.queue.filter((q) => q[0] > this.t); for (const q of due) q[1](); } }
    for (const p of this.players.values()) this.stepPlayer(p, dt, alive);
    if (!alive.length && this.players.size) { if (!this.wipeT) this.wipeT = this.t + 3; else if (this.t > this.wipeT) { this.wipeT = 0; this.respawn(); } } else this.wipeT = 0;
    if ((this.fieldT -= dt) <= 0 && alive.length) { this.fieldT = .25; this.field = field(this.map, alive.map((p) => [Math.floor(p.x / T), Math.floor(p.y / T)]), 40); }
    this.hash = new Map(); for (const e of this.enemies.values()) if (e.awake) { const k = (e.x >> 6) * 1000 + (e.y >> 6); let c = this.hash.get(k); if (!c) this.hash.set(k, c = []); c.push(e); }
    for (const e of [...this.enemies.values()]) if (!e.dead) this.stepEnemy(e, dt, alive);
    for (const q of [...this.projs.values()]) this.stepProj(q, dt);
    this.zones = this.zones.filter((z) => { if (z.end < this.t) return false; if (z.next <= this.t) { z.next = this.t + z.tick; if (z.foe) { for (const p of alive) if (dist(p, z) < z.r) this.hurt(p, z.foe, z.dt); } else this.near(z.x, z.y, z.r, (e) => this.hit(e, z.a)); } return true; });
    this.traps = this.traps.filter((z) => { if (z.end < this.t) return false; if (z.arm > this.t) return true; let go = false; this.near(z.x, z.y, 34, () => { go = true; }); if (go) this.boom(z.x, z.y, z.r, z.a); return !go; });
    for (const o of this.props) if (!o.open && o.k !== 'urn') for (const p of alive) if (dist(p, o) < (o.k === 'crate' ? 30 : 44)) { if (o.k === 'crate') { this.crack(o); break; } o.open = 1; if (o.k === 'chest') this.ev.push([null, { k: 'chest', x: o.x, y: o.y, d: this.depth }]); else { const [n, b] = SHRINES[o.b]; for (const q of this.players.values()) for (const k in b) this.buff(q, 'shr' + o.b, k, b[k], 40); this.ev.push([null, { k: 'say', t: `${n}: ${{ dmg: '+30% урона', ms: '+25% бега', aspd: '+30% скорости атаки и умений', armor: '+60% брони' }[Object.keys(b)[0]]} на 40 секунд` }]); } break; }
    this.quest(alive);
    if (this.portal) { const n = alive.filter((p) => dist(p, this.portal) < 62).length; this.portal.n = n ? this.portal.n + dt * (n === this.players.size ? 5 : .5) : 0; if (this.portal.n >= 5) this.finished = true; }
  }
  respawn() {
    const back = !this.done && this.check, [x, y] = back || this.map.start; this.queue = []; this.mark = null; this.zones = this.zones.filter((z) => !z.foe); for (const [i, q] of this.projs) if (q.foe) { this.projs.delete(i); this.fx.push(['pd', i]); } this.fx.push(['wipe']);
    for (const e of [...this.enemies.values()]) if (e.minion || e.wave && this.goal.k === 'ambush') this.enemies.delete(e.id); else { e.wind = 0; e.dash = null; } // павшие прислужники не остаются
    if (this.goal.k === 'ambush' && !this.done) this.wave = 0; if (this.boss && !this.boss.dead) { const b = this.boss; [b.x, b.y] = this.map.end; Object.assign(b, { qv: 0, phase: 0, rest: 0, cd: 1.5, dots: [], froz: 0, stun: 0, chill: 0 }); for (const o of this.props) if (o.k === 'urn') o.open = 0; }
 for (const p of this.players.values()) { p.down = false; p.hp = p.s.maxHp; p.res = p.s.resMax; p.inv = 3; p.x = x; p.y = y; this.ev.push([p.id, { k: 'warp', x: x + rnd(30, -30), y: y + rnd(30, -30) }]); } if (this.boss && !this.boss.dead) { this.boss.hp = this.boss.mh; } this.ev.push([null, { k: 'say', t: back ? 'Группа погибла. Вы вернулись к последней стоянке' : 'Группа погибла. Вы вернулись к началу глубины' }]); for (const e of this.enemies.values()) if (!e.minion) e.awake = false; }
  stepPlayer(p, dt, alive) {
    const bt = {}; for (const k in p.buffs) { const b = p.buffs[k]; if (b.end < this.t) delete p.buffs[k]; else bt[b.k] = (bt[b.k] || 0) + b.v; } p.bt = bt; p.t = { ...p.s.t }; for (const k in bt) p.t[k] += bt[k];
    const ux = (p.x - (p.ox ?? p.x)) / dt, uy = (p.y - (p.oy ?? p.y)) / dt, far = Math.hypot(ux, uy) > 400; p.ox = p.x; p.oy = p.y; p.vx = (p.vx || 0) + ((far ? 0 : ux) - (p.vx || 0)) * Math.min(1, dt * 6); p.vy = (p.vy || 0) + ((far ? 0 : uy) - (p.vy || 0)) * Math.min(1, dt * 6);
    p.inv -= dt; p.dashCd -= dt; p.still += dt; if (p.leap > 0) p.leap -= dt; for (const k in p.cds) p.cds[k] -= dt;
    if (p.down) { const h = alive.some((q) => dist(p, q) < 72); p.rev = Math.max(0, p.rev + (h ? dt : -dt * .5)); if (p.rev >= 2.5) { p.down = false; p.hp = p.s.maxHp * .4; p.inv = 2; p.rev = 0; this.fx.push(['up', R(p.x), R(p.y)]); } return; }
    p.led = alive.some((q) => q.s.pw.leader && dist(p, q) < 420);
    p.hp = Math.min(p.s.maxHp, p.hp + (p.s.regen + (p.led ? p.s.maxHp * .01 : 0)) * dt); p.res = Math.min(p.s.resMax, p.res + p.s.resRegen * dt);
    if (p.sipH > this.t) p.hp = Math.min(p.s.maxHp, p.hp + p.s.maxHp * p.healH * (1 - POTION.now) / POTION.sec * dt); if (p.sipM > this.t) p.res = Math.min(p.s.resMax, p.res + p.s.resMax * p.healM * (1 - POTION.now) / POTION.sec * dt);
    if ((p.atkT -= dt) <= 0 && p.atk && !(p.leap > 0) && !p.auras.some((u) => u.a.kind === 'spin')) { const b = CLASSES[p.cls].basic; p.atkT = 1 / (b.rate * Math.max(.3, 1 + p.s.aspd + p.t.aspd)); this.strike(p); }
    this.passives(p);
    p.auras = p.auras.filter((u) => {
      if (u.end < this.t) return false; const a = u.a;
      if (a.pull) this.near(p.x, p.y, u.r * 1.9, (e) => { if (!e.boss) { const d = dist(e, p) || 1; if (d > 30) move(this.map, e, (p.x - e.x) / d * a.pull * dt, (p.y - e.y) / d * a.pull * dt, e.r); } });
      if (u.next <= this.t) { u.next = this.t + a.tick / (a.kind === 'spin' ? Math.max(.5, 1 + p.t.aspd) : 1);
        if (a.strike) { const l = []; this.near(p.x, p.y, u.r, (e) => l.push(e)); for (let i = 0; i < a.strike && l.length; i++) { const e = l.splice(Math.floor(rnd(l.length)), 1)[0]; this.fx.push(['bolt', R(e.x + rnd(40, -40)), R(e.y - 190), R(e.x), R(e.y), a.dt]); this.hit(e, a); } } else this.near(p.x, p.y, u.r, (e) => this.hit(e, a)); }
      return true;
    });
  }
  stepEnemy(e, dt, alive) {
    if (e.dots.length) { e.dots = e.dots.filter((d) => d.end > this.t); e.dotT = (e.dotT || 0) + dt; if (e.dotT > .5) { e.dotT = 0; const v = e.dots.reduce((s, d) => s + d.dps * .5, 0); if (v) { this.raw(e, v, e.dots[0].p); if (e.dead) return; } } }
    if (e.bur) { if (e.bur === 1 && e.awake) { e.bur = 2; e.riseT = this.t + rnd(1.7, .8); } else if (e.bur === 2 && this.t > e.riseT) e.bur = 0; if (e.bur === 2) return; }
    if (e.ai === 'altar') { if ((e.hl = (e.hl ?? 4) - dt) <= 0) { e.hl = 5; this.near(e.x, e.y, 220, (q) => { if (q !== e && q.hp < q.mh) { q.hp = Math.min(q.mh, q.hp + q.mh * .15); this.fx.push(['heal', R(q.x), R(q.y)]); } }); } return; }
    e.chill -= dt; e.shock -= dt; if (e.froz > 0) { e.froz -= dt; return; } if (e.stun > 0) { e.stun -= dt; return; }
    let p = null, d = 1e9; for (const q of alive) { const v = dist(e, q); if (v < d) { d = v; p = q; } }
    if (e.minion && this.mark?.end > this.t) { const q = alive.find((a) => a.id === this.mark.id); if (q) { p = q; d = dist(e, q); } }
    if (!p) return; if ((e.look2 -= dt) <= 0) { e.look2 = .22; e.los = d < 640 && sees(this.map, e.x, e.y, p.x, p.y); if (!e.awake && e.los && d < (e.bur ? 250 : 400)) this.wake(e); } if (!e.awake) return;
    const slow = e.chill > 0 ? 1 - (e.chp || .3) : 1, sp = e.sp * slow; e.cd -= dt * slow;
    if (e.aff.length) this.elite(e, dt, p, d);
    if (e.dash) { e.dash.t -= dt; const w = move(this.map, e, e.dash.x * dt, e.dash.y * dt, e.r); for (const q of alive) if (dist(q, e) < e.r + 18 && !e.dash.hit.has(q.id)) { e.dash.hit.add(q.id); this.hurt(q, e.dmg * 1.6, e.dt, e); } if (e.dash.t <= 0 || w) e.dash = null; return; }
    if (e.wind > 0) { if ((e.wind -= dt) <= 0) e.act?.(); return; }
    const ang = Math.atan2(p.y - e.y, p.x - e.x); let go = 1; if (e.guard) { const q = Math.atan2(Math.sin(ang - e.face), Math.cos(ang - e.face)); e.face += Math.sign(q) * Math.min(Math.abs(q), 1.5 * dt); }
    const act = (t, f) => { e.wind = t; e.act = f; };
    switch (e.ai) {
      case 'walk': if (d < e.r + 26) { go = 0; if (e.cd <= 0) { e.cd = 1; act(.32, () => { if (dist(e, p) < e.r + 40) this.hurt(p, e.dmg, e.dt, e); }); } } break;
      case 'shoot': case 'sham': if (e.los && d < 370) { go = d < 150 ? -.6 : 0; if (e.cd <= 0) { e.cd = rnd(2.6, 1.8); act(.35, () => this.foeShot(e, Math.atan2(p.y - e.y, p.x - e.x), 1, e.ai === 'sham' ? 165 : 250, e.ai === 'sham' ? { home: p, size: 10, life: 3.2 } : {})); } }
        if (ENEMIES[e.k].raise && (e.hl = (e.hl ?? 2.5) - dt) <= 0) { const c = this.corpses.findIndex((q) => dist(q, e) < 380); if (c < 0) e.hl = 1; else { e.hl = 5; const q = this.corpses.splice(c, 1)[0]; this.fx.push(['bolt', R(e.x), R(e.y), R(q.x), R(q.y), 'poison']); this.rise('zombie', q.x, q.y, { minion: true }); } }
        if (e.ai === 'sham' && (e.hl = (e.hl ?? 3) - dt) <= 0) { e.hl = 5; this.fx.push(['nova', R(e.x), R(e.y), 190, 'heal']); this.near(e.x, e.y, 190, (q) => { if (!q.boss) q.hp = Math.min(q.mh, q.hp + q.mh * .2); }); } break;
      case 'bomb': if (d < 58) { act(.75, () => { this.kill(e, p); }); this.tele(e.x, e.y, 92, .74, e.dmg, 'fire', e); return; } break;
      case 'slam': if (d < e.r + 52) { go = 0; if (e.cd <= 0) { e.cd = 2.2; act(.8, () => {}); this.tele(e.x + Math.cos(ang) * 40, e.y + Math.sin(ang) * 40, 82, .78, e.dmg, 'phys', e); } } break;
      case 'boss': e.keep = null; if (e.story ? STORY_BOSS[e.story].act(this, e, p, d, ang, act) : this.bossAct(e, p, d, ang, act)) return; if (e.keep != null) go = e.keep; else if (d < e.r + 24) go = 0; break;
    }
    if (go) this.walk(e, p, sp * go, ang + (e.flank && d > 110 ? e.flank * .6 : 0), dt);
    // Расталкивание
    const cx = e.x >> 6, cy = e.y >> 6; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of this.hash.get((cx + i) * 1000 + cy + j) || []) if (q !== e && !q.bur) { const dx = e.x - q.x, dy = e.y - q.y, l = Math.hypot(dx, dy), m = (e.r + q.r) * .85; if (l < m && l > .01) { const f = (m - l) / l * 5 * dt * (q.r / e.r); move(this.map, e, dx * f, dy * f, e.r * .8); } }
  }
  walk(e, p, sp, ang, dt) {
    let x = Math.cos(ang), y = Math.sin(ang);
    if (!e.los && this.field) { const N = this.map.N, i = Math.floor(e.x / T), j = Math.floor(e.y / T), v = this.field[j * N + i]; if (v < 0) return; let b = null, bv = v; for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const w = this.field[(j + c) * N + i + a]; if (w >= 0 && w < bv) { bv = w; b = [a, c]; } } if (b) { const tx = (i + b[0]) * T + T / 2 - e.x, ty = (j + b[1]) * T + T / 2 - e.y, l = Math.hypot(tx, ty) || 1; x = tx / l; y = ty / l; } }
    move(this.map, e, x * sp * dt, y * sp * dt, Math.min(e.r * .8, 18));
  }
  elite(e, dt, p, d) {
    if ((e.et = (e.et ?? 1.5) - dt) > 0) return; e.et = 1e9; const s = (v) => { e.et = Math.min(e.et, v); };
    if (e.aff.includes('molten')) { s(.6); this.zones.push({ x: e.x, y: e.y, r: 34, foe: e.dmg * .45, dt: 'fire', end: this.t + 2.6, tick: .5, next: this.t + .4 }); this.fx.push(['zone', R(e.x), R(e.y), 34, 2.6, 'foe', 0]); }
    if (e.aff.includes('frozen') && d < 300 && (e.fz || 0) < this.t) { e.fz = this.t + 4; this.tele(p.x, p.y, 88, 1.1, e.dmg * 1.4, 'cold'); }
    if (e.aff.includes('volley') && d < 420 && e.los && (e.vz || 0) < this.t) { e.vz = this.t + 2.6; const w = Math.atan2(p.y - e.y, p.x - e.x); for (let i = -2; i <= 2; i++) this.foeShot(e, w + i * .22, .7, 215, { look: 9 }); }
    if (e.aff.includes('frozen') || e.aff.includes('volley')) s(.4);
  }
  // Куда стрелять, чтобы попасть в бегущего
  lead(e, p, sp) { const t = Math.min(1.1, dist(e, p) / sp) * .8; return Math.atan2(p.y + (p.vy || 0) * t - e.y, p.x + (p.vx || 0) * t - e.x); }
  bossAct(e, p, d, ang, act) {
    if (d < e.r + 30 && (e.melee -= .016) <= 0) { e.melee = .9; act(.38, () => { if (dist(e, p) < e.r + 48) this.hurt(p, e.dmg, e.dt, e); }); return true; }
    if (e.cd > 0 || d > 620) return false; const mad = e.hp < e.mh * .4; e.cd = (e.boss > 1 ? 2.5 : 3.4) * (mad ? .65 : 1) * (d > 220 ? .7 : 1); let m = pick(e.moves); if (m === 'summon' && [...this.enemies.values()].filter((q) => q.minion).length > 9) m = e.moves[0];
    const all = [...this.players.values()].filter((q) => !q.down), dmg = e.dmg;
    switch (m) {
      case 'charge': { const l = 460; this.fx.push(['line', R(e.x), R(e.y), +ang.toFixed(2), l, e.r * 2, .65]); act(.65, () => { e.dash = { x: Math.cos(ang) * 720, y: Math.sin(ang) * 720, t: l / 720, hit: new Set() }; }); return true; }
      case 'slam': this.tele(e.x, e.y, 155, .9, dmg * 1.8, e.dt, e); act(.92, () => {}); return true;
      case 'summon': for (let i = 0; i < 3 + (e.boss > 1 ? 2 : 0); i++) this.spawn(pick(['rat', 'zombie']), e.x + rnd(70, -70), e.y + rnd(70, -70), { awake: true, minion: true, home: [e.x, e.y] }); this.fx.push(['nova', R(e.x), R(e.y), 100, 'dark']); return false;
      case 'spray': for (let k = 0; k < 3; k++) this.later(.35 + k * .3, () => { if (e.dead) return; const w = this.lead(e, p, 250); for (let i = -2; i <= 2; i++) this.foeShot(e, w + i * .2, .8, 250); }); act(1.1, () => {}); return true;
      case 'ring': for (let k = 0; k < (mad ? 3 : 2); k++) this.later(.5 + k * .5, () => { if (!e.dead) for (let i = 0; i < 16; i++) this.foeShot(e, i * Math.PI / 8 + k * .2, .8, 190, { life: 3 }); }); act(.6, () => {}); return true;
      case 'puddles': for (const q of all) for (let i = 0; i < 4; i++) { const x = q.x + (i ? rnd(150, -150) : 0), y = q.y + (i ? rnd(150, -150) : 0); this.tele(x, y, 70, .95, dmg, e.dt, e, () => { this.zones.push({ x, y, r: 62, foe: dmg * .35, dt: e.dt, end: this.t + 4, tick: .5, next: 0 }); this.fx.push(['zone', R(x), R(y), 62, 4, 'foe', 0]); }); } return false;
      case 'rainfall': for (const q of all) for (let i = 0; i < 7; i++) this.later(i * .22, () => { if (!e.dead) this.tele(q.x + rnd(90, -90), q.y + rnd(90, -90), 72, .85, dmg * 1.3, e.dt, e); }); return false;
      case 'blink': { for (let k = 0; k < 20; k++) { const w = rnd(6.28), x = p.x + Math.cos(w) * 230, y = p.y + Math.sin(w) * 230; if (!solid(this.map, x, y) && !solid(this.map, x + 25, y + 25) && !solid(this.map, x - 25, y - 25) && !solid(this.map, x + 25, y - 25) && !solid(this.map, x - 25, y + 25) && sees(this.map, p.x, p.y, x, y)) { this.fx.push(['nova', R(e.x), R(e.y), 80, 'dark']); e.x = x; e.y = y; this.fx.push(['nova', R(x), R(y), 80, 'dark']); break; } } e.cd = 1; return false; }
    }
    return false;
  }
  stepProj(q, dt) {
    if ((q.life -= dt) <= 0) { this.projs.delete(q.id); this.fx.push(['pd', q.id]); if (q.a?.boom) this.boom(q.x, q.y, q.a.boom * (1 + q.a.p.t.aoe), q.a); return; }
    if (q.home && !q.home.down) { const w = Math.atan2(q.home.y - q.y, q.home.x - q.x), s = Math.hypot(q.vx, q.vy); q.vx += (Math.cos(w) * s - q.vx) * 1.6 * dt; q.vy += (Math.sin(w) * s - q.vy) * 1.6 * dt; if ((q.nextS -= dt) <= 0) { q.nextS = .15; this.sendProj(q); } }
    if (q.a?.back) { if (!q.ret && q.life < q.max / 2) { q.ret = 1; q.hits.clear(); q.life = 2; } if (q.ret) { const p = q.a.p, w = Math.atan2(p.y - q.y, p.x - q.x); q.vx = Math.cos(w) * q.a.speed * 1.2; q.vy = Math.sin(w) * q.a.speed * 1.2; if (dist(p, q) < 24) q.life = 0; if ((q.nextS -= dt) <= 0) { q.nextS = .08; this.sendProj(q); } } }
    q.x += q.vx * dt; q.y += q.vy * dt;
    if (!q.ret && solid(this.map, q.x, q.y)) { q.x -= q.vx * dt; q.y -= q.vy * dt; if (q.a?.back) { q.ret = 1; q.hits.clear(); q.life = 2; } else if (q.a?.shards) { q.vx = q.vy = 0; this.sendProj(q); } else q.life = 0; return; }
    if (q.foe) { for (const p of this.players.values()) if (!p.down && dist(p, q) < q.size + 12) { this.hurt(p, q.foe.dmg, q.foe.dt, q.foe.e.dead ? null : q.foe.e); q.life = 0; return; } return; }
    if (q.a.shards && (q.nextS -= dt) <= 0) { q.nextS = q.a.shards; const a = { ...q.a, shards: 0, boom: 0 }; for (let i = 0; i < 2; i++) this.shoot({ x: q.x, y: q.y, w: rnd(6.28), a, sp: 360, life: .7, size: 6, look: q.look, sub: 1 }); }
    if (q.a.shards) return; this.smash(q.x, q.y, q.size);
    for (const e of this.enemies.values()) if (!e.bur && !q.hits.has(e.id) && Math.hypot(e.x - q.x, e.y - q.y) < e.r + q.size) {
      q.hits.add(e.id); if (q.a.boom && !q.pierce) { q.life = 0; return; }
      this.hit(e, q.a); if (q.a.boom && q.pierce < 90) { this.boom(q.x, q.y, q.a.boom * (1 + q.a.p.t.aoe), { ...q.a, mul: q.a.mul * .5 }); }
      if (q.bounce > 0) { let b = null, bd = 280; for (const o of this.enemies.values()) if (o !== e && !o.dead) { const d = dist(o, e); if (d < bd && sees(this.map, e.x, e.y, o.x, o.y)) { bd = d; b = o; } } if (b) { q.bounce--; q.hits.clear(); q.hits.add(e.id); const w = Math.atan2(b.y - q.y, b.x - q.x); q.vx = Math.cos(w) * q.a.speed; q.vy = Math.sin(w) * q.a.speed; q.life = Math.max(q.life, .7); this.sendProj(q); return; } }
      if (q.pierce-- <= 0) { q.life = 0; q.a = { ...q.a, boom: 0 }; return; }
    }
  }

  // Снимок мира. fx общие и забираются отдельно (drain), здесь — состояние для одного игрока.
  snap(id) {
    const me = this.players.get(id), e = []; for (const q of this.enemies.values()) if (q.bur !== 1) if (!me || Math.abs(q.x - me.x) < 1000 && Math.abs(q.y - me.y) < 800) e.push([q.id, q.art || q.k, R(q.x), R(q.y), Math.max(1, R(q.hp / q.mh * 200)), (q.elite ? 1 : 0) | (q.chill > 0 ? 2 : 0) | (q.froz > 0 ? 4 : 0) | (q.dots.length ? 8 : 0) | (q.wind > 0 ? 16 : 0) | (q.boss ? 32 : 0) | (q.sh > 0 ? 64 : 0) | (q.stun > 0 ? 128 : 0) | (q.bur ? 256 : 0), q.size, q.aff.length ? q.aff.map((a) => ELITE[a]).join(' ') : 0, ...(q.guard ? [+q.face.toFixed(1)] : [])]);
    const b = this.boss; return { p: [...this.players.values()].map((p) => [p.id, R(p.x), R(p.y), R(p.ax - p.x), R(p.ay - p.y), R(p.hp), p.s.maxHp, R(p.res), p.s.resMax, (p.down ? 1 : 0) | (p.inv > 0 ? 2 : 0) | (Object.keys(p.buffs).length ? 4 : 0), +(p.rev / 2.5).toFixed(2), p.level]), e,
      tr: this.traps.map((z) => [R(z.x), R(z.y), z.dt]), pr: this.props.map((o) => o.open).join(''), po: this.portal && [R(this.portal.x), R(this.portal.y), +(this.portal.n / 5).toFixed(2)], q: this.hint(), b: b && !b.dead && b.awake ? [b.name, +(b.hp / b.mh).toFixed(3)] : null,
      left: this.enemies.size, me: me && { arr: me.cls === 'ranger' ? me.arr : null, cd: me.slots.map((s) => s ? +Math.max(0, me.cds[s] || 0).toFixed(2) : 0), cdr: me.s.cdr + (me.bt?.cdr || 0), ms: 1 + (me.bt?.ms || 0), spin: me.auras.some((u) => u.a.kind === 'spin') } };
  }
  drain() { const o = { fx: this.fx, ev: this.ev }; this.fx = []; this.ev = []; return o; }
}
