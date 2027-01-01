// Герой: создание, предметы, расчёт характеристик. Всё хранится у самого игрока.
import { CLASSES, STATS, POWERS, SKILLS, RUNE_LEVELS, MAX_LEVEL, xpNeed, ATTR, MAIN_DMG, ATTR_PER_LEVEL, MANA } from './data.js';
import { NODES, START, connected } from './tree.js';

export const SLOTS = { weapon: 'Оружие', helm: 'Шлем', chest: 'Доспех', gloves: 'Перчатки', boots: 'Сапоги', amulet: 'Амулет', ring: 'Кольцо' };
export const SLOT_ICON = { weapon: '🗡️', helm: 'helm', chest: 'chest', gloves: '🧤', boots: '🥾', amulet: '📿', ring: '💍' };
export const RARITY = [
  { n: 'Обычная вещь', c: '#b9b4c0' }, { n: 'Магическая вещь', c: '#6f9bff' }, { n: 'Редкая вещь', c: '#f0cf4e' }, { n: 'Легендарная вещь', c: '#ff8a3c' },
];
export const BAG = 40;
const grow = (il) => 1.095 ** (il - 1);
// [характеристика, база, где встречается, растёт ли с уровнем вещи как абсолютное число]
const AFFIX = [ // последний знак: 1 — растёт как урон и здоровье, 2 — целые числа характеристик
  ['str', 4, 'weapon helm chest gloves boots ring amulet', 2], ['dex', 4, 'weapon helm chest gloves boots ring amulet', 2], ['int', 4, 'weapon helm chest gloves ring amulet', 2],
  ['dmg', .08, 'weapon amulet ring'], ['phys', .12, 'weapon gloves amulet'], ['fire', .12, 'weapon ring amulet'], ['cold', .12, 'weapon ring amulet'], ['light', .12, 'weapon ring amulet'],
  ['melee', .12, 'weapon gloves'], ['proj', .12, 'weapon gloves'], ['area', .12, 'weapon helm'], ['aspd', .06, 'weapon gloves ring'], ['crit', .025, 'weapon gloves amulet ring helm'], ['critm', .14, 'weapon gloves amulet'],
  ['hpF', 14, 'helm chest gloves boots ring amulet', 1], ['hp', .05, 'chest helm'], ['armor', .1, 'helm chest gloves boots'], ['dodge', .03, 'boots chest gloves'], ['res', .05, 'helm chest boots ring amulet'],
  ['regen', 1.2, 'chest ring amulet', 1], ['leech', .006, 'weapon ring'], ['hpKill', 2.5, 'weapon ring', 1], ['ms', .05, 'boots'], ['cdr', .05, 'helm amulet boots'], ['mana', .08, 'helm amulet ring'], ['manaR', .1, 'helm amulet ring chest'],
  ['aoe', .06, 'amulet chest'], ['burn', .08, 'weapon'], ['bleed', .08, 'weapon'], ['shock', .08, 'weapon'], ['dot', .12, 'gloves amulet'], ['thorns', .25, 'chest'], ['mf', .1, 'ring amulet boots'], ['gold', .15, 'ring gloves'],
];
const LEGEND = [
  ['Гнев бури', 'storm'], ['Эхо древних', 'echo'], ['Шаги пепла', 'firedash'], ['Взор статуи', 'statue'], ['Последний довод', 'execute'], ['Вторая жизнь', 'secondwind'], ['Жажда погони', 'killrush'],
  ['Песочные часы', 'refund'], ['Гроза гигантов', 'gianthunter'], ['Зимний страж', 'frostguard'], ['Общий кубок', 'twinpotion'], ['Дыхание смерти', 'explode'], ['Осколок льда', 'iceheart'], ['Призрак', 'phantom'],
];
const NAMES = { weapon: ['Клинок', 'Посох', 'Лук', 'Секира'], helm: ['Шлем', 'Капюшон', 'Венец'], chest: ['Панцирь', 'Мантия', 'Кольчуга'], gloves: ['Перчатки', 'Рукавицы'], boots: ['Сапоги', 'Поножи'], amulet: ['Амулет', 'Талисман'], ring: ['Кольцо', 'Перстень'] };
const OF = ['ночи', 'ворона', 'стража', 'бездны', 'волка', 'пепла', 'зимы', 'грозы', 'змеи', 'короля', 'забытых', 'охоты'];
const WEAPON = { warrior: 0, mage: 1, ranger: 2 };
const pick = (a, r) => a[Math.floor(r() * a.length)];
const uid = () => Math.random().toString(36).slice(2, 10);

