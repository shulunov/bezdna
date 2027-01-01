// Дерево талантов: шесть секторов по 60°. 0 — маг, 2 — охотница, 4 — воин, между ними смешанные.
import { CLASSES, POWERS, describe } from './data.js';

// cl: четыре скопления сектора: [название, малый бонус, бонус значимого узла]; ps: три пассивных навыка; ks: два краеугольных камня
const SECTORS = [
  { n: 'Стихии', c: '#5b8def', travel: [{ area: .05 }, { mana: .05 }, { manaR: .06 }, { hp: .03 }], cl: [
    ['Пламя', { fire: .08 }, ['Сердце пожара', { fire: .24, burn: .2 }]], ['Лёд', { cold: .08 }, ['Вечная мерзлота', { cold: .24, chill: .25 }]],
    ['Гроза', { light: .06, crit: .01 }, ['Громовержец', { light: .2, shock: .2, crit: .06 }]], ['Разум', { manaR: .1 }, ['Ясность', { mana: .2, manaR: .3, cdr: .08 }]]],
    ps: [['Озарение', 'insight'], ['Лесной пожар', 'spread'], ['Магический щит', 'barrier']],
    ks: [['Щит разума', 'manashield'], ['Стихийный перегруз', 'overload']] },
  { n: 'Чары стрелка', c: '#4fb3a9', travel: [{ proj: .04 }, { crit: .01 }, { cdr: .02 }, { dodge: .015 }], cl: [
    ['Меткость', { crit: .02 }, ['Точный глаз', { crit: .07, critm: .2 }]], ['Быстрые чары', { cdr: .03 }, ['Искажение времени', { cdr: .12, aspd: .06 }]],
    ['Осколки', { proj: .07 }, ['Раскол', { projN: 1, proj: .05 }]], ['Морозный след', { cold: .06, dodge: .01 }, ['Зимний ветер', { cold: .18, ms: .06, dodge: .04 }]]],
    ps: [['Ледяные осколки', 'icicle'], ['Азарт', 'critmana'], ['Грозовой заряд', 'arc']],
    ks: [['Ледяное сердце', 'iceheart'], ['Стеклянная пушка', 'glass']] },
  { n: 'Охота', c: '#5fb562', travel: [{ proj: .05 }, { aspd: .025 }, { ms: .015 }, { hp: .03 }], cl: [
    ['Скорострельность', { aspd: .035 }, ['Быстрые руки', { aspd: .14, ms: .04 }]], ['Остриё', { proj: .08 }, ['Насквозь', { pierce: 1, proj: .2 }]],
    ['Смертельный удар', { crit: .02 }, ['Убийца', { critm: .4, crit: .06 }]], ['Увёртливость', { dodge: .02 }, ['Неуловимость', { dodge: .08, ms: .06 }]]],
    ps: [['Первый выстрел', 'firststrike'], ['Рефлексы', 'reflex'], ['Призрачная стрела', 'ghostarrow']],
    ks: [['Шквал', 'barrage'], ['Дальний глаз', 'sniper']] },
  { n: 'Кровавая тропа', c: '#c98a3a', travel: [{ phys: .05 }, { aspd: .02 }, { hp: .03 }, { leech: .003 }], cl: [
    ['Раны', { bleed: .06, dot: .05 }, ['Рваные раны', { bleed: .2, dot: .3 }]], ['Кураж', { ms: .02, aspd: .02 }, ['Боевой танец', { aspd: .1, ms: .08, dodge: .04 }]],
    ['Кровожадность', { leech: .004 }, ['Пир', { leech: .015, hpKill: 8 }]], ['Добыча', { mf: .08, gold: .08 }, ['Кладоискатель', { mf: .3, gold: .3, xp: .05 }]]],
    ps: [['Вскрытые раны', 'rupture'], ['Исступление', 'frenzy'], ['Голод', 'hunger']],
    ks: [['Призрачный шаг', 'phantom'], ['Берсерк', 'berserk']] },
  { n: 'Война', c: '#d9583f', travel: [{ melee: .05 }, { hp: .04 }, { armor: .05 }, { phys: .04 }], cl: [
    ['Сталь', { melee: .06, crit: .01 }, ['Мастер клинка', { melee: .2, crit: .06, critm: .2 }]], ['Здоровье', { hp: .05 }, ['Сердце гиганта', { hp: .16, regen: 3 }]],
    ['Латы', { armor: .1 }, ['Крепость', { armor: .35, res: .06 }]], ['Размах', { aoe: .04, melee: .04 }, ['Широкий замах', { aoe: .16, melee: .12 }]]],
    ps: [['Третий удар', 'third'], ['Ответный удар', 'retaliate'], ['Несгибаемый', 'unbroken']],
    ks: [['Неуклонный', 'juggernaut'], ['Цена крови', 'bloodcast']] },
  { n: 'Рунная сталь', c: '#a46bd0', travel: [{ area: .05 }, { res: .02 }, { hp: .03 }, { regen: .8 }], cl: [
    ['Стойкость', { res: .03, hp: .02 }, ['Рунный оберег', { res: .12, hp: .08 }]], ['Командир', { buff: .08, hp: .02 }, ['Знамя', { buff: .35, cdr: .06, dmg: .08 }]],
    ['Взрывная сила', { area: .06, aoe: .02 }, ['Ударная волна', { area: .18, aoe: .12 }]], ['Шипы', { thorns: .15, armor: .04 }, ['Железный ёж', { thorns: .8, armor: .15 }]]],
    ps: [['Рунный клинок', 'runeblade'], ['Поглощение души', 'soul'], ['Кружащие клинки', 'blades']],
    ks: [['Предводитель', 'leader'], ['Цепная гибель', 'explode']] },
];

