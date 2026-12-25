import test from 'node:test';
import assert from 'node:assert/strict';
// Запасной путь: ничего не теряется и не повторяется, даже если отправки обгоняют друг друга и пропадают.
test('связь через базу: важные сообщения доходят по порядку', async () => {
  const subs = {}; globalThis.location = { port: '4190', hostname: 'localhost', origin: 'http://x' };
  globalThis.EventSource = class { constructor(u) { this.u = u; } addEventListener(_, f) { subs[this.u] = f; } close() { delete subs[this.u]; } };
  globalThis.fetch = (u, o) => new Promise((ok, no) => setTimeout(() => { if (Math.random() < .2) return no(new Error('сеть')); subs[u.split('?')[0]]?.({ data: JSON.stringify({ path: '/', data: JSON.parse(o.body) }) }); ok({ ok: true }); }, 50 + Math.random() * 300));
  const { Relay } = await import('../js/net.js'), got = [], fast = []; let closed = 0;
  const h = new Relay('AAAAA', 'BBBBBBBB', 'h', { msg() {}, close() {} }), g = new Relay('AAAAA', 'BBBBBBBB', 'g', { msg: (m, f) => (f ? fast : got).push(m.i), close() { closed++; } });
  for (let i = 1; i <= 40; i++) { h.send({ i }); h.send({ i, fx: [] }, true); await new Promise((r) => setTimeout(r, 50)); }
  for (let i = 0; i < 100 && got.length < 40; i++) await new Promise((r) => setTimeout(r, 100));
  assert.deepEqual(got, Array.from({ length: 40 }, (_, i) => i + 1)); assert.ok(fast.length > 5); assert.deepEqual(fast, [...fast].sort((a, b) => a - b)); h.close(true); g.close(true); assert.equal(closed, 1);
});
