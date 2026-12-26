// Poyraz & Lodos: sunucu ve tarayıcının ORTAK kuralları (harita, hareket, silah).
export const DT = 1 / 60;
export const K = { F: 1, B: 2, L: 4, R: 8, JUMP: 16, CROUCH: 32, WALK: 64, FIRE: 128, AIM: 256, RELOAD: 512 };
export const HALF = 0.36, STEP = 0.56, GRAV = 16.5, JUMP_V = 6.1;
export const ARENA = { x: 32, z: 22 };
export const ZONE_R = 5.2;
export const height = cr => 1.8 - 0.52 * cr;
export const eyeH = cr => 1.62 - 0.52 * cr;

// aim: nişan alınca yakınlaşma, ap: zırha karşı geçen oran, fall: hasar düşme mesafesi
export const WEAPONS = [
  { id: 0, name: 'Martı', kind: 'Tabanca', slot: 1, price: 0, dmg: 27, rpm: 380, mag: 12, reload: 1.35, auto: 0, spread: .0045, move: .022, heat: .011, kick: .017, side: .004, speed: 1, ap: .6, fall: 28, pellets: 1, aim: 0 },
  { id: 1, name: 'Çakıl', kind: 'Hafif makineli', slot: 0, price: 1200, dmg: 20, rpm: 820, mag: 32, reload: 1.9, auto: 1, spread: .010, move: .014, heat: .0042, kick: .0082, side: .0042, speed: .98, ap: .62, fall: 22, pellets: 1, aim: 0 },
  { id: 2, name: 'Kasırga', kind: 'Tüfek', slot: 0, price: 2700, dmg: 32, rpm: 600, mag: 28, reload: 2.2, auto: 1, spread: .0032, move: .042, heat: .0046, kick: .0125, side: .0052, speed: .92, ap: .82, fall: 70, pellets: 1, aim: 1.35 },
  { id: 3, name: 'Gülle', kind: 'Pompalı', slot: 0, price: 1600, dmg: 13, rpm: 72, mag: 6, reload: 2.4, auto: 0, spread: .046, move: .012, heat: 0, kick: .045, side: .008, speed: .95, ap: .7, fall: 9, pellets: 9, aim: 0 },
  { id: 4, name: 'Ufuk', kind: 'Dürbünlü', slot: 0, price: 4300, dmg: 108, rpm: 44, mag: 5, reload: 2.9, auto: 0, spread: .055, move: .09, heat: 0, kick: .05, side: .006, speed: .84, ap: 1, fall: 200, pellets: 1, aim: 4 },
  { id: 5, name: 'Çapa', kind: 'Yakın dövüş', slot: 2, price: 0, dmg: 48, rpm: 105, mag: 1, reload: 0, auto: 1, spread: 0, move: 0, heat: 0, kick: .008, side: .012, speed: 1.08, ap: .85, fall: 200, pellets: 1, aim: 0, melee: 2.3 },
  { id: 6, name: 'Karpuz', kind: 'El bombası', slot: 3, price: 300, dmg: 98, rpm: 60, mag: 1, reload: 0, auto: 0, spread: 0, move: 0, heat: 0, kick: 0, side: 0, speed: 1, ap: .7, fall: 200, pellets: 0, aim: 0, frag: 1 },
];
export const ARMOR_PRICE = 700;