export const NODES = {}; // id → {id,x,y,t,n,m,pw,c,adj}   t: start | small | notable | passive | key
const add = (id, ang, r, t, n, m, c, pw) => { const a = (ang - 90) * Math.PI / 180; NODES[id] = { id, x: Math.cos(a) * r, y: Math.sin(a) * r, t, n, m: m || {}, pw, c, adj: [] }; return id; };
const link = (a, b) => { NODES[a].adj.push(b); NODES[b].adj.push(a); };
export const START = {};
const SPINE = [110, 190, 270, 330, 390, 450, 510, 570, 630, 690];
SECTORS.forEach((s, i) => {
  const a = i * 60, cls = Object.keys(CLASSES).find((k) => CLASSES[k].sector === i);
  let prev = null;
  if (cls) { START[cls] = add(`s${i}`, a, 50, 'start', CLASSES[cls].n, CLASSES[cls].start, s.c); prev = START[cls]; }
  SPINE.forEach((r, k) => {
    if (!cls && r < 270) return;
    const id = add(`${i}p${k}`, a, r, 'small', s.n, s.travel[k % 4], s.c);
    if (prev) link(prev, id); prev = id;
  });
  const cluster = (k, side, at, r, a1, a2, a3, dr) => {
    const [n, small, [nn, nm]] = s.cl[k], id = `${i}c${k}`;
    add(`${id}a`, a + side * a1, r, 'small', n, small, s.c); add(`${id}b`, a + side * a2, r - dr, 'small', n, small, s.c);
    add(`${id}c`, a + side * a2, r + dr, 'small', n, small, s.c); add(`${id}n`, a + side * a3, r, 'notable', nn, nm, s.c);
    link(`${i}p${at}`, `${id}a`); link(`${id}a`, `${id}b`); link(`${id}a`, `${id}c`); link(`${id}b`, `${id}n`); link(`${id}c`, `${id}n`);
  };
  cluster(0, -1, 4, 390, 9, 15.5, 22, 32); cluster(1, 1, 4, 390, 9, 15.5, 22, 32);
  cluster(2, -1, 8, 630, 6, 10.5, 15, 34); cluster(3, 1, 8, 630, 6, 10.5, 15, 34);
  // Пассивные навыки: у классов два рядом со стартом и один в середине, в смешанных секторах один и два
  const spots = cls ? [[1, 190, -18], [1, 190, 18], [5, 462, 7.5]] : [[2, 195, 0], [5, 462, -7.5], [5, 462, 7.5]];
  s.ps.forEach(([n, pw], k) => { const [at, r, da] = spots[k]; add(`${i}s${k}`, a + da, r, 'passive', n, {}, s.c, pw); link(`${i}p${at}`, `${i}s${k}`); });
  s.ks.forEach(([n, pw], k) => { add(`${i}k${k}`, a + (k ? 6 : -6), 765, 'key', n, {}, s.c, pw); link(`${i}p9`, `${i}k${k}`); });
});
SECTORS.forEach((s, i) => { // кольца между секторами
  const j = (i + 1) % 6, ring = (p, r, cnt, mods) => {
    let prev = `${i}p${p}`;
    for (let k = 1; k <= cnt; k++) { const id = add(`${i}r${p}${k}`, i * 60 + 60 * k / (cnt + 1), r, 'small', 'Путь', mods[k % mods.length], '#8d8796'); link(prev, id); prev = id; }
    link(prev, `${j}p${p}`);
  };
  ring(2, 270, 2, [{ hp: .04 }, { dmg: .04 }]); ring(6, 510, 5, [{ dmg: .05 }, { hp: .04 }, { armor: .05, dodge: .01 }]);
});
export const nodeText = (n) => n.pw ? [POWERS[n.pw]] : describe(n.m);

// Кратчайший путь от взятых узлов до цели: список узлов, которые надо взять.
export function pathTo(cls, taken, id) {
  const have = new Set([START[cls], ...taken]);
  if (have.has(id)) return [];
  const from = {}, q = [...have], seen = new Set(have);
  while (q.length) {
    const c = q.shift();
    for (const n of NODES[c].adj) {
      if (seen.has(n) || NODES[n].t === 'start') continue;
      seen.add(n); from[n] = c;
      if (n === id) { const p = [n]; while (!have.has(from[p[0]])) p.unshift(from[p[0]]); return p; }
      q.push(n);
    }
  }
  return null;
}
export const connected = (cls, taken) => {
  const set = new Set(taken), seen = new Set([START[cls]]), q = [START[cls]];
  while (q.length) for (const n of NODES[q.pop()].adj) if (set.has(n) && !seen.has(n)) { seen.add(n); q.push(n); }
  return seen.size === set.size + 1;
};
export const canRefund = (cls, taken, id) => taken.includes(id) && connected(cls, taken.filter((x) => x !== id));