export function rollRarity(mf = 0, boost = 0, r = Math.random) {
  const k = (1 + mf) * (1 + boost), x = r();
  if (x < .005 * k) return 3; if (x < .06 * k) return 2; if (x < .06 * k + .34) return 1; return 0;
}
// Сколько вещей падает и насколько хороших: [шансы каждой вещи, прибавка к редкости, минимальная редкость первой]
export const DROPS = { mob: [[.02], 0, 0], elite: [[.5], .8, 0], guard: [[1, .25], 1, 1], boss: [[1, .6], 3, 2], chest: [[.5], .4, 0] };
export function rollDrops(kind, il, mf, cls, r = Math.random) { const [ch, boost, min] = DROPS[kind]; return ch.filter((c) => r() < c).map((_, i) => rollItem(il, Math.max(i ? 0 : min, rollRarity(mf, boost, r)), cls, r)); }
export const KILLS_PER_POTION = 12;
export function rollItem(il, rar, cls, r = Math.random, slot) {
  slot ||= pick(['weapon', ...Object.keys(SLOTS)], r); // оружие вдвое чаще остального
  const it = { id: uid(), slot, il, rar, up: 0, m: {} }, g = grow(il);
  if (slot === 'weapon') it.w = Math.round(10 * g * (.9 + r() * .2) * (1 + rar * .08));
  const ar = { helm: 7, chest: 13, gloves: 5, boots: 5 }[slot];
  if (ar) it.a = Math.round(ar * g * (.9 + r() * .2) * (1 + rar * .08));
  const pool = AFFIX.filter((a) => a[2].split(' ').includes(slot)), cnt = [0, 1 + (r() < .5), 3 + (r() < .5), 4][rar];
  for (let i = 0; i < cnt && pool.length; i++) {
    const [k, base, , flat] = pool.splice(Math.floor(r() * pool.length), 1)[0];
    const v = base * (.75 + r() * .5) * (flat === 1 ? g : 1 + Math.min(il, 50) * (flat ? .06 : .03));
    it.m[k] = flat === 2 ? Math.max(1, Math.round(v)) : flat ? +v.toFixed(1) : +v.toFixed(3);
  }
  it.n = `${slot === 'weapon' ? NAMES.weapon[WEAPON[cls] ?? 3] : pick(NAMES[slot], r)}${rar ? ' ' + pick(OF, r) : ''}`;
  if (rar === 3) { const [n, pw] = pick(LEGEND, r); it.n = n; it.pw = pw; }
  return it;
}
export const upMul = (it) => 1 + it.up * .06;
export const MAX_UP = 10;
export const sellPrice = (it) => Math.round(6 * (1 + it.rar * 1.8) * 1.07 ** it.il * (1 + it.up * .5));
export const upPrice = (it) => Math.round(30 * (1 + it.rar) * 1.07 ** it.il * (1 + it.up) ** 1.3);
export const gamblePrice = (h) => Math.round(300 * 1.07 ** h.level);
export function itemLines(it) {
  const u = upMul(it), out = [];
  if (it.w) out.push(`Урон ${Math.round(it.w * u)}`); if (it.a) out.push(`Броня ${Math.round(it.a * u)}`);
  for (const [k, v] of Object.entries(it.m)) out.push(STATS[k](v * u));
  return out;
}
// Грубая оценка вещи — только для стрелочек «лучше/хуже».
export function itemScore(it, cls) {
  if (!it) return 0; const u = upMul(it), g = grow(it.il), mage = cls === 'mage', way = cls === 'warrior' ? 'melee' : 'proj'; let s = (it.w ? it.w / 10 * 6 : 0) + (it.a ? it.a / 10 : 0);
  for (const [k, , , flat] of AFFIX) if (it.m[k]) {
    const base = AFFIX.find((a) => a[0] === k)[1]; let w = 1;
    if (k === 'melee' || k === 'proj') w = k === way ? 1.3 : .1;
    if (['mf', 'gold', 'thorns'].includes(k)) w = .4;
    if (mage && ['aspd', 'phys', 'bleed'].includes(k)) w = .2; // маг бьёт посохом только от нужды
    if (ATTR[k]) w = k === CLASSES[cls].main ? 1.4 : k === 'str' ? 1 : .7;
    s += it.m[k] / base * w * (flat === 1 ? 1 : g ** .5);
  }
  return (s + (it.pw ? 4 * g ** .5 : 0)) * u;
}

