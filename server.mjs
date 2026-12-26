// Poyraz & Lodos PC sunucusu: dosyaları ve bağlantıları yönetir, oyunun kendisi game.mjs içinde.
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { connect, loop } from './game.mjs';
export { Room, stats } from './game.mjs';

const PORT = +(process.env.PORT || 8377), HOST = process.env.HOST || (process.env.PORT ? '0.0.0.0' : '127.0.0.1');

// ---------- dosya sunucusu: sadece bu listedekiler dışarı açık ----------
const FILES = {
  '/': ['index.html', 'text/html; charset=utf-8'], '/client.js': ['client.js', 'text/javascript; charset=utf-8'],
  '/world.js': ['world.js', 'text/javascript; charset=utf-8'], '/sound.js': ['sound.js', 'text/javascript; charset=utf-8'],
  '/shared.js': ['shared.js', 'text/javascript; charset=utf-8'], '/style.css': ['style.css', 'text/css; charset=utf-8'],
  '/vendor/three.module.js': ['vendor/three.module.js', 'text/javascript; charset=utf-8'],
  '/vendor/three.core.js': ['vendor/three.core.js', 'text/javascript; charset=utf-8'],
};
const cache = {};
for (const [u, [f, type]] of Object.entries(FILES)) {
  try {
    const raw = readFileSync(fileURLToPath(new URL('./public/' + f, import.meta.url)));
    cache[u] = { type, raw, gz: gzipSync(raw), tag: '"' + createHash('sha1').update(raw).digest('hex').slice(0, 16) + '"' };
  } catch { console.error('Eksik dosya:', f); }
}
const server = http.createServer((q, r) => {
  const path = (q.url || '/').split('?')[0];
  if (path === '/saglik') { r.writeHead(200, { 'content-type': 'text/plain' }); return r.end('ok'); }
  if (path === '/favicon.ico') { r.writeHead(204); return r.end(); }
  const c = cache[path];
  if (!c || (q.method !== 'GET' && q.method !== 'HEAD')) { r.writeHead(404); return r.end('yok'); }
  const h = { 'content-type': c.type, etag: c.tag, 'cache-control': path.startsWith('/vendor/') ? 'public, max-age=604800' : 'no-cache', 'x-content-type-options': 'nosniff', vary: 'accept-encoding' };
  if (q.headers['if-none-match'] === c.tag) { r.writeHead(304, h); return r.end(); }
  const gz = /\bgzip\b/.test(q.headers['accept-encoding'] || '');
  if (gz) h['content-encoding'] = 'gzip';
  const body = gz ? c.gz : c.raw; h['content-length'] = body.length;
  r.writeHead(200, h); r.end(q.method === 'HEAD' ? undefined : body);
});

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 8192, perMessageDeflate: false });
wss.on('connection', ws => {
  ws._socket?.setNoDelay(true); const c = connect(ws);
  ws.on('error', () => { });
  ws.on('message', (buf, bin) => { if (!bin) c.message(buf.toString()); });
  ws.on('close', code => c.close(code));
});
setInterval(loop, 8);
process.on('uncaughtException', e => { console.error('Beklenmeyen hata', e); if (e.code === 'EADDRINUSE') process.exit(3); });
process.on('unhandledRejection', e => console.error('Beklenmeyen hata', e));
server.listen(PORT, HOST, () => console.log('hazir ' + PORT));
