// Связывает всё: экраны, управление, игровой цикл, кооператив.
import { CLASSES, SKILLS, ENEMIES, mobXp, xpNeed, MAX_LEVEL, isBossDepth, hasSmith, biomeOf, VERSION, APP, POTION, QUIVER } from './data.js';
import { initTap } from './tap.js';
import { newHero, validHero, derive, addXp, points, attrPoints, skillPts, skillAt, potCount, potRoom, addPot, drinkPot, rollPot, rollDrops, BAG, RARITY, skillOpen } from './hero.js';
import { makeMap, move, sees } from './map.js';
import { Sim } from './sim.js';
import { ACTS, TALES, levelOf } from './story.js';
import { Renderer } from './render.js';
import { Host, Guest } from './net.js';
import { sprite, icon, DT } from './sprites.js';
import { initUI, openPanel, closePanel, refresh, isOpen, esc } from './ui.js';

const $ = (q) => document.querySelector(q), hud = $('#hud'), screen = $('#screen'), KEY = 'bezdna.heroes', OPT = 'bezdna.opts', clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const heroes = (load(KEY, []) || []).map(validHero).filter(Boolean), opts = { junk: 0, mute: false, auto: true, ...load(OPT, {}) };
const save = () => { try { if (hero) { const now = (load(KEY, []) || []).map(validHero).filter(Boolean), i = now.findIndex((h) => h.id === hero.id); if (i >= 0) now[i] = hero; else if (heroes.includes(hero)) now.push(hero); heroes.splice(0, heroes.length, ...now); } // другую вкладку не затираем
    localStorage.setItem(KEY, JSON.stringify(heroes)); } catch { toast('Не удалось сохранить героя: в браузере нет места'); } dirty = false; };
const saveOpts = () => localStorage.setItem(OPT, JSON.stringify(opts));
let depth = 1, dirty = false, hero = null, sim = null, host = null, guest = null, epoch = 0, myId = 'H', playing = false, stats = null;
const isTouch = matchMedia('(pointer:coarse)').matches; document.body.classList.toggle('touch', isTouch);
const R = new Renderer($('#game'), $('#mini'));

// ───── звук
let ac; const last = {};
function tone(f, d, type = 'square', vol = .05, to = f) { if (opts.mute || !ac) return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d); }
const SND = { hit: () => tone(170, .06, 'square', .025, 80), die: () => tone(130, .14, 'sawtooth', .03, 40), boom: () => tone(95, .3, 'sawtooth', .06, 28), hurt: () => tone(210, .15, 'sawtooth', .06, 90), gold: () => tone(1300, .07, 'square', .02, 1700), wear: () => tone(300, .1, 'triangle', .08, 480), up: () => { tone(520, .12, 'triangle', .08, 780); }, rare: () => [660, 880, 1180].forEach((f, i) => setTimeout(() => tone(f, .25, 'triangle', .08), i * 90)), level: () => [440, 554, 659, 880].forEach((f, i) => setTimeout(() => tone(f, .3, 'triangle', .09), i * 100)), bolt: () => tone(900, .09, 'sawtooth', .025, 200), shot: () => tone(480, .05, 'triangle', .03, 260), dash: () => tone(260, .12, 'triangle', .06, 620) };
const sound = (n) => { const t = performance.now(); if (t - (last[n] || 0) < 55) return; last[n] = t; SND[n]?.(); };
addEventListener('pointerdown', () => { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); } catch { /* без звука */ } }, true);

// ───── картина мира, которую рисуем
const view = { t: 0, players: new Map(), enemies: new Map(), projs: new Map(), zones: [], teles: [], lines: [], traps: [], drops: [], fx: [], parts: [], floats: [], auras: [], props: '', portal: null, boss: null, me: null,
  spark(x, y, c, up) { if (this.parts.length < 420) this.parts.push({ x, y, vx: (Math.random() - .5) * 50, vy: up > 0 ? -30 - Math.random() * 50 : up < 0 ? 120 : (Math.random() - .5) * 50, c, s: 2 + Math.random() * 3, l: .3 + Math.random() * .4 }); },
  burst(x, y, c, n, sp = 130) { for (let i = 0; i < n && this.parts.length < 480; i++) { const a = Math.random() * 6.28, v = Math.random() * sp; this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, c, s: 3 + Math.random() * 3, l: .3 + Math.random() * .4 }); } },
  text(x, y, s, c, size) { if (this.floats.length > 60) this.floats.shift(); this.floats.push({ x: x + (Math.random() - .5) * 22, y, x_: s, c, s: size, l: .75, m: .75 }); } };