export const newHero = (name, cls) => ({ id: uid(), v: 1, name, cls, level: 1, xp: 0, gold: 0, depth: 1, talents: [], slots: [CLASSES[cls].skills[0], null, null, null], runes: {}, eq: { weapon: { id: uid(), slot: 'weapon', il: 1, rar: 0, up: 0, m: {}, w: 10, n: NAMES.weapon[WEAPON[cls]] } }, bag: [], kills: 0, attr: { str: 0, dex: 0, int: 0 } });
export const attrPoints = (h) => (h.level - 1) * ATTR_PER_LEVEL - Object.values(h.attr).reduce((a, b) => a + b, 0);
// Раздать свободные очки так, как советует класс
export function autoAttr(h) { const a = CLASSES[h.cls].auto; for (let i = (h.level - 1) * ATTR_PER_LEVEL - attrPoints(h); attrPoints(h) > 0; i++) h.attr[a[i % a.length]]++; }
export const points = (h) => h.level - 1 + (h.bonus || 0) - h.talents.length;
export const skillOpen = (h, id) => h.level >= SKILLS[id].lvl;
export const runeOpen = (h, id, i) => h.level >= SKILLS[id].lvl + RUNE_LEVELS[i];
export function addXp(h, v) {
  let up = 0; h.xp += v;
  while (h.level < MAX_LEVEL && h.xp >= xpNeed(h.level)) { h.xp -= xpNeed(h.level); h.level++; up++; }
  if (h.level >= MAX_LEVEL) h.xp = 0;
  if (up) for (const id of CLASSES[h.cls].skills) if (skillOpen(h, id) && !h.slots.includes(id)) { const i = h.slots.indexOf(null); if (i >= 0) h.slots[i] = id; }
  return up;
}
// Проверка сохранения: чужой или битый код не должен ломать игру.
export function validHero(h) {
  if (!h || !CLASSES[h.cls] || typeof h.name !== 'string' || !Array.isArray(h.bag) || !Array.isArray(h.talents) || !h.eq || !Array.isArray(h.slots)) return null;
  const num = (v, a, b, d) => Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d;
  const item = (i) => {
    if (!i || !SLOTS[i.slot]) return null; const m = {};
    for (const [k, v] of Object.entries(i.m || {})) if (STATS[k] && Number.isFinite(v)) m[k] = v;
    return { id: String(i.id), slot: i.slot, il: num(i.il, 1, 999, 1), rar: num(i.rar | 0, 0, 3, 0), up: num(i.up | 0, 0, MAX_UP, 0), m, n: String(i.n).slice(0, 40), ...(Number.isFinite(i.w) && { w: i.w }), ...(Number.isFinite(i.a) && { a: i.a }), ...(POWERS[i.pw] && { pw: i.pw }) };
  };
  const cs = CLASSES[h.cls].skills, eq = {};
  for (const s in SLOTS) { const i = item(h.eq[s]); if (i && i.slot === s) eq[s] = i; }
  const o = { id: String(h.id || uid()), v: 1, name: h.name.slice(0, 14) || 'Герой', cls: h.cls, level: num(h.level | 0, 1, MAX_LEVEL, 1), xp: num(h.xp, 0, 1e9, 0), gold: num(h.gold, 0, 1e15, 0), depth: num(h.depth | 0, 1, 999, 1), bonus: num(h.bonus | 0, 0, 20, 0),
    talents: [...new Set(h.talents)].filter((t) => NODES[t] && NODES[t].t !== 'start'), slots: [0, 1, 2, 3].map((i) => cs.includes(h.slots[i]) ? h.slots[i] : null), runes: {}, eq, bag: h.bag.map(item).filter(Boolean).slice(0, BAG), kills: num(h.kills, 0, 1e12, 0) };
  for (const s of cs) if ([0, 1, 2].includes(h.runes?.[s])) o.runes[s] = h.runes[s];
  o.attr = {}; for (const k in ATTR) o.attr[k] = num(h.attr?.[k] | 0, 0, 999, 0);
  if (attrPoints(o) < 0) for (const k in ATTR) o.attr[k] = 0;
  if (points(o) < 0 || !connected(o.cls, o.talents)) o.talents = [];
  return o;
}

