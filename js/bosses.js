// Сюжетные боссы. Функция вызывается каждый шаг боя; true — босс занят и не идёт.
// Порядок всегда один: выбрать приём, показать предупреждение, ударить.
import { solid, sees } from './map.js';
const rnd = (a = 1, b = 0) => b + Math.random() * (a - b), pick = (a) => a[Math.floor(Math.random() * a.length)], R = Math.round;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const alive = (s) => [...s.players.values()].filter((p) => !p.down);
const roomy = (m, x, y, r = 22) => !solid(m, x, y) && !solid(m, x - r, y - r) && !solid(m, x + r, y - r) && !solid(m, x - r, y + r) && !solid(m, x + r, y + r);
const choose = (e, l) => { const o = l.filter((k) => k !== e.lastMove); return e.lastMove = pick(o.length ? o : l); };
export const foeZone = (s, x, y, r, dur, dmg, dt, tick = .5) => { s.zones.push({ x, y, r, foe: dmg, dt, end: s.t + dur, tick, next: s.t + .3 }); s.fx.push(['zone', R(x), R(y), r, dur, dt === 'phys' ? 'foe' : dt, 0]); };

// Могильный палач: крюк на цепи, замах, цепь вокруг себя, на половине здоровья ядовитое облако
function palach(s, e, p, d, ang, act) {
  const all = alive(s);
  if (!e.phase && e.hp < e.mh * .5) { e.phase = 1; e.cd = 1.5; s.tele(e.x, e.y, 165, .9, e.dmg * .7, 'poison', e, () => foeZone(s, e.x, e.y, 150, 7, e.dmg * .3, 'poison')); act(1, () => {}); return true; }
  if (d < e.r + 30 && (e.melee -= .016) <= 0) { e.melee = 1.1; act(.45, () => { if (dist(e, p) < e.r + 48) s.hurt(p, e.dmg, 'phys', e); }); return true; }
  if (e.cd > 0 || d > 620) return false; e.cd = e.phase ? 1.5 : 2;
  const near = all.filter((q) => dist(q, e) < 150).length, l = near > 1 ? ['spin', 'spin', 'chop'] : d < 130 ? ['chop', 'spin'] : ['hook', 'hook', 'chop'];
  const chop = () => s.tele(e.x + Math.cos(ang) * 62, e.y + Math.sin(ang) * 62, 92, .95, e.dmg * 1.7, 'phys', e);
  switch (choose(e, l)) {
    case 'spin': s.tele(e.x, e.y, 158, 1.1, e.dmg * 1.5, 'phys', e); act(1.15, () => {}); return true;
    case 'chop': if (d > 190) { e.cd = .4; return false; } chop(); act(1, () => {}); return true;
    default: s.fx.push(['line', R(e.x), R(e.y), +ang.toFixed(2), 430, 46, .85]);
      act(.85, () => {
        const ex = e.x + Math.cos(ang) * 430, ey = e.y + Math.sin(ang) * 430; s.fx.push(['bolt', R(e.x), R(e.y), R(ex), R(ey), 'phys']);
        const on = alive(s).filter((q) => { const x = q.x - e.x, y = q.y - e.y, a = x * Math.cos(ang) + y * Math.sin(ang), b = Math.abs(-x * Math.sin(ang) + y * Math.cos(ang)); return a > 0 && a < 440 && b < 34 && q.inv <= 0 && sees(s.map, e.x, e.y, q.x, q.y); }).sort((a, b) => dist(a, e) - dist(b, e))[0];
        if (!on) { e.cd = Math.max(e.cd, 1.6); return; } const tx = e.x + Math.cos(ang) * 62, ty = e.y + Math.sin(ang) * 62; s.hurt(on, e.dmg * .5, 'phys', e);
        if (!on.down && roomy(s.map, tx, ty, 14)) { s.pull(on, tx, ty, .35); chop(); e.wind = 1; e.act = () => {}; }
      }); return true;
  }
}

