// Кооператив: WebRTC напрямую между устройствами, а если сеть не пускает (VPN, мобильный интернет) — через базу.
// База всегда нужна для обмена приглашениями.
import { DB, ICE } from './config.js';
import { VERSION } from './data.js';
const ABC = 'ABCDEFGHKLMNPQRSTUVWXYZ23456789', rid = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (v) => ABC[v % ABC.length]).join('');
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
async function db(method, path, body, tries = 3) {
  try {
    const r = await fetch(`${DB}/${path}.json`, { method, body: body === undefined ? undefined : JSON.stringify(body), cache: 'no-store', signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw Object.assign(new Error('db ' + r.status), { status: r.status }); return await r.json();
  } catch (e) { if (tries <= 1 || e.status) throw e; await wait(500); return db(method, path, body, tries - 1); }
}
const gathered = (pc) => new Promise((ok) => { if (pc.iceGatheringState === 'complete') return ok(); pc.addEventListener('icegatheringstatechange', () => pc.iceGatheringState === 'complete' && ok()); setTimeout(ok, 2500); });
class Peer {
  constructor(on) {
    this.pc = new RTCPeerConnection({ iceServers: ICE }); this.last = Date.now(); this.on = on; let up = 0;
    this.r = this.pc.createDataChannel('r', { negotiated: true, id: 0 }); this.u = this.pc.createDataChannel('u', { negotiated: true, id: 1, ordered: false, maxRetransmits: 0 });
    for (const c of [this.r, this.u]) { c.onopen = () => { if (++up === 2) { this.open = true; on.open(); } }; c.onmessage = (e) => { this.last = Date.now(); let m; try { m = JSON.parse(e.data); } catch { return; } on.msg(m, c === this.u); }; c.onclose = () => this.close(); }
    this.pc.onconnectionstatechange = () => { if (['failed', 'closed'].includes(this.pc.connectionState)) this.close(); };
  }
  send(m, fast) { const c = fast ? this.u : this.r; if (c.readyState === 'open' && !(fast && c.bufferedAmount > 60000)) try { c.send(JSON.stringify(m)); } catch { /* канал закрывается */ } }
  close() { if (this.dead) return; this.dead = true; try { this.pc.close(); } catch { /* уже закрыт */ } this.on.close(); }
}
// Запасной путь: каждая сторона перезаписывает одну ячейку, другая слушает её поток событий.
// Важные сообщения повторяются, пока их не подтвердят; из быстрых уходит только последнее.
export class Relay {
  constructor(code, id, side, on) { Object.assign(this, { on, last: Date.now(), out: [], n: 0, got: 0, ack: 0, fast: null, path: `rooms/${code}/t/${id}/`, side, open: true, relay: true }); this.es = new EventSource(`${DB}/${this.path}${side === 'h' ? 'g' : 'h'}.json`); this.es.addEventListener('put', (e) => { try { const v = JSON.parse(e.data).data; if (typeof v === 'string') this.read(JSON.parse(v)); } catch { /* пропускаем битое */ } }); this.pump(); }
  read(m) { if (this.dead) return; this.last = Date.now(); this.ack = Math.max(this.ack, m.a); this.out = this.out.filter((q) => q[0] > this.ack); for (const [n, q] of m.r) if (n === this.got + 1) { this.got = n; this.need = true; if (q.k === '_bye') return this.close(true); this.on.msg(q, false); } if (m.f && m.n > (this.seen || 0)) { this.seen = m.n; this.on.msg(m.f, true); } }
  send(m, fast) { if (fast) { if (this.fast?.fx) m = { ...m, fx: [...this.fast.fx, ...m.fx].slice(-400) }; this.fast = m; } else this.out.push([++this.n, m]); }
  // До шести отправок одновременно: ждать ответа базы на каждую слишком долго (0.3 с и больше). Порядок восстанавливают номера.
  async pump() {
    let sent = 0, k = 0, fly = 0, resend = 0;
    while (!this.dead) {
      if (fly < 6 && (this.fast || this.need || this.out.length && (this.n > sent || Date.now() > resend))) {
        const f = this.fast; this.fast = null; this.need = false; sent = this.n; resend = Date.now() + 1200; fly++;
        fetch(`${DB}/${this.path}${this.side}.json?print=silent`, { method: 'PUT', body: JSON.stringify(JSON.stringify({ n: ++k, a: this.got, r: this.out.slice(0, 60), f })), signal: AbortSignal.timeout(5000) }).catch(() => { resend = 0; }).finally(() => { fly--; });
      }
      await wait(90);
    }
  }
  close(quiet) { if (this.dead) return; this.dead = true; this.es.close(); if (!quiet) fetch(`${DB}/${this.path}${this.side}.json?print=silent`, { method: 'PUT', keepalive: true, body: JSON.stringify(JSON.stringify({ n: 1e9, a: this.got, r: [...this.out, [this.n + 1, { k: '_bye' }]].slice(0, 60) })) }).catch(() => {}); this.on.close(); }
}
export class Host {
  // on: join(id), msg(id, m, fast), leave(id)
  constructor(on, max = 2) { this.on = on; this.max = max; this.peers = new Map(); this.seen = new Set(); }
  async start() {
    this.code = rid(5); await db('PUT', `rooms/${this.code}`, { at: { '.sv': 'timestamp' }, v: VERSION });
    this.poll(); this.beat = setInterval(() => { db('PUT', `rooms/${this.code}/at`, { '.sv': 'timestamp' }).catch(() => {}); }, 30000);
    this.watch = setInterval(() => { for (const p of this.peers.values()) { if (p.open && Date.now() - p.last > 15000) p.close(); else if (p.open) p.send({ k: '_' }); } }, 2000);
    this.bye = () => { try { fetch(`${DB}/rooms/${this.code}.json`, { method: 'DELETE', keepalive: true }); } catch { /* страница закрывается */ } }; addEventListener('pagehide', this.bye);
    return this.code;
  }
  async poll() {
    while (!this.stopped) {
      try { const j = await db('GET', `rooms/${this.code}/j`, undefined, 1); for (const [id, q] of Object.entries(j || {})) if (q.m) this.relay(id); else if (q.o && !q.a && !this.seen.has(id)) { this.seen.add(id); this.answer(id, q.o).catch(() => {}); } } catch { /* сеть моргнула, повторим */ }
      await wait(this.peers.size >= this.max ? 4000 : 1300);
    }
  }
  relay(id) {
    const old = this.peers.get(id); if (old?.relay) return; if (old) { old.on.close = () => {}; old.close(); this.peers.delete(id); } if (this.peers.size >= this.max) return;
    this.peers.set(id, new Relay(this.code, id, 'h', { msg: (m, f) => this.on.msg(id, m, f), close: () => { if (this.peers.delete(id)) this.on.leave(id); } })); db('DELETE', `rooms/${this.code}/j/${id}`).catch(() => {}); this.on.join(id);
  }
  async answer(id, offer) {
    if (this.peers.size >= this.max) return db('PUT', `rooms/${this.code}/j/${id}/a`, 'full');
    const p = new Peer({ open: () => { db('DELETE', `rooms/${this.code}/j/${id}`).catch(() => {}); this.on.join(id); }, msg: (m, f) => this.on.msg(id, m, f), close: () => { if (this.peers.delete(id)) this.on.leave(id); } });
    this.peers.set(id, p); setTimeout(() => !p.open && p.close(), 25000);
    await p.pc.setRemoteDescription({ type: 'offer', sdp: offer }); await p.pc.setLocalDescription(await p.pc.createAnswer()); await gathered(p.pc);
    await db('PUT', `rooms/${this.code}/j/${id}/a`, p.pc.localDescription.sdp);
  }
  send(id, m, fast) { this.peers.get(id)?.send(m, fast); }
  all(m, fast) { for (const p of this.peers.values()) if (p.open) p.send(m, fast); }
  stop() { this.stopped = true; clearInterval(this.beat); clearInterval(this.watch); removeEventListener('pagehide', this.bye); this.all({ k: 'end' }); const l = [...this.peers.values()]; this.peers.clear(); setTimeout(() => l.forEach((p) => p.close()), 200); setTimeout(() => db('DELETE', `rooms/${this.code}`).catch(() => {}), l.length ? 2500 : 0); }
}
export class Guest {
  // on: msg(m, fast), close()
  constructor(on) { this.on = on; }
  async join(code) {
    code = code.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (code.length !== 5) throw new Error('Код — пять букв и цифр');
    let room; try { room = await db('GET', `rooms/${code}/at`); if (!room) throw 0; } catch (e) { throw new Error(e === 0 ? 'Комнаты с таким кодом нет' : 'Не удалось связаться с сервером комнат, проверьте интернет'); }
    if (Date.now() - room > 5 * 60000) throw new Error('Эта комната уже закрыта');
    if (await db('GET', `rooms/${code}/v`) !== VERSION) throw new Error('У вас и у ведущего разные версии игры: обновите страницу у обоих');
    this.id = rid(8); const on = { msg: (m, f) => this.on.msg(m, f), close: () => { if (this.live) this.on.close(); } };
    this.peer = await this.direct(code, on).catch((e) => { if (e.stop) throw e; return null; });
    if (!this.peer) { this.peer = new Relay(code, this.id, 'g', on); await db('PUT', `rooms/${code}/j/${this.id}/m`, 'relay'); }
    this.live = true; this.watch = setInterval(() => { if (Date.now() - this.peer.last > 12000) this.peer.close(); else this.peer.send({ k: '_' }); }, 1500);
  }
  async direct(code, on) {
    const stop = (t) => Object.assign(new Error(t), { stop: true }); let opened, failed; const ready = new Promise((ok, no) => { opened = ok; failed = no; }); ready.catch(() => {});
    const p = new Peer({ msg: on.msg, open: () => opened(), close: () => { failed(new Error('нет связи')); on.close(); } });
    try {
      await p.pc.setLocalDescription(await p.pc.createOffer()); await gathered(p.pc); await db('PUT', `rooms/${code}/j/${this.id}/o`, p.pc.localDescription.sdp);
      let a = null; for (let i = 0; i < 18 && !a; i++) { await wait(900); a = await db('GET', `rooms/${code}/j/${this.id}/a`); }
      if (!a) throw stop('Ведущий не отвечает'); if (a === 'full') throw stop('В комнате уже три игрока');
      await p.pc.setRemoteDescription({ type: 'answer', sdp: a }); const t = setTimeout(() => p.close(), 7000); await ready; clearTimeout(t); return p;
    } catch (e) { p.close(); if (e.stop) db('DELETE', `rooms/${code}/j/${this.id}`).catch(() => {}); throw e; }
  }
  send(m, fast) { this.peer?.send(m, fast); }
  stop() { this.live = false; clearInterval(this.watch); this.peer?.close(); }
}
