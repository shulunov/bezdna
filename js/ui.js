// Окна: снаряжение, таланты, умения. Меняют героя и зовут app.changed().
import { CLASSES, SKILLS, POWERS, xpNeed, MAX_LEVEL, ATTR, MAIN_DMG, SMITH_EVERY } from './data.js';
import { NODES, START, nodeText, pathTo, canRefund } from './tree.js';
import { SLOTS, SLOT_ICON, RARITY, BAG, itemLines, itemScore, sellPrice, upPrice, derive, sheetAttack, points, attrPoints, autoAttr, skillCost, skillOpen, runeOpen, MAX_UP } from './hero.js';
import { RUNE_LEVELS } from './data.js';
import { icon } from './sprites.js';
import { whenFree } from './tap.js';
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const $ = (q, r = document) => r.querySelector(q), num = (v) => Math.round(v).toLocaleString('ru-RU'), pct = (v) => `${+(v * 100).toFixed(1)}%`;
let app, tab = null, sel = null;
export const isOpen = () => tab !== null;
export function initUI(a) { app = a; }
export function openPanel(t) { tab = tab === t ? null : t; sel = null; const p = $('#panel'); if (p.hidden) prev = null; p.hidden = !tab; if (!tab) { p.innerHTML = ''; app.closed(); return; }
  p.innerHTML = `<nav id="tabs">${[['items', 'Вещи'], ['hero', 'Герой'], ['tree', 'Таланты'], ['skills', 'Умения']].map(([k, n]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${n}</button>`).join('')}<button class="x" aria-label="Закрыть">✕</button></nav><div id="sum" hidden></div><div id="body" class="${tab === 'tree' ? 'tree' : ''}"></div>`;
  p.querySelectorAll('[data-t]').forEach((b) => b.onclick = () => { if (b.dataset.t !== tab) openPanel(b.dataset.t); }); $('.x', p).onclick = closePanel; refresh(); }
export function closePanel() { if (tab) openPanel(tab); }
export const refresh = () => whenFree(draw);
function draw() { if (tab === 'items') itemsTab(); if (tab === 'hero') heroTab(); if (tab === 'tree') treeTab(); if (tab === 'skills') skillsTab(); }

// ───── снаряжение
const fine = (v) => `${+(v * 100).toFixed(2)}%`.replace('.', ',');
const dec = (v) => String(v).replace('.', ',');
function attrBlock(h, s) {
  const c = CLASSES[h.cls], n = attrPoints(h), per = (k) => [k === c.main && `урон обычной атаки +${fine(MAIN_DMG)}`, k === 'str' && `здоровье +${ATTR.str.hp} и +${dec(ATTR.str.regen)} в секунду`, k === 'dex' && `скорость обычной атаки +${fine(ATTR.dex.aspd)}, броня +${dec(ATTR.dex.armor)}`, k === 'int' && `мана +${ATTR.int.mana} и +${dec(ATTR.int.regen)} в секунду`].filter(Boolean).join(', ');
  return `<h3>Очков характеристик: ${n}</h3><div class="attrs">${Object.keys(ATTR).map((k) => `<div class="${k === c.main ? 'main' : ''}"><span><b>${ATTR[k].n} ${s.at[k]}</b><small>За очко: ${per(k)}</small></span><button data-p="${k}" ${n > 0 ? '' : 'disabled'} aria-label="${ATTR[k].n}: добавить очко">+</button></div>`).join('')}</div><div class="row" style="margin:9px 0 20px"><button data-p="auto" ${n > 0 ? '' : 'disabled'}>Раздать за меня</button><button data-p="reset" ${Object.values(h.attr).some(Boolean) ? '' : 'disabled'}>Сбросить</button></div>`;
}
const slotIcon = (k) => icon(k === 'weapon' ? { warrior: '🗡️', mage: '🪄', ranger: '🏹' }[app.hero.cls] : SLOT_ICON[k]);
const cell = (it, extra = '') => it ? `<button class="it ${sel === it.id ? 'sel' : ''}" data-i="${esc(it.id)}" style="--c:${RARITY[it.rar].c}" aria-label="${esc(it.n)}"><img src="${slotIcon(it.slot)}" alt="">${extra}${it.up ? `<s>+${it.up}</s>` : ''}</button>` : '';
const card = (it, head) => `<div style="--c:${RARITY[it.rar].c}"><small>${head}</small><br><b>${esc(it.n)}${it.up ? ` +${it.up}` : ''}</b><br><small>${RARITY[it.rar].n}, ${SLOTS[it.slot].toLowerCase()}, уровень ${it.il}</small><ul>${itemLines(it).map((l) => `<li>${l}</li>`).join('')}${it.pw ? `<li class="pw">${POWERS[it.pw]}</li>` : ''}</ul></div>`;
// ───── итоги героя: полоска вверху «Вещей» и «Героя», остальное списком на «Герое»
const bonus = (v) => `${v < 0 ? '−' : '+'}${pct(Math.abs(v))}`, tenth = (v) => dec(v.toFixed(1)), hund = (v) => dec(v.toFixed(2));
function totals(h) {
  const s = derive(h), t = s.t, { hit, rate } = sheetAttack(h);
  return {
    main: [['hit', 'Урон удара', hit, num], ['rate', 'Атак в сек.', rate, hund], ['crit', 'Шанс крита', Math.min(1, s.crit), pct], ['critm', 'Урон крита', s.critm, pct], ['hp', 'Здоровье', s.maxHp, num], ['armor', 'Броня', s.armor, num], ['mana', 'Мана', s.resMax, num], ['dodge', 'Уклонение', s.dodge, pct]],
    dmg: [['dmg', 'Весь урон'], ['phys', 'Физический'], ['fire', 'Огонь'], ['cold', 'Холод'], ['light', 'Молния'], ['proj', 'Снаряды'], ['melee', 'Ближний бой'], ['area', 'По области']].map(([k, n]) => ['d_' + k, n, t[k], bonus]),
    rest: [['regen', 'Здоровья в секунду', s.regen, tenth], ['manaR', 'Маны в секунду', s.resRegen, tenth], ['res', 'Защита от стихий', s.res, pct], ['dot', 'Урон горения и кровотечения', t.dot, bonus], ['aoe', 'Радиус умений', t.aoe, bonus], ['cdr', 'Восстановление умений', s.cdr, pct], ['ms', 'Скорость бега', s.speed / 185, pct], ['leech', 'Кража здоровья', t.leech, pct], ['mf', 'Поиск редкого', t.mf, bonus]],
  };
}
// Что изменилось с прошлого раза: прибавка рядом с числом, гаснет через 3 секунды
const FLASH = 3000; let prev = null, flash = {};
const diff = (f, v, from) => { const d = v - from; return `${d < 0 ? '−' : '+'}${f(Math.abs(d)).replace(/^[+−]/, '')}`; };
function track(h, all) {
  const now = performance.now(), v = Object.fromEntries(all.map(([k, , x]) => [k, x])); if (prev?.id !== h.id) { prev = { id: h.id, v }; flash = {}; return; }
  for (const [k, , x, f] of all) if (f(x) !== f(prev.v[k])) flash[k] = { from: flash[k] && now - flash[k].t < FLASH ? flash[k].from : prev.v[k], t: now };
  prev.v = v;
}
const mark = ([k, , v, f]) => { const q = flash[k], age = q && performance.now() - q.t; return q && age < FLASH && f(v) !== f(q.from) ? `<i class="fl ${v < q.from ? 'dn' : 'up'}" style="animation-delay:-${Math.round(age)}ms">${diff(f, v, q.from)}</i>` : ''; };
// next — тот же герой в выбранной вещи: показываем «было → станет»
function sumBar(h, next) {
  const a = totals(h), b = next && totals(next); track(h, [...a.main, ...a.dmg, ...a.rest]);
  const cell = (r, n) => `<div class="${r[2] || n?.[2] ? '' : 'zero'}"><small>${r[1]}</small><b>${r[3](r[2])}${n && n[3](n[2]) !== r[3](r[2]) ? `<i class="${n[2] < r[2] ? 'dn' : 'up'}">→${n[3](n[2])}</i>` : n ? '' : mark(r)}</b></div>`;
  const e = $('#sum'); e.hidden = false; e.innerHTML = ['main', 'dmg'].map((k) => `${k === 'dmg' ? '<h4>Прибавки к урону</h4>' : ''}<div class="${k}">${a[k].map((r, i) => cell(r, b?.[k][i])).join('')}</div>`).join('');
  return { a, b };
}
function heroTab() {
  const h = app.hero, b = $('#body'), top = b.scrollTop, { a } = sumBar(h);
  b.innerHTML = `<div class="two-col"><section><h3>${esc(h.name)}, ${CLASSES[h.cls].n.toLowerCase()} ${h.level} уровня</h3>${attrBlock(h, derive(h))}</section><section><h3>Остальные показатели</h3><dl class="stats">${a.rest.map((r) => `<dt>${r[1]}</dt><dd>${mark(r)} ${r[3](r[2])}</dd>`).join('')}<dt>Опыт</dt><dd>${h.level >= MAX_LEVEL ? 'предел' : `${num(h.xp)} / ${num(xpNeed(h.level))}`}</dd><dt>Убито врагов</dt><dd>${num(h.kills)}</dd></dl></section></div>`; b.scrollTop = top;
  b.querySelectorAll('[data-p]').forEach((e) => e.onclick = () => { const k = e.dataset.p; if (k === 'auto') autoAttr(h); else if (k === 'reset') for (const x in h.attr) h.attr[x] = 0; else if (attrPoints(h) > 0) h.attr[k]++; app.sound('up'); app.changed(); });
}
function itemsTab() {
  const h = app.hero, b = $('#body'), shop = app.shop, smith = app.smith, top = b.scrollTop, worn = Object.values(h.eq).find((i) => i?.id === sel), it = worn || h.bag.find((i) => i.id === sel), cur = it && h.eq[it.slot], junk = h.bag.filter((i) => i.rar < 2 && !(itemScore(i, h.cls) > itemScore(h.eq[i.slot], h.cls)));
  const { a, b: nx } = sumBar(h, it && !worn ? { ...h, eq: { ...h.eq, [it.slot]: it } } : null), more = nx ? a.rest.map((r, i) => [r, nx.rest[i]]).filter(([r, n]) => r[3](r[2]) !== n[3](n[2])) : [];
  b.innerHTML = `<div class="two-col"><section><h3>Надето</h3><div class="eq">${Object.keys(SLOTS).map((k) => { const i = h.eq[k]; return `${i ? cell(i) : `<button class="it" disabled aria-label="${SLOTS[k]}: пусто"><img src="${slotIcon(k)}" alt="" style="opacity:.25"></button>`}<span style="${i ? `--c:${RARITY[i.rar].c}` : ''}">${i ? esc(i.n) : `${SLOTS[k]}: пусто`}</span>`; }).join('')}</div></section>
  <section><h3>Сумка ${h.bag.length} из ${BAG}, золото ${num(h.gold)}</h3><div class="cells">${h.bag.map((i) => cell(i, itemScore(i, h.cls) > itemScore(h.eq[i.slot], h.cls) * 1.02 ? '<u>▲</u>' : '')).join('') || '<p style="grid-column:1/-1;margin:0;color:var(--mut)">Пусто. Вещи падают с врагов и лежат в сундуках.</p>'}</div>
  ${it ? `<div class="det" style="--c:${RARITY[it.rar].c}"><div class="two">${card(it, worn ? 'Надето' : 'В сумке')}${!worn && cur ? card(cur, 'Сейчас надето') : ''}</div>${more.length ? `<ul class="more">${more.map(([r, n]) => `<li>${r[1]}: ${r[3](r[2])} <i class="${n[2] < r[2] ? 'dn' : 'up'}">→ ${n[3](n[2])}</i></li>`).join('')}</ul>` : ''}<div class="row">${worn ? '' : '<button class="main" data-a="wear">Надеть</button>'}${smith ? `<button data-a="up" ${it.up >= MAX_UP || h.gold < upPrice(it) ? 'disabled' : ''}>${it.up >= MAX_UP ? 'Улучшено до предела' : `Улучшить за ${num(upPrice(it))}`}</button>` : ''}${worn || !shop ? '' : `<button data-a="sell">Продать за ${num(sellPrice(it))}</button>`}</div></div>` : ''}
  <div class="row" style="margin-top:12px">${shop ? `<button data-a="junk" ${junk.length ? '' : 'disabled'}>Продать хлам${junk.length ? ` (${junk.length}) за ${num(junk.reduce((x, i) => x + sellPrice(i), 0))}` : ''}</button>` : ''}<button data-a="auto">Не подбирать: ${['беру всё', 'обычные', 'обычные и магические'][app.opts.junk]}</button></div>
  <p class="note">${shop ? '' : 'Продать вещи можно торговцу в начальной комнате глубины. '}${smith ? 'Кузнец рядом: выберите вещь, чтобы улучшить.' : `Улучшает вещи кузнец. Он стоит рядом с торговцем на каждой ${SMITH_EVERY}-й глубине: ${[1, 2, 3].map((i) => i * SMITH_EVERY).join(', ')} и дальше.`}</p></section></div>`;
  b.scrollTop = top; const wear = (i) => { h.bag = h.bag.filter((x) => x !== i); if (h.eq[i.slot]) h.bag.push(h.eq[i.slot]); h.eq[i.slot] = i; app.sound('wear'); };
  b.querySelectorAll('[data-i]').forEach((e) => { e.onclick = () => { sel = e.dataset.i; itemsTab(); }; e.ondblclick = () => { const i = h.bag.find((x) => x.id === e.dataset.i); if (i) { wear(i); app.changed(); } }; });
  b.querySelectorAll('[data-a]').forEach((e) => e.onclick = () => {
    const a = e.dataset.a; if (['sell', 'junk'].includes(a) && !app.shop || a === 'up' && !app.smith) { itemsTab(); return; }
    if (a === 'wear') wear(it); if (a === 'up') { h.gold -= upPrice(it); it.up++; app.sound('up'); } if (a === 'sell') { h.gold += sellPrice(it); h.bag = h.bag.filter((x) => x !== it); sel = null; } if (a === 'junk') { h.gold += junk.reduce((x, i) => x + sellPrice(i), 0); h.bag = h.bag.filter((i) => !junk.includes(i)); sel = null; }
    if (a === 'auto') { app.opts.junk = (app.opts.junk + 1) % 3; app.saveOpts(); }
    app.changed();
  });
}
// ───── умения
function skillsTab() {
  const h = app.hero, c = CLASSES[h.cls], b = $('#body'), top = b.scrollTop;
  b.innerHTML = `<div class="skl">${c.skills.map((id) => { const s = SKILLS[id], open = skillOpen(h, id); return `<article class="skc ${open ? '' : 'lock'}"><header><img src="${icon(s.ic)}" alt=""><div><h3 style="margin:0">${s.n}</h3><p>${open ? `${s.cost ? `Мана ${skillCost(s.cost, h.level)}` : 'Без затрат'}, перезарядка ${s.cd} с` : `Откроется на ${s.lvl} уровне`}</p></div></header><p>${s.d}</p>
  <div class="slots">Кнопка ${[0, 1, 2, 3].map((i) => `<button class="slot ${h.slots[i] === id ? 'on' : ''}" data-s="${id}" data-n="${i}" ${open ? '' : 'disabled'}>${i + 1}</button>`).join('')}</div>${s.runes.map((r, i) => `<button class="rune ${h.runes[id] === i ? 'on' : ''}" data-s="${id}" data-r="${i}" ${runeOpen(h, id, i) ? '' : 'disabled'}>${r.n}<small>${r.d}${runeOpen(h, id, i) ? '' : `. С ${s.lvl + RUNE_LEVELS[i]} уровня`}</small></button>`).join('')}</article>`; }).join('')}</div>`; b.scrollTop = top;
  b.querySelectorAll('[data-s]').forEach((e) => e.onclick = () => { const { s, n, r } = e.dataset; if (r !== undefined) { if (h.runes[s] === +r) delete h.runes[s]; else h.runes[s] = +r; } else { const old = h.slots.indexOf(s); if (old === +n) h.slots[old] = null; else { if (old >= 0) h.slots[old] = h.slots[+n]; h.slots[+n] = s; } } app.changed(); });
}
// ───── дерево талантов
let cam = null, hover = null, picked = null, query = '';
function treeTab() {
  const h = app.hero, b = $('#body');
  if (!$('#tree')) { b.innerHTML = `<canvas id="tree"></canvas><div id="ttop"><span></span><button id="treset">Сбросить</button><input id="tq" type="search" placeholder="Найти: крит, огонь…" aria-label="Поиск таланта"></div><div id="tinfo" hidden></div>`; $('#treset').onclick = () => { h.talents = []; picked = null; app.changed(); }; $('#tq').value = query; $('#tq').oninput = (e) => { query = e.target.value.trim().toLowerCase(); drawTree(); }; $('#tq').onkeydown = (e) => e.stopPropagation(); bindTree(); }
  $('#ttop span').textContent = `Очков: ${points(h)}`; $('#treset').disabled = !h.talents.length; info(); drawTree();
}
const cv = () => $('#tree');
function bindTree() {
  const c = cv(), h = app.hero, s = NODES[START[h.cls]]; cam = { x: s.x * 2.6, y: s.y * 2.6, z: Math.min(1.15, Math.max(.75, innerWidth / 900)) }; const pts = new Map(); let moved = 0, gap = 0;
  const at = (e) => { const r = c.getBoundingClientRect(), x = (e.clientX - r.left - r.width / 2) / cam.z + cam.x, y = (e.clientY - r.top - r.height / 2) / cam.z + cam.y; let best = null, d = e.pointerType === 'touch' ? 30 / cam.z : 24; for (const n of Object.values(NODES)) { const q = Math.hypot(n.x - x, n.y - y); if (q < d) { d = q; best = n.id; } } return best; };
  c.onpointerdown = (e) => { c.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 1) moved = 0; gap = 0; };
  c.onpointermove = (e) => {
    const p = pts.get(e.pointerId); if (!p) { if (e.pointerType === 'mouse') { const n = at(e); if (n !== hover) { hover = n; info(); drawTree(); } } return; }
    const dx = e.clientX - p[0], dy = e.clientY - p[1]; moved += Math.hypot(dx, dy); pts.set(e.pointerId, [e.clientX, e.clientY]); cam.x -= dx / cam.z / pts.size; cam.y -= dy / cam.z / pts.size;
    if (pts.size === 2) { const [a, q] = [...pts.values()], g = Math.hypot(a[0] - q[0], a[1] - q[1]); if (gap) cam.z = Math.min(2.2, Math.max(.3, cam.z * g / gap)); gap = g; moved = 99; } drawTree();
  };
  c.onpointerup = c.onpointercancel = (e) => { pts.delete(e.pointerId); gap = 0; if (moved > 9 || e.type === 'pointercancel') return; const n = at(e); if (e.pointerType === 'mouse' && n) { picked = null; toggle(n); return; } picked = n; info(); drawTree(); };
  c.onwheel = (e) => { e.preventDefault(); cam.z = Math.min(2.2, Math.max(.3, cam.z * Math.exp(-e.deltaY * .0015))); drawTree(); };
}
function toggle(id) { const h = app.hero; if (h.talents.includes(id)) { if (!canRefund(h.cls, h.talents, id)) return; h.talents = h.talents.filter((x) => x !== id); } else { const p = pathTo(h.cls, h.talents, id); if (!p || !p.length || p.length > points(h)) return; h.talents.push(...p); app.sound('up'); } app.changed(); }
function info() {
  const id = picked || hover, el = $('#tinfo'); if (!el) return; el.hidden = !id; if (!id) return; const h = app.hero, n = NODES[id], has = h.talents.includes(id), p = has || n.t === 'start' ? [] : pathTo(h.cls, h.talents, id), can = p && p.length <= points(h);
  const kind = { small: 'Малый талант', notable: 'Значимый талант', passive: 'Пассивный навык', key: 'Краеугольный камень', start: 'Начало пути' }[n.t], ref = has && canRefund(h.cls, h.talents, id);
  el.innerHTML = `<div><b style="color:${n.c}">${n.n}</b><br><small style="color:var(--mut)">${kind}</small></div>${nodeText(n).map((t) => `<p>${t}</p>`).join('')}${n.t === 'start' ? '' : has ? (ref ? '' : '<p style="color:var(--mut)">Держит путь к другим талантам</p>') : !p ? '<p style="color:var(--mut)">Пути нет</p>' : `<p style="color:${can ? 'var(--gold)' : '#ff8a75'}">Нужно очков: ${p.length}</p>`}${picked && n.t !== 'start' ? `<button class="main" ${has ? (ref ? '' : 'disabled') : can ? '' : 'disabled'}>${has ? 'Вернуть очко' : p?.length > 1 ? 'Взять весь путь' : 'Взять'}</button>` : ''}`;
  const b = $('button', el); if (b) b.onclick = () => toggle(id);
}
export function drawTree() {
  const c = cv(); if (!c || !cam) return; const d = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, H = c.clientHeight; if (c.width !== Math.round(w * d) || c.height !== Math.round(H * d)) { c.width = Math.round(w * d); c.height = Math.round(H * d); }
  const g = c.getContext('2d'), h = app.hero, have = new Set([START[h.cls], ...h.talents]), aim = picked || hover, path = new Set(aim && !have.has(aim) ? pathTo(h.cls, h.talents, aim) || [] : []), free = points(h) > 0;
  g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = '#0d0a10'; g.fillRect(0, 0, w, H); g.setTransform(d * cam.z, 0, 0, d * cam.z, d * (w / 2 - cam.x * cam.z), d * (H / 2 - cam.y * cam.z));
  g.strokeStyle = '#1d1722'; g.lineWidth = 2; for (const r of [270, 510, 790]) { g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); }
  for (const n of Object.values(NODES)) for (const m of n.adj) if (n.id < m) { const q = NODES[m], on = have.has(n.id) && have.has(m), pa = (path.has(n.id) || have.has(n.id)) && (path.has(m) || have.has(m)); g.strokeStyle = on ? '#e2b34a' : pa ? '#fff3cf' : '#3a3042'; g.lineWidth = on || pa ? 5 : 3; g.beginPath(); g.moveTo(n.x, n.y); g.lineTo(q.x, q.y); g.stroke(); }
  g.textAlign = 'center';
  for (const n of Object.values(NODES)) {
    const on = have.has(n.id), r = { small: 10, notable: 17, passive: 19, key: 23, start: 27 }[n.t], next = free && !on && n.t !== 'start' && n.adj.some((a) => have.has(a)), hit = query && (n.n + ' ' + nodeText(n).join(' ')).toLowerCase().includes(query);
    g.beginPath(); if (n.t === 'key') { for (let i = 0; i < 6; i++) g.lineTo(n.x + Math.cos(i * 1.047) * r, n.y + Math.sin(i * 1.047) * r); g.closePath(); } else if (n.t === 'notable') { g.moveTo(n.x, n.y - r); g.lineTo(n.x + r, n.y); g.lineTo(n.x, n.y + r); g.lineTo(n.x - r, n.y); g.closePath(); } else g.arc(n.x, n.y, r, 0, 7);
    if (n.t === 'passive') { g.moveTo(n.x + r + 5, n.y); g.arc(n.x, n.y, r + 5, 0, 7); }
    g.fillStyle = on ? n.c : '#1c1621'; g.fill(); g.lineWidth = n.t === 'small' ? 3 : 4; g.strokeStyle = on ? '#ffe9b0' : path.has(n.id) ? '#fff3cf' : next ? '#e2b34a' : n.c + (n.t === 'small' ? '77' : 'bb'); g.stroke();
    if (hit) { g.strokeStyle = '#7be07b'; g.lineWidth = 4; g.beginPath(); g.arc(n.x, n.y, r + 9, 0, 7); g.stroke(); } if (aim === n.id) { g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(n.x, n.y, r + 6, 0, 7); g.stroke(); }
    if (n.t !== 'small' && cam.z > .55) { g.font = `600 ${n.t === 'start' ? 16 : 13}px system-ui`; g.lineWidth = 4; g.strokeStyle = '#0d0a10'; g.strokeText(n.n, n.x, n.y + r + 17); g.fillStyle = on ? '#ffe9b0' : '#c9bfce'; g.fillText(n.n, n.x, n.y + r + 17); }
  }
}
addEventListener('resize', () => tab === 'tree' && drawTree());
