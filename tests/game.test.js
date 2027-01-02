import test from 'node:test';
import assert from 'node:assert/strict';
import { CLASSES, SKILLS, STATS, POWERS, xpNeed, hasSmith } from '../js/data.js';
import { NODES, START, pathTo, connected, canRefund } from '../js/tree.js';
import * as H from '../js/hero.js';
import { makeMap, field, solid, T } from '../js/map.js';
import { Sim } from '../js/sim.js';

const info = (h) => ({ name: h.name, cls: h.cls, level: h.level, s: H.derive(h), slots: h.slots, runes: h.runes, sk: h.sk });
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
    const h = H.newHero('Т', c); h.level = 30; h.sk[id] = 1; h.slots = [id, null, null, null]; if (rune !== undefined) h.runes[id] = rune;
    const s = new Sim(makeMap(42, 6)); for (const e of [...s.enemies.values()]) if (!e.boss) s.enemies.delete(e.id);
    const p = s.addPlayer('a', info(h)); p.res = p.s.resMax; p.inv = 99; const e = s.spawn('zombie', p.x + (id === 'trap' ? 20 : 60), p.y, { awake: true }); e.hp = e.mh = 1e7; e.sp = 0; s.input('a', { x: p.x, y: p.y, ax: e.x, ay: e.y }); s.cast('a', 0); const buffed = Object.keys(p.buffs).length; run(s, 3);
    assert.ok(e.hp < 1e7 || buffed, `${id} ${rune}`);
  }
});
test('кооператив: раненого поднимают, опыт всем, портал ждёт группу', () => {
  const s = new Sim(makeMap(7, 6)), a = s.addPlayer('a', info(H.newHero('А', 'warrior'))), b = s.addPlayer('b', info(H.newHero('Б', 'mage'))); for (const e of [...s.enemies.values()]) if (!e.boss) s.enemies.delete(e.id);
  assert.ok(s.scale > 1.6); a.inv = 0; a.s.dodge = 0; s.hurt(a, 1e9, 'cold'); assert.ok(a.down); b.x = a.x; b.y = a.y; run(s, 3); assert.ok(!a.down);
  s.kill(s.boss, b); assert.ok(s.drain().ev.some(([to, e]) => to === null && e.k === 'kill' && e.b)); a.x = s.portal.x; a.y = s.portal.y; run(s, 2); assert.ok(!s.finished); b.x = a.x; b.y = a.y; run(s, 1.5); assert.ok(s.finished);
});
test('гибель всей группы возвращает к началу', () => { const s = new Sim(makeMap(9, 6)), a = s.addPlayer('a', info(H.newHero('А', 'mage'))); a.inv = 0; a.s.dodge = 0; s.hurt(a, 1e9, 'fire'); const ev = run(s, 3.5); assert.ok(!a.down); assert.ok(ev.some(([, e]) => e.k === 'warp')); });
test('добыча: вещей немного, легендарные редки, владыка всегда что-то оставляет', () => {
  let n = 0, leg = 0; for (let i = 0; i < 20000; i++) for (const it of H.rollDrops('mob', 5, 0, 'mage')) { n++; if (it.rar === 3) leg++; }
  assert.ok(n > 280 && n < 530, n); assert.ok(leg < 15, leg); for (let i = 0; i < 50; i++) { assert.ok(H.rollDrops('boss', 5, 0, 'mage')[0].rar >= 2); assert.ok(H.rollDrops('guard', 5, 0, 'mage').length >= 1); }
});
test('кооператив: враги крепнут с каждым игроком и слабеют, когда он уходит', () => {
  const s = new Sim(makeMap(11, 6)), e = s.boss, hp = e.mh, dmg = e.dmg, near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6 * b, `${a} ${b}`); s.addPlayer('a', info(H.newHero('А', 'mage'))); near(e.mh, hp); near(e.dmg, dmg);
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
  const arena = (cls, pw) => { const h = H.newHero('Т', cls), s = new Sim(makeMap(42, 6)); for (const e of [...s.enemies.values()]) if (!e.boss) s.enemies.delete(e.id); const p = s.addPlayer('a', info(h)); p.s.dodge = 0; p.s.crit = 0; p.inv = 0; if (pw) p.s.pw[pw] = 1; const foe = (dx) => { const e = s.spawn('zombie', p.x + dx, p.y, { awake: true }); e.hp = e.mh = 1e6; e.sp = 0; e.dmg = 0; return e; }; return { s, p, foe }; };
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
test('удары не дают ману, посох бьёт вблизи, малое зелье возвращает 15% запаса', () => {
  for (const c in CLASSES) { const s = new Sim(makeMap(42, 6)); for (const e of [...s.enemies.values()]) if (!e.boss) s.enemies.delete(e.id); const p = s.addPlayer('a', info(H.newHero('Т', c))), e = s.spawn('zombie', p.x + 50, p.y, { awake: true }); e.hp = e.mh = 1e6; p.ax = e.x; p.ay = e.y; p.res = 0; s.strike(p); if (c === 'mage') { assert.ok(e.hp < 1e6); assert.equal(s.projs.size, 0); } for (const q of s.projs.values()) s.hit(e, q.a); assert.ok(e.hp < 1e6); assert.equal(p.res, 0); p.s.resRegen = 0; p.atk = false; s.manaPotion('a'); run(s, 1); s.manaPotion('a'); run(s, 4); assert.ok(Math.abs(p.res - p.s.resMax * .15) < p.s.resMax * .02, `${p.res} ${p.s.resMax}`); }
});
// ───── первый акт
import { LEVELS, TALES } from '../js/story.js';
import { ENEMIES } from '../js/data.js';
import { readFileSync } from 'node:fs';
test('сюжет: уровни проходимы, состав известен, реплики и рисунки на месте', () => {
  const art = readFileSync(new URL('../js/sprites.js', import.meta.url), 'utf8');
  for (const d of [1, 2, 3, 4, 5]) { const l = LEVELS[d]; assert.ok(TALES['in' + d]); for (const k of [...Object.keys(l.kinds), ...(l.goal.waves || []).flat()]) { assert.ok(ENEMIES[k], k); assert.ok(art.includes(`  ${k}: [{`), k); }
    for (let i = 1; i < 60; i++) { const m = makeMap(i * 7919, d), f = field(m, [[Math.floor(m.start[0] / T), Math.floor(m.start[1] / T)]]); for (const [n, x, y] of [['end', ...m.end], ['check', ...m.check], ...m.props.map((p) => [p.k, p.x, p.y]), ...m.packs.map((p) => ['pack', p.x, p.y]), ...m.graves.map((p) => ['grave', p.x, p.y])]) { assert.ok(!solid(m, x, y), `${d} ${i} ${n}`); assert.ok(f[Math.floor(y / T) * m.N + Math.floor(x / T)] >= 0, `${d} ${i} ${n}`); } assert.deepEqual(makeMap(i * 7919, d).g, m.g); assert.ok(Math.hypot(m.check[0] - m.end[0], m.check[1] - m.end[1]) > 300); } }
  for (const b of art.matchAll(/^ {2}\w+: \[\{.*?\}, ?\s*'([^']+)'\]/gm)) assert.equal(new Set(b[1].split(' ').map((r) => r.length)).size, 1, b[0].slice(0, 20));
});
const solo = (d, cls = 'warrior', n = 1) => { const s = new Sim(makeMap(77, d)); for (const e of [...s.enemies.values()]) if (!e.boss && !e.altar) s.enemies.delete(e.id); const ps = Array.from({ length: n }, (_, i) => s.addPlayer('p' + i, info(H.newHero('И' + i, cls)))); for (const p of ps) p.inv = 1e9; return { s, ps, p: ps[0] }; };
const slay = (s, p) => { for (const e of [...s.enemies.values()]) if (e.wave && !e.bur) s.kill(e, p); };
test('засада: волны встают из могил, потом открывается портал', () => {
  for (const d of [1, 2]) { const { s, p } = solo(d); [p.x, p.y] = s.map.end; let ev = run(s, 3); assert.ok(ev.some(([, e]) => e.k === 'tale')); assert.ok([...s.enemies.values()].some((e) => e.wave)); for (let i = 0; i < 12 && !s.done; i++) { slay(s, p); ev = ev.concat(run(s, 1)); } assert.ok(s.portal, 'портал'); assert.equal(ev.filter(([, e]) => e.k === 'clear').length, 1); }
});
test('алтари: три волны, портал только после последней', () => {
  const { s, p } = solo(4), al = [...s.enemies.values()].filter((e) => e.altar); assert.equal(al.length, 3);
  al.forEach((a, i) => { p.x = a.x; p.y = a.y + 60; s.kill(a, p); run(s, 2); assert.ok(!s.done); assert.ok([...s.enemies.values()].some((e) => e.wave)); slay(s, p); run(s, .2); assert.equal(s.done, i === 2); });
});
test('палач и Эйра: вторая фаза один раз, после победы чисто, реплики звучат', () => {
  for (const [d, id] of [[3, 'palach'], [5, 'eyra']]) for (const n of [1, 2]) {
    const { s, ps, p } = solo(d, 'warrior', n), b = s.boss; assert.equal(b.story, id); ps.forEach((q, i) => { q.x = b.x + (i ? 220 : -120); q.y = b.y + 90; }); let ev = run(s, 20); assert.ok(ev.some(([, e]) => e.k === 'tale' && e.id === id));
    b.hp = b.mh * .45; ev = run(s, 12); assert.equal(b.phase, 1); if (id === 'eyra') { assert.equal(ev.filter(([, e]) => e.id === 'eyra50').length, 1); assert.ok(s.props.filter((o) => o.k === 'urn').every((o) => o.open)); }
    s.kill(b, p); ev = s.drain().ev; assert.ok(ev.some(([, e]) => e.k === 'kill' && ENEMIES[e.t] && e.b)); assert.ok(s.portal); run(s, 4); assert.ok(![...s.zones].some((z) => z.foe && z.dt !== 'poison'));
  }
});
test('крюк палача подтягивает героя, щит закрывает спереди', () => {
  { const { s, p } = solo(3), b = s.boss; let got = false; for (let i = 0; i < 40 && !got; i++) { p.inv = 0; p.s.dodge = 0; p.hp = p.s.maxHp = 1e6; p.x = b.x + 230; p.y = b.y; b.sp = 0; got = run(s, 1).some(([to, e]) => to === 'p0' && e.k === 'leap'); } assert.ok(got); }
  const { s, p } = solo(4), e = s.spawn('shield', p.x + 60, p.y, { awake: true }); e.hp = e.mh = 1e6; p.s.crit = 0; const blow = (face) => { e.face = face; const h = e.hp; for (let i = 0; i < 20; i++) s.hit(e, { p, dt: 'phys', tags: [], mul: 1 }); return h - e.hp; }; assert.ok(blow(Math.PI) < blow(0) * .5);
});
test('гибель у босса возвращает к стоянке перед ним, бой начинается заново', () => {
  const { s, p } = solo(5), b = s.boss; p.x = b.x - 150; p.y = b.y + 60; run(s, 2); b.hp = b.mh * .3; run(s, 1); assert.equal(b.phase, 1); p.inv = 0; p.s.dodge = 0; s.hurt(p, 1e9, 'cold'); run(s, 3.3);
  assert.ok(!p.down); assert.ok(Math.hypot(p.x - s.map.check[0], p.y - s.map.check[1]) < 60); assert.equal(b.hp, b.mh); assert.equal(b.phase, 0); assert.ok(s.props.every((o) => o.k !== 'urn' || !o.open)); assert.ok(![...s.enemies.values()].some((e) => e.minion));
});
// ───── навыки, вещи по классам, зелья, стрелы
import { BRANCHES, RANK, QUIVER, POTION, APP } from '../js/data.js';
import { helpFor, STAT_HELP, STAT_NAME } from '../js/help.js';
test('навыки: очко за уровень, урон и цена растут с уровнем, ветка держит порядок', () => {
  for (const c in CLASSES) {
    const all = BRANCHES[c].flatMap(([, s]) => s); assert.deepEqual([...all].sort(), [...CLASSES[c].skills].sort()); const h = H.newHero('Т', c); assert.equal(H.skillPts(h), 0);
    h.level = 30; for (const [, [a, b], [m]] of BRANCHES[c]) { delete h.sk[a]; assert.ok(H.learnBlock(h, b)); assert.ok(H.learnBlock(h, m)); assert.ok(H.learn(h, a)); const one = H.skillAt(h, a); for (let i = 0; i < 3; i++) H.learn(h, a); const four = H.skillAt(h, a); assert.ok(four.cost > one.cost); if (one.mul) assert.ok(four.mul > one.mul); assert.ok(H.learn(h, b)); assert.ok(H.learn(h, m)); }
    assert.ok(h.slots.every(Boolean)); assert.deepEqual(H.validHero(JSON.parse(JSON.stringify(h))).sk, h.sk); H.resetSkills(h); assert.equal(H.skillPts(h), 29); assert.deepEqual(h.slots.filter(Boolean), [CLASSES[c].skills[0]]);
    h.level = 3; while (H.learn(h, CLASSES[c].skills[0])); assert.equal(h.sk[CLASSES[c].skills[0]], 3);
  }
});
test('старый герой: навыки и зелья появляются, чужие прибавки на вещах заменяются один раз', () => {
  const h = H.newHero('Т', 'ranger'); h.level = 9; h.slots = ['multi', 'rain', 'glaive', 'trap']; delete h.sk; delete h.pots; delete h.arrows; h.eq.weapon = { id: 'a', slot: 'weapon', il: 3, rar: 1, up: 0, w: 12, n: 'Лук ночи', m: { melee: .1, proj: .1 } }; h.bag = [{ id: 'b', slot: 'helm', il: 3, rar: 1, up: 0, a: 9, n: 'Венец охоты', m: { crit: .02 } }];
  const v = H.validHero(JSON.parse(JSON.stringify(h))); assert.deepEqual(v.sk, { multi: 1, rain: 1, glaive: 1, trap: 1 }); assert.equal(H.skillPts(v), 5); assert.deepEqual(v.slots, h.slots); assert.deepEqual(v.pots, { hp: [4, 0, 0], mp: [4, 0, 0] }); assert.equal(v.arrows, QUIVER.max); assert.deepEqual(v.eq.weapon.m, { proj: .2 }); assert.ok(H.GEAR.ranger.helm.some((n) => v.bag[0].n === `${n} охоты`), v.bag[0].n); assert.deepEqual(H.validHero(JSON.parse(JSON.stringify(v))), v);
});
test('вещи своего класса: лук без ближнего боя, у мага ткань', () => {
  for (let i = 0; i < 3000; i++) { const r = H.rollItem(5, 2, 'ranger'), m = H.rollItem(5, 2, 'mage'), w = H.rollItem(5, 2, 'warrior'); assert.ok(!r.m.melee && !m.m.melee && !m.m.aspd && !w.m.proj); if (m.slot === 'helm') assert.ok(H.GEAR.mage.helm.some((n) => m.n.startsWith(n))); }
});
test('стрелы кончаются: дальше бой ножом, находка возвращает стрельбу', () => {
  const s = new Sim(makeMap(42, 6)); for (const e of [...s.enemies.values()]) if (!e.boss) s.enemies.delete(e.id); const p = s.addPlayer('a', { ...info(H.newHero('Т', 'ranger')), arr: 4 }), e = s.spawn('zombie', p.x + 50, p.y, { awake: true }); e.hp = e.mh = 1e6; e.sp = 0; p.inv = 1e9; p.ax = e.x; p.ay = e.y; s.cast('a', 0); assert.equal(p.arr, 1); p.cds = {}; const res = p.res; s.cast('a', 0); assert.equal(p.res, res); s.projs.clear(); s.strike(p); assert.equal(p.arr, 0); assert.equal(s.projs.size, 1); s.projs.clear(); const hp = e.hp; s.strike(p); assert.equal(s.projs.size, 0); assert.ok(e.hp < hp); s.arrows('a', 500); assert.equal(p.arr, QUIVER.max); assert.equal(s.snap('a').me.arr, QUIVER.max);
});
test('подсказки есть у всех показателей, версия сайта и игры совпадает', () => {
  for (const k in STATS) assert.ok(STAT_HELP[k] && STAT_NAME[k], k); for (const c in CLASSES) { const h = H.newHero('Т', c); for (const k of ['hit', 'rate', 'crit', 'critm', 'hp', 'armor', 'mana', 'dodge', 'regen', 'manaR', 'res', 'dot', 'aoe', 'cdr', 'ms', 'leech', 'mf', 'd_dmg', 'd_fire', ...Object.keys(STATS).map((x) => 's:' + x)]) { const x = helpFor(h, k); assert.ok(x.t && x.d && x.rows.length, k); assert.ok(!/undefined|NaN/.test(JSON.stringify(x)), k); } }
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8'); assert.ok(sw.includes(`'bezdna-${APP}'`)); assert.ok(POTION.max > 0);
});
test('зелья трёх размеров: пьём подходящее, большое вытесняет маленькое', () => {
  const h = H.newHero('Т', 'mage'); h.pots.hp = [2, 1, 1]; assert.equal(H.drinkPot(h, 'hp', .1), 0); assert.equal(H.drinkPot(h, 'hp', .2), 1); assert.equal(H.drinkPot(h, 'hp', .9), 2); assert.deepEqual(h.pots.hp, [1, 0, 0]); assert.equal(H.drinkPot(h, 'hp', .9), 0); assert.equal(H.drinkPot(h, 'hp', .9), -1);
  h.pots.mp = [POTION.max, 0, 0]; assert.equal(H.addPot(h, 'mp', 0), false); assert.ok(H.addPot(h, 'mp', 2)); assert.deepEqual(h.pots.mp, [POTION.max - 1, 0, 1]); for (let i = 0; i < 300; i++) assert.equal(H.rollPot(3).z, 0); assert.deepEqual([1, 4, 8, 20].map(H.potTop), [0, 1, 2, 2]);
});
test('уровень сам не даёт урона, здоровья и маны, главная характеристика даёт 1%, латы намного прочнее', () => {
  for (const c in CLASSES) { const h = H.newHero('Т', c), a = H.derive(h); h.level = 20; const b = H.derive(h); assert.equal(a.maxHp, b.maxHp); assert.equal(a.resMax, b.resMax); assert.equal(a.armor, b.armor); assert.equal(a.w, b.w); h.attr[CLASSES[c].main]++; assert.ok(Math.abs(H.derive(h).atk - b.atk - .01) < 1e-9); }
  const ar = (c) => { let s = 0; for (let i = 0; i < 300; i++) s += H.rollItem(5, 1, c, Math.random, 'chest').a; return s; }; assert.ok(ar('warrior') > ar('ranger') * 2 && ar('ranger') > ar('mage') * 1.7);
});