const LEVEL_DMG = .018; // прибавка урона за уровень, и обычной атаке, и умениям
// Итоговые характеристики: их гость отправляет ведущему.
export function derive(h) {
  const c = CLASSES[h.cls], t = Object.fromEntries(Object.keys(STATS).map((k) => [k, 0])), pw = {};
  let w = 4, a = c.armor + h.level * 2;
  const add = (m, u = 1) => { for (const k in m) t[k] += m[k] * u; };
  add(NODES[START[h.cls]].m);
  for (const id of h.talents) { add(NODES[id].m); if (NODES[id].pw) pw[NODES[id].pw] = 1; }
  for (const it of Object.values(h.eq)) if (it) { const u = upMul(it); add(it.m, u); if (it.w) w = it.w * u; if (it.a) a += it.a * u; if (it.pw) pw[it.pw] = 1; }
  if (pw.barrage) t.projN += 2; if (pw.overload) t.critm -= .5;
  const at = Object.fromEntries(Object.keys(ATTR).map((k) => [k, Math.round(c.attr[k] + h.attr[k] + t[k])])); a += at.dex * ATTR.dex.armor;
  const armor = (a + t.armorF) * (1 + t.armor) * (pw.juggernaut ? 2 : 1);
  return { t, pw, at, w: w * (1 + (h.level - 1) * LEVEL_DMG), atk: 1 + at[c.main] * MAIN_DMG, aspd: at.dex * ATTR.dex.aspd, armor, maxHp: Math.round((56 + h.level * 7 + at.str * ATTR.str.hp + t.hpF) * (1 + t.hp) * (pw.glass ? .6 : 1)), regen: .5 + h.level * .06 + at.str * ATTR.str.regen + t.regen,
    resMax: Math.round((MANA.base + h.level * MANA.level + at.int * ATTR.int.mana) * (1 + t.mana)), resRegen: (MANA.regen + at.int * ATTR.int.regen) * (1 + t.manaR), dodge: pw.juggernaut ? 0 : Math.min(.6, .03 + t.dodge), res: Math.min(.75, t.res),
    crit: t.crit, critm: 1.6 + t.critm, speed: 185 * (1 + Math.min(.6, t.ms)), cdr: 1 + t.cdr };
}
// Умения дорожают на 2% за уровень: без интеллекта маны не хватит
export const skillCost = (cost, level) => Math.round(cost * (1 + (level - 1) * .02));
export const skillParams = (id, rune) => ({ ...SKILLS[id], ...(rune != null ? SKILLS[id].runes[rune]?.p : null) });
// Обычная атака для листа персонажа: урон одного удара (с учётом среднего крита) и ударов в секунду.
export function sheetAttack(h) {
  const s = derive(h), b = CLASSES[h.cls].basic;
  return { hit: s.w * s.atk * b.mul * (1 + s.t.dmg + s.t[b.dt] + b.tags.reduce((x, k) => x + s.t[k], 0)) * (1 + Math.min(1, s.crit) * (s.critm - 1)) * (s.pw.glass ? 1.5 : 1), rate: b.rate * (1 + s.aspd + s.t.aspd) };
}
