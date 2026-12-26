// Poyraz & Lodos oyun sunucusu. Tek yetkili: hareket, vuruş, para ve turlar burada hesaplanır.
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { createHash, randomBytes } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import * as S from './public/shared.js';
import { think, resetBrain, botBuy } from './bots.mjs';

const { K, DT, WEAPONS } = S;
const PORT = +(process.env.PORT || 8377), HOST = process.env.HOST || (process.env.PORT ? '0.0.0.0' : '127.0.0.1');
const FAST = process.env.FAST ? 0.15 : 1; // yalnızca testler: turlar kısa sürer
const now = () => performance.now();
const T = { freeze: 7, live: 110 * FAST, end: 4.5 * FAST, over: 12 * FAST, buy: 14 };
const WIN = 7, MAX_TEAM = 5, MAX_ROOMS = 40, KEEP_MS = 45000;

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

// ---------- odalar ----------
const rooms = new Map();
const BOT_NAMES = ['Lüfer', 'Hamsi', 'Palamut', 'Kalkan', 'İstavrit', 'Barbun', 'Çipura', 'Levrek', 'Torik', 'Mezgit', 'Uskumru', 'Zargana'];
const code = () => { const a = 'ABCDEFGHJKMNPRSTUVYZ'; let c; do { c = [...randomBytes(4)].map(b => a[b % a.length]).join(''); } while (rooms.has(c)); return c; };
const r3 = v => Math.round(v * 1000) / 1000;