const short = (v) => v >= 1e6 ? (v / 1e6).toFixed(1) + 'М' : v >= 1e4 ? (v / 1e3).toFixed(1) + 'к' : v;
function playFx(list) {
  const v = view, t = v.t;
  for (const f of list) { const [k, a, b, c, d, e] = f;
    switch (k) {
      case 'p': v.projs.set(a, { x: b, y: c, vx: d, vy: e, l: f[6], look: f[7], size: f[8] }); if (!last.shot || Math.random() < .3) sound('shot'); break;
      case 'pd': v.projs.delete(a); break;
      case 'd': { const own = e === myId; if (own || d) v.text(a, b, short(c) + (d ? '!' : ''), !own ? '#b9b4c0' : d ? '#ffd24a' : '#fff', d ? 21 : 15); for (const q of v.enemies.values()) if (Math.abs(q.x - a) < 26 && Math.abs(q.y - b - 14) < 34) { q.hit = t + .07; break; } if (own) sound('hit'); break; }
      case 't': v.text(a, b, c, '#9fd8ff', 14); break;
      case 'h': { const p = v.players.get(a); if (p) p.hit = t + .12; if (a === myId) { v.text(me.x, me.y - 34, '−' + short(b), '#ff5a4a', 17); R.shake = Math.min(12, 3 + b / stats.maxHp * 45); sound('hurt'); } break; }
      case 'die': v.burst(a, b, '#8f2a27', 9 * c); sound('die'); break;
      case 'cone': v.fx.push({ k, x: a, y: b, a: c, r: d, w: e, t0: t, dur: .2 }); break;
      case 'nova': v.fx.push({ k, x: a, y: b, r: c, dt: d, t0: t, dur: .45 }); sound('boom'); break;
      case 'boom': v.fx.push({ k, x: a, y: b, r: c, dt: d, t0: t, dur: .32 }); v.burst(a, b, DT[d] || '#fff', 12, c * 2); sound('boom'); break;
      case 'bolt': { const pts = [], n = 6; for (let i = 1; i <= n; i++) pts.push([a + (c - a) * i / n + (i < n ? (Math.random() - .5) * 26 : 0), b + (d - b) * i / n + (i < n ? (Math.random() - .5) * 26 : 0)]); v.fx.push({ k, x: a, y: b, pts, dt: e || 'light', t0: t, dur: .22 }); sound('bolt'); break; }
      case 'fall': v.fx.push({ k, x: a, y: b, r: c, dt: e, t0: t, dur: d }); break;
      case 'tele': v.teles.push({ x: a, y: b, r: c, dur: d, end: t + d }); break;
      case 'line': v.lines.push({ x: a, y: b, a: c, l: d, w: e, end: t + f[6] }); break;
      case 'zone': v.zones.push({ x: a, y: b, r: c, dt: e, rain: f[6], end: t + d }); break;
      case 'aura': v.auras = v.auras.filter((q) => q.id !== a || q.k !== b); v.auras.push({ id: a, k: b, r: c, end: t + d, dt: e }); break;
      case 'heal': v.burst(a, b, '#7be07b', 14, 80); break;
      case 'up': v.burst(a, b, '#ffe08a', 18, 110); break;
      case 'ghost': v.fx.push({ k, x: a, y: b, art: c, t0: t, dur: 2.6 }); break;
      case 'mark': { const p = v.players.get(a); if (p) p.markT = t + b; if (a === myId) toast('Метка охотницы: мертвецы идут за вами'); break; }
      case 'wipe': v.zones = []; v.teles = []; v.lines = []; break;
      case 'sw': { const p = v.players.get(a); if (p) p.sw = t; break; }
    } }
}
function applySnap(s, direct) {
  const v = view, seen = new Set(); if (s.me?.arr != null && s.me.arr !== hero.arrows) { hero.arrows = s.me.arr; dirty = true; } v.props = s.pr; v.traps = s.tr; v.portal = s.po; v.boss = s.b; v.goal = s.q; v.me = s.me; v.left = s.left;
  const put = (map, id, x, y) => { seen.add(id); let o = map.get(id); if (!o) map.set(id, o = { id, x, y, tx: x, ty: y, mv: 0 }); if (Math.hypot(x - o.tx, y - o.ty) > (direct ? .3 : 1)) o.mv = v.t + .15; o.tx = x; o.ty = y; if (direct || Math.hypot(x - o.x, y - o.y) > 260) { o.x = x; o.y = y; } return o; };
  for (const [id, x, y, ax, ay, hp, mh, rs, rm, f, rev, level] of s.p) { const o = put(v.players, id, x, y), i = roster.get(id); Object.assign(o, { ax, ay, hp, mh, rs, rm, f, rev, level, cls: i?.cls || hero.cls, name: i?.name || '' }); }
  for (const id of v.players.keys()) if (!seen.has(id)) v.players.delete(id); seen.clear();
  for (const [id, k, x, y, hp, f, size, aff, face] of s.e) Object.assign(put(v.enemies, id, x, y), { k, hp, f, size, aff, face }); for (const id of v.enemies.keys()) if (!seen.has(id)) v.enemies.delete(id);
}
function tickView(dt) {
  const v = view; v.t += dt; const k = 1 - Math.exp(-dt * 15); if (!sim) for (const m of [v.players, v.enemies]) for (const o of m.values()) { o.x += (o.tx - o.x) * k; o.y += (o.ty - o.y) * k; }
  const p = v.players.get(myId); if (p) { p.x = me.x; p.y = me.y; if (me.moving) p.mv = v.t + .1; p.ax = me.ax - me.x; p.ay = me.ay - me.y; p.leap = me.leap ? me.leap.t / me.leap.d : 0; }
  for (const [id, q] of v.projs) { q.x += q.vx * dt; q.y += q.vy * dt; if ((q.l -= dt) < -.1) v.projs.delete(id); }
  for (const q of v.parts) { q.x += q.vx * dt; q.y += q.vy * dt; q.l -= dt; } for (const f of v.floats) { f.y -= 42 * dt; f.l -= dt; }
  v.parts = v.parts.filter((q) => q.l > 0); v.floats = v.floats.filter((q) => q.l > 0); v.fx = v.fx.filter((q) => v.t < q.t0 + q.dur); for (const l of ['zones', 'teles', 'lines', 'auras']) v[l] = v[l].filter((q) => q.end > v.t);
  // Добыча: золото и вещи притягиваются
  v.drops = v.drops.filter((q) => { q.l += dt; const d = Math.hypot(q.x - me.x, q.y - me.y); q.dim = unwanted(q); if (q.l > .45 && d < 85 && !(p?.f & 1)) { if (q.dim) { if (junkHint !== depth) { junkHint = depth; toast('Бледные вещи не подбираем: так выбрано на вкладке «Вещи»'); } return true; } if (!room(q)) { if (!q.full && q.item) toast('Сумка полна'); q.full = true; return true; } const s = 420 * dt / (d || 1); q.x += (me.x - q.x) * Math.min(1, s); q.y += (me.y - q.y) * Math.min(1, s); if (d < 20) return !take(q); } return true; });
}