// Эйра, Падшая охотница: держит дистанцию, приём зависит от того, где стоят герои
function eyra(s, e, p, d, ang, act) {
  const all = alive(s), mad = e.phase === 1, graves = s.map.graves, mine = [...s.enemies.values()].filter((q) => q.minion).length;
  if (!e.phase && e.hp < e.mh * .5) {
    e.phase = 1; e.cd = 1.6; e.rest = s.t + 1.2; s.ev.push([null, { k: 'tale', id: 'eyra50' }]);
    for (const o of s.props) if (o.k === 'urn') { o.open = 1; s.tele(o.x, o.y, 90, .8, e.dmg, 'fire', e, () => foeZone(s, o.x, o.y, 62, 7, e.dmg * .3, 'fire')); } return true;
  }
  if (e.rest > s.t) return true; // после сильного залпа стоит на месте
  e.keep = d < 200 ? -.75 : d < 330 ? 0 : 1;
  if (d < 92 && !(e.jumpT > s.t)) { // прыжок назад, на месте отрыва ловушка
    for (let i = 0; i < 24; i++) { const w = ang + Math.PI + (i % 2 ? 1 : -1) * i * .13, x = e.x + Math.cos(w) * 250, y = e.y + Math.sin(w) * 250;
      if (roomy(s.map, x, y) && sees(s.map, p.x, p.y, x, y)) { e.jumpT = s.t + (mad ? 4.5 : 5.5); foeZone(s, e.x, e.y, 36, 6, e.dmg * .7, 'phys', .8); s.fx.push(['nova', R(e.x), R(e.y), 70, 'dark']); e.x = x; e.y = y; s.fx.push(['nova', R(x), R(y), 70, 'dark']); e.rest = s.t + 1.2; return true; } }
  }
  if (e.cd > 0) { if ((e.bow = (e.bow ?? .8) - .016) <= 0 && d < 520 && e.los) { e.bow = mad ? 1 : 1.3; act(.3, () => s.foeShot(e, s.lead(e, p, 340), .85, 340, { look: 10, size: 7 })); return true; } return false; }
  if (d > 640) return false; e.cd = mad ? 2.1 : 2.7;
  const near = all.filter((q) => dist(q, e) < 150).length, close = all.some((a) => all.some((b) => a !== b && dist(a, b) < 150)), lone = all.find((a) => all.length > 1 && all.every((b) => a === b || dist(a, b) > 300));
  const l = []; if (near > 1 || near && all.length < 2) l.push('ring', 'ring'); if (close || all.length < 2) l.push('hail'); if (d > 250) l.push('aim', 'aim'); else l.push('fan', 'fan');
  if (mine < 3 && graves.length && !(e.callT > s.t)) l.push('raise', ...(lone ? ['raise'] : [])); if (all.length > 1 && mine > 1 && !(s.mark?.end > s.t)) l.push('mark', 'mark');
  switch (choose(e, l)) {
    case 'aim': ang = Math.atan2(p.y + (p.vy || 0) * .9 - e.y, p.x + (p.vx || 0) * .9 - e.x); s.fx.push(['line', R(e.x), R(e.y), +ang.toFixed(2), 620, 18, .85]); act(.85, () => { s.foeShot(e, ang, 1.7, 640, { look: 10, size: 10, life: 1.1 }); e.rest = s.t + .5; }); return true;
    case 'fan': { const n = mad ? 7 : 5; for (let i = 0; i < n; i++) s.fx.push(['line', R(e.x), R(e.y), +(ang + (i - (n - 1) / 2) * .22).toFixed(2), 170, 6, .6]); act(.6, () => { for (let i = 0; i < n; i++) s.foeShot(e, ang + (i - (n - 1) / 2) * .22, .85, 290, { look: 10 }); e.rest = s.t + 1.1; }); return true; }
    case 'hail': { let x = p.x + (p.vx || 0) * .7, y = p.y + (p.vy || 0) * .7; if (solid(s.map, x, y)) { x = p.x; y = p.y; } s.tele(x, y, 125, 1.5, e.dmg * 1.5, 'phys', e, () => { if (mad) foeZone(s, x, y, 80, 4, e.dmg * .3, 'fire'); }); act(.6, () => {}); return true; }
    case 'ring': s.fx.push(['nova', R(e.x), R(e.y), 60, 'foe']); act(.75, () => { const w = rnd(6.28); for (let i = 0; i < 14; i++) s.foeShot(e, w + i * Math.PI / 7, .85, 215, { look: 10 }); e.rest = s.t + 1.2; }); return true;
    case 'raise': { e.callT = s.t + 11; const c = lone || p, g = graves.filter((q) => dist(q, c) < 420).sort((a, b) => dist(a, c) - dist(b, c)).slice(0, 8), n = Math.min(5, 2 + all.length); for (let i = 0; i < n && g.length; i++) { const q = g.splice(Math.floor(rnd(g.length)), 1)[0]; const z = s.rise(mad && i === 0 ? 'archer' : 'zombie', q.x, q.y + 18, { minion: true }); z.hp = z.mh *= .6; z.dmg *= .6; } act(.5, () => {}); return true; }
    case 'mark': { const q = pick(all); s.mark = { id: q.id, end: s.t + 6 }; s.fx.push(['mark', q.id, 6]); act(.3, () => {}); return true; }
  }
  return false;
}
export const STORY_BOSS = {
  palach: { n: 'Могильный палач', art: 'palach', r: 30, sp: 98, hp: 40, dmg: 1.75, dt: 'phys', lvl: 1, act: palach },
  eyra: { n: 'Эйра, Падшая охотница', art: 'eyra', r: 19, sp: 120, hp: 34, dmg: 1.4, dt: 'phys', lvl: 2, act: eyra },
};