export class Room {
  constructor(id, opt = {}) {
    this.id = id; this.pub = !!opt.pub; this.fill = opt.fill ?? 3; this.level = opt.level ?? 1;
    this.ps = new Map(); this.next = 1; this.phase = 'warm'; this.left = 0; this.score = [0, 0]; this.loss = [0, 0]; this.round = 0;
    this.cap = 0; this.frags = []; this.time = now(); this.acc = 0; this.snapAcc = 0; this.empty = now(); this.noise = [];
    this.balance(); this.startMatch();
  }
  get humans() { return [...this.ps.values()].filter(p => !p.bot); }
  team(t) { return [...this.ps.values()].filter(p => p.team === t); }
  mk(name, team, bot) {
    let id = this.next; while (this.ps.has(id)) id++; this.next = id % 250 + 1;
    const p = { id, name, team, bot, s: S.newState(0, 0), hp: 0, ar: 0, alive: false, mo: 800, k: 0, d: 0, ack: 0, hist: [], ev: [], budget: 90, ping: 0, resp: 0, lastRt: 0 };
    if (bot) p.brain = {};
    this.ps.set(id, p); return p;
  }
  balance() {
    // Botlar boş yerleri doldurur; insan gelince yerini verir.
    const hum = [0, 1].map(t => this.team(t).filter(p => !p.bot).length);
    const want = this.fill ? Math.min(MAX_TEAM, Math.max(this.fill, hum[0], hum[1])) : 0;
    for (const t of [0, 1]) {
      let bots = this.team(t).filter(p => p.bot);
      while (bots.length + hum[t] > want && bots.length) { const b = bots.find(x => !x.alive) || bots[0]; this.ps.delete(b.id); bots = bots.filter(x => x !== b); }
      while (bots.length + hum[t] < want) {
        const used = new Set([...this.ps.values()].map(p => p.name)), n = BOT_NAMES.filter(x => !used.has(x));
        const b = this.mk(n[Math.floor(Math.random() * n.length)] || 'Bot', t, true); bots.push(b);
        if (this.phase === 'freeze' || this.phase === 'warm') this.spawn(b);
      }
    }
  }
  join(name) {
    const hum = [0, 1].map(t => this.team(t).filter(p => !p.bot).length);
    if (hum[0] + hum[1] >= MAX_TEAM * 2) return null;
    const t = hum[0] === hum[1] ? (this.score[0] <= this.score[1] ? 0 : 1) : hum[0] < hum[1] ? 0 : 1;
    // Yaşayan bir botun yerine geçilirse beklemeden oyuna girilir.
    const bots = this.team(t).filter(p => p.bot), old = this.phase === 'live' ? bots.find(b => b.alive) : null;
    const p = this.mk(name, t, false);
    if (old) { p.s = S.cloneState(old.s); p.s.jp = p.s.pf = 0; p.hp = old.hp; p.ar = old.ar; p.mo = Math.max(800, old.mo); p.alive = true; this.ps.delete(old.id); p.ev.push(['sp', r3(p.s.yaw)]); }
    this.balance();
    const both = this.team(0).length && this.team(1).length;
    if (this.phase === 'warm' && both) this.startMatch();
    else if (!p.alive && (this.phase === 'freeze' || this.phase === 'warm' || (this.phase === 'live' && T.live - this.left < 12))) this.spawn(p);
    this.roster(); return p;
  }
  leave(p) {
    if (!this.ps.delete(p.id)) return;
    this.balance(); this.roster();
    if (!this.team(0).length || !this.team(1).length) this.warm();
  }
  warm() { this.phase = 'warm'; this.left = 0; this.cap = 0; this.frags = []; for (const p of this.ps.values()) this.spawn(p); }
  spawn(p) {
    const list = S.SPAWNS[p.team], taken = [...this.ps.values()].filter(q => q !== p && q.alive && q.team === p.team);
    const at = list.find(([x, z]) => !taken.some(q => Math.hypot(q.s.x - x, q.s.z - z) < 1)) || list[p.id % list.length];
    const keep = p.alive ? p.s.w : [-1, 0, 5, -1], yaw = p.team ? Math.PI / 2 : -Math.PI / 2;
    p.s = S.newState(at[0], at[1], yaw); p.s.w = keep.slice();
    if (this.phase === 'warm') p.s.w[0] = p.s.w[0] < 0 ? 1 + Math.floor(Math.random() * 2) : p.s.w[0];
    p.s.a = [p.s.w[0] >= 0 ? WEAPONS[p.s.w[0]].mag : 0, WEAPONS[p.s.w[1]].mag, 1, 1];
    p.s.sl = p.s.w[0] >= 0 ? 0 : 1; p.s.fr = this.phase === 'freeze' ? Math.ceil(this.left * 60) : 0; // kalan donma, komut sayisiyla
    if (!p.alive) p.ar = 0;
    p.hp = 100; p.alive = true; p.hist = []; p.dead = 0;
    if (p.bot) resetBrain(p, this); else p.ev.push(['sp', r3(yaw)]);
  }
  startMatch() {
    this.score = [0, 0]; this.loss = [0, 0]; this.round = 0;
    for (const p of this.ps.values()) { p.k = p.d = 0; p.mo = 800; p.alive = false; }
    if (this.team(0).length && this.team(1).length) this.startRound(); else this.warm();
  }
  startRound() {
    this.round++; this.phase = 'freeze'; this.left = this.round === 1 ? T.freeze + 3 : T.freeze; this.cap = 0; this.frags = []; this.noise = [];
    if (FAST < 1) this.left = 1;
    for (const p of this.ps.values()) { this.spawn(p); if (p.bot) botBuy(p, this); }
    this.all(['rs', this.round]); this.roster();
  }
  endRound(win, why) {
    if (this.phase !== 'live') return;
    this.phase = 'end'; this.left = T.end;
    if (win >= 0) { this.score[win]++; this.loss[win] = 0; this.loss[1 - win]++; }
    for (const p of this.ps.values()) p.mo = Math.min(12000, p.mo + (win < 0 ? 2200 : p.team === win ? 3000 : 1800 + 400 * Math.min(4, this.loss[p.team])));
    this.all(['re', win, why]);
    if (Math.max(...this.score) >= WIN) { this.phase = 'over'; this.left = T.over; this.all(['mo', this.score[0] > this.score[1] ? 0 : 1]); }
    this.roster();
  }
  all(e) { for (const p of this.ps.values()) if (!p.bot) p.ev.push(e); }
  roster() {
    const m = JSON.stringify({ y: 'r', l: [...this.ps.values()].map(p => [p.id, p.name, p.team, p.bot ? 1 : 0, p.k, p.d, p.ping, p.ws || p.bot ? 1 : 0]) });
    for (const p of this.ps.values()) send(p, m);
  }
  canBuy(p) { return p.alive && (this.phase === 'warm' || this.phase === 'freeze' || (this.phase === 'live' && T.live - this.left < T.buy && Math.abs(p.s.x) > 23)); }
  buy(p, id) {
    if (!this.canBuy(p)) return false;
    const free = this.phase === 'warm';
    if (id === 'z') { if (p.ar >= 100 || (!free && p.mo < S.ARMOR_PRICE)) return false; if (!free) p.mo -= S.ARMOR_PRICE; p.ar = 100; return true; }
    const w = WEAPONS[id]; if (!Number.isInteger(id) || !w || !w.price || p.s.w[w.slot] === id || (!free && p.mo < w.price)) return false;
    if (!free) p.mo -= w.price;
    p.s.w[w.slot] = id; p.s.a[w.slot] = w.mag;
    if (w.slot === 0) { p.s.sl = 0; p.s.rl = 0; p.s.cd = .3; p.s.n = 0; }
    return true;
  }
  // ---- komut işleme ----
  cmd(p, i, rt) {
    if (!p.alive) return;
    const w = S.step(p.s, i);
    if (w) this.fire(p, w, i.q, rt);
  }
  fire(p, w, seq, rt) {
    const s = p.s, o = [s.x, s.y + S.eyeH(s.cr), s.z];
    this.noise.push({ x: s.x, z: s.z, t: this.time, team: p.team, r: w.melee ? 4 : 45 });
    if (w.frag) {
      const d = S.lookDir(s.yaw, s.pitch + .12);
      this.frags.push({ id: this.fid = (this.fid || 0) % 9999 + 1, x: o[0], y: o[1], z: o[2], vx: d[0] * 15 + s.vx * .4, vy: d[1] * 15 + 1.5, vz: d[2] * 15 + s.vz * .4, t: 1.7, by: p });
      return this.others(p, ['th', p.id]);
    }
    const ends = [], tot = new Map();
    for (const d of S.shotDirs(s, w, seq, p.id)) {
      const wall = S.rayWorld(o, d, w.melee || 150); let best = null, who = null;
      for (const q of this.ps.values()) {
        if (!q.alive || q.team === p.team) continue;
        const h = S.rayPlayer(o, d, this.rewind(q, rt, p));
        if (h && h.t < wall.t && (!best || h.t < best.t)) { best = h; who = q; }
      }
      const t = best ? best.t : wall.t;
      ends.push(r3(o[0] + d[0] * t), r3(o[1] + d[1] * t), r3(o[2] + d[2] * t), best ? 1 : wall.n ? 0 : 2);
      if (best) {
        let dm = w.dmg * (best.part === 'head' ? (w.melee ? 1.2 : 3.4) : best.part === 'leg' ? .75 : 1);
        if (best.t > w.fall) dm *= Math.max(.25, 1 - (best.t - w.fall) / (w.fall * 2.2));
        const a = tot.get(who) || { dm: 0, head: 0 }; a.dm += dm; if (best.part === 'head') a.head = 1; tot.set(who, a);
      }
    }
    this.others(p, ['s', p.id, w.id, ends]);
    for (const [q, a] of tot) this.hurt(q, a.dm, p, w, a.head);
  }
  others(p, e) { for (const q of this.ps.values()) if (!q.bot && q !== p) q.ev.push(e); }
  rewind(q, rt, by) {
    if (by.bot || !rt || q.hist.length < 2) return q.s;
    const h = q.hist, t = Math.max(this.time - 400, Math.min(rt, this.time));
    for (let i = h.length - 1; i > 0; i--) {
      const a = h[i - 1], b = h[i];
      if (a.t <= t) { const f = Math.min(1, (t - a.t) / (b.t - a.t || 1)); return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: a.z + (b.z - a.z) * f, cr: a.cr + (b.cr - a.cr) * f }; }
    }
    return h[0];
  }
  hurt(q, dm, by, w, head) {
    if (!q.alive || this.phase === 'freeze' || this.phase === 'over') return;
    if (by.bot) dm *= [.55, .75, 1][this.level];
    if (q.ar > 0) { const pass = head ? Math.min(1, w.ap + .12) : w.ap; q.ar = Math.max(0, q.ar - dm * (1 - pass) * .9); dm *= pass; }
    dm = Math.max(1, Math.round(dm)); q.hp -= dm;
    if (q.brain) { q.brain.hurtBy = by; q.brain.hurtT = this.time; }
    if (by !== q) by.ev.push(['h', q.id, dm, head ? 1 : 0, q.hp <= 0 ? 1 : 0]);
    q.ev.push(['d', r3(by.s.x), r3(by.s.z), dm]);
    if (q.hp <= 0) {
      q.hp = 0; q.alive = false; q.ar = 0; q.d++; q.dead = this.time;
      if (by !== q) { by.k++; by.mo = Math.min(12000, by.mo + (w.melee ? 900 : 300)); }
      this.all(['k', by.id, q.id, w.id, head ? 1 : 0]); this.roster();
    }
  }
  tickFrags() {
    for (const f of this.frags) {
      f.t -= DT; f.vy -= 15 * DT;
      for (const a of ['x', 'z', 'y']) {
        f[a] += f['v' + a] * DT;
        const b = S.BOXES.find(b => f.x > b.x0 - .1 && f.x < b.x1 + .1 && f.z > b.z0 - .1 && f.z < b.z1 + .1 && f.y > b.y0 - .1 && f.y < b.y1 + .1);
        if (b || (a === 'y' && f.y < .1)) { f[a] -= f['v' + a] * DT; f['v' + a] *= -.42; if (a === 'y') { f.vx *= .75; f.vz *= .75; if (f.y < .1) f.y = .1; } }
      }
      if (f.t <= 0) {
        this.all(['x', r3(f.x), r3(f.y), r3(f.z)]); const w = WEAPONS[6];
        for (const q of this.ps.values()) {
          if (!q.alive || (q.team === f.by.team && q !== f.by)) continue;
          const c = [q.s.x - f.x, q.s.y + .9 - f.y, q.s.z - f.z], l = Math.hypot(...c) || .01; if (l > 6.5) continue;
          if (S.rayWorld([f.x, f.y + .1, f.z], c.map(v => v / l), l).t < l - .15) continue;
          this.hurt(q, w.dmg * (1 - (l / 6.5) ** 1.5), f.by, w, 0);
        }
      }
    }
    this.frags = this.frags.filter(f => f.t > 0);
  }
  tick() {
    for (const p of this.ps.values()) {
      p.budget = Math.min(90, p.budget + 1.03);
      if (p.bot && p.alive) { const i = think(p, this); if (i && p.alive) this.cmd(p, i, 0); }
      if (p.alive) { p.hist.push({ t: this.time, x: p.s.x, y: p.s.y, z: p.s.z, cr: p.s.cr }); if (p.hist.length > 42) p.hist.shift(); }
      else if (this.phase === 'warm' && this.time - p.dead > 2000) this.spawn(p);
    }
    this.tickFrags();
    if (this.noise.length && this.time - this.noise[0].t > 1500) this.noise.shift();
    if (this.phase === 'warm') return;
    this.left -= DT;
    if (this.phase === 'live') {
      const alive = [0, 1].map(t => this.team(t).filter(p => p.alive));
      const z = alive.map(l => l.filter(p => S.inZone(p.s)).length);
      this.con = z[0] && z[1] ? 1 : 0;
      if (z[0] && !z[1]) this.cap += DT * 100 / 20 * (this.cap < 0 ? 3 : 1); else if (z[1] && !z[0]) this.cap -= DT * 100 / 20 * (this.cap > 0 ? 3 : 1);
      if (!alive[0].length && !alive[1].length) this.endRound(-1, 'berabere');
      else if (!alive[1].length) this.endRound(0, 'temiz'); else if (!alive[0].length) this.endRound(1, 'temiz');
      else if (this.cap >= 100) this.endRound(0, 'fener'); else if (this.cap <= -100) this.endRound(1, 'fener');
      else if (this.left <= 0) this.endRound(Math.abs(this.cap) < 1 ? -1 : this.cap > 0 ? 0 : 1, 'sure');
    } else if (this.left <= 0) {
      if (this.phase === 'freeze') { this.phase = 'live'; this.left = T.live; for (const p of this.ps.values()) p.s.fr = p.bot ? 0 : Math.min(p.s.fr, 30); this.all(['go']); }
      else if (this.phase === 'end') this.startRound(); else if (this.phase === 'over') this.startMatch();
    }
  }
  snapshot() {
    const pl = [];
    for (const p of this.ps.values()) { const s = p.s; pl.push([p.id, r3(s.x), r3(s.y), r3(s.z), r3(s.yaw), r3(s.pitch), r3(s.cr), r3(s.vx), r3(s.vz), (p.alive ? 1 : 0) | (s.g ? 2 : 0) | (s.rl > 0 ? 4 : 0), S.curWeapon(s).id, p.hp]); }
    const fr = this.frags.map(f => [f.id, r3(f.x), r3(f.y), r3(f.z)]);
    const base = S.encodeWorld({ t: this.time, ph: this.phase, l: this.left, sc: this.score, c: this.cap, q: this.con, p: pl, f: fr });
    for (const p of this.ps.values()) {
      if (p.bot) continue;
      const ws = p.ws;
      if (!ws || ws.readyState !== 1) { if (p.ev.length > 60) p.ev.splice(0, p.ev.length - 60); continue; }
      if (ws.bufferedAmount > 60000) continue; // yavaş bağlantı: biriktirme, tazesini sonra yolla
      const ev = p.ev; p.ev = [];
      ws.send(S.encodeSnap(base, p.ack, { s: p.s, hp: p.hp, ar: Math.ceil(p.ar), mo: p.mo, b: this.canBuy(p) }, ev));
    }
  }
}
const send = (p, m) => { if (p.ws && p.ws.readyState === 1) p.ws.send(typeof m === 'string' ? m : JSON.stringify(m)); };

