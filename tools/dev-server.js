// Локальный сервер, виден и в домашней сети (для проверки на телефоне): файлы игры и база комнат в памяти (повторяет нужную часть Firebase REST).
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url)), port = 4190;
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const db = {}, live = new Map(), stamp = (v) => v && typeof v === 'object' ? v['.sv'] ? Date.now() : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, stamp(x)])) : v;
http.createServer(async (q, r) => {
  const from = q.socket.remoteAddress.replace('::ffff:', ''); if (!['127.0.0.1', '::1'].includes(from) && !q.url.startsWith('/db/')) console.log(from, q.url); // видно, дошёл ли телефон
  const path = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (path.startsWith('/db/') && path.endsWith('.json')) {
    const ks = path.slice(4, -5).split('/'), k = ks.pop(); let o = db; for (const p of ks) o = o?.[p] ?? (q.method === 'PUT' ? (o[p] = {}) : undefined); let v = null;
    if (q.headers.accept === 'text/event-stream') { r.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' }); const say = (x) => r.write(`event: put\ndata: ${JSON.stringify({ path: '/', data: x })}\n\n`); say(o?.[k] ?? null); const set = live.get(path) || new Set(); live.set(path, set.add(say)); q.on('close', () => set.delete(say)); return; }
    if (q.method === 'PUT') { let b = ''; for await (const c of q) b += c; v = o[k] = stamp(JSON.parse(b)); live.get(path)?.forEach((f) => f(v)); } else if (q.method === 'DELETE') { if (o) delete o[k]; } else v = o?.[k] ?? null;
    r.writeHead(200, { 'content-type': 'application/json' }); return r.end(JSON.stringify(v));
  }
  try { const f = join(root, normalize(path === '/' ? '/index.html' : path)), body = await readFile(f); r.writeHead(200, { 'content-type': `${TYPE[extname(f)] || 'text/plain'}; charset=utf-8`, 'cache-control': 'no-store' }); r.end(body); } catch { r.writeHead(404); r.end(); }
}).listen(port, () => console.log(`http://localhost:${port}`));
