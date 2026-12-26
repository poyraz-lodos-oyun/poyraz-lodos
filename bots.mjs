// Botlar: insanlarla aynı komutlarla oynar (aynı hız, aynı silah kuralları).
import * as S from './public/shared.js';
const { K, DT, WEAPONS } = S;
const W = S.ARENA.x * 2, D = S.ARENA.z * 2;
// 1 m'lik yürünebilirlik ızgarası: hücrenin zemin yüksekliği (-1: kapalı)
const H = new Float32Array(W * D).fill(-1);
const cx = i => i % W - S.ARENA.x + .5, cz = i => Math.floor(i / W) - S.ARENA.z + .5;
for (let i = 0; i < W * D; i++) {
  const x = cx(i), z = cz(i); let y = 0;
  for (const b of S.BOXES) if (b.y0 < 2 && x + .36 > b.x0 && x - .36 < b.x1 && z + .36 > b.z0 && z - .36 < b.z1) y = Math.max(y, b.y1);
  if (!S.blocked(x, y, z, 1.8)) H[i] = y;
}
const cell = (x, z) => { const a = Math.max(0, Math.min(W - 1, Math.floor(x + S.ARENA.x))), b = Math.max(0, Math.min(D - 1, Math.floor(z + S.ARENA.z))); return b * W + a; };
const can = (a, b) => H[b] >= 0 && H[a] >= 0 && H[b] - H[a] <= .55 && H[a] - H[b] <= 2.7;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const near = i => { const x = i % W, z = Math.floor(i / W); let n = 0; for (const [a, b] of DIRS) { const X = x + a, Z = z + b; if (X < 0 || Z < 0 || X >= W || Z >= D || Math.abs(H[Z * W + X] - H[i]) > .55) n++; } return n; };
const COST = Float32Array.from({ length: W * D }, (_, i) => H[i] < 0 ? 0 : 1 + near(i) * .25);
const fields = new Map();
export function field(goal) {
  let f = fields.get(goal); if (f) return f;
  f = new Float32Array(W * D).fill(1e9); f[goal] = 0; let q = [goal];
  while (q.length) {
    const nq = [];
    for (const c of q) {
      const x = c % W, z = Math.floor(c / W);
      for (const [a, b] of DIRS) {
        const X = x + a, Z = z + b; if (X < 0 || Z < 0 || X >= W || Z >= D) continue; const n = Z * W + X;
        if (!can(n, c)) continue;
        if (a && b && (!can(n, z * W + X) || !can(n, Z * W + x) || !can(z * W + X, c) || !can(Z * W + x, c))) continue;
        const v = f[c] + COST[n] * (a && b ? 1.41 : 1); if (v < f[n] - 1e-4) { f[n] = v; nq.push(n); }
      }
    }
    q = nq;
  }
  if (fields.size > 400) fields.clear(); fields.set(goal, f); return f;
}
const snap = (x, z) => { let c = cell(x, z); if (H[c] >= 0 && H[c] < 1.02) return c; let b = c, bd = 1e9; for (let i = 0; i < W * D; i++) if (H[i] >= 0 && H[i] < 1.02) { const d = (cx(i) - x) ** 2 + (cz(i) - z) ** 2; if (d < bd) { bd = d; b = i; } } return b; };
// Takım 0 için rotalar; takım 1 aynalısını kullanır.
const ROUTES = [
  [[-20, -15], [-5, -15.5], [-2, -9], [-1, -4]], [[-20, -3.5], [-8, -2], [-4, 0]], [[-20, 14], [-16, 11], [0, 12], [1, 4]],
  [[-20, -15], [4, -16], [14, -15], [18, -8], [4, -2]], [[-20, 14], [-4, 17], [4, 14], [3.5, 4]],
];
const HOLD = [[-3.2, 0], [3.2, .2], [0, 3.2], [0, -3.2], [-3, 3.4], [3, -3.4]];
export const reach = () => ROUTES.concat([HOLD]).flat().every(([x, z]) => [1, -1].every(m => field(snap(x * m, z * m))[cell(S.SPAWNS[0][0][0], S.SPAWNS[0][0][1])] < 1e8 && field(snap(x * m, z * m))[cell(S.SPAWNS[1][0][0], S.SPAWNS[1][0][1])] < 1e8));

