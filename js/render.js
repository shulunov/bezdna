// Рисование мира. Получает состояние view и ничего не меняет в игре.
import { T, rng } from './map.js';
import { biomeOf, hasSmith, CLASSES } from './data.js';
import { levelOf } from './story.js';
import { sprite, LOOKS, DT } from './sprites.js';
import { RARITY } from './hero.js';
const PX = 3; // один пиксель рисунка = 3 единицы мира
export class Renderer {
  constructor(cv, mini) { this.cv = cv; this.g = cv.getContext('2d', { alpha: false }); this.mini = mini; this.mg = mini.getContext('2d'); this.dark = document.createElement('canvas'); this.dg = this.dark.getContext('2d'); this.shake = 0; this.lit = 0; this.sky = {}; addEventListener('resize', () => this.size()); this.size(); }
  size() { const d = Math.min(2, devicePixelRatio || 1); this.d = d; this.w = innerWidth; this.h = innerHeight; this.cv.width = this.w * d; this.cv.height = this.h * d; this.z = Math.max(.72, Math.min(1.7, Math.min(this.w, this.h) / 540)); this.dark.width = Math.ceil(this.w / 6); this.dark.height = Math.ceil(this.h / 6); }
  setMap(m) {
    this.map = m; const b = this.b = biomeOf(m.depth), r = rng(m.seed + 1), S = 16, c = this.bg = document.createElement('canvas'); c.width = c.height = m.N * S; const g = c.getContext('2d');
    g.fillStyle = b.dark; g.fillRect(0, 0, c.width, c.height); const at = (x, y) => x >= 0 && y >= 0 && x < m.N && y < m.N && m.g[y * m.N + x];
    this.sky = levelOf(m.depth)?.sky || {}; if (m.open) this.yard(g, m, b, r, at, S); else for (let y = 0; y < m.N; y++) for (let x = 0; x < m.N; x++) {
      const X = x * S, Y = y * S;
      if (at(x, y)) {
        g.fillStyle = b.floor[Math.floor(r() * 3)]; g.fillRect(X, Y, S, S); g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(X, Y, S, 1); g.fillRect(X, Y, 1, S);
        for (let i = 0; i < 3; i++) { g.fillStyle = r() < .5 ? 'rgba(255,255,255,.045)' : 'rgba(0,0,0,.2)'; g.fillRect(X + 1 + (r() * 13 | 0), Y + 1 + (r() * 14 | 0), 1 + (r() * 3 | 0), 1); }
        if (r() < .035) { g.fillStyle = '#cfc6b0'; const a = X + 3 + (r() * 7 | 0), q = Y + 4 + (r() * 7 | 0); g.fillRect(a, q, 5, 1); g.fillRect(a, q - 1, 1, 3); g.fillRect(a + 4, q - 1, 1, 3); }
        if (r() < .012) { g.fillStyle = 'rgba(120,20,20,.3)'; g.fillRect(X + 3, Y + 5, 9, 5); g.fillRect(X + 5, Y + 3, 5, 9); }
        if (!at(x, y - 1)) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(X, Y, S, 4); }
      } else if (at(x, y + 1)) {
        g.fillStyle = b.wall; g.fillRect(X, Y, S, S); g.fillStyle = b.top; g.fillRect(X, Y, S, 4); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(X, Y + 9, S, 1); g.fillRect(X, Y + 15, S, 1); g.fillRect(X + 5, Y + 4, 1, 5); g.fillRect(X + 11, Y + 10, 1, 5); g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(X, Y + 4, S, 1); g.fillRect(X, Y + 10, S, 1);
        if (r() < .1) { g.fillStyle = '#6b4a2a'; g.fillRect(X + 7, Y + 7, 2, 6); g.fillStyle = '#ff9a2e'; g.fillRect(X + 6, Y + 3, 4, 4); g.fillStyle = '#ffe08a'; g.fillRect(X + 7, Y + 4, 2, 2); }
      } else { let n = 0; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (at(x + i, y + j)) n++; if (n) { g.fillStyle = b.top; g.fillRect(X, Y, S, S); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(X + 1, Y + 1, 14, 14); } }
    }
    for (const o of m.decor || []) this.decor(g, o, S / T);
    this.seen = new Uint8Array(m.N * m.N); this.mc = document.createElement('canvas'); this.mc.width = this.mc.height = m.N; this.mcg = this.mc.getContext('2d'); this.last = -1;
  }
  // Открытое место: трава и тропинки, вместо стен ограды и сухие деревья
  yard(g, m, b, r, at, S) {
    for (let y = 0; y < m.N; y++) for (let x = 0; x < m.N; x++) {
      const X = x * S, Y = y * S;
      if (at(x, y)) {
        g.fillStyle = b.floor[Math.floor(r() * 3)]; g.fillRect(X, Y, S, S); for (let i = 0; i < 4; i++) { g.fillStyle = r() < .6 ? 'rgba(120,150,80,.14)' : 'rgba(0,0,0,.22)'; g.fillRect(X + (r() * 15 | 0), Y + (r() * 13 | 0), 1, 2 + (r() * 2 | 0)); }
        if (r() < .12) { g.fillStyle = 'rgba(84,68,48,.5)'; g.fillRect(X + (r() * 6 | 0), Y + (r() * 8 | 0), 6 + (r() * 5 | 0), 4); } if (r() < .02) { g.fillStyle = 'rgba(120,20,20,.35)'; g.fillRect(X + 3, Y + 5, 8, 4); }
      } else {
        let n = 0; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (at(x + i, y + j)) n++; g.fillStyle = n ? b.top : b.dark; g.fillRect(X, Y, S, S); if (!n) continue;
        if (at(x, y + 1) || at(x, y - 1)) { g.fillStyle = '#17111b'; g.fillRect(X, Y + 7, S, 3); g.fillRect(X, Y + 12, S, 2); for (let i = 0; i < 4; i++) { g.fillStyle = '#17111b'; g.fillRect(X + i * 4, Y + 3, 3, 13); g.fillStyle = '#5b5148'; g.fillRect(X + i * 4, Y + 4, 2, 11); } } // ограда
        else if (at(x + 1, y) || at(x - 1, y)) { g.fillStyle = '#17111b'; g.fillRect(X + 5, Y, 6, S); g.fillStyle = '#5b5148'; g.fillRect(X + 6, Y, 3, 7); g.fillRect(X + 6, Y + 9, 3, 6); }
        else if (r() < .6) this.decor(g, { k: 'tree', x: (x + .5) * T, y: (y + .9) * T }, S / T);
      } }
  }
  decor(g, o, k) {
    const x = Math.round(o.x * k), y = Math.round(o.y * k), f = (c, a, b, w, h) => { g.fillStyle = c; g.fillRect(x + a, y + b, w, h); };
    switch (o.k) {
      case 'grave': f('rgba(0,0,0,.35)', -5, 3, 10, 7); f('#3b3226', -4, 4, 8, 5); if (o.b === 3) { f('#17111b', -2, -8, 4, 12); f('#17111b', -5, -6, 10, 4); f('#6b5a42', -1, -7, 2, 10); f('#6b5a42', -4, -5, 8, 2); } else { f('#17111b', -5, -7, 10, 11); f(['#77747f', '#676570', '#7d7a72'][o.b], -4, -6, 8, 9); f('rgba(0,0,0,.3)', -2, -3, 4, 1); f('rgba(0,0,0,.3)', -2, -1, 4, 1); if (o.b === 1) { f('#e8dcc0', 5, 2, 2, 3); f('#ffb24a', 5, 0, 2, 2); } } break;
      case 'tree': f('#120d10', -2, -14, 4, 16); f('#120d10', -7, -12, 6, 2); f('#120d10', -7, -16, 2, 5); f('#120d10', 2, -10, 6, 2); f('#120d10', 6, -15, 2, 6); f('#3a2c26', -1, -13, 2, 14); break;
      case 'bigtree': f('#120d10', -7, -26, 14, 34); f('#3a2a26', -5, -25, 10, 31); f('#120d10', -24, -24, 20, 4); f('#120d10', 5, -28, 22, 4); f('#120d10', -24, -34, 4, 12); f('#120d10', 23, -38, 4, 12); f('#120d10', -12, -36, 4, 14); f('#120d10', 10, -38, 4, 12); for (const a of [-20, -12, 12, 20]) for (let i = 0; i < 5; i++) f('#8a8290', a, -20 + i * 3, 1, 2); break;
      case 'cage': f('#120d10', -7, -16, 14, 22); f('#4a3a2c', -6, -15, 12, 2); f('#4a3a2c', -6, 3, 12, 2); for (let i = 0; i < 4; i++) f('#6a6270', -5 + i * 3, -13, 1, 16); f('#d8cfb8', -2, -3, 4, 5); break;
      case 'body': f('rgba(120,20,20,.5)', -7, -2, 14, 7); f('#17111b', -6, -2, 12, 5); f('#7d8494', -5, -1, 7, 3); f('#c99a78', 3, -1, 3, 3); f('#a93b2c', -3, 0, 3, 2); break;
    }
  }
  explore(me) {
    const m = this.map, cx = Math.floor(me.x / T), cy = Math.floor(me.y / T), k = cy * m.N + cx; if (k === this.last) return; this.last = k; const R = 9;
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const a = cx + x, b = cy + y; if (x * x + y * y > R * R || a < 0 || b < 0 || a >= m.N || b >= m.N) continue; const i = b * m.N + a; if (m.g[i] && !this.seen[i]) { this.seen[i] = 1; this.mcg.fillStyle = '#8f8799'; this.mcg.fillRect(a, b, 1, 1); } }
  }
  draw(v, me, dt) {
    const { g, d, z, w, h } = this, t = v.t; if (!this.map) return; this.explore(me); this.shake = Math.max(0, this.shake - dt * 30);
    const cx = me.x + (Math.random() - .5) * this.shake, cy = me.y + (Math.random() - .5) * this.shake, x0 = cx - w / 2 / z, y0 = cy - h / 2 / z; this.cam = { x0, y0 };
    g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = this.b.dark; g.fillRect(0, 0, w, h); g.setTransform(d * z, 0, 0, d * z, -x0 * z * d, -y0 * z * d); g.imageSmoothingEnabled = false; g.drawImage(this.bg, 0, 0, this.map.N * T, this.map.N * T);
    const vis = (o, m = 80) => o.x > x0 - m && o.x < x0 + w / z + m && o.y > y0 - m && o.y < y0 + h / z + m;
    const disc = (x, y, r, f, s, lw = 2) => { g.beginPath(); g.ellipse(x, y, r, r * .8, 0, 0, 7); if (f) { g.fillStyle = f; g.fill(); } if (s) { g.strokeStyle = s; g.lineWidth = lw; g.stroke(); } };
    // Земля: зоны, предупреждения, ловушки
    for (const q of v.zones) { const k = Math.min(1, (q.end - t) * 2, 1), c = DT[q.dt]; g.globalAlpha = .22 * k; disc(q.x, q.y, q.r, c); g.globalAlpha = .55 * k; disc(q.x, q.y, q.r, null, c); if (Math.random() < .5) v.spark(q.x + (Math.random() - .5) * q.r * 1.5, q.y + (Math.random() - .5) * q.r * 1.2, c, q.rain ? -1 : 1); }
    for (const q of v.teles) { const k = 1 - Math.max(0, (q.end - t) / q.dur); g.globalAlpha = .16; disc(q.x, q.y, q.r, '#ff2a1a'); g.globalAlpha = .3; disc(q.x, q.y, q.r * k, '#ff4a2e'); g.globalAlpha = .9; disc(q.x, q.y, q.r, null, '#ff5a3a'); }
    g.globalAlpha = .3; for (const q of v.lines) { g.save(); g.translate(q.x, q.y); g.rotate(q.a); g.fillStyle = '#ff4a2e'; g.fillRect(0, -q.w / 2, q.l, q.w); g.restore(); } g.globalAlpha = 1;
    for (const [x, y, dt2] of v.traps) { g.fillStyle = '#2a2026'; g.fillRect(x - 11, y - 6, 22, 14); g.fillStyle = DT[dt2]; g.fillRect(x - 5, y - 4, 10, 9); g.fillStyle = '#8a8290'; for (let i = -1; i <= 1; i++) { g.fillRect(x + i * 8 - 2, y - 9, 4, 5); g.fillRect(x + i * 8 - 2, y + 7, 4, 5); } }
    this.map.props.forEach((o, i) => { if (!vis(o)) return; const open = v.props[i] === '1'; if (o.k === 'crate') { if (open) { g.fillStyle = 'rgba(70,50,34,.7)'; g.fillRect(o.x - 12, o.y + 2, 9, 4); g.fillRect(o.x + 2, o.y - 3, 10, 4); return; } g.fillStyle = '#17111b'; g.fillRect(o.x - 13, o.y - 16, 26, 28); const [c1, c2] = [['#7a5232', '#a06f42'], ['#6d6672', '#918a98'], ['#54402f', '#74583f']][o.b]; g.fillStyle = c1; g.fillRect(o.x - 10, o.y - 13, 20, 22); g.fillStyle = c2; g.fillRect(o.x - 10, o.y - 13, 20, 5); g.fillRect(o.x - 10, o.y - 1, 20, 3); return; }
      if (o.k === 'urn') { g.fillStyle = '#17111b'; if (open) { g.fillRect(o.x - 18, o.y, 36, 10); return; } g.fillRect(o.x - 15, o.y - 30, 30, 42); g.fillStyle = '#5a4a62'; g.fillRect(o.x - 12, o.y - 22, 24, 31); g.fillStyle = '#ff4a2e'; g.fillRect(o.x - 6, o.y - 14, 12, 12); g.fillStyle = '#ff8b2e'; g.fillRect(o.x - 5, o.y - 32 + Math.sin(t * 8) * 2, 10, 9); return; }
      if (o.k === 'chest') { g.fillStyle = '#17111b'; g.fillRect(o.x - 18, o.y - 14, 36, 27); g.fillStyle = open ? '#4a3322' : '#8a5a2e'; g.fillRect(o.x - 15, o.y - 11, 30, 21); g.fillStyle = open ? '#17111b' : '#b67c40'; g.fillRect(o.x - 15, o.y - 11, 30, 9); g.fillStyle = '#e2c14f'; if (!open) g.fillRect(o.x - 3, o.y - 4, 6, 8); } else { g.fillStyle = '#17111b'; g.fillRect(o.x - 15, o.y - 30, 30, 42); g.fillStyle = '#716a7c'; g.fillRect(o.x - 12, o.y - 27, 24, 36); g.fillStyle = open ? '#4a4452' : ['#ff6a4a', '#7be0c8', '#ffd24a', '#8fb8ff'][o.b]; g.fillRect(o.x - 6, o.y - 21, 12, 15); if (!open) { g.globalAlpha = .08 + .04 * Math.sin(t * 3); disc(o.x, o.y, 44, '#ffe08a'); g.globalAlpha = .4; disc(o.x, o.y, 44, null, '#ffe08a'); g.globalAlpha = 1; } } });
    { const [x, y0] = this.map.start, y = y0 - 78; if (vis({ x, y })) { g.fillStyle = '#17111b'; g.fillRect(x - 54, y - 6, 108, 26); g.fillStyle = '#6b4a2a'; g.fillRect(x - 51, y - 3, 102, 20); g.fillStyle = '#8a6238'; g.fillRect(x - 51, y - 3, 102, 6); const s = sprite('shaman'); g.drawImage(s, x - s.width * 1.5, y - 45, s.width * 3, s.height * 3 - 6); for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#e8dcc0' : '#a93b2c'; g.fillRect(x - 54 + i * 18, y - 66, 18, 15); } g.fillStyle = '#e2c14f'; g.fillRect(x + 28, y - 9, 9, 7); g.fillStyle = '#7fd8ff'; g.fillRect(x - 38, y - 11, 6, 9); g.font = '700 13px system-ui'; g.textAlign = 'center'; g.fillStyle = '#ffd24a'; g.fillText('Торговец', x, y - 73); } }
    if (hasSmith(this.map.depth)) { // кузнец: наковальня и горн слева от торговца
      const x = this.map.start[0] - 124, y = this.map.start[1] - 78; if (vis({ x, y })) { const s = sprite('brute'); g.fillStyle = '#17111b'; g.fillRect(x - 46, y - 44, 30, 62); g.fillStyle = '#5a4f62'; g.fillRect(x - 43, y - 41, 24, 56); g.fillStyle = '#ff7a2e'; g.fillRect(x - 39, y - 16, 16, 20); g.fillStyle = '#ffe08a'; g.fillRect(x - 35, y - 8 + Math.sin(t * 9) * 2, 8, 10); g.drawImage(s, x + 6 - s.width * 1.25, y - 40, s.width * 2.5, s.height * 2.5); g.fillStyle = '#17111b'; g.fillRect(x - 12, y + 1, 54, 12); g.fillRect(x + 2, y + 10, 26, 14); g.fillStyle = '#8a8f9e'; g.fillRect(x - 9, y + 3, 48, 7); g.fillStyle = '#5f6472'; g.fillRect(x + 5, y + 10, 20, 11); if (Math.sin(t * 5) > .9) v.spark(x + 15, y, '#ffd08a', 1); g.font = '700 13px system-ui'; g.textAlign = 'center'; g.fillStyle = '#ffb27a'; g.fillText('Кузнец', x, y - 52); }
    }
    if (v.portal) { const [x, y, n] = v.portal; for (let i = 0; i < 4; i++) { g.globalAlpha = .35 + i * .15; disc(x, y, 50 - i * 11 + Math.sin(t * 4 + i) * 3, ['#3a1a6a', '#6a35c0', '#a86be0', '#f0dcff'][i]); } g.globalAlpha = 1; if (n) { g.strokeStyle = '#ffe08a'; g.lineWidth = 5; g.beginPath(); g.arc(x, y, 58, -1.57, -1.57 + n * 6.28); g.stroke(); } }
    for (const q of v.drops) { if (!vis(q)) continue; if (q.pot || q.arr) { const s = sprite(q.arr ? 'quiver' : q.pot === 'hp' ? 'potion' : 'mpotion'), m = q.pot ? 1.1 + q.z * .45 : 1.7, a = s.width * m, b = s.height * m; g.drawImage(s, q.x - a / 2, q.y - b / 2 + Math.sin(t * 4 + q.x) * 2, a, b); continue; } const c = q.gold ? '#ffd24a' : RARITY[q.item.rar].c, y = q.y + Math.sin(t * 4 + q.x) * 2; if (q.dim) { g.globalAlpha = .35; g.fillStyle = c; g.fillRect(q.x - 5, q.y - 5, 10, 10); g.globalAlpha = 1; continue; } if (!q.gold && q.item.rar > 1) { g.globalAlpha = .28; g.fillStyle = c; g.fillRect(q.x - 4, y - 130, 8, 130); g.globalAlpha = .5; g.fillRect(q.x - 1.5, y - 130, 3, 130); g.globalAlpha = 1; } g.fillStyle = '#17111b'; if (q.gold) { g.fillRect(q.x - 6, y - 6, 12, 12); g.fillStyle = c; g.fillRect(q.x - 4, y - 4, 8, 8); } else { g.fillRect(q.x - 10, y - 10, 20, 20); g.fillStyle = c; g.fillRect(q.x - 7, y - 7, 14, 14); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(q.x - 7, y - 7, 6, 4); } }
    // Существа по глубине
    const list = [...v.enemies.values()].filter((e) => vis(e)).map((e) => [e.y, e, 0]); for (const p of v.players.values()) list.push([p.y, p, 1]); list.sort((a, b) => a[0] - b[0]);
    for (const [, o, pl] of list) pl ? this.player(v, o, me, t) : this.enemy(v, o, t);
    // Снаряды и вспышки
    for (const q of v.projs.values()) { if (!vis(q)) continue; const [a, b] = LOOKS[q.look] || LOOKS[1], s = q.size, w2 = Math.atan2(q.vy, q.vx); g.save(); g.translate(q.x, q.y); if ([3, 7, 10].includes(q.look)) { g.rotate(w2); g.fillStyle = a; g.fillRect(-13, -1.5, 22, 3); g.fillStyle = b; g.fillRect(6, -3, 7, 6); g.fillStyle = '#c0432e'; g.fillRect(-15, -3, 5, 6); } else if (q.look === 6) { g.rotate(t * 16); g.fillStyle = a; g.fillRect(-s, -s / 3, s * 2, s / 1.5); g.fillRect(-s / 3, -s, s / 1.5, s * 2); g.fillStyle = b; g.fillRect(-3, -3, 6, 6); } else { g.globalAlpha = .3; g.fillStyle = a; g.fillRect(-s * 1.7, -s * 1.7, s * 3.4, s * 3.4); g.globalAlpha = 1; g.fillRect(-s, -s, s * 2, s * 2); g.fillStyle = b; g.fillRect(-s / 2, -s / 2, s, s); if (Math.random() < .5) v.spark(q.x, q.y, a, 0); } g.restore(); }
    for (const q of v.fx) {
      const k = (t - q.t0) / q.dur; if (k > 1) continue; g.globalAlpha = 1 - k; const c = DT[q.dt] || '#fff';
      if (q.k === 'nova') { disc(q.x, q.y, q.r * (.3 + .7 * Math.sqrt(k)), null, c, 9 * (1 - k) + 2); g.globalAlpha *= .2; disc(q.x, q.y, q.r * Math.sqrt(k), c); }
      else if (q.k === 'boom') { g.globalAlpha = (1 - k) * .55; disc(q.x, q.y, q.r * (.5 + .5 * k), c); g.globalAlpha = 1 - k; disc(q.x, q.y, q.r * .5 * (1 - k), '#fff'); }
      else if (q.k === 'cone') { g.beginPath(); g.arc(q.x, q.y, q.r * .9, q.a - q.w + k * q.w, q.a - q.w + Math.min(1, .3 + k * 1.6) * 2 * q.w); g.strokeStyle = '#fff'; g.lineWidth = 11 * (1 - k); g.stroke(); }
      else if (q.k === 'bolt') { g.strokeStyle = c; g.lineWidth = 5 * (1 - k); g.beginPath(); g.moveTo(q.x, q.y); for (const [a, b] of q.pts) g.lineTo(a, b); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); }
      else if (q.k === 'ghost') { const s = sprite(q.art); g.globalAlpha = Math.min(1, (1 - k) * 1.6); g.drawImage(s, q.x - s.width * 1.9, q.y - s.height * 3.8 - k * 26, s.width * 3.8, s.height * 3.8); for (let i = 0; i < 2; i++) v.spark(q.x + (Math.random() - .5) * 60, q.y, '#9fb0a8', 1); }
      else if (q.k === 'fall') { g.globalAlpha = 1; const s = 26, a = q.x + 130 * (1 - k), b = q.y - 420 * (1 - k); g.fillStyle = c; g.fillRect(a - s / 2, b - s / 2, s, s); g.fillStyle = '#fff'; g.fillRect(a - 6, b - 6, 12, 12); g.globalAlpha = .5; disc(q.x, q.y, q.r * k, null, c); v.spark(a, b, c, 0); }
    }
    g.globalAlpha = 1; for (const p of v.parts) { g.globalAlpha = Math.min(1, p.l * 2); g.fillStyle = p.c; g.fillRect(p.x, p.y, p.s, p.s); } g.globalAlpha = 1;
    // Темнота
    this.weather(v, x0, y0, w, h, z, t);
    const D = this.dg, q = z / 6; D.setTransform(1, 0, 0, 1, 0, 0); D.globalCompositeOperation = 'source-over'; D.clearRect(0, 0, this.dark.width, this.dark.height); D.fillStyle = `rgba(4,3,7,${Math.max(.1, (this.sky.dark || .86) - this.lit)})`; D.fillRect(0, 0, this.dark.width, this.dark.height); D.globalCompositeOperation = 'destination-out';
    const lamp = (x, y, r, a = 1) => { const X = (x - x0) * q, Y = (y - y0) * q, R = r * q; if (X < -R || Y < -R || X > this.dark.width + R || Y > this.dark.height + R) return; const f = D.createRadialGradient(X, Y, 0, X, Y, R); f.addColorStop(0, `rgba(0,0,0,${a})`); f.addColorStop(.45, `rgba(0,0,0,${a * .85})`); f.addColorStop(1, 'rgba(0,0,0,0)'); D.fillStyle = f; D.fillRect(X - R, Y - R, R * 2, R * 2); };
    for (const p of v.players.values()) lamp(p.x, p.y, 470); let n = 0; for (const o of v.projs.values()) if (o.look !== 3 && o.look !== 7 && n++ < 25) lamp(o.x, o.y, 90, .5); for (const o of v.zones.slice(0, 12)) if (!o.rain) lamp(o.x, o.y, o.r * 1.6, .5); if (v.portal) lamp(v.portal[0], v.portal[1], 260); for (const o of v.drops) if (o.item?.rar > 1) lamp(o.x, o.y, 90, .6);
    g.setTransform(d, 0, 0, d, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(this.dark, 0, 0, w, h); g.setTransform(d * z, 0, 0, d * z, -x0 * z * d, -y0 * z * d);
    g.textAlign = 'center'; g.lineJoin = 'round'; for (const f of v.floats) { const k = f.l / f.m; g.globalAlpha = Math.min(1, k * 2); g.font = `800 ${f.s}px system-ui`; g.lineWidth = 4; g.strokeStyle = 'rgba(10,6,12,.85)'; g.strokeText(f.x_, f.x, f.y); g.fillStyle = f.c; g.fillText(f.x_, f.x, f.y); } g.globalAlpha = 1;
    this.minimap(v, me);
  }
  // Дождь, туман, молнии и цвет неба
  weather(v, x0, y0, w, h, z, t) {
    const { g, sky } = this, W = w / z, H = h / z; if (sky.flash && t > (this.nextFlash ??= t + 4)) { this.nextFlash = t + 6 + Math.random() * 9; this.flashT = t; } const a = t - (this.flashT ?? -9); this.lit = a < .5 ? .45 * (1 - a * 2) * (a > .1 && a < .18 ? .3 : 1) : 0;
    if (sky.tint) { g.fillStyle = sky.tint; g.fillRect(x0, y0, W, H); }
    if (sky.rain) { g.strokeStyle = 'rgba(170,195,225,.28)'; g.lineWidth = 1.5; g.beginPath(); for (let i = 0; i < 70; i++) { const s = 620 + i % 7 * 60, x = x0 + ((i * 97.3 + t * 90 - x0) % W + W) % W, y = y0 + ((i * 211.7 + t * s - y0) % H + H) % H; g.moveTo(x, y); g.lineTo(x - 4, y - 20); } g.stroke(); }
    if (sky.fog) for (let i = 0; i < 5; i++) { const R = 190 + i * 30, x = x0 + ((i * 313 + t * (9 + i * 3) - x0) % (W + 2 * R) + W + 2 * R) % (W + 2 * R) - R, y = y0 + ((i * 197 - y0) % H + H) % H, f = g.createRadialGradient(x, y, 0, x, y, R); f.addColorStop(0, 'rgba(165,178,170,.15)'); f.addColorStop(1, 'rgba(165,178,170,0)'); g.fillStyle = f; g.fillRect(x - R, y - R, R * 2, R * 2); }
  }
  body(name, o, size, t, tint, alpha = 1) {
    const g = this.g, moving = o.mv > t, fr = moving ? 1 + (Math.floor(t * 8 + (o.id?.length || o.id) % 3) % 2) : 0, s = sprite(name, fr), w = s.width * PX * size, h = s.height * PX * size, bob = moving ? Math.abs(Math.sin(t * 12)) * 3 : 0;
    g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.ellipse(o.x, o.y + 12 * size, w * .36, 6 * size, 0, 0, 7); g.fill(); g.globalAlpha = alpha; const Y = o.y + 14 * size - h - bob; g.drawImage(s, o.x - w / 2, Y, w, h); if (tint) { g.globalAlpha = tint[1]; g.drawImage(sprite(name, fr, tint[0]), o.x - w / 2, Y, w, h); } g.globalAlpha = 1; return Y;
  }
  enemy(v, e, t) {
    if (e.f & 256) { const g = this.g, a = t - (e.born ??= t), s = Math.sin(t * 40) * 2; g.fillStyle = '#17111b'; g.fillRect(e.x - 17 + s, e.y + 3, 34, 13); g.fillStyle = '#4a3b2a'; g.fillRect(e.x - 14 + s, e.y + 5, 28, 8); if (a > .45) { const u = Math.min(22, (a - .45) * 50); g.fillStyle = '#17111b'; g.fillRect(e.x - 5, e.y + 8 - u, 11, u); g.fillStyle = '#7fa56a'; g.fillRect(e.x - 3, e.y + 10 - u, 7, u - 3); } if (Math.random() < .4) v.spark(e.x + s * 6, e.y + 6, '#6b5a42', 1); return; }
    const g = this.g, f = e.f, tint = e.hit > t ? ['#ffffff', .8] : f & 4 ? ['#9fe4ff', .65] : f & 16 ? ['#ff5a3a', .25 + .25 * Math.sin(t * 30)] : f & 8 ? ['#ff8b2e', .25] : f & 2 ? ['#7fd8ff', .3] : f & 1 ? ['#ffd24a', .12] : null; const Y = this.body(e.k, e, ({ palach: 1.6, eyra: 1.25 })[e.k] || (e.k[0] === 'b' && e.k.length === 2 ? 1.55 : e.size), t, tint);
    if (e.face != null) { const X = e.x + Math.cos(e.face) * 17, y = e.y - 6 + Math.sin(e.face) * 11, w = 8 + Math.abs(Math.sin(e.face)) * 14; g.fillStyle = '#17111b'; g.fillRect(X - w / 2 - 3, y - 15, w + 6, 31); g.fillStyle = '#8a6a3e'; g.fillRect(X - w / 2, y - 12, w, 25); g.fillStyle = '#c7ccd8'; g.fillRect(X - 2, y - 3, 4, 7); }
    if (f & 64) { g.strokeStyle = 'rgba(140,200,255,.8)'; g.lineWidth = 3; g.beginPath(); g.arc(e.x, e.y - 6, 26 * e.size, 0, 7); g.stroke(); } if (f & 128) { g.fillStyle = '#ffe08a'; for (let i = 0; i < 3; i++) g.fillRect(e.x + Math.cos(t * 6 + i * 2.1) * 14 - 2, Y - 6 + Math.sin(t * 6 + i * 2.1) * 4, 4, 4); }
    if (f & 1) { g.font = '700 12px system-ui'; g.textAlign = 'center'; g.fillStyle = '#ffd24a'; g.fillText(e.aff, e.x, Y - 13); } if (e.hp < 200 && !(f & 32) || f & 1) { const w = f & 1 ? 54 : 30; g.fillStyle = '#120d12'; g.fillRect(e.x - w / 2 - 1, Y - 8, w + 2, 6); g.fillStyle = '#d23c2c'; g.fillRect(e.x - w / 2, Y - 7, w * e.hp / 200, 4); }
  }
  player(v, p, me, t) {
    const g = this.g, c = CLASSES[p.cls] || CLASSES.warrior; g.globalAlpha = .55; g.strokeStyle = c.color; g.lineWidth = 2.5; g.beginPath(); g.ellipse(p.x, p.y + 12, 19, 8, 0, 0, 7); g.stroke(); g.globalAlpha = 1;
    if (p.f & 1) { g.save(); g.translate(p.x, p.y); g.rotate(1.57); const s = sprite(p.cls); g.globalAlpha = .7; g.drawImage(s, -20, -20, s.width * PX, s.height * PX); g.restore(); g.globalAlpha = 1; g.strokeStyle = '#ffe08a'; g.lineWidth = 4; g.beginPath(); g.arc(p.x, p.y, 30, -1.57, -1.57 + p.rev * 6.28); g.stroke(); g.fillStyle = '#ffe08a'; g.font = '700 13px system-ui'; g.textAlign = 'center'; g.fillText(p.id === me.id ? 'Вы ранены' : 'Встаньте рядом, чтобы поднять', p.x, p.y - 40); return; }
    const A = v.auras.filter((a) => a.id === p.id); for (const a of A) { const col = DT[a.dt]; if (a.k === 0) { for (let i = 0; i < 3; i++) { const w = t * 15 + i * 2.1; g.strokeStyle = i ? col : '#fff'; g.globalAlpha = .75; g.lineWidth = 9 - i * 2; g.beginPath(); g.arc(p.x, p.y, a.r * (.9 - i * .14), w, w + 1.6); g.stroke(); } } else { g.globalAlpha = .3 + .1 * Math.sin(t * 10); g.strokeStyle = col; g.lineWidth = 5; g.beginPath(); g.ellipse(p.x, p.y, a.r, a.r * .85, 0, 0, 7); g.stroke(); if (a.k === 1) for (let i = 0; i < 2; i++) { const w = Math.random() * 6.3, r = Math.random() * a.r; v.spark(p.x + Math.cos(w) * r, p.y + Math.sin(w) * r, col, 1); } } g.globalAlpha = 1; }
    if (p.f & 4) { g.globalAlpha = .3; g.fillStyle = '#ffe08a'; g.beginPath(); g.ellipse(p.x, p.y + 12, 24, 10, 0, 0, 7); g.fill(); g.globalAlpha = 1; }
    const lift = p.leap ? Math.sin(p.leap * 3.14) * 60 : 0, o = { ...p, y: p.y - lift }; const w = Math.atan2(p.ay, p.ax), sw = Math.max(0, 1 - (t - (p.sw || 0)) * 5), back = p.ay < 0;
    const arm = () => { g.save(); g.translate(p.x + Math.cos(w) * 15, p.y - 8 - lift + Math.sin(w) * 9); if (p.cls === 'warrior') { g.rotate(w + (sw ? -1.2 + 2.4 * (1 - sw) : .5)); g.fillStyle = '#17111b'; g.fillRect(-3, -5, 40, 10); g.fillStyle = '#d5dae6'; g.fillRect(8, -3, 27, 6); g.fillStyle = '#d9b04a'; g.fillRect(4, -7, 4, 14); } else if (p.cls === 'mage') { g.rotate(sw ? w + 1.57 - 1.1 + 2.2 * (1 - sw) : .15); g.fillStyle = '#6b4a2a'; g.fillRect(-2, -22, 4, 40); g.fillStyle = '#17111b'; g.fillRect(-7, -33, 14, 14); g.fillStyle = sw ? '#ffe08a' : '#7fb0ff'; g.fillRect(-5, -31, 10, 10); } else { g.rotate(w); g.strokeStyle = '#8a5a2e'; g.lineWidth = 4; g.beginPath(); g.arc(-7, 0, 17, -1.2, 1.2); g.stroke(); g.strokeStyle = '#e8dcc0'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-1, -16); g.lineTo(-1 - sw * 9, 0); g.lineTo(-1, 16); g.stroke(); } g.restore(); };
    if (back) arm(); const Y = this.body(p.cls, o, 1, t, p.hit > t ? ['#ff3a2a', .6] : null, p.f & 2 ? .65 : 1); if (!back) arm();
    if (p.markT > t) { g.fillStyle = '#ff3a2a'; const a = Y - 30 + Math.sin(t * 6) * 3; g.fillRect(p.x - 2, a - 10, 4, 24); g.fillRect(p.x - 12, a, 24, 4); g.strokeStyle = '#ff3a2a'; g.lineWidth = 3; g.beginPath(); g.arc(p.x, a + 2, 9, 0, 7); g.stroke(); }
    if (p.id !== me.id) { g.font = '700 12px system-ui'; g.textAlign = 'center'; g.fillStyle = '#efe6da'; g.fillText(p.name || '', p.x, Y - 12); g.fillStyle = '#120d12'; g.fillRect(p.x - 21, Y - 8, 42, 6); g.fillStyle = '#5fb562'; g.fillRect(p.x - 20, Y - 7, 40 * p.hp / p.mh, 4); }
  }
  // Вся разведанная карта на экране; открывается касанием мини-карты
  bigmap(cv, v, me) {
    const m = this.map, N = m.N; let a = N, b = N, c = 0, d = 0; for (let i = 0; i < N * N; i++) if (this.seen[i]) { const x = i % N, y = i / N | 0; a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x + 1); d = Math.max(d, y + 1); }
    const q = Math.min(2, devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight; cv.width = W * q; cv.height = H * q; const g = cv.getContext('2d'); g.setTransform(q, 0, 0, q, 0, 0); g.imageSmoothingEnabled = false;
    const k = Math.min(W / (c - a + 2), H / (d - b + 2), 16), ox = W / 2 - (a + c) / 2 * k, oy = H / 2 - (b + d) / 2 * k; g.globalAlpha = .9; g.drawImage(this.mc, ox, oy, N * k, N * k); g.globalAlpha = 1;
    const dot = (x, y, col, s) => { g.fillStyle = '#0d0a10'; g.fillRect(ox + x / T * k - s / 2 - 1, oy + y / T * k - s / 2 - 1, s + 2, s + 2); g.fillStyle = col; g.fillRect(ox + x / T * k - s / 2, oy + y / T * k - s / 2, s, s); }, seen = (x, y) => this.seen[Math.floor(y / T) * N + Math.floor(x / T)];
    for (const e of v.enemies.values()) if (!(e.f & 256) && seen(e.x, e.y)) dot(e.x, e.y, e.f & 1 ? '#ffd24a' : '#d23c2c', e.f & 33 ? 8 : 4);
    m.props.forEach((o, i) => { if (['chest', 'shrine'].includes(o.k) && v.props[i] !== '1' && seen(o.x, o.y)) dot(o.x, o.y, o.k === 'chest' ? '#e2954f' : '#8fd8e8', 7); });
    dot(m.start[0], m.start[1], '#7be07b', 8); if (v.portal || seen(...m.end)) dot(m.end[0], m.end[1], v.portal ? '#c58bff' : '#ff4a2e', 11); for (const p of v.players.values()) dot(p.x, p.y, p.id === me.id ? '#fff' : CLASSES[p.cls]?.color, 10);
  }
  minimap(v, me) {
    const g = this.mg, S = this.mini.width, k = S / 34, N = this.map.N; g.clearRect(0, 0, S, S); g.save(); g.beginPath(); g.arc(S / 2, S / 2, S / 2, 0, 7); g.clip(); g.fillStyle = 'rgba(8,6,10,.72)'; g.fillRect(0, 0, S, S); g.imageSmoothingEnabled = false; const ox = S / 2 - me.x / T * k, oy = S / 2 - me.y / T * k; g.globalAlpha = .75; g.drawImage(this.mc, ox, oy, N * k, N * k); g.globalAlpha = 1;
    const dot = (x, y, c, s) => { let X = ox + x / T * k - S / 2, Y = oy + y / T * k - S / 2; const l = Math.hypot(X, Y), m = S / 2 - 7; if (l > m) { if (s < 6) return; X *= m / l; Y *= m / l; } g.fillStyle = c; g.fillRect(S / 2 + X - s / 2, S / 2 + Y - s / 2, s, s); };
    for (const e of v.enemies.values()) if (e.f & 33 || Math.hypot(e.x - me.x, e.y - me.y) < 520) dot(e.x, e.y, e.f & 1 ? '#ffd24a' : '#d23c2c', e.f & 33 ? 6 : 3); this.map.props.forEach((o, i) => { if (['chest', 'shrine'].includes(o.k) && v.props[i] !== '1' && this.seen[Math.floor(o.y / T) * N + Math.floor(o.x / T)]) dot(o.x, o.y, o.k === 'chest' ? '#e2954f' : '#8fd8e8', 5); });
    dot(this.map.end[0], this.map.end[1], v.portal ? '#c58bff' : '#ff4a2e', 9); for (const p of v.players.values()) dot(p.x, p.y, CLASSES[p.cls]?.color || '#fff', 8); g.restore();
  }
}