// ---------- harita: hepsi kutu, 180 derece simetrik (iki takım için eşit) ----------
export const BOXES = [];
const add = (x, z, w, d, h, m, y = 0) => BOXES.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y0: y, y1: y + h, m });
// team: takım rengine boyanan malzeme aynalanınca diğer takıma döner
const FLIP = { teal: 'coral', coral: 'teal' };
const duo = (x, z, w, d, h, m, y = 0) => { add(x, z, w, d, h, m, y); add(-x, -z, w, d, h, FLIP[m] || m, y); };
duo(0, -ARENA.z - .5, ARENA.x * 2 + 2, 1, 5, 'wall');
duo(-ARENA.x - .5, 0, 1, ARENA.z * 2, 5, 'wall');
// doğma alanı duvarı (3 kapı)
duo(-23, -19.5, .8, 5, 4.2, 'wall'); duo(-23, -7.75, .8, 10.5, 4.2, 'wall');
duo(-23, 7.25, .8, 9.5, 4.2, 'wall'); duo(-23, 19, .8, 6, 4.2, 'wall');
duo(-23, -15, .8, 4, 1.2, 'trim', 3); duo(-23, 14, .8, 4, 1.2, 'trim', 3);
// orta ile yan koridorlar arası
duo(-12, -9, 12, .8, 4.2, 'wall'); duo(8, -9, 12, .8, 3, 'wall');
// orta: fener platformu
add(0, 0, 11, 11, .5, 'stone'); add(0, 0, 8, 8, .5, 'stone', .5);
add(0, 0, 1.5, 1.5, 5.5, 'beacon', 1);
duo(-2.9, 2.4, .5, 2.2, 1.05, 'sand', 1); duo(2.4, 2.9, 2.2, .5, 1.05, 'sand', 1);
// orta siperler
duo(-17.6, 0, 2.4, 5.6, 2.6, 'teal'); duo(-11.5, -5.6, 2.1, 2.1, 1.05, 'wood'); duo(-11.5, -5.6, 1.5, 1.5, 1.05, 'wood', 1.05);
duo(-10.2, 4.2, 5.8, 2.4, 2.6, 'steel'); duo(-13.9, 4.2, 1.4, 1.4, 1.05, 'wood');
duo(-3.5, -8, 1.4, 1.4, 1.05, 'wood');
// kuzey koridoru (aynası güney)
duo(-16.5, -18.4, 2.4, 6, 2.6, 'teal'); duo(-13.6, -11.2, 2, 2, 1.05, 'wood');
duo(-7.2, -12.6, 5.8, 2.4, 2.6, 'steel'); duo(-10.6, -17, 1.2, 3, 1.05, 'sand');
duo(1.6, -11.4, 1.6, 1.6, 1.05, 'wood'); duo(10.5, -13.2, 2.4, 5.8, 2.6, 'coral');
duo(16.5, -18.5, 2, 2, 1.05, 'wood'); duo(17.4, -12, 1.2, 3.2, 1.05, 'sand');
// yüksek iskele + merdiven
duo(-3, -20.4, 9, 3.2, 2.5, 'plank');
for (let i = 0; i < 4; i++) duo(2 + i, -20.4, 1, 3.2, 2 - i * .5, 'plank');
duo(-3, -18.95, 6, .3, .95, 'trim', 2.5);
// doğma alanı siperleri
duo(-27, -9, 2, 2, 1.05, 'wood'); duo(-27.5, 9.5, 2.4, 5.8, 2.6, 'teal');

export const SPAWNS = [[], []];
for (let i = 0; i < 6; i++) { const z = [-1, 1, -3, 3, -5, 5][i]; SPAWNS[0].push([-29.5, z]); SPAWNS[1].push([29.5, -z]); }

const hit3 = (b, x, y, z, h) => x + HALF > b.x0 + 1e-6 && x - HALF < b.x1 - 1e-6 && z + HALF > b.z0 + 1e-6 && z - HALF < b.z1 - 1e-6 && y + h > b.y0 + 1e-4 && y < b.y1 - 1e-4;
export function blocked(x, y, z, h) { for (const b of BOXES) if (hit3(b, x, y, z, h)) return b; return null; }