// ───── герой: добыча, опыт, сохранение
let junkHint = 0;
const unwanted = (q) => !!q.item && q.item.rar < opts.junk; // выбрано не подбирать: лежит бледная и к герою не тянется
const room = (q) => q.pot ? potRoom(hero, q.pot, q.z) : q.arr ? hero.arrows <= QUIVER.max - 1 : q.gold || hero.bag.length < BAG; // есть ли куда положить
function giveArrows(n) { hero.arrows = Math.min(QUIVER.max, hero.arrows + n); dirty = true; if (sim) sim.arrows(myId, n); else guest?.send({ k: 'arr', n }); }
const levelUp = (up) => { toast(`Уровень ${hero.level}`, 1); toast(`Очки: характеристик ${up * 3}, талантов ${up}, навыков ${up}`); };
function take(q, quiet) {
  if (q.gold) { hero.gold += q.gold; dirty = true; if (!quiet) { sound('gold'); view.text(me.x, me.y - 30, `+${short(q.gold)}`, '#ffd24a', 13); } return true; }
  if (q.pot) { if (!addPot(hero, q.pot, q.z)) return false; dirty = true; if (!quiet) { sound('wear'); view.text(me.x, me.y - 30, `${POTION.sizes[q.z].n.toLowerCase()} зелье ${q.pot === 'hp' ? 'здоровья' : 'маны'}`, q.pot === 'hp' ? '#ff8a75' : '#8db4ff', 13); } return true; }
  if (q.arr) { if (hero.arrows > QUIVER.max - 1) return false; giveArrows(q.arr); if (!quiet) { sound('wear'); view.text(me.x, me.y - 30, `+${q.arr} стрел`, '#d8c39a', 13); } return true; }
  const it = q.item; if (unwanted(q)) return false;
  if (hero.bag.length >= BAG) { return false; }
  hero.bag.push(it); dirty = true; if (!quiet) { if (it.rar > 1) { sound('rare'); toast(`<span style="color:${RARITY[it.rar].c}">${esc(it.n)}</span>`); } else sound('wear'); } if (isOpen()) refresh(); return true;
}
function loot(x, y, d, kind) {
  const rich = kind !== 'mob', put = (o) => { const a = Math.random() * 6.28, r = 14 + Math.random() * 34, p = { x, y }; move(R.map, p, Math.cos(a) * r, Math.sin(a) * r, 8); view.drops.push({ ...p, l: 0, ...o }); };
  for (const item of rollDrops(kind, d, stats.t.mf, hero.cls)) put({ item });
  for (let n = kind === 'boss' ? 2 : 1; n--;) if (Math.random() < POTION.drop[kind]) put(rollPot(d));
  if (hero.cls === 'ranger' && (rich || Math.random() < QUIVER.drop)) put({ arr: rich ? 20 : QUIVER.n });
  if (rich || Math.random() < .25) put({ gold: Math.round((2 + Math.random() * 4) * 1.07 ** d * ({ mob: 1, elite: 3, chest: 4, guard: 6, boss: 12 }[kind]) * (1 + stats.t.gold)) });
}
function onEvent(e) {
  switch (e.k) {
    case 'kill': { hero.kills++; const up = addXp(hero, mobXp(e.d) * ENEMIES[e.t].xp * (e.b ? (e.b > 1 ? 30 : 14) : e.el ? 5 : 1) * (1 + stats.t.xp)); dirty = true;
      loot(e.x, e.y, e.d, e.b > 1 ? 'boss' : e.b ? 'guard' : e.el ? 'elite' : 'mob'); if (up) { levelUp(up); view.burst(me.x, me.y, '#ffe08a', 40, 200); sound('level'); changed(); }
      if (e.b) { hero.depth = Math.max(hero.depth, e.d + 1); save(); toast(levelOf(e.d) ? 'Путь открыт. Войдите в портал' : 'Страж повержен. Войдите в портал', 1); } break; }
    case 'clear': { // уровень без босса: награда как за стража
      const up = addXp(hero, mobXp(e.d) * 14 * (1 + stats.t.xp)); loot(e.x, e.y, e.d, 'guard'); hero.depth = Math.max(hero.depth, e.d + 1); save(); toast('Путь открыт. Войдите в портал', 1); if (up) { levelUp(up); sound('level'); changed(); } break; }
    case 'crate': { view.burst(e.x, e.y, '#8a5a2e', 12, 90); sound('hit'); const x = Math.random(), put = (o) => view.drops.push({ x: e.x, y: e.y, l: 0, ...o }); if (x < .35) put({ gold: Math.round((2 + Math.random() * 4) * 1.07 ** e.d) }); else if (x < .35 + POTION.drop.crate) put(rollPot(e.d)); else if (x < .45) { const item = rollDrops('chest', e.d, stats.t.mf, hero.cls)[0]; if (item) put({ item }); } break; }
    case 'quiver': if (hero.cls === 'ranger') { const a = Math.random() * 6.28, p = { x: e.x, y: e.y }; move(R.map, p, Math.cos(a) * 90, Math.sin(a) * 90, 8); view.drops.push({ ...p, l: 0, arr: 15 }); } break;
    case 'tale': tell(e.id); break;
    case 'chest': loot(e.x, e.y, e.d, 'chest'); sound('rare'); break;
    case 'leap': me.leap = { x0: me.x, y0: me.y, x: e.x, y: e.y, t: 0, d: e.t }; sound('dash'); break;
    case 'warp': me.x = e.x; me.y = e.y; me.leap = me.dash = null; for (const k of ['hp', 'mp']) if (!potCount(hero, k)) hero.pots[k][0] = 2; break;
    case 'down': if (e.id === myId) { hero.gold = Math.floor(hero.gold * .95); dirty = true; toast(roster.size > 1 ? 'Вы ранены. Друг может вас поднять' : 'Вы погибли', 1); } else toast(`${esc(e.n)}: нужна помощь`); break;
    case 'say': toast(esc(e.t)); break;
  }
}
const info = () => ({ name: hero.name, cls: hero.cls, level: hero.level, s: stats, slots: hero.slots, runes: hero.runes, sk: hero.sk, ...(hero.cls === 'ranger' && { arr: hero.arrows }) });
function changed() { stats = derive(hero); save(); if (playing) { if (sim) sim.setInfo(myId, info()); else guest?.send({ k: 'info', info: info() }); drawSkills(); } if (isOpen()) refresh(); badges(); }
const badges = () => { const at = attrPoints(hero), h = $('#bHero em'); h.hidden = at <= 0; h.textContent = at; const n = points(hero); const e = $('#bTree em'); e.hidden = n <= 0; e.textContent = n; const k = skillPts(hero), sEl = $('#bSkills em'); sEl.hidden = k <= 0; sEl.textContent = k; };
function toast(html, big) { const p = document.createElement('p'); p.innerHTML = html; if (big) p.className = 'big'; $('#toasts').append(p); while ($('#toasts').children.length > 4) $('#toasts').firstChild.remove(); setTimeout(() => p.remove(), 3200); }
initUI({ get hero() { return hero; }, opts, saveOpts, changed, sound, giveArrows, get depth() { return playing ? R.map.depth : hero.depth; }, get shop() { return atShop(); }, get smith() { return atSmith(); }, closed() { if (!playing && $('#solo')) camp(); } });

// ───── управление
const me = { x: 0, y: 0, ax: 1, ay: 0, moving: false, dash: null, leap: null, dashCd: 0, fx: 1, fy: 0 }; let sipH = 0, sipM = 0; // до какого времени действует выпитое
const keys = new Set(), mouse = { x: 0, y: 0, down: false, used: false }, stick = { id: null, x: 0, y: 0 };
const typing = (e) => /INPUT|TEXTAREA/.test(e.target.tagName);
addEventListener('keydown', (e) => {
  if (typing(e) || !playing) return; if (e.code === 'Escape') { if (isOpen()) closePanel(); else pauseMenu(); return; } if (e.repeat || e.metaKey || e.ctrlKey) return; const pn = { KeyI: 'items', KeyC: 'hero', KeyT: 'tree', KeyK: 'skills' }[e.code]; if (e.code === 'KeyM' || e.code === 'Tab') { e.preventDefault(); bigMap(); return; } if (pn && !screen.innerHTML) { openPanel(pn); return; }
  if (isOpen() || screen.innerHTML) return; keys.add(e.code); const n = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code); if (n >= 0) cast(n); if (e.code === 'Space') { e.preventDefault(); dash(); } if (e.code === 'KeyQ') potion(); if (e.code === 'KeyE') manaPotion();
});
addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); mouse.down = false; });
const cv = $('#game'); cv.addEventListener('contextmenu', (e) => e.preventDefault());
cv.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') { mouse.used = true; if (e.button === 0) mouse.down = true; if (e.button === 2) cast(0); return; } if (stick.id === null && e.clientX < innerWidth * .6) { cv.setPointerCapture(e.pointerId); Object.assign(stick, { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 }); const s = $('#stick'); s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px'; } });
addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { mouse.used = true; mouse.x = e.clientX; mouse.y = e.clientY; return; } if (e.pointerId !== stick.id) return; const dx = e.clientX - stick.ox, dy = e.clientY - stick.oy, l = Math.hypot(dx, dy), k = Math.min(1, l / 48); stick.x = l ? dx / l * k : 0; stick.y = l ? dy / l * k : 0; $('#stick i').style.transform = `translate(${stick.x * 40}px,${stick.y * 40}px)`; });
const lift = (e) => { mouse.down = e.pointerType === 'mouse' && e.type === 'pointerup' && e.button === 0 ? false : mouse.down; if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; $('#stick i').style.transform = ''; } }; addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
for (const t of ['gesturestart', 'dblclick']) document.addEventListener(t, (e) => { if (t === 'gesturestart' || e.target === cv) e.preventDefault(); });
document.addEventListener('touchmove', (e) => { if (playing && !e.target.closest('#panel,#screen')) e.preventDefault(); }, { passive: false });
initTap();
$('#bItems').onclick = () => openPanel('items'); $('#bHero').onclick = () => openPanel('hero'); $('#bTree').onclick = () => openPanel('tree'); $('#bSkills').onclick = () => openPanel('skills'); $('#bMenu').onclick = () => pauseMenu();
const bigMap = (on = $('#map').hidden) => { $('#map').hidden = !on; if (on) R.bigmap($('#map canvas'), view, { x: me.x, y: me.y, id: myId }); };
$('#mini').onpointerdown = (e) => { e.preventDefault(); e.stopPropagation(); bigMap(true); }; $('#map').onpointerdown = (e) => { e.preventDefault(); e.stopPropagation(); bigMap(false); };
const placeStick = () => { $('#stick').style.left = '95px'; $('#stick').style.top = innerHeight - 115 + 'px'; }; placeStick(); addEventListener('resize', placeStick);

const downed = () => view.players.get(myId)?.f & 1;
const act = (m, f) => { if (sim) f(); else guest?.send(m); };
function cast(n) { if (!playing || downed() || !hero.slots[n]) return; const [ax, ay] = aim(true); me.ax = ax; me.ay = ay; act({ k: 'c', s: n, x: me.x, y: me.y, ax, ay }, () => { sim.input(myId, { x: me.x, y: me.y, ax, ay }); sim.cast(myId, n); }); }
function potion() { const p = view.players.get(myId); if (!playing || !p || p.f & 1 || p.hp >= p.mh || sipH > view.t) return; const z = drinkPot(hero, 'hp', 1 - p.hp / p.mh); if (z < 0) { toast('Красных зелий нет. Их продаёт торговец'); return; } dirty = true; sipH = view.t + POTION.sec; act({ k: 'pot', z }, () => sim.potion(myId, z)); }
function manaPotion() { const p = view.players.get(myId); if (!playing || !p || p.f & 1 || p.rs >= p.rm || sipM > view.t) return; const z = drinkPot(hero, 'mp', 1 - p.rs / p.rm); if (z < 0) { toast('Синих зелий нет. Их продаёт торговец'); return; } dirty = true; sipM = view.t + POTION.sec; act({ k: 'mpot', z }, () => sim.manaPotion(myId, z)); }
function dash() { if (!playing || me.dashCd > 0 || downed() || me.leap) return; const [x, y] = dir(); const l = Math.hypot(x, y); if (l) { me.fx = x / l; me.fy = y / l; } me.dashCd = 1.8; me.dash = { t: .17, x: me.fx * 980, y: me.fy * 980 }; sound('dash'); act({ k: 'dash' }, () => sim.dash(myId)); }
function dir() { let x = stick.x, y = stick.y; if (keys.has('KeyD') || keys.has('ArrowRight')) x++; if (keys.has('KeyA') || keys.has('ArrowLeft')) x--; if (keys.has('KeyS') || keys.has('ArrowDown')) y++; if (keys.has('KeyW') || keys.has('ArrowUp')) y--; const l = Math.hypot(x, y); return l > 1 ? [x / l, y / l] : [x, y]; }
const cursor = () => [mouse.x / R.z + (R.cam?.x0 || 0), mouse.y / R.z + (R.cam?.y0 || 0)];
let foe = null, foeD = 0;
function aim(skill) { if (mouse.used && (skill || mouse.down)) return cursor(); if (foe) return [foe.x, foe.y]; return [me.x + me.fx * 200, me.y + me.fy * 200]; }
// aim — как далеко целятся умения, если обычная атака ближняя
const reach = () => hero.cls === 'ranger' && hero.arrows < 1 ? 76 : CLASSES[hero.cls].basic.range; // без стрел — ножом вблизи
function findFoe() { foe = null; const c = CLASSES[hero.cls]; let b = c.aim || c.basic.range + 60; for (const e of view.enemies.values()) { if (e.f & 256) continue; const d = Math.hypot(e.x - me.x, e.y - me.y) - 14 * e.size; if (d < b && sees(R.map, me.x, me.y, e.x, e.y)) { foeD = b = d; foe = e; } } }
// Торговля доступна в лагере и в начальной комнате глубины
const atShop = () => { if (!playing) return true; const o = R.map.rooms[0], x = me.x / 48, y = me.y / 48; return x >= o.x && x <= o.x + o.w && y >= o.y && y <= o.y + o.h; };
// Кузнец стоит рядом с торговцем, но только на каждой пятой глубине
const atSmith = () => playing && hasSmith(R.map.depth) && atShop();
function moveMe(dt) {
  me.dashCd -= dt; me.moving = false; if (downed()) { me.dash = me.leap = null; return; }
  if (me.leap) { const l = me.leap; l.t += dt; const k = Math.min(1, l.t / l.d); me.x = l.x0 + (l.x - l.x0) * k; me.y = l.y0 + (l.y - l.y0) * k; if (k >= 1) me.leap = null; return; }
  if (me.dash) { move(R.map, me, me.dash.x * dt, me.dash.y * dt, 13); view.spark(me.x, me.y, CLASSES[hero.cls].color, 0); if ((me.dash.t -= dt) <= 0) me.dash = null; me.moving = true; return; }
  if (isOpen() || screen.innerHTML) return; const [x, y] = dir(), l = Math.hypot(x, y); if (l < .15) return; me.moving = true; me.fx = x / l; me.fy = y / l; const sp = stats.speed * (view.me?.ms || 1) * dt; move(R.map, me, x * sp, y * sp, 13);
}

// ───── сюжет: реплики по очереди, касание листает дальше
let lines = [], lineT = 0;
function tell(id) { const l = TALES[id]; if (!l) return; if (id.startsWith('in')) lines = []; const idle = !lines.length; lines.push(...l); if (idle) nextLine(true); }
function nextLine(first) { if (!first) lines.shift(); const e = $('#tale'), l = lines[0]; clearTimeout(lineT); e.hidden = !l; if (!l) return; e.innerHTML = `${l[0] ? `<b>${esc(l[0])}</b>` : ''}<span>${esc(l[1])}</span>`; lineT = setTimeout(nextLine, 2600 + l[1].length * 55); }
$('#tale').onclick = () => nextLine();
function actCard(d) { const l = levelOf(d), e = $('#act'); e.hidden = !l; if (!l) return; e.innerHTML = `<small>Акт ${'I'.repeat(l.act)}. ${ACTS[l.act]}</small><b>${l.n}</b><small>Глубина ${d}, ${l.where}</small>`; e.style.animation = 'none'; void e.offsetWidth; e.style.animation = ''; }

// ───── уровень и цикл
const roster = new Map(); // id → {name, cls}
function enter(depth, seed, e, start) {
  epoch = e; for (const q of view.drops) take(q, true); const map = makeMap(seed, depth); R.setMap(map); Object.assign(view, { zones: [], teles: [], lines: [], traps: [], drops: [], fx: [], parts: [], floats: [], auras: [], props: '', portal: null, boss: null }); for (const m of [view.players, view.enemies, view.projs]) m.clear();
  [me.x, me.y] = start || map.start; me.leap = me.dash = null; sipH = sipM = 0; bigMap(false); playing = true; screen.innerHTML = ''; hud.hidden = false; $('#depth').textContent = `Глубина ${depth}`; actCard(depth); lines = []; nextLine(true); if (levelOf(depth)) tell('in' + depth); else toast(`Глубина ${depth}: ${biomeOf(depth).n}${isBossDepth(depth) ? '. Здесь ждёт владыка' : ''}`, 1); if (hasSmith(depth)) toast('Рядом с торговцем работает кузнец'); drawSkills(); badges(); save(); return map;
}
function hostLevel(depth) {
  const seed = Math.floor(Math.random() * 2 ** 31), map = enter(depth, seed, epoch + 1); if (sim) for (const [id, g] of guests) { const p = sim.players.get(id); if (p && g.info && g.info.arr != null) g.info = { ...g.info, arr: p.arr }; } // стрелы гостей переходят на новую глубину
  sim = new Sim(map); roster.set(myId, { name: hero.name, cls: hero.cls }); const p = sim.addPlayer(myId, info()); me.x = p.x; me.y = p.y;
  for (const [id, g] of guests) if (g.info) addGuest(id, g); shareRoster();
}
const guests = new Map(); // у ведущего: id → {info}
function addGuest(id, g) { const p = sim.addPlayer(id, g.info); roster.set(id, { name: g.info.name, cls: g.info.cls }); g.e = epoch; host.send(id, { k: 'level', d: sim.depth, seed: sim.map.seed, e: epoch, at: [p.x, p.y] }); }
const shareRoster = () => host?.all({ k: 'roster', r: [...roster] });
const FPS = 1 / 60; let acc = 0, sendT = 0, prev = performance.now(), fxQ = [], saveT = 0, hudT = 0;
function frame(now) {
  const dt = Math.min(.25, (now - prev) / 1000); prev = now; if (!playing) return;
  const paused = !guest && !guests.size && (isOpen() || !!screen.innerHTML || document.hidden); if (!paused) step(dt); if (!document.hidden) { R.draw(view, { x: me.x, y: me.y, id: myId }, dt); if ((hudT -= dt) <= 0) { hudT = .05; drawHud(); } }
  if ((saveT -= dt) <= 0) { saveT = 4; if (dirty) save(); }
}
function step(dt) {
  acc = Math.min(acc + dt, 1.2);
  if (sim) {
    while (acc >= FPS) { acc -= FPS; moveMe(FPS); findFoe(); sim.input(myId, myInput()); sim.step(FPS); const o = sim.drain(); if (o.fx.length) { playFx(o.fx); if (guests.size) fxQ.push(...o.fx); } applyEvents(o.ev); applySnap(sim.snap(myId), true); tickView(FPS); if (sim.finished) { hostLevel(sim.depth + 1); acc = 0; return; } }
    if (guests.size && (sendT -= dt) <= 0) { sendT = .05; for (const [id, g] of guests) if (g.e === epoch) host.send(id, { s: sim.snap(id), fx: fxQ, e: epoch }, true); fxQ = []; }
  } else if (guest) { while (acc >= FPS) { acc -= FPS; moveMe(FPS); tickView(FPS); } findFoe(); if ((sendT -= dt) <= 0) { sendT = .045; guest.send({ ...myInput(), e: epoch }, true); } }
}
function myInput() { const auto = opts.auto && foe && foeD < reach() + 60 && !isOpen(), on = mouse.down || auto; const [ax, ay] = aim(false); if (on) { me.ax = ax; me.ay = ay; } else if (mouse.used) [me.ax, me.ay] = cursor(); else { me.ax = me.x + me.fx * 100; me.ay = me.y + me.fy * 100; } return { x: Math.round(me.x * 10) / 10, y: Math.round(me.y * 10) / 10, ax: Math.round(me.ax), ay: Math.round(me.ay), atk: !!on }; }
function applyEvents(ev) { for (const [to, e] of ev) { if (!to || to === myId) onEvent(e); if (host) { if (!to) host.all({ k: 'ev', e, n: epoch }); else if (to !== myId) host.send(to, { k: 'ev', e, n: epoch }); } } }
const raf = (t) => { requestAnimationFrame(raf); if (!document.hidden) frame(t); }; requestAnimationFrame(raf);
// Свёрнутая вкладка ведущего продолжает считать бой для друзей: таймер в отдельном потоке браузер не усыпляет.
try { const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),33)']))); w.onmessage = () => document.hidden && playing && (guest || guests.size) && frame(performance.now()); } catch { /* без фоновой работы */ }
addEventListener('pagehide', () => hero && save()); document.addEventListener('visibilitychange', () => { keys.clear(); if (document.hidden && hero) save(); prev = performance.now(); });