export function resetBrain(p) {
  const m = p.team ? -1 : 1, r = ROUTES[Math.floor(Math.random() * ROUTES.length)];
  p.brain = { yaw: p.s.yaw, pitch: 0, path: r.map(([x, z]) => snap(x * m, z * m)), at: 0, see: 0, next: Math.random() * .2, foe: null, react: 0, burst: 0, rest: 0, str: 1, strT: 0, stuck: 0, lx: p.s.x, lz: p.s.z, errY: 0, errP: 0, errT: 0, q: 0, wait: Math.random() * 4, seen: null, frag: Math.random() };
}
export function botBuy(p, room) {
  const r = Math.random();
  if (p.s.w[0] < 0) {
    if (p.mo >= 4300 + 700 && r < .18) room.buy(p, 4); else if (p.mo >= 2700) room.buy(p, 2);
    else if (p.mo >= 1600 && r < .4) room.buy(p, 3); else if (p.mo >= 1200) room.buy(p, 1);
  }
  if (p.mo >= 700) room.buy(p, 'z'); if (p.mo >= 300 && r > .5) room.buy(p, 6);
}
const wrap = a => { a %= Math.PI * 2; return a > Math.PI ? a - Math.PI * 2 : a < -Math.PI ? a + Math.PI * 2 : a; };
function visible(p, q) {
  const o = [p.s.x, p.s.y + S.eyeH(p.s.cr), p.s.z];
  for (const h of [S.eyeH(q.s.cr), .8]) {
    const d = [q.s.x - o[0], q.s.y + h - o[1], q.s.z - o[2]], l = Math.hypot(...d) || .01;
    if (S.rayWorld(o, d.map(v => v / l), l).t >= l - .05) return h;
  }
  return 0;
}
export function think(p, room) {
  const b = p.brain, s = p.s, lv = room.level; b.q++;
  let k = 0, wx = 0, wz = 0, sl = s.w[0] >= 0 ? 0 : 1, look = null;
  if (room.phase === 'freeze') return { q: b.q, k: 0, yaw: b.yaw, pitch: 0, s: sl, wx: 0, wz: 0 };
  // görme
  if ((b.next -= DT) <= 0) {
    b.next = .12; let best = null, bd = 1e9; const f = S.lookDir(b.yaw, 0);
    for (const q of room.ps.values()) {
      if (!q.alive || q.team === p.team) continue;
      const dx = q.s.x - s.x, dz = q.s.z - s.z, l = Math.hypot(dx, dz) || .01;
      if ((dx * f[0] + dz * f[2]) / l < .25 && l > 3 && q !== b.foe) continue;
      if (l < bd) { const h = visible(p, q); if (h) { bd = l; best = q; b.aimH = h; } }
    }
    if (best !== b.foe) { b.react = best ? [.8, .52, .3][lv] * (.8 + Math.random() * .6) : 0; if (!best && b.foe) b.seen = { x: b.foe.s.x, z: b.foe.s.z, t: room.time }; b.foe = best; b.errT = 0; }
    if (!best) {
      if (b.hurtBy && room.time - b.hurtT < 600 && b.hurtBy.team !== p.team) b.seen = { x: b.hurtBy.s.x, z: b.hurtBy.s.z, t: room.time };
      else if (!b.seen || room.time - b.seen.t > 1500) { const n = room.noise.find(n => n.team !== p.team && Math.hypot(n.x - s.x, n.z - s.z) < Math.min(n.r, 26)); if (n) b.seen = { x: n.x + (Math.random() - .5) * 4, z: n.z + (Math.random() - .5) * 4, t: room.time }; }
    }
  }
  const foe = b.foe && b.foe.alive ? b.foe : null, w = S.curWeapon(s);
  if (foe) {
    const dx = foe.s.x - s.x, dz = foe.s.z - s.z, l = Math.hypot(dx, dz) || .01;
    if ((b.errT -= DT) <= 0) { b.errT = .25 + Math.random() * .3; const e = [.095, .06, .03][lv] * (1 + s.n * .06); b.errY = (Math.random() - .5) * 2 * e; b.errP = (Math.random() - .5) * 1.3 * e; }
    const ty = Math.atan2(-dx, -dz) + b.errY, h = lv === 2 && Math.random() < .5 ? b.aimH : Math.min(b.aimH, 1.15), tp = Math.atan2(foe.s.y + h - s.y - S.eyeH(s.cr), l) + b.errP;
    look = [ty, tp, [6, 9, 13][lv]];
    b.react -= DT;
    const off = Math.abs(wrap(ty - b.yaw));
    if (b.react <= 0 && off < .12 + .4 / l && !w.frag) {
      if (b.burst > 0) { b.burst -= DT; if (w.auto || b.q % 4 < 2) k |= K.FIRE; if (b.burst <= 0) b.rest = w.id === 4 ? .5 : .16 + Math.random() * .3; }
      else if ((b.rest -= DT) <= 0) b.burst = l < 9 ? .8 : .25 + Math.random() * .3;
    }
    if (w.aim > 2 && l > 8) k |= K.AIM;
    if ((b.strT -= DT) <= 0) { b.strT = .4 + Math.random() * .8; b.str = [1, -1, 0][Math.floor(Math.random() * 3)]; }
    if (w.id === 4 && l > 10) b.str = 0;
    wx = -dz / l * b.str; wz = dx / l * b.str;
    const want = w.id === 3 ? 6 : w.id === 1 ? 11 : 17; if (l > want + 4) { wx += dx / l * .8; wz += dz / l * .8; } else if (l < 4) { wx -= dx / l; wz -= dz / l; }
    // dürbünlü botlar hareket edip boşa sıkmasın, duvara doğru da itilmesin
    const c = cell(s.x + wx, s.z + wz); if (H[c] < 0 || Math.abs(H[c] - s.y) > .6) wx = wz = 0;
  } else {
    b.burst = 0;
    if (s.a[s.sl] < w.mag * .5) k |= K.RELOAD;
    let goal = b.path[b.at];
    const hunt = b.seen && room.time - b.seen.t < 5000 && b.wait <= 0;
    if (hunt) { goal = snap(b.seen.x, b.seen.z); if (Math.hypot(b.seen.x - s.x, b.seen.z - s.z) < 2.5) b.seen = null; }
    if (b.wait > 0) b.wait -= DT;
    else {
      const f = field(goal); let c = cell(s.x, s.z), n = c;
      for (let j = 0; j < 2; j++) { let best = n, bv = f[n]; for (const [a, d] of DIRS) { const X = n % W + a, Z = Math.floor(n / W) + d; if (X < 0 || Z < 0 || X >= W || Z >= D) continue; const q = Z * W + X; if (f[q] < bv && can(n, q) && (!(a && d) || (can(n, Math.floor(n / W) * W + X) && can(n, Z * W + n % W)))) { bv = f[q]; best = q; } } n = best; if (j === 0 && Math.hypot(cx(n) - s.x, cz(n) - s.z) > .7) break; }
      wx = cx(n) - s.x; wz = cz(n) - s.z;
      if (f[c] < 1.6 || n === c) {
        wx = wz = 0;
        if (!hunt) { if (b.at < b.path.length - 1) { b.at++; if (Math.random() < .5) b.wait = Math.random() * 3.5; } else { const h = HOLD[Math.floor(Math.random() * HOLD.length)]; b.path = [snap(h[0], h[1])]; b.at = 0; b.wait = 2 + Math.random() * 4; b.scan = Math.random() * 6.28; } }
      }
      // takılırsa zıpla, sonra yeni hedef seç
      if ((b.stuck += DT) > .8) { const mv = Math.hypot(s.x - b.lx, s.z - b.lz); if (mv < .4 && (wx || wz)) { k |= K.JUMP; wx += (Math.random() - .5) * 2; wz += (Math.random() - .5) * 2; b.fail = (b.fail || 0) + 1; if (b.fail > 4) { b.fail = 0; b.seen = null; b.path = [snap(...HOLD[Math.floor(Math.random() * HOLD.length)])]; b.at = 0; } } else b.fail = 0; b.stuck = 0; b.lx = s.x; b.lz = s.z; }
    }
    if (b.seen && Math.hypot(b.seen.x - s.x, b.seen.z - s.z) > 1.5) {
      look = [Math.atan2(-(b.seen.x - s.x), -(b.seen.z - s.z)), 0, 7];
      const l = Math.hypot(b.seen.x - s.x, b.seen.z - s.z);
      if (s.w[3] >= 0 && b.frag > .4 && l > 8 && l < 17) { sl = 3; look[1] = .15; if (s.sl === 3 && s.cd <= 0 && Math.abs(wrap(look[0] - b.yaw)) < .1) { k |= K.FIRE; b.frag = 0; } }
    } else if (wx || wz) look = [Math.atan2(-wx, -wz), 0, 5];
    else look = [b.yaw + Math.sin(room.time / 900 + (b.scan || 0)) * .5, 0, 2];
  }
  if (look) { const m = Math.min(1, look[2] * DT); b.yaw += wrap(look[0] - b.yaw) * m; b.pitch += (look[1] - b.pitch) * m; }
  return { q: b.q, k, yaw: b.yaw, pitch: Math.max(-1.4, Math.min(1.4, b.pitch)), s: sl, wx, wz };
}