// ---------- bağlantılar ----------
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 8192, perMessageDeflate: false });
const num = v => typeof v === 'number' && Number.isFinite(v);
const clean = v => String(v ?? '').replace(/[\p{C}<>]/gu, '').trim().slice(0, 14) || 'Misafir';
wss.on('connection', ws => {
  if (wss.clients.size > 150) return ws.close(1013, 'dolu');
  ws._socket?.setNoDelay(true); ws.ok = true; ws.n = 0; ws.nT = now();
  let room = null, p = null;
  ws.on('pong', () => { ws.ok = true; });
  ws.on('error', () => { });
  ws.on('message', (buf, bin) => {
    try {
      const t = now(); if (t - ws.nT > 1000) { ws.n = 0; ws.nT = t; } if (++ws.n > 200) return;
      if (bin) return; const m = JSON.parse(buf.toString()); if (!m || typeof m !== 'object') return;
      ws.ok = true;
      if (m.y === 'p') { if (p && num(m.g)) p.ping = Math.max(0, Math.min(999, Math.round(m.g))); return ws.send(JSON.stringify({ y: 'p', c: num(m.c) ? m.c : 0, t: r3(now()) })); }
      if (m.y === 'j' && !p) {
        const id = String(m.room || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
        // kopan oyuncu aynı yerine döner
        if (m.tok && id && rooms.has(id)) { const old = [...rooms.get(id).ps.values()].find(q => q.tok && q.tok === m.tok); if (old) { room = rooms.get(id); p = old; const prev = p.ws; p.ws = ws; if (prev && prev !== ws) prev.close(4001, 'baska sekme'); p.gone = 0; p.ack = 0; p.budget = 90; p.ev.push(['sp', r3(p.s.yaw)]); } }
        if (!p) {
          if (m.make) {
            if (rooms.size >= MAX_ROOMS) return ws.send(JSON.stringify({ y: 'x', m: 'Sunucuda yer kalmadı, biraz sonra dene.' }));
            const c = code(); room = new Room(c, { fill: [0, 1, 2, 3, 4, 5].includes(m.fill) ? m.fill : 3, level: [0, 1, 2].includes(m.level) ? m.level : 1 }); rooms.set(c, room);
          } else if (id) {
            room = rooms.get(id);
            if (!room) return ws.send(JSON.stringify({ y: 'x', m: `${id} kodlu oda yok. Kodu kontrol et ya da yeni oda kur.` }));
          } else {
            room = [...rooms.values()].filter(r => r.pub && r.humans.length < 10).sort((a, b) => b.humans.length - a.humans.length)[0];
            if (!room) { const c = code(); room = new Room(c, { pub: 1 }); rooms.set(c, room); }
          }
          p = room.join(clean(m.name));
          if (!p) { room = null; return ws.send(JSON.stringify({ y: 'x', m: 'Oda dolu (10 kişi).' })); }
          p.ws = ws; p.tok = randomBytes(12).toString('hex');
        }
        ws.send(JSON.stringify({ y: 'w', id: p.id, team: p.team, room: room.id, tok: p.tok, t: r3(now()) }));
        return room.roster();
      }
      if (!p || p.ws !== ws) return;
      if (m.y === 'i' && Array.isArray(m.i)) {
        const rt = num(m.rt) ? m.rt : 0;
        for (const c of m.i.slice(0, 40)) {
          if (!Array.isArray(c) || !c.every(num)) continue;
          const [q, k, yaw, pitch, sl] = c; if (!Number.isInteger(q) || q <= p.ack || q > 1e9) continue;
          p.ack = q; if (p.budget < 1) continue; p.budget--;
          room.cmd(p, { q, k: k & 1023, yaw: yaw % (Math.PI * 2), pitch: Math.max(-1.55, Math.min(1.55, pitch)), s: [0, 1, 2, 3].includes(sl) ? sl : p.s.sl }, rt);
        }
      } else if (m.y === 'b') room.buy(p, m.i);
      else if (m.y === 'c') {
        const txt = String(m.t ?? '').replace(/\p{C}/gu, '').trim().slice(0, 90);
        if (txt && t - (p.chatT || 0) > 700) { p.chatT = t; room.all(['c', p.id, txt]); }
      } else if (m.y === 't' && (room.phase === 'freeze' || room.phase === 'warm' || !p.alive)) {
        const to = 1 - p.team; if (room.team(to).filter(q => !q.bot).length < MAX_TEAM) {
          p.team = to; p.alive = false; room.balance(); if (room.phase !== 'live' && room.phase !== 'end') room.spawn(p);
          if (!room.team(0).length || !room.team(1).length) room.warm();
          ws.send(JSON.stringify({ y: 'w', id: p.id, team: p.team, room: room.id, tok: p.tok, t: r3(now()) })); room.roster();
        }
      }
    } catch (e) { if (process.env.DEBUG) console.error(e); }
  });
  ws.on('close', c => { if (p && p.ws === ws) { p.ws = null; if (c === 4000) room.leave(p); else { p.gone = now(); room.roster(); } } });
});
setInterval(() => { for (const ws of wss.clients) { if (!ws.ok) { ws.terminate(); continue; } ws.ok = false; try { ws.ping(); } catch { } } }, 15000).unref();
let rosterN = 0;
setInterval(() => {
  const t = now(); rosterN++;
  for (const [id, r] of rooms) {
    for (const p of r.humans) if (p.gone && t - p.gone > KEEP_MS) r.leave(p);
    if (r.humans.length) r.empty = t; else if (t - r.empty > 60000) { rooms.delete(id); continue; }
    if (rosterN % 3 === 0) r.roster();
  }
}, 1000).unref();

// sabit 60 Hz oyun, 30 Hz yayın
let last = now();
export const stats = { slow: 0, max: 0 };
function loop() {
  const t = now(), dt = Math.min(250, t - last); last = t;
  for (const [id, r] of rooms) {
    try {
      if (!r.humans.length) { r.time = t; continue; }
      r.acc += dt; r.snapAcc += dt;
      while (r.acc >= 1000 * DT) { r.acc -= 1000 * DT; r.time = t - r.acc; r.tick(); }
      if (r.snapAcc >= 33) { r.snapAcc = Math.min(r.snapAcc - 33.33, 33); r.snapshot(); }
    } catch (e) { console.error('Oda hatası', id, e); r.err = (r.err || 0) + 1; if (r.err > 20) { for (const p of r.humans) p.ws?.close(1011, 'oda'); rooms.delete(id); } }
  }
  const c = now() - t; if (c > stats.max) stats.max = c; if (c > 16) stats.slow++;
}
setInterval(loop, 8);
process.on('uncaughtException', e => { console.error('Beklenmeyen hata', e); if (e.code === 'EADDRINUSE') process.exit(3); });
process.on('unhandledRejection', e => console.error('Beklenmeyen hata', e));
server.listen(PORT, HOST, () => console.log('hazir ' + PORT));