// ───── HUD
function drawSkills() {
  const b = $('#skills'), items = [...hero.slots.map((s, i) => ({ s, ic: s && SKILLS[s].ic, key: i + 1, f: () => cast(i), n: s ? SKILLS[s].n : 'Пусто' })), { ic: '💨', key: '␣', f: dash, n: 'Рывок', id: 'dash' }, { ic: 'potion', key: 'Q', f: potion, n: 'Зелье здоровья', id: 'pot' }, { ic: 'mpotion', key: 'E', f: manaPotion, n: 'Зелье маны', id: 'mpot' }];
  b.innerHTML = items.map((i) => `<button class="sk" title="${i.n}" aria-label="${i.n}">${i.ic ? `<img src="${icon(i.ic)}" alt="">` : ''}<span class="cd"></span><span class="n"></span><small>${i.key === '␣' ? 'Проб.' : i.key}</small></button>`).join('');
  [...b.children].forEach((e, i) => { e.onpointerdown = (ev) => { ev.preventDefault(); items[i].f(); }; });
}
function drawHud() {
  const p = view.players.get(myId); if (!p) return; const m = view.me, b = $('#skills').children;
  const gl = (q, v, mx) => { const e = $(q); e.children[0].style.height = `${clamp(v / mx, 0, 1) * 100}%`; e.children[1].textContent = short(v); }; gl('.globe.hp', p.hp, p.mh); gl('.globe.rs', p.rs, p.rm); $('#xp i').style.width = `${hero.level >= MAX_LEVEL ? 100 : hero.xp / xpNeed(hero.level) * 100}%`;
  hero.slots.forEach((s, i) => { if (!s || !b[i]) return; const sk = skillAt(hero, s), cd = m?.cd[i] || 0, rn = sk.cd; b[i].children[1].style.setProperty('--k', clamp(cd / (rn / (m?.cdr || 1)), 0, 1)); b[i].children[2].textContent = cd > .9 ? Math.ceil(cd) : ''; b[i].classList.toggle('poor', !stats.pw.bloodcast && p.rs < sk.cost || sk.ar > hero.arrows); });
  if (b[4]) b[4].children[1].style.setProperty('--k', clamp(me.dashCd / 1.8, 0, 1)); if (b[5]) { b[5].children[2].textContent = potCount(hero, 'hp'); b[5].children[1].style.setProperty('--k', clamp((sipH - view.t) / POTION.sec, 0, 1)); b[5].classList.toggle('poor', !potCount(hero, 'hp')); } if (b[6]) { b[6].children[2].textContent = potCount(hero, 'mp'); b[6].children[1].style.setProperty('--k', clamp((sipM - view.t) / POTION.sec, 0, 1)); b[6].classList.toggle('poor', !potCount(hero, 'mp')); }
  const mates = [...view.players.values()].filter((q) => isTouch || q.id !== myId).sort((a, q) => (q.id === myId) - (a.id === myId)); $('#party').innerHTML = mates.map((q) => `<div class="mate" ><b>${esc(q.name)}, ${q.level}${q.f & 1 ? ' (ранен)' : ''}</b><div><i style="width:${q.hp / q.mh * 100}%"></i></div><div><i class="r" style="width:${q.rs / q.rm * 100}%"></i></div></div>`).join('');
  const am = $('#ammo'); am.hidden = hero.cls !== 'ranger'; if (!am.hidden) { am.textContent = hero.arrows < 1 ? 'Стрел нет: бой ножом' : `Стрелы ${hero.arrows} из ${QUIVER.max}`; am.classList.toggle('low', hero.arrows < 20); } if (!$('#map').hidden) bigMap(true);
  const go = $('#goal'), gt = view.boss ? '' : view.goal || ''; if (go.textContent !== gt) go.textContent = gt;
  const bo = $('#boss'); bo.hidden = !view.boss; if (view.boss) { bo.children[0].textContent = view.boss[0]; $('#boss i').style.width = view.boss[1] * 100 + '%'; }
}

// ───── кооператив
const cleanInfo = (i) => { if (!i || !CLASSES[i.cls] || !i.s?.t || !(i.s.maxHp > 0)) return null; i.name = String(i.name).slice(0, 14); i.level |= 0; i.s.pw ||= {}; i.runes ||= {}; i.sk = Object.fromEntries(Object.entries(i.sk || {}).filter(([, v]) => v > 0 && v <= 20)); if (i.arr != null) i.arr = clamp(i.arr | 0, 0, QUIVER.max); i.slots = (Array.isArray(i.slots) ? i.slots : []).slice(0, 4).map((s) => CLASSES[i.cls].skills.includes(s) ? s : null); return i; };
async function openRoom() {
  host = new Host({
    join: () => {}, leave: (id) => { const g = guests.get(id); guests.delete(id); roster.delete(id); sim?.removePlayer(id); if (g?.info) toast(`${esc(g.info.name)} отключается`); shareRoster(); lobby(); },
    msg: (id, m, fast) => {
      const g = guests.get(id); if (fast) { if (g && sim && m.e === epoch) sim.input(id, m); return; }
      if (m.k === 'hi' || m.k === 'info') { const i = cleanInfo(m.info); if (!i) return; if (m.k === 'hi') { const n = { info: i }; guests.set(id, n); roster.set(id, { name: i.name, cls: i.cls }); toast(`${esc(i.name)} в группе. Враги стали сильнее`); if (sim) addGuest(id, n); else host.send(id, { k: 'wait' }); shareRoster(); lobby(); } else if (g) { g.info = i; sim?.setInfo(id, i); } return; }
      if (!g || !sim) return; if (m.k === 'c') { sim.input(id, { ...m, atk: sim.players.get(id)?.atk }); sim.cast(id, m.s); } if (m.k === 'dash') sim.dash(id); if (m.k === 'pot') sim.potion(id, m.z); if (m.k === 'mpot') sim.manaPotion(id, m.z); if (m.k === 'arr') sim.arrows(id, m.n);
    } });
  try { await host.start(); } catch { host = null; throw new Error('Не удалось создать комнату, проверьте интернет'); }
}
async function joinRoom(code) {
  const g = new Guest({
    msg: (m, fast) => {
      if (fast) { if (m.e === epoch && playing) { playFx(m.fx); applySnap(m.s, false); } return; }
      if (m.k === 'level') enter(m.d, m.seed, m.e, m.at); if (m.k === 'roster') { roster.clear(); for (const [i, r] of m.r) if (CLASSES[r.cls]) roster.set(i, r); if (!playing) waiting(); } if (m.k === 'ev' && playing && m.n === epoch) onEvent(m.e); if (m.k === 'wait') waiting(); if (m.k === 'end') leave('Ведущий закрыл игру');
    }, close: () => leave('Связь с ведущим потеряна') });
  await g.join(code); guest = g; myId = g.id; g.send({ k: 'hi', info: info() }); waiting();
}
function leave(msg) { lines = []; nextLine(true); for (const q of view.drops) take(q, true); view.drops = []; playing = false; sim = null; closePanel(); hud.hidden = true; host?.stop(); guest?.stop(); host = guest = null; guests.clear(); roster.clear(); myId = 'H'; epoch = 0; save(); if (fresh && !msg) location.reload(); else camp(msg); }

// ───── экраны
const show = (html) => { screen.innerHTML = `<div class="card">${html}</div>`; screen.scrollTop = 0; }, on = (q, f) => { const e = screen.querySelector(q); if (e) e.onclick = f; };
const pic = (cls) => { const c = sprite(cls), o = document.createElement('canvas'); o.width = c.width; o.height = c.height; o.getContext('2d').drawImage(c, 0, 0); return o; };
const drawPics = () => screen.querySelectorAll('[data-pic]').forEach((e) => e.replaceWith(pic(e.dataset.pic)));
function title() {
  hero = null; show(`<h1>Бездна</h1>${heroes.map((h, i) => `<button class="hero" data-h="${i}"><i data-pic="${h.cls}"></i><span><b>${esc(h.name)}</b><small>${CLASSES[h.cls].n}, уровень ${h.level}, глубина ${h.depth}</small></span><span>Играть</span></button>`).join('')}<div class="row"><button id="new" class="${heroes.length ? '' : 'main'}">Новый герой</button><button id="imp">Перенести героя сюда</button></div><p style="text-align:center;font-size:13px">Версия ${APP}</p>`); drawPics();
  screen.querySelectorAll('[data-h]').forEach((b) => b.onclick = () => { hero = heroes[b.dataset.h]; stats = derive(hero); camp(); }); on('#new', create); on('#imp', importHero);
}
function create() {
  let cls = 'warrior'; show(`<h2>Новый герой</h2><div class="classes">${Object.entries(CLASSES).map(([k, c]) => `<button class="cls ${k === cls ? 'on' : ''}" data-c="${k}"><i data-pic="${k}"></i><b>${c.n}</b><small>${c.d}</small></button>`).join('')}</div><input id="nm" maxlength="14" placeholder="Имя героя" aria-label="Имя героя" autocomplete="off"><p class="err"></p><div class="row"><button id="back">Назад</button><button id="ok" class="main">Создать</button></div>`); drawPics();
  screen.querySelectorAll('[data-c]').forEach((b) => b.onclick = () => { cls = b.dataset.c; screen.querySelectorAll('.cls').forEach((x) => x.classList.toggle('on', x === b)); }); on('#back', title);
  on('#ok', () => { const n = $('#nm').value.trim(); if (!n) { screen.querySelector('.err').textContent = 'Введите имя'; return; } hero = newHero(n, cls); heroes.push(hero); stats = derive(hero); save(); camp(); });
}
function importHero() { show(`<h2>Перенести героя</h2><p>На другом устройстве откройте героя, нажмите «Скопировать героя» и вставьте текст сюда.</p><textarea id="tx" rows="5" aria-label="Текст героя"></textarea><p class="err"></p><div class="row"><button id="back">Назад</button><button id="ok" class="main">Добавить</button></div>`); on('#back', title);
  on('#ok', () => { let h = null; try { h = validHero(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob($('#tx').value.trim()), (c) => c.charCodeAt(0))))); } catch { /* ниже скажем об ошибке */ } if (!h) { screen.querySelector('.err').textContent = 'Текст не подходит. Скопируйте его целиком'; return; } const i = heroes.findIndex((x) => x.id === h.id); if (i >= 0) { if (h.level < heroes[i].level) { screen.querySelector('.err').textContent = 'Здесь этот герой уже более высокого уровня'; return; } heroes[i] = h; } else heroes.push(h); save(); title(); }); }