// ---------- oyuncu durumu ----------
export function newState(x, z, yaw = 0) {
  return { x, y: 0, z, vx: 0, vy: 0, vz: 0, g: 1, cr: 0, jp: 0, fr: 0, sl: 1, w: [-1, 0, 5, -1], a: [0, 12, 1, 1], cd: 0, rl: 0, ht: 0, n: 0, pf: 0, am: 0, yaw, pitch: 0 };
}
export const cloneState = s => ({ ...s, w: s.w.slice(), a: s.a.slice() });
export const curWeapon = s => WEAPONS[s.w[s.sl]] || WEAPONS[5];

function moveAxis(s, ax, d, h) {
  if (!d) return;
  s[ax] += d;
  for (let guard = 0; guard < 6; guard++) {
    const b = blocked(s.x, s.y, s.z, h); if (!b) return;
    const rise = b.y1 - s.y;
    if (s.g && rise <= STEP && !blocked(s.x, b.y1, s.z, h)) { s.y = b.y1; return; }
    s[ax] = d > 0 ? b[ax + '0'] - HALF : b[ax + '1'] + HALF;
    s['v' + ax] = 0;
  }
}
function floorUnder(s, reach) {
  let f = s.y - reach <= 0 ? 0 : -1;
  for (const b of BOXES)
    if (b.y1 <= s.y + 1e-3 && b.y1 >= s.y - reach && b.y1 > f && s.x + HALF > b.x0 + 1e-6 && s.x - HALF < b.x1 - 1e-6 && s.z + HALF > b.z0 + 1e-6 && s.z - HALF < b.z1 - 1e-6) f = b.y1;
  return f;
}

// Bir komutu (1/60 sn) uygular. Ateş edildiyse silahı döndürür, yoksa null.
// i: {k, yaw, pitch, s(yuva), wx, wz(botlar için dünya yönü)}
export function step(s, i) {
  const k = i.k, fz = s.fr > 0; if (fz) s.fr--; s.yaw = i.yaw; s.pitch = i.pitch;
  // eğilme
  if (k & K.CROUCH) s.cr = Math.min(1, s.cr + DT * 7);
  else if (s.cr > 0) { const n = Math.max(0, s.cr - DT * 7); if (!blocked(s.x, s.y, s.z, height(n))) s.cr = n; }
  const h = height(s.cr);
  // istenen yön
  let wx = 0, wz = 0;
  if (!fz) {
    if (i.wx !== undefined) { wx = i.wx; wz = i.wz; }
    else {
      const f = (k & K.F ? 1 : 0) - (k & K.B ? 1 : 0), r = (k & K.R ? 1 : 0) - (k & K.L ? 1 : 0), sn = Math.sin(i.yaw), cs = Math.cos(i.yaw);
      wx = -sn * f + cs * r; wz = -cs * f - sn * r;
    }
    const l = Math.hypot(wx, wz); if (l > 1e-4) { wx /= l; wz /= l; } else wx = wz = 0;
  }
  const w = curWeapon(s);
  s.am = (k & K.AIM) && w.aim && !s.rl ? 1 : 0;
  let max = 5.6 * w.speed * (k & K.WALK ? .52 : 1) * (1 - .55 * s.cr) * (s.am ? .6 : 1);
  if (s.g) {
    const sp = Math.hypot(s.vx, s.vz);
    if (sp > 0) { const n = Math.max(0, sp - Math.max(sp, 1.8) * 9 * DT) / sp; s.vx *= n; s.vz *= n; }
  } else max = Math.min(max, 1.1);
  if (wx || wz) {
    const addv = max - (s.vx * wx + s.vz * wz);
    if (addv > 0) { const a = Math.min(addv, (s.g ? 13 * max : 40) * DT); s.vx += wx * a; s.vz += wz * a; }
  }
  // zıplama
  if ((k & K.JUMP) && s.g && !s.jp && !fz) { s.vy = JUMP_V; s.g = 0; }
  s.jp = k & K.JUMP ? 1 : 0;
  const was = s.g;
  moveAxis(s, 'x', s.vx * DT, h); moveAxis(s, 'z', s.vz * DT, h);
  if (was) {
    const f = floorUnder(s, STEP);
    if (f >= 0) { s.y = f; s.vy = 0; } else s.g = 0;
  }
  if (!s.g) {
    s.vy = Math.max(-25, s.vy - GRAV * DT);
    const dy = s.vy * DT;
    if (dy <= 0) {
      const f = floorUnder(s, -dy);
      if (f >= 0) { s.y = f; s.vy = 0; s.g = 1; } else s.y += dy;
    } else {
      const b = blocked(s.x, s.y + dy, s.z, h);
      if (b) { s.y = Math.max(s.y, b.y0 - h); s.vy = 0; } else s.y += dy;
    }
  }
  s.x = Math.max(-ARENA.x + HALF, Math.min(ARENA.x - HALF, s.x));
  s.z = Math.max(-ARENA.z + HALF, Math.min(ARENA.z - HALF, s.z));
  return stepWeapon(s, i, k, fz);
}

