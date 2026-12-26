// Poyraz & Lodos, Cloudflare sürümü. Dosyaları statik sunucu verir, oyun tek bir Durable Object içinde döner.
import { DurableObject } from 'cloudflare:workers';
import { connect, loop, rooms } from './game.mjs';

export class Oyun extends DurableObject {
  timer = null; open = 0;
  async fetch() {
    const [client, ws] = Object.values(new WebSocketPair());
    ws.accept(); this.open++;
    const c = connect(ws); let done = false;
    const end = code => { if (done) return; done = true; this.open--; c.close(code); try { ws.close(); } catch { } };
    ws.addEventListener('message', e => c.message(e.data));
    ws.addEventListener('close', e => end(e.code));
    ws.addEventListener('error', () => end(1006));
    // Kimse yokken zamanlayıcı durur, ücretsiz hak harcanmaz
    this.timer ??= setInterval(() => { loop(); if (!this.open && !rooms.size) { clearInterval(this.timer); this.timer = null; } }, 8);
    return new Response(null, { status: 101, webSocket: client });
  }
}

export default {
  async fetch(q, env) {
    const { pathname } = new URL(q.url);
    if (pathname === '/saglik') return new Response('ok');
    if (pathname === '/ws') {
      if (q.headers.get('upgrade') !== 'websocket') return new Response('websocket gerekli', { status: 426 });
      return env.OYUN.get(env.OYUN.idFromName('ana'), { locationHint: 'eeur' }).fetch(q);
    }
    return new Response('yok', { status: 404 });
  },
};