function camp(msg) {
  depth = hero.depth; const p = points(hero); show(`<h2>${esc(hero.name)}, ${CLASSES[hero.cls].n.toLowerCase()} ${hero.level} уровня</h2>${msg ? `<p class="err">${esc(msg)}</p>` : ''}<div class="row"><button id="i">Вещи</button><button id="h">Герой${attrPoints(hero) > 0 ? ` (${attrPoints(hero)})` : ''}</button><button id="t">Таланты${p > 0 ? ` (${p})` : ''}</button><button id="s">Навыки${skillPts(hero) > 0 ? ` (${skillPts(hero)})` : ""}</button></div>
  <div class="row"><button id="dm" aria-label="Глубина меньше">−</button><b style="text-align:center" id="dn"></b><button id="dp" aria-label="Глубина больше">+</button></div><button id="solo" class="main">Играть одному</button><button id="host">Создать комнату для друзей</button><div class="row" style="flex-wrap:nowrap"><input id="code" maxlength="5" placeholder="Код комнаты" autocapitalize="characters" autocomplete="off" aria-label="Код комнаты"><button id="join" style="flex:0 0 auto">Войти</button></div><p class="err" id="err"></p>
  <div class="row"><button id="back">К героям</button><button id="exp">Скопировать героя</button><button id="del">Удалить</button></div>`);
  const dn = () => { $('#dn').textContent = `Глубина ${depth}: ${levelOf(depth)?.n || biomeOf(depth).n}`; $('#dm').disabled = depth <= 1; $('#dp').disabled = depth >= hero.depth; }; dn(); on('#dm', () => { depth--; dn(); }); on('#dp', () => { depth++; dn(); }); on('#i', () => openPanel('items')); on('#h', () => openPanel('hero')); on('#t', () => openPanel('tree')); on('#s', () => openPanel('skills'));
  on('#solo', () => hostLevel(depth)); on('#back', title); const err = (t) => { const e = $('#err'); if (e) e.textContent = t; }, busy = (b, t) => { screen.querySelectorAll('button').forEach((x) => x.disabled = b); err(t); if (!b) dn(); };
  on('#host', async () => { busy(true, 'Создаю комнату…'); try { await openRoom(); lobby(true); } catch (e) { busy(false, e.message); } });
  on('#join', async () => { busy(true, 'Соединяюсь, это до 20 секунд…'); try { await joinRoom($('#code').value); } catch (e) { busy(false, e.message); } }); if (invite) { $('#code').value = invite; invite = ''; }
  on('#exp', async (e) => { const t = btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(hero)))); try { await navigator.clipboard.writeText(t); e.target.textContent = 'Скопировано'; } catch { show(`<h2>Скопируйте текст</h2><textarea rows="8" readonly>${t}</textarea><button id="ok" class="main">Готово</button>`); on('#ok', () => camp()); } });
  let sure = 0; on('#del', (e) => { if (!sure++) { e.target.textContent = 'Точно удалить навсегда?'; return; } heroes.splice(heroes.findIndex((h) => h.id === hero.id), 1); hero = null; save(); title(); });
}
const people = () => [...roster.values()].map((r) => `<div class="hero" style="padding:8px;border:2px solid var(--ln)"><i data-pic="${r.cls}"></i><span><b>${esc(r.name)}</b><small>${CLASSES[r.cls].n}</small></span></div>`).join('');
function lobby(first) {
  if (!host || playing || !first && !$('#go')) return; roster.set('H', { name: hero.name, cls: hero.cls }); const link = `${location.origin}${location.pathname}?r=${host.code}`;
  show(`<h2>Комната открыта</h2><p>Отправьте друзьям ссылку или код. Войти можно и во время игры.</p><div class="code">${host.code}</div><button id="cp">Скопировать ссылку</button>${people()}<p>Глубина ${depth}. Игра идёт на вашем устройстве: не блокируйте экран и не закрывайте вкладку.</p><div class="row"><button id="no">Закрыть комнату</button><button id="go" class="main">Начать</button></div>`); drawPics();
  on('#cp', async (e) => { try { await navigator.clipboard.writeText(link); e.target.textContent = 'Ссылка скопирована'; } catch { e.target.textContent = link; } }); on('#no', () => leave()); on('#go', () => hostLevel(depth)); }
function waiting() { if (playing) return; show(`<h2>Вы в комнате</h2>${people()}<p>Ждём, пока ведущий начнёт.</p><button id="no">Выйти</button>`); drawPics(); on('#no', () => leave()); }
function pauseMenu() {
  if (screen.innerHTML && playing) { screen.innerHTML = ''; return; } if (!playing) return; keys.clear();
  show(`<h2>${host || guest ? 'Меню (игра не останавливается)' : 'Пауза'}</h2>${host ? `<p>Код комнаты</p><div class="code">${host.code}</div>` : ''}<button id="go" class="main">Продолжить</button><button id="au">Обычная атака сама: ${opts.auto ? 'да' : 'нет'}</button><button id="mu">Звук: ${opts.mute ? 'выключен' : 'включён'}</button>${!host && !guest ? '<button id="ro">Открыть комнату для друзей</button>' : ''}<button id="ex">Выйти в лагерь</button><p class="err"></p><p>${isTouch ? 'Левая часть экрана — бег, кнопки справа — навыки, рывок и зелья: красное лечит, синее даёт ману.' : 'WASD — бег, мышь — прицел, левая кнопка — атака, 1–4 — навыки, M — карта, правая кнопка — первое умение, пробел — рывок, Q — зелье здоровья, E — зелье маны, I — вещи, C — герой, T — таланты, K — умения.'}</p>`);
  on('#go', () => { screen.innerHTML = ''; }); on('#au', () => { opts.auto = !opts.auto; saveOpts(); screen.innerHTML = ''; pauseMenu(); }); on('#mu', () => { opts.mute = !opts.mute; saveOpts(); screen.innerHTML = ''; pauseMenu(); }); on('#ex', () => leave());
  on('#ro', async (e) => { e.target.disabled = true; try { await openRoom(); screen.innerHTML = ''; pauseMenu(); } catch (x) { e.target.disabled = false; screen.querySelector('.err').textContent = x.message; } });
}
let fresh = false; // скачана новая версия, ждём удобного момента
let invite = (new URLSearchParams(location.search).get('r') || '').toUpperCase().slice(0, 5); if (invite) history.replaceState(null, '', location.pathname);
title();
if (location.hostname === 'localhost') window.__g = { view, me, opts, get sim() { return sim; }, get hero() { return hero; }, changed, take, get guests() { return guests; } }; // для проверок на своём компьютере
else if ('serviceWorker' in navigator) { const sw = navigator.serviceWorker, had = !!sw.controller;
  // Новая версия скачалась: вне боя сразу перезагружаемся, в бою ждём выхода в лагерь
  sw.addEventListener('controllerchange', () => { if (!had || fresh) return; fresh = true; if (playing || host || guest || $('#nm') || $('#tx')) toast('Вышла новая версия. Она включится, когда выйдете в лагерь'); else location.reload(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sw.getRegistration().then((q) => q?.update()).catch(() => {}); }); // свёрнутая игра на айфоне сама не обновляется
  const reg = (n) => sw.register('sw.js', { updateViaCache: 'none' }).catch(() => n && setTimeout(reg, 3000, n - 1)); reg(5); } // связь с GitHub бывает неустойчивой
