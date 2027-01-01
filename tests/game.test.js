import test from 'node:test';
import assert from 'node:assert/strict';
import { CLASSES, SKILLS, STATS, POWERS, xpNeed, hasSmith } from '../js/data.js';
import { NODES, START, pathTo, connected, canRefund } from '../js/tree.js';
import * as H from '../js/hero.js';
import { makeMap, field, solid, T } from '../js/map.js';
import { Sim } from '../js/sim.js';

const info = (h) => ({ name: h.name, cls: h.cls, level: h.level, s: H.derive(h), slots: h.slots, runes: h.runes });
const run = (s, sec) => { const ev = []; for (let i = 0; i < sec * 60; i++) { s.step(1 / 60); ev.push(...s.drain().ev); } return ev; };

test('дерево: до каждого таланта можно дойти, бонусы известны', () => {
  for (const c in CLASSES) for (const n of Object.values(NODES)) if (n.t !== 'start') assert.ok(pathTo(c, [], n.id)?.length, n.id);
  for (const n of Object.values(NODES)) { for (const k in n.m) assert.ok(STATS[k], k); if (n.pw) assert.ok(POWERS[n.pw]); }
});
test('дерево: нельзя вернуть талант, который держит путь', () => {
  const p = pathTo('mage', [], '0c0n'); assert.ok(connected('mage', p)); assert.equal(canRefund('mage', p, p[0]), false); assert.equal(canRefund('mage', p, p.at(-1)), true);
});
test('герой: опыт даёт уровни и очки, сохранение переживает проверку', () => {
  const h = H.newHero('Тест', 'ranger'); assert.equal(H.addXp(h, xpNeed(1) + xpNeed(2)), 2); assert.equal(H.points(h), 2); h.talents = pathTo('ranger', [], '2p1');
  h.bag.push(H.rollItem(5, 3, 'ranger')); assert.deepEqual(H.validHero(JSON.parse(JSON.stringify(h))).talents, h.talents); assert.deepEqual(H.validHero(JSON.parse(JSON.stringify(h))).bag, h.bag);
  assert.equal(H.validHero({ cls: 'x' }), null); h.talents = ['0k0']; assert.deepEqual(H.validHero(h).talents, []);
});
test('карта: одинаковая для одного seed, конец и сундуки достижимы', () => {
  for (let i = 1; i < 40; i++) { const m = makeMap(i * 7919, i), n = makeMap(i * 7919, i); assert.deepEqual(m.g, n.g); const f = field(m, [[Math.floor(m.start[0] / T), Math.floor(m.start[1] / T)]]); for (const [x, y] of [m.end, ...m.props.map((p) => [p.x, p.y]), ...m.packs.map((p) => [p.x, p.y])]) { assert.ok(!solid(m, x, y)); assert.ok(f[Math.floor(y / T) * m.N + Math.floor(x / T)] >= 0); } }
});
test('бой: каждое умение с каждой руной наносит урон или даёт усиление', () => {
  for (const c in CLASSES) for (const id of CLASSES[c].skills) for (const rune of [undefined, 0, 1, 2]) {
    const h = H.newHero('Т', c); h.level = 30; h.slots = [id, null, null, null]; if (rune !== undefined) h.runes[id] = rune;
    const s = new Sim(makeMap(42, 1)); for (const e of [...s.enemies.values()]) if (!e.boss) s.enemies.delete(e.id);
    const p = s.addPlayer('a', info(h)); p.res = p.s.resMax; p.inv = 99; const e = s.spawn('zombie', p.x + (id === 'trap' ? 20 : 60), p.y, { awake: true }); e.hp = e.mh = 1e7; e.sp = 0; s.input('a', { x: p.x, y: p.y, ax: e.x, ay: e.y }); s.cast('a', 0); const buffed = Object.keys(p.buffs).length; run(s, 3);
    assert.ok(e.hp < 1e7 || buffed, `${id} ${rune}`);
  }
});
test('кооператив: раненого поднимают, опыт всем, портал ждёт группу', () => {
  const s = new Sim(makeMap(7, 1)), a = s.addPlayer('a', info(H.newHero('А', 'warrior'))), b = s.addPlayer('b', info(H.newHero('Б', 'mage'))); for (const e of [...s.enemies.values()]) if (!e.boss) s.enemies.delete(e.id);
  assert.ok(s.scale > 1.6); a.inv = 0; a.s.dodge = 0; s.hurt(a, 1e9, 'cold'); assert.ok(a.down); b.x = a.x; b.y = a.y; run(s, 3); assert.ok(!a.down);
  s.kill(s.boss, b); assert.ok(s.drain().ev.some(([to, e]) => to === null && e.k === 'kill' && e.b)); a.x = s.portal.x; a.y = s.portal.y; run(s, 2); assert.ok(!s.finished); b.x = a.x; b.y = a.y; run(s, 1.5); assert.ok(s.finished);
});
test('гибель всей группы возвращает к началу', () => { const s = new Sim(makeMap(9, 1)), a = s.addPlayer('a', info(H.newHero('А', 'mage'))); a.inv = 0; a.s.dodge = 0; s.hurt(a, 1e9, 'fire'); const ev = run(s, 3.5); assert.ok(!a.down); assert.ok(ev.some(([, e]) => e.k === 'warp')); });
test('добыча: вещей немного, легендарные редки, владыка всегда что-то оставляет', () => {
  let n = 0, leg = 0; for (let i = 0; i < 20000; i++) for (const it of H.rollDrops('mob', 5, 0, 'mage')) { n++; if (it.rar === 3) leg++; }
  assert.ok(n > 280 && n < 530, n); assert.ok(leg < 15, leg); for (let i = 0; i < 50; i++) { assert.ok(H.rollDrops('boss', 5, 0, 'mage')[0].rar >= 2); assert.ok(H.rollDrops('guard', 5, 0, 'mage').length >= 1); }
});
test('кооператив: враги крепнут с каждым игроком и слабеют, когда он уходит', () => {
  const s = new Sim(makeMap(11, 3)), e = s.boss, hp = e.mh, dmg = e.dmg, near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6 * b, `${a} ${b}`); s.addPlayer('a', info(H.newHero('А', 'mage'))); near(e.mh, hp); near(e.dmg, dmg);
  s.addPlayer('b', info(H.newHero('Б', 'mage'))); near(e.mh, hp * 2); near(e.dmg, dmg * 1.4); s.addPlayer('c', info(H.newHero('В', 'mage'))); near(e.mh, hp * 3); near(e.dmg, dmg * 1.8); s.removePlayer('b'); s.removePlayer('c'); near(e.mh, hp); near(e.dmg, dmg);
});
test('характеристики: очки за уровень, мана мага растёт от интеллекта, старые герои получают очки', () => {
  const h = H.newHero('Т', 'mage'), a = H.derive(h); assert.equal(H.attrPoints(h), 0); h.level = 11; assert.equal(H.attrPoints(h), 30); const b = H.derive(h); h.attr.int = 30; const c = H.derive(h);
  assert.equal(b.resRegen, a.resRegen); assert.ok(c.resMax > b.resMax && c.resRegen > b.resRegen && c.atk > b.atk); assert.equal(c.w, b.w); assert.equal(H.attrPoints(h), 0); assert.deepEqual(H.validHero(JSON.parse(JSON.stringify(h))).attr, h.attr);
  const old = JSON.parse(JSON.stringify(h)); delete old.attr; assert.equal(H.attrPoints(H.validHero(old)), 30); old.attr = { str: 500 }; assert.equal(H.validHero(old).attr.str, 0); H.autoAttr(b.h ||= H.validHero({ ...old, attr: {} })); assert.equal(H.attrPoints(b.h), 0);
});
test('пассивные навыки: каждый есть в дереве и работает в бою', () => {
  const ps = Object.values(NODES).filter((n) => n.t === 'passive'); assert.equal(ps.length, 18); assert.equal(new Set(ps.map((n) => n.pw)).size, 18);
  const src = Sim.toString(); for (const n of ps) assert.ok(src.includes(`w.${n.pw}`) || src.includes(`pw.${n.pw}`), n.pw);
  const all = Object.values(NODES); for (const n of ps) for (const m of all) if (m !== n) assert.ok(Math.hypot(n.x - m.x, n.y - m.y) > 38, `${n.id} ${m.id}`);
  const arena = (cls, pw) => { const h = H.newHero('Т', cls), s = new Sim(makeMap(42, 1)); for (const e of [...s.enemies.values()]) if (!e.boss) s.enemies.delete(e.id); const p = s.addPlayer('a', info(h)); p.s.dodge = 0; p.s.crit = 0; p.inv = 0; if (pw) p.s.pw[pw] = 1; const foe = (dx) => { const e = s.spawn('zombie', p.x + dx, p.y, { awake: true }); e.hp = e.mh = 1e6; e.sp = 0; e.dmg = 0; return e; }; return { s, p, foe }; };
  const swing = (pw, n) => { const { s, p, foe } = arena('warrior', pw), e = foe(50); p.ax = e.x; p.ay = e.y; if (pw === 'runeblade') p.rune = 1; for (let i = 0; i < n; i++) s.strike(p); return 1e6 - e.hp; };
  assert.ok(swing('third', 3) > swing('', 3) * 1.15); assert.ok(swing('runeblade', 1) > swing('', 1) * 1.5); assert.ok(swing('firststrike', 1) > swing('', 1) * 1.2); assert.ok(swing('arc', 40) > swing('', 40) * 1.05);
  { const { s, p } = arena('mage', 'insight'); p.res = 1e3; for (let i = 0; i < 5; i++) { p.cds = {}; if (i === 4) p.res = 0; s.cast('a', 0); } assert.equal(p.casts, 5); }
  { const { s, p } = arena('warrior', 'unbroken'); s.hurt(p, 1e6, 'cold'); assert.ok(!p.down && p.hp > p.s.maxHp * .65); }
  { const { s, p } = arena('mage', 'barrier'); run(s, .1); const hp = p.hp; s.hurt(p, 1, 'cold'); assert.equal(p.hp, hp); }
  { const { s, p, foe } = arena('warrior', 'retaliate'), e = foe(60); s.hurt(p, 5, 'cold'); assert.ok(e.hp < 1e6); }
  { const { s, p, foe } = arena('mage', 'spread'), a = foe(50), b = foe(90); s.dot(a, p, 5, 'fire'); s.kill(a, p); assert.ok(b.dots.length); }
  { const { s, p, foe } = arena('mage', 'icicle'), a = foe(50); a.chill = 2; s.projs.clear(); s.kill(a, p); assert.equal(s.projs.size, 6); }
  { const { s, p, foe } = arena('mage', 'soul'), a = foe(50); p.res = 0; s.kill(a, p); assert.ok(p.res > 0); }
  for (const pw of ['blades', 'ghostarrow']) { const { s, foe } = arena('ranger', pw), e = foe(70); run(s, 3); assert.ok(e.hp < 1e6, pw); }
  { const { s, p, foe } = arena('warrior', 'frenzy'), e = foe(50); p.ax = e.x; p.ay = e.y; for (let i = 0; i < 15; i++) s.strike(p); run(s, .05); assert.ok(Math.abs(p.bt.aspd - .3) < 1e-9); }
});
test('мана есть у воина: полная в начале, тратится, растёт от интеллекта', () => {
  const h = H.newHero('В', 'warrior'), a = H.derive(h); assert.ok(a.resRegen > 0); const s = new Sim(makeMap(3, 1)), p = s.addPlayer('a', info(h)); assert.equal(p.res, a.resMax); s.cast('a', 0); assert.ok(p.res < a.resMax); h.level = 9; h.attr.int = 24; assert.ok(H.derive(h).resMax > a.resMax && H.derive(h).resRegen > a.resRegen);
});
test('сила даёт здоровье, ловкость — скорость атаки и броню, криты только от талантов и вещей', () => {
  for (const c in CLASSES) {
    const h = H.newHero('Т', c), a = H.derive(h), up = (k) => H.derive({ ...h, attr: { ...h.attr, [k]: 10 } }), s = up('str'), d = up('dex'), i = up('int'); assert.equal(a.crit, 0);
    assert.ok(s.maxHp > a.maxHp && s.regen > a.regen && s.armor === a.armor); assert.ok(d.aspd > a.aspd && d.armor > a.armor && d.maxHp === a.maxHp && d.crit === 0); assert.ok(i.resMax > a.resMax && i.resRegen > a.resRegen);
    for (const [k, x] of Object.entries({ str: s, dex: d, int: i })) assert.equal(x.atk > a.atk, k === CLASSES[c].main);
  }
  const [w, m, r] = ['warrior', 'mage', 'ranger'].map((c) => H.sheetAttack(H.newHero('Т', c))); assert.ok(w.hit > r.hit && r.hit > m.hit); assert.ok(r.rate > w.rate && w.rate > m.rate); assert.equal(H.derive(H.newHero('Т', 'mage')).critm, 1.5); assert.deepEqual([1, 4, 5, 7, 10].map(hasSmith), [false, false, true, false, true]);
});
test('удары не дают ману, посох бьёт вблизи, зелье возвращает половину запаса', () => {
  for (const c in CLASSES) { const s = new Sim(makeMap(42, 1)); for (const e of [...s.enemies.values()]) if (!e.boss) s.enemies.delete(e.id); const p = s.addPlayer('a', info(H.newHero('Т', c))), e = s.spawn('zombie', p.x + 50, p.y, { awake: true }); e.hp = e.mh = 1e6; p.ax = e.x; p.ay = e.y; p.res = 0; s.strike(p); if (c === 'mage') { assert.ok(e.hp < 1e6); assert.equal(s.projs.size, 0); } for (const q of s.projs.values()) s.hit(e, q.a); assert.ok(e.hp < 1e6); assert.equal(p.res, 0); s.manaPotion('a'); assert.equal(p.res, p.s.resMax / 2); }
});