function stepWeapon(s, i, k, fz) {
  s.cd = Math.max(-DT, s.cd - DT);
  s.ht = Math.max(0, s.ht - DT * (s.cd > 0 ? 1.5 : 7));
  if (s.cd <= -DT / 2 && !(k & K.FIRE)) s.n = 0;
  if (i.s !== s.sl && s.w[i.s] >= 0) { s.sl = i.s; s.cd = .38; s.rl = 0; s.n = 0; s.ht = 0; s.pf = 1; }
  const w = curWeapon(s), fire = k & K.FIRE, prev = s.pf;
  s.pf = fire ? 1 : 0;
  if (s.rl > 0) { s.rl -= DT; if (s.rl <= 0) { s.rl = 0; s.a[s.sl] = w.mag; } return null; }
  if (w.reload && s.a[s.sl] < w.mag && ((k & K.RELOAD) || (s.a[s.sl] <= 0 && s.cd <= 0))) { s.rl = w.reload; s.n = 0; return null; }
  if (!fire || fz || s.cd > 0 || (!w.auto && prev) || s.a[s.sl] <= 0) {
    // tıklama bekleme süresine denk geldiyse yutulmasın
    if (fire && !prev && s.cd > 0 && s.cd < .13) s.pf = 0;
    return null;
  }
  s.cd += 60 / w.rpm; s.n++;
  if (w.reload) s.a[s.sl]--;
  if (w.frag) { s.w[3] = -1; s.sl = s.w[0] >= 0 ? 0 : 1; s.cd = .5; }
  return w;
}
export function spreadOf(s, w) {
  const mv = Math.min(1, Math.hypot(s.vx, s.vz) / 5.6);
  let base = w.spread;
  if (s.am && w.aim) base *= w.aim > 2 ? .01 : .55;
  return (base + w.move * Math.max(0, mv - .3) * 1.4 + w.heat * Math.min(s.ht, 7) + (s.g ? 0 : .07)) * (1 - .25 * s.cr);
}
const rnd = n => { let t = (n * 0x6D2B79F5) | 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// Aynı komut numarası -> iki tarafta da aynı saçılma
export function shotDirs(s, w, seq, pid) {
  const sp = spreadOf(s, w), out = [];
  for (let p = 0; p < w.pellets; p++) {
    const q = seq * 31 + pid * 977 + p * 131, a = rnd(q) * 6.2832, r = Math.sqrt(rnd(q + 7)) * sp;
    const y = s.yaw + Math.cos(a) * r, t = s.pitch + Math.sin(a) * r;
    out.push([-Math.sin(y) * Math.cos(t), Math.sin(t), -Math.cos(y) * Math.cos(t)]);
  }
  s.ht = Math.min(9, s.ht + 1);
  return out;
}
// Geri tepme: n. mermide bakışa eklenecek [dikey, yatay]
export const recoil = (w, n) => [w.kick * (n < 3 ? .75 : n < 11 ? 1.1 : .45), w.side * (n < 4 ? .3 : 1) * Math.sin(n * .72 + 1.1) * 1.5];

// ---------- ışın testleri ----------
function rayBox(o, d, x0, y0, z0, x1, y1, z1) {
  let a = 0, b = 1e9, ax = -1;
  const lo = [x0, y0, z0], hi = [x1, y1, z1];
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < 1e-9) { if (o[i] < lo[i] || o[i] > hi[i]) return null; continue; }
    let t0 = (lo[i] - o[i]) / d[i], t1 = (hi[i] - o[i]) / d[i]; if (t0 > t1) { const t = t0; t0 = t1; t1 = t; }
    if (t0 > a) { a = t0; ax = i; } if (t1 < b) b = t1;
    if (a > b) return null;
  }
  return { t: a, ax };
}
export function rayWorld(o, d, max = 200) {
  let t = max, n = null, m = null;
  if (d[1] < 0) { const q = -o[1] / d[1]; if (q < t) { t = q; n = [0, 1, 0]; m = 'floor'; } }
  for (const b of BOXES) {
    const r = rayBox(o, d, b.x0, b.y0, b.z0, b.x1, b.y1, b.z1);
    if (r && r.t < t) { t = r.t; m = b.m; n = [0, 0, 0]; if (r.ax >= 0) n[r.ax] = d[r.ax] > 0 ? -1 : 1; }
  }
  return { t, n, m };
}
export function rayPlayer(o, d, p) {
  const h = height(p.cr), cy = p.y + h - .17, ox = o[0] - p.x, oy = o[1] - cy, oz = o[2] - p.z;
  const b = ox * d[0] + oy * d[1] + oz * d[2], disc = b * b - (ox * ox + oy * oy + oz * oz - .21 * .21);
  let best = null;
  if (disc > 0) { const t = -b - Math.sqrt(disc); if (t > 0) best = { t, part: 'head' }; }
  const r = rayBox(o, d, p.x - .3, p.y, p.z - .3, p.x + .3, p.y + h - .34, p.z + .3);
  if (r && (!best || r.t < best.t)) best = { t: r.t, part: o[1] + d[1] * r.t < p.y + h * .42 ? 'leg' : 'body' };
  return best;
}
export const lookDir = (yaw, pitch) => [-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
export const inZone = p => Math.hypot(p.x, p.z) < ZONE_R && p.y > .3;

// ---------- ağ paketi: oyun durumu ikili biçimde (metne göre çok daha küçük) ----------
const PH = ['warm', 'freeze', 'live', 'end', 'over'], enc = new TextEncoder(), dec = new TextDecoder();
const i16 = v => Math.max(-32768, Math.min(32767, Math.round(v))), wrapA = a => a - Math.round(a / 6.283185307179586) * 6.283185307179586;
// Herkese ortak bölüm: bir kez yazılır
export function encodeWorld(m) {
  const u = new Uint8Array(24 + m.p.length * 17 + m.f.length * 8), v = new DataView(u.buffer); let o = 0;
  u[o++] = 1; v.setFloat64(o, m.t); o += 8; u[o++] = PH.indexOf(m.ph) | (m.q ? 8 : 0); v.setFloat32(o, m.l); o += 4; u[o++] = m.sc[0]; u[o++] = m.sc[1]; v.setFloat32(o, m.c); o += 4; u[o++] = m.p.length; u[o++] = m.f.length;
  for (const p of m.p) { u[o++] = p[0]; for (const k of [1, 2, 3]) { v.setInt16(o, i16(p[k] * 1000)); o += 2; } v.setInt16(o, i16(wrapA(p[4]) * 10000)); v.setInt16(o + 2, i16(p[5] * 10000)); o += 4; u[o++] = Math.round(p[6] * 255); for (const k of [7, 8]) v.setInt8(o++, Math.max(-127, Math.min(127, Math.round(p[k] * 20)))); u[o++] = p[9]; u[o++] = p[10]; u[o++] = Math.max(0, p[11]); }
  for (const f of m.f) { v.setUint16(o, f[0]); for (const k of [1, 2, 3]) v.setInt16(o + k * 2, i16(f[k] * 1000)); o += 8; }
  return u.subarray(0, o);
}
const F64 = ['x', 'y', 'z', 'cd', 'rl'], F32 = ['vx', 'vy', 'vz', 'cr', 'ht', 'yaw', 'pitch'], OWN = 4 + 40 + 28 + 1 + 2 + 1 + 1 + 4 + 4 + 1 + 1 + 2;
// Oyuncunun kendi bölümü + olaylar
export function encodeSnap(world, ack, m, ev) {
  const e = ev.length ? enc.encode(JSON.stringify(ev)) : null, u = new Uint8Array(world.length + OWN + (e ? e.length : 0)), v = new DataView(u.buffer), s = m.s; u.set(world); let o = world.length;
  v.setUint32(o, ack); o += 4; for (const k of F64) { v.setFloat64(o, s[k]); o += 8; } for (const k of F32) { v.setFloat32(o, s[k]); o += 4; }
  u[o++] = (s.g ? 1 : 0) | (s.jp ? 2 : 0) | (s.pf ? 4 : 0) | (s.am ? 8 : 0) | (m.b ? 16 : 0); v.setUint16(o, s.fr); o += 2; u[o++] = s.sl; u[o++] = Math.min(255, s.n); for (const w of s.w) v.setInt8(o++, w); for (const a of s.a) u[o++] = a;
  u[o++] = Math.max(0, m.hp); u[o++] = m.ar; v.setUint16(o, m.mo); o += 2; if (e) u.set(e, o); return u;
}
export function decodeSnap(buf) {
  const u = buf instanceof ArrayBuffer ? new Uint8Array(buf) : buf, v = new DataView(u.buffer, u.byteOffset, u.byteLength); let o = 1; const m = { y: 's', p: [], f: [], e: [] };
  m.t = v.getFloat64(o); o += 8; m.ph = PH[u[o] & 7]; m.q = u[o++] & 8 ? 1 : 0; m.l = v.getFloat32(o); o += 4; m.sc = [u[o], u[o + 1]]; o += 2; m.c = v.getFloat32(o); o += 4; const np = u[o++], nf = u[o++];
  for (let i = 0; i < np; i++) { const p = [u[o++]]; for (let k = 0; k < 3; k++, o += 2) p.push(v.getInt16(o) / 1000); p.push(v.getInt16(o) / 10000, v.getInt16(o + 2) / 10000); o += 4; p.push(u[o++] / 255, v.getInt8(o++) / 20, v.getInt8(o++) / 20, u[o++], u[o++], u[o++]); m.p.push(p); }
  for (let i = 0; i < nf; i++, o += 8) m.f.push([v.getUint16(o), v.getInt16(o + 2) / 1000, v.getInt16(o + 4) / 1000, v.getInt16(o + 6) / 1000]);
  m.a = v.getUint32(o); o += 4; const s = {}; for (const k of F64) { s[k] = v.getFloat64(o); o += 8; } for (const k of F32) { s[k] = v.getFloat32(o); o += 4; }
  const b = u[o++]; s.g = b & 1; s.jp = b & 2 ? 1 : 0; s.pf = b & 4 ? 1 : 0; s.am = b & 8 ? 1 : 0; s.fr = v.getUint16(o); o += 2; s.sl = u[o++]; s.n = u[o++]; s.w = []; s.a = []; for (let i = 0; i < 4; i++) s.w.push(v.getInt8(o++)); for (let i = 0; i < 4; i++) s.a.push(u[o++]);
  m.m = { s, b: b & 16 ? 1 : 0, hp: u[o++], ar: u[o++], mo: v.getUint16(o) }; o += 2; if (o < u.length) m.e = JSON.parse(dec.decode(u.subarray(o))); return m;
}