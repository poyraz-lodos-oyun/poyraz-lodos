// Görsel dünya: tersane haritası, oyuncu modelleri, silahlar, efektler. Hepsi kodla çizilir.
import * as T from './vendor/three.module.js';
import { BOXES, ARENA, ZONE_R } from './shared.js';
export const TEAM = [0x17a99a, 0xf4623f], TEAM_CSS = ['#2fd3c0', '#ff7a58'];
const M4 = T.Matrix4, V3 = T.Vector3, C = T.Color;

// ---------- parça birleştirici (köşe renkleriyle tek çizim) ----------
export function merge(parts) {
  const pos = [], nor = [], col = [], idx = []; let base = 0; const n3 = new T.Matrix3(), v = new V3(), c = new C();
  for (const { g, m, c: color } of parts) {
    const p = g.attributes.position, n = g.attributes.normal; c.set(color); if (m) n3.getNormalMatrix(m);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); if (m) v.applyMatrix4(m); pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(n, i); if (m) v.applyMatrix3(n3).normalize(); nor.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(g.index.getX(i) + base); else for (let i = 0; i < p.count; i++) idx.push(i + base);
    base += p.count;
  }
  const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); o.setAttribute('color', new T.Float32BufferAttribute(col, 3)); o.setIndex(idx); return o;
}
const eul = new T.Euler(), qt = new T.Quaternion();
const at = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new M4().compose(new V3(x, y, z), qt.setFromEuler(eul.set(rx, ry, rz)).clone(), new V3(sx, sy, sz));
const box = (w, h, d, x, y, z, c, rx, ry, rz) => ({ g: new T.BoxGeometry(w, h, d), m: at(x, y, z, rx, ry, rz), c });
const cyl = (r, l, x, y, z, c, seg = 10, r2 = r) => ({ g: new T.CylinderGeometry(r2, r, l, seg), m: at(x, y, z, Math.PI / 2), c }); // z ekseni boyunca
const cap = (r, l, x, y, z, c, rx, ry, rz, sx, sy, sz) => ({ g: new T.CapsuleGeometry(r, l, 4, 10), m: at(x, y, z, rx, ry, rz, sx, sy, sz), c });

// ---------- dokular ----------
let seed = 7; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function tex(fn, size = 256) {
  const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'); fn(x, size);
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
const grain = (x, s, n, a) => { for (let i = 0; i < n; i++) { x.fillStyle = R() < .5 ? `rgba(0,0,0,${a * R()})` : `rgba(255,255,255,${a * R()})`; const w = 1 + R() * 3; x.fillRect(R() * s, R() * s, w, w); } };
const stains = (x, s, n, col, a) => { for (let i = 0; i < n; i++) { const X = R() * s, Y = R() * s, r = s * (.05 + R() * .2); for (const ox of [-s, 0, s]) for (const oy of [-s, 0, s]) { const g = x.createRadialGradient(X + ox, Y + oy, 0, X + ox, Y + oy, r); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`); x.fillStyle = g; x.fillRect(0, 0, s, s); } } };
const TEX = {
  floor: () => tex((x, s) => { x.fillStyle = '#b9ad98'; x.fillRect(0, 0, s, s); stains(x, s, 9, '80,70,60', .16); stains(x, s, 6, '235,222,196', .2); grain(x, s, 5200, .12); x.strokeStyle = 'rgba(60,52,46,.55)'; x.lineWidth = 3; x.strokeRect(0, 0, s, s); x.beginPath(); x.moveTo(s / 2, 0); x.lineTo(s / 2, s); x.moveTo(0, s / 2); x.lineTo(s, s / 2); x.stroke(); x.lineWidth = 1; for (let i = 0; i < 5; i++) { let X = R() * s, Y = R() * s; x.beginPath(); x.moveTo(X, Y); for (let j = 0; j < 7; j++) x.lineTo(X += (R() - .5) * 40, Y += (R() - .5) * 40); x.stroke(); } }, 512),
  wall: () => tex((x, s) => { x.fillStyle = '#e3d8c4'; x.fillRect(0, 0, s, s); stains(x, s, 8, '150,120,90', .16); grain(x, s, 4200, .09); x.fillStyle = 'rgba(70,55,45,.35)'; for (let r = 0; r < 4; r++) { x.fillRect(0, r * s / 4, s, 2.5); for (let i = 0; i < 2; i++) x.fillRect((i + (r % 2) * .5) * s / 2, r * s / 4, 2.5, s / 4); } for (let i = 0; i < 9; i++) { const X = R() * s, g = x.createLinearGradient(0, 0, 0, s * .7); g.addColorStop(0, 'rgba(110,80,60,.2)'); g.addColorStop(1, 'rgba(110,80,60,0)'); x.fillStyle = g; x.fillRect(X, 0, 3 + R() * 8, s * .7); } }, 512),
  ridge: () => tex((x, s) => { for (let i = 0; i < s; i++) { const v = Math.sin(i / s * Math.PI * 2 * 4), q = Math.round(206 + 42 * Math.max(-1, Math.min(1, v * 2.2))); x.fillStyle = `rgb(${q},${q},${q})`; x.fillRect(i, 0, 1, s); } stains(x, s, 5, '70,40,25', .16); for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(120,60,35,${.1 + R() * .25})`; x.fillRect(R() * s, R() * s, 1 + R() * 4, 3 + R() * 20); } grain(x, s, 1500, .1); }),
  wood: () => tex((x, s) => { x.fillStyle = '#b98a55'; x.fillRect(0, 0, s, s); for (let i = 0; i < 6; i++) { x.fillStyle = `rgba(${R() < .5 ? '70,40,15' : '255,220,160'},${.05 + R() * .13})`; x.fillRect(0, i * s / 6, s, s / 6); x.fillStyle = 'rgba(45,25,10,.6)'; x.fillRect(0, i * s / 6, s, 3); } x.strokeStyle = 'rgba(80,45,20,.25)'; for (let i = 0; i < 70; i++) { const y = R() * s, X = R() * s; x.beginPath(); x.moveTo(X, y); x.lineTo(X + 30 + R() * 60, y + R() * 3); x.stroke(); } x.lineWidth = 26; x.strokeStyle = '#94683a'; x.strokeRect(13, 13, s - 26, s - 26); x.beginPath(); x.moveTo(20, 20); x.lineTo(s - 20, s - 20); x.stroke(); x.lineWidth = 2; x.strokeStyle = 'rgba(45,25,10,.65)'; x.strokeRect(1, 1, s - 2, s - 2); x.strokeRect(27, 27, s - 54, s - 54); x.fillStyle = '#5d5a55'; for (const a of [13, s - 13]) for (const b of [13, s - 13]) { x.beginPath(); x.arc(a, b, 4, 0, 7); x.fill(); } }),
  sand: () => tex((x, s) => { x.fillStyle = '#6e6248'; x.fillRect(0, 0, s, s); for (let r = 0; r < 4; r++) for (let i = -1; i < 3; i++) { const X = (i + (r % 2) * .5) * s / 2, Y = r * s / 4, g = x.createLinearGradient(0, Y, 0, Y + s / 4); g.addColorStop(0, '#dcc697'); g.addColorStop(.7, '#b79e70'); g.addColorStop(1, '#84704c'); x.fillStyle = g; x.beginPath(); x.roundRect(X + 3, Y + 3, s / 2 - 6, s / 4 - 5, 20); x.fill(); } grain(x, s, 3000, .13); }),
  stone: () => tex((x, s) => { x.fillStyle = '#9fb0ae'; x.fillRect(0, 0, s, s); stains(x, s, 6, '50,70,75', .2); grain(x, s, 3000, .12); x.strokeStyle = 'rgba(35,55,60,.55)'; x.lineWidth = 3; x.strokeRect(0, 0, s, s); x.strokeRect(0, 0, s, s / 2); }),
  plank: () => tex((x, s) => { for (let i = 0; i < 5; i++) { const v = 118 + R() * 34; x.fillStyle = `rgb(${v + 28},${v + 2},${v - 32})`; x.fillRect(i * s / 5, 0, s / 5, s); x.fillStyle = 'rgba(30,18,8,.6)'; x.fillRect(i * s / 5, 0, 3, s); } x.strokeStyle = 'rgba(50,28,12,.28)'; for (let i = 0; i < 90; i++) { const X = R() * s, y = R() * s; x.beginPath(); x.moveTo(X, y); x.lineTo(X + R() * 2, y + 30 + R() * 60); x.stroke(); } grain(x, s, 1200, .1); }),
};
// ---------- sahne ----------
export function buildWorld(scene) {
  scene.fog = new T.Fog(0xf3cfa9, 60, 260);
  const sunDir = new V3(-.52, .62, .42).normalize();
  const sun = new T.DirectionalLight(0xffdcae, 3.1); sun.position.copy(sunDir).multiplyScalar(80); sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096); const sc = sun.shadow.camera; sc.left = -42; sc.right = 42; sc.top = 36; sc.bottom = -36; sc.near = 10; sc.far = 170; sun.shadow.bias = -.0004; sun.shadow.normalBias = .035;
  scene.add(sun, sun.target, new T.HemisphereLight(0x9fd6e6, 0xa8825c, 1.75));

  // kutular -> malzemeye göre tek örgü; yan yüzlerin dibi hafif koyu
  const lib = {
    floor: { map: TEX.floor(), u: 5 }, wall: { map: TEX.wall(), u: 3.2 }, stone: { map: TEX.stone(), u: 2 }, plank: { map: TEX.plank(), u: 1.6 }, sand: { map: TEX.sand(), u: 1.05 }, wood: { map: TEX.wood(), u: 0 },
    teal: { map: TEX.ridge(), u: 1.3, color: 0x1b9c92 }, coral: { color: 0xe5603c, u: 1.3 }, steel: { color: 0x5b7c93, u: 1.3 }, trim: { color: 0xe9b63a, u: 1.3 }, beacon: { map: null, color: 0xf5efe2, u: 2 },
  };
  for (const k of ['coral', 'steel', 'trim']) lib[k].map = lib.teal.map; lib.beacon.map = lib.wall.map;
  const buf = {}, deco = [], bk = k => buf[k] ||= { p: [], n: [], u: [], c: [], i: [] };
  const quad = (b, a, du, dv, n, u, ca, cb) => { const s = b.p.length / 3; for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { b.p.push(a[0] + du[0] * i + dv[0] * j, a[1] + du[1] * i + dv[1] * j, a[2] + du[2] * i + dv[2] * j); b.n.push(...n); b.u.push(u[0] + u[2] * i, u[1] + u[3] * j); const c = j ? cb : ca; b.c.push(c, c, c); } b.i.push(s, s + 1, s + 2, s, s + 2, s + 3); };
  for (const o of BOXES) {
    const b = bk(o.m), U = lib[o.m].u, w = o.x1 - o.x0, h = o.y1 - o.y0, d = o.z1 - o.z0;
    const side = (a, du, len, n, off) => { const cut = h > 1 ? Math.min(.7, h * .4) : h, f = v => U ? v / U : v / h;
      quad(b, a, du, [0, cut, 0], n, [U ? off / U : 0, f(U ? o.y0 : 0), U ? len / U : 1, U ? cut / U : cut / h], .62, h > 1 ? .97 : 1);
      if (cut < h) quad(b, [a[0], a[1] + cut, a[2]], du, [0, h - cut, 0], n, [U ? off / U : 0, U ? (o.y0 + cut) / U : cut / h, U ? len / U : 1, U ? (h - cut) / U : 1 - cut / h], .97, 1.04); };
    side([o.x0, o.y0, o.z1], [w, 0, 0], w, [0, 0, 1], o.x0); side([o.x1, o.y0, o.z0], [-w, 0, 0], w, [0, 0, -1], -o.x1);
    side([o.x1, o.y0, o.z1], [0, 0, -d], d, [1, 0, 0], -o.z1); side([o.x0, o.y0, o.z0], [0, 0, d], d, [-1, 0, 0], o.z0);
    quad(b, [o.x0, o.y1, o.z1], [w, 0, 0], [0, 0, -d], [0, 1, 0], U ? [o.x0 / U, -o.z1 / U, w / U, d / U] : [0, 0, 1, 1], 1.05, 1.05);
    if (o.y0 > .1) quad(b, [o.x0, o.y0, o.z0], [w, 0, 0], [0, 0, d], [0, -1, 0], [0, 0, 1, 1], .5, .5);
    const mx = (o.x0 + o.x1) / 2, mz = (o.z0 + o.z1) / 2;
    if (['teal', 'coral', 'steel'].includes(o.m)) { // konteyner çerçevesi ve kapak kolları
      const dk = new C(lib[o.m].color).multiplyScalar(.55), e = .12;
      for (const X of [o.x0, o.x1]) for (const Z of [o.z0, o.z1]) deco.push(box(e, h + .03, e, X, h / 2, Z, dk));
      for (const Y of [.05, h - .02]) { for (const Z of [o.z0, o.z1]) deco.push(box(w, .1, .09, mx, Y, Z, dk)); for (const X of [o.x0, o.x1]) deco.push(box(.09, .1, d, X, Y, mz, dk)); }
      const long = d > w; for (const q of [-.35, -.12, .12, .35]) deco.push(long ? box(.04, h - .3, .05, mx + q * w, h / 2, o.z1 + .03, 0xd8d3c6) : box(.05, h - .3, .04, o.x1 + .03, h / 2, mz + q * d, 0xd8d3c6));
    }
    if (o.m === 'wall' && h > 2.5) { deco.push(box(w + .14, .14, d + .14, mx, o.y1 + .05, mz, 0x4f6d74)); if (w > 4 || d > 4) deco.push(box(w + .06, .34, d + .06, mx, .17, mz, 0x57767c)); }
  }
  // zemin ve rıhtım
  { const b = bk('floor'), g = 38, gz = 28; quad(b, [-g, 0, gz], [g * 2, 0, 0], [0, 0, -gz * 2], [0, 1, 0], [0, 0, g * 2 / 5, gz * 2 / 5], 1, 1); }
  const shadowed = [];
  for (const [k, b] of Object.entries(buf)) {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(b.n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(b.u, 2)); g.setAttribute('color', new T.Float32BufferAttribute(b.c, 3)); g.setIndex(b.i);
    const m = new T.Mesh(g, new T.MeshLambertMaterial({ map: lib[k].map, color: lib[k].color ?? 0xffffff, vertexColors: true })); m.castShadow = k !== 'floor'; m.receiveShadow = true; scene.add(m); shadowed.push(m);
  }
  // zemindeki boya: takım alanları, uyarı çizgileri, fener halkası
  const paint = (w, d, x, z, c, o = .55, y = .012) => { const m = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshLambertMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; scene.add(m); };
  for (const s of [-1, 1]) { const c = TEAM[s < 0 ? 0 : 1]; paint(.3, 14, s * 26, 0, c, .8); paint(.3, 14, s * 31, 0, c, .8); paint(5, .3, s * 28.5, -7, c, .8); paint(5, .3, s * 28.5, 7, c, .8); for (let i = 0; i < 7; i++) paint(.35, 1.1, s * 22, -15 * -s + (i - 3) * .7, 0xf2c23c, .75); for (let i = 0; i < 9; i++) paint(1.2, .16, s * (9 + i * 1.6), s * 1.5, 0xffffff, .3); }
  const ring = new T.Mesh(new T.RingGeometry(ZONE_R - .16, ZONE_R + .06, 64), new T.MeshBasicMaterial({ color: 0xfff2c8, transparent: true, opacity: .8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 })); ring.rotation.x = -Math.PI / 2; ring.position.y = .515; scene.add(ring);
  // fener
  const lampMat = new T.MeshBasicMaterial({ color: 0xffe9a8 });
  for (const y of [1.9, 3.4, 4.9]) deco.push(box(1.56, .5, 1.56, 0, y, 0, 0xe2533a));
  deco.push(box(2.3, .16, 2.3, 0, 6.55, 0, 0x33535a), box(1.8, .16, 1.8, 0, 7.75, 0, 0x33535a), { g: new T.ConeGeometry(1.35, .9, 4), m: at(0, 8.2, 0, 0, Math.PI / 4), c: 0xe2533a });
  for (const x of [-.75, .75]) for (const z of [-.75, .75]) deco.push(box(.09, 1.1, .09, x, 7.15, z, 0x33535a));
  const lamp = new T.Mesh(new T.CylinderGeometry(.42, .42, .9, 16), lampMat); lamp.position.y = 7.1; scene.add(lamp);
  const beamMat = new T.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: .035, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, fog: false });
  const beam = new T.Group(); for (const s of [0, Math.PI]) { const g = new T.ConeGeometry(1.5, 22, 20, 1, true); g.translate(0, -11, 0); const m = new T.Mesh(g, beamMat); m.rotation.z = Math.PI / 2; const h = new T.Group(); h.add(m); h.rotation.y = s; beam.add(h); } beam.position.y = 7.15; scene.add(beam);

  // çevre: vinçler, gemi, depolar, tepeler
  const far = [];
  const crane = (x, z, c, r) => { const g = []; for (const a of [-3, 3]) for (const b of [-2.5, 2.5]) g.push(box(.7, 17, .7, a, 8.5, b, c)); for (const y of [5, 11, 16.6]) { g.push(box(6.7, .5, .5, 0, y, -2.5, c), box(6.7, .5, .5, 0, y, 2.5, c), box(.5, .5, 5.5, -3, y, 0, c), box(.5, .5, 5.5, 3, y, 0, c)); } g.push(box(1.2, 1.4, 34, 0, 18, 7, c), box(3, 2.6, 3.4, 0, 19.8, -3, 0xf2ead9), box(.6, 9, .6, 0, 23, -1, c), box(.25, .25, 20, 0, 22.8, 9, 0x394b50, .45), box(.1, 9, .1, 0, 13, 17, 0x222222), box(2.4, 1.4, 5, 0, 8, 17, 0x1b9c92)); const m = at(x, 0, z, 0, r); for (const p of g) { p.m.premultiply(m); far.push(p); } };
  crane(-16, -33, 0xe9b63a, 0); crane(20, -34, 0xe2533a, Math.PI); crane(44, 14, 0xe9b63a, -Math.PI / 2); crane(-6, 34, 0xe2533a, Math.PI);
  // gemi
  far.push(box(64, 9, 13, 4, 3, 47, 0x274a5a), box(64.3, 1.6, 13.3, 4, .2, 47, 0xb9402c), box(60, .8, 12, 4, 7.9, 47, 0xe8dcc6), box(9, 11, 10, 28, 13, 47, 0xf2ead9), box(9.3, 1.2, 10.4, 28, 15.8, 47, 0x274a5a), box(3, 5, 3, 29, 21, 47, 0xe2533a));
  for (let i = 0; i < 7; i++) for (let j = 0; j < 2 + (i * 7 % 3); j++) far.push(box(5.6, 2.5, 10, -22 + i * 6, 9.5 + j * 2.55, 47, [0x1b9c92, 0xe5603c, 0x5b7c93, 0xe9b63a, 0xd8cdb8][(i * 3 + j * 2) % 5]));
  for (const [x, z, w, h, d, c] of [[-46, -8, 14, 9, 22, 0xc9b79a], [-47, 16, 12, 13, 14, 0xb06a4b], [47, -16, 14, 10, 18, 0xb9a98f]]) { far.push(box(w, h, d, x, h / 2, z, c), box(w + .6, .7, d + .6, x, h + .3, z, 0x4f6d74)); for (let k = 0; k < 4; k++) for (const y of [h * .45, h * .75]) far.push(box(.3, 1.3, 1.8, x - Math.sign(x) * (w / 2 + .02), y, z + (k - 1.5) * d / 4.6, 0x2f5661)); }
  far.push(cyl(1.4, 24, -50, 12, 30, 0xb06a4b, 14, 1.9)); far.at(-1).m = at(-50, 12, 30);
  const farMesh = new T.Mesh(merge(far.concat(deco)), new T.MeshLambertMaterial({ vertexColors: true })); farMesh.castShadow = farMesh.receiveShadow = true; scene.add(farMesh);
  const hills = []; for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283 + R() * .2, d = 200 + R() * 40; hills.push({ g: new T.ConeGeometry(30 + R() * 34, 18 + R() * 34, 7), m: at(Math.cos(a) * d, 4, Math.sin(a) * d, 0, R() * 6), c: new C(0x6d8f97).lerp(new C(0xe0b898), .35 + R() * .35) }); }
  scene.add(new T.Mesh(merge(hills), new T.MeshBasicMaterial({ vertexColors: true, fog: false })));
  // deniz ve gökyüzü
  const uni = { t: { value: 0 }, sun: { value: sunDir } };
  const sea = new T.Mesh(new T.PlaneGeometry(900, 900), new T.ShaderMaterial({ uniforms: uni, vertexShader: 'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}', fragmentShader: 'varying vec3 w;uniform float t;uniform vec3 sun;void main(){vec2 p=w.xz*.35;float a=sin(p.x*1.7+t)+sin(p.y*2.1-t*1.2+p.x*.6)+sin((p.x+p.y)*3.1+t*1.7)*.5;vec3 n=normalize(vec3(a*.07,1.,cos(p.y*1.9+t)*.08));vec3 v=normalize(cameraPosition-w);float f=pow(1.-max(dot(n,v),0.),3.);vec3 c=mix(vec3(.03,.27,.32),vec3(.95,.72,.52),f*.85);c+=pow(max(dot(reflect(-sun,n),v),0.),60.)*vec3(1.,.75,.45);c=mix(c,vec3(.95,.75,.56),smoothstep(60.,330.,length(w-cameraPosition)));gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}' })); sea.rotation.x = -Math.PI / 2; sea.position.y = -1.2; scene.add(sea);
  scene.add(new T.Mesh(new T.SphereGeometry(420, 32, 20), new T.ShaderMaterial({ uniforms: uni, side: T.BackSide, depthWrite: false, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 d;uniform vec3 sun;uniform float t;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(vec3(.97,.72,.48),vec3(.33,.66,.73),smoothstep(0.,.42,y));c=mix(c,vec3(.10,.38,.52),smoothstep(.3,1.,y));vec2 p=v.xz/(y+.12)*1.5+t*.01;float q=n(p)*.5+n(p*2.1)*.28+n(p*4.3)*.15+n(p*9.)*.07;c=mix(c,vec3(1.,.90,.78),smoothstep(.5,.78,q)*smoothstep(.02,.22,y)*.8);float s=max(dot(v,sun),0.);c+=vec3(1.,.7,.4)*pow(s,24.)*.35+vec3(1.,.93,.8)*smoothstep(.9988,.9994,s);gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}' })));
  const cA = new C(), white = new C(0xffe9a8);
  return {
    sun,
    update(time, cap) { uni.t.value = time; beam.rotation.y = time * .55; cA.copy(white).lerp(new C(TEAM[cap > 0 ? 0 : 1]), Math.min(1, Math.abs(cap) / 45)); lampMat.color.copy(cA); beamMat.color.copy(cA); ring.material.color.copy(cA); ring.material.opacity = .65 + Math.sin(time * 3) * .15; },
  };
}

// ---------- silah modelleri (namlu -z yönünde) ----------
const DK = 0x23303a, MD = 0x4a5b66, LT = 0xc9cdc4, WD = 0x9a6234, YL = 0xf0b93a, TL = 0x1d8f88, CR = 0xe0573a;
const GUN = [
  () => [box(.036, .045, .23, 0, .02, -.08, LT), box(.032, .03, .2, 0, -.015, -.075, DK), box(.034, .12, .055, 0, -.075, .015, WD, .22), cyl(.011, .03, 0, .022, -.205, DK), box(.008, .014, .012, 0, .05, -.18, CR), box(.02, .012, .012, 0, .05, .02, DK), box(.01, .035, .05, 0, -.045, -.04, DK)],
  () => [box(.052, .08, .3, 0, .01, -.12, TL), box(.056, .03, .16, 0, .055, -.1, DK), cyl(.016, .12, 0, .015, -.32, DK), box(.034, .2, .05, 0, -.12, -.13, DK, -.12), box(.036, .11, .05, 0, -.075, .04, DK, .25), box(.03, .05, .15, 0, .005, .11, MD), box(.036, .09, .02, 0, -.01, .19, DK), box(.01, .03, .02, 0, .08, -.17, YL), cyl(.022, .05, 0, .015, -.36, MD)],
  () => [box(.052, .078, .34, 0, .01, -.12, LT), box(.056, .056, .26, 0, .012, -.37, WD), cyl(.013, .22, 0, .022, -.58, DK), cyl(.021, .08, 0, .022, -.7, MD), box(.036, .19, .068, 0, -.115, -.16, DK, .3), box(.036, .11, .05, 0, -.08, .02, DK, .25), box(.042, .075, .22, 0, -.012, .17, WD, .07), box(.045, .1, .025, 0, -.02, .28, DK), box(.03, .035, .12, 0, .07, -.12, DK), cyl(.021, .09, 0, .098, -.12, MD), box(.009, .05, .012, 0, .06, -.5, CR), box(.057, .014, .22, 0, -.005, -.12, CR)],
  () => [cyl(.022, .55, 0, .03, -.38, DK), cyl(.017, .44, 0, -.012, -.33, MD), box(.056, .056, .17, 0, -.01, -.35, WD), box(.052, .085, .24, 0, .008, -.05, LT), box(.036, .11, .055, 0, -.08, .06, WD, .35), box(.044, .085, .26, 0, -.03, .2, WD, .13), box(.046, .1, .02, 0, -.045, .335, CR), box(.01, .014, .014, 0, .058, -.64, YL)],
  () => [box(.052, .075, .42, 0, .005, -.1, TL), cyl(.015, .62, 0, .02, -.6, DK), cyl(.026, .1, 0, .02, -.93, MD), box(.036, .1, .08, 0, -.075, -.13, DK), box(.036, .11, .05, 0, -.08, .07, DK, .25), box(.045, .095, .28, 0, -.015, .24, TL), box(.047, .11, .025, 0, -.02, .39, CR), cyl(.026, .26, 0, .092, -.1, DK, 14), cyl(.036, .07, 0, .092, -.25, DK, 14, .03), cyl(.032, .05, 0, .092, .04, DK, 14), box(.02, .035, .03, 0, .06, -.16, MD), box(.02, .035, .03, 0, .06, -.03, MD), cyl(.028, .005, 0, .092, -.287, 0x7fe3ea, 14)],
  () => [box(.03, .03, .3, 0, 0, 0, WD), cyl(.018, .05, 0, 0, .16, LT), box(.026, .03, .2, 0, 0, -.22, LT), box(.024, .17, .03, 0, .055, -.32, LT, .5), box(.024, .17, .03, 0, -.055, -.32, LT, -.5), box(.02, .05, .05, 0, .13, -.27, CR), box(.02, .05, .05, 0, -.13, -.27, CR)],
  () => [{ g: new T.SphereGeometry(.062, 14, 10), m: at(0, 0, -.05, 0, 0, 0, 1, 1.15, 1), c: 0x3f8f4a }, box(.128, .018, .02, 0, .02, -.05, 0x25602f), box(.02, .15, .02, 0, 0, .012, 0x25602f), cyl(.02, .04, 0, .085, -.05, LT), box(.014, .07, .03, .028, .06, -.05, YL, 0, 0, -.35)],
];
const gunGeo = []; export const gunGeometry = id => gunGeo[id] ||= merge(GUN[id]());
export const MUZZLE = [.23, .4, .75, .67, .99, .3, .1];

// ---------- oyuncu modeli ----------
const SKIN = [0xe8b48c, 0xc98d62, 0x9a6442, 0xf0c6a2], bodyMat = new T.MeshLambertMaterial({ vertexColors: true });
const upperGeo = {}, legGeo = {};
function upper(team, v) {
  return upperGeo[team + '_' + v] ||= merge((() => {
    const c = TEAM[team], dk = new C(c).multiplyScalar(.55), sk = SKIN[v % 4], y = -.85;
    const p = [cap(.215, .26, 0, 1.15 + y, 0, c, 0, 0, 0, 1.12, 1, .78), box(.47, .07, .36, 0, .9 + y, 0, 0x2d2a2a), box(.1, .07, .02, 0, .9 + y, -.185, YL), box(.36, .3, .1, 0, 1.17 + y, -.15, dk), box(.12, .1, .05, -.1, 1.1 + y, -.215, 0x2f4348), box(.12, .1, .05, .1, 1.1 + y, -.215, 0x2f4348), box(.32, .38, .15, 0, 1.17 + y, .2, 0x3b4a4e), box(.34, .06, .17, 0, 1.36 + y, .2, YL),
      cyl(.07, .1, 0, 1.44 + y, 0, sk), { g: new T.SphereGeometry(.165, 16, 12), m: at(0, 1.62 + y, 0, 0, 0, 0, .95, 1.08, 1), c: sk },
      { g: new T.SphereGeometry(.183, 16, 8, 0, 6.283, 0, 1.5), m: at(0, 1.65 + y, .01), c }, { g: new T.TorusGeometry(.172, .026, 6, 18), m: at(0, 1.655 + y, .008, Math.PI / 2), c: dk }, box(.3, .075, .06, 0, 1.625 + y, -.145, 0x20282c), box(.115, .05, .02, -.07, 1.627 + y, -.178, 0xffd98a), box(.115, .05, .02, .07, 1.627 + y, -.178, 0xffd98a), box(.24, .12, .1, 0, 1.5 + y, -.1, dk),
      cap(.068, .22, .27, 1.24 + y, -.09, c, .9, 0, .25), cap(.058, .2, .2, 1.13 + y, -.3, c, 1.45, 0, -.35), { g: new T.SphereGeometry(.058, 10, 8), m: at(.13, 1.14 + y, -.43), c: 0x2d2a2a },
      cap(.068, .22, -.27, 1.24 + y, -.12, c, 1.1, 0, -.3), cap(.058, .24, -.14, 1.14 + y, -.4, c, 1.5, 0, .5), { g: new T.SphereGeometry(.058, 10, 8), m: at(.03, 1.14 + y, -.58), c: 0x2d2a2a }];
    p[8].m = at(0, 1.44 + y, 0); return p;
  })());
}
function leg(team) { return legGeo[team] ||= merge([cap(.098, .3, 0, -.24, 0, 0x34464d), cap(.08, .26, 0, -.55, .02, 0x34464d), box(.15, .06, .16, 0, -.4, -.05, new C(TEAM[team]).multiplyScalar(.6)), box(.17, .13, .3, 0, -.785, -.04, 0x2a2320)]); }
const blobTex = () => tex((x, s) => { x.clearRect(0, 0, s, s); const g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); g.addColorStop(0, 'rgba(20,14,20,.6)'); g.addColorStop(.6, 'rgba(20,14,20,.3)'); g.addColorStop(1, 'rgba(20,14,20,0)'); x.fillStyle = g; x.fillRect(0, 0, s, s); }, 64);
let blobMat = null;
export class Figure {
  constructor(scene, team, v) {
    this.team = team; this.g = new T.Group(); this.tilt = new T.Group(); this.up = new T.Group(); this.g.add(this.tilt); this.tilt.add(this.up);
    const u = new T.Mesh(upper(team, v), bodyMat); this.up.add(u);
    this.l = new T.Mesh(leg(team), bodyMat); this.r = new T.Mesh(leg(team), bodyMat); this.l.position.x = -.12; this.r.position.x = .12; this.tilt.add(this.l, this.r);
    this.gun = new T.Mesh(gunGeometry(0), bodyMat); this.gun.position.set(.13, .33, -.46); this.up.add(this.gun); this.gid = 0;
    blobMat ||= new T.MeshBasicMaterial({ map: blobTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
    this.blob = new T.Mesh(new T.PlaneGeometry(1.15, 1.15), blobMat); this.blob.rotation.x = -Math.PI / 2; this.blob.position.y = .025; this.g.add(this.blob);
    this.ph = 0; this.die = 0; this.scene = scene; scene.add(this.g);
  }
  set(p, dt) { // p: x,y,z,yaw,pitch,cr,vx,vz,alive,ground,reload,wid
    const { g, up } = this; g.position.set(p.x, p.y, p.z); g.rotation.y = p.yaw;
    if (p.wid !== this.gid) { this.gid = p.wid; this.gun.geometry = gunGeometry(p.wid); }
    if (!p.alive) { this.die = Math.min(1, this.die + dt * 2.6); const e = 1 - (1 - this.die) ** 3; this.tilt.rotation.x = e * 1.5; this.tilt.position.y = e * .16; this.fade = (this.fade || 0) + dt; g.visible = this.fade < 6; this.blob.visible = false; return; }
    if (this.die) { this.die = 0; this.fade = 0; this.tilt.rotation.x = 0; this.tilt.position.y = 0; this.blob.visible = true; } g.visible = true;
    const sp = Math.hypot(p.vx, p.vz), fw = -(p.vx * Math.sin(p.yaw) + p.vz * Math.cos(p.yaw)), sd = p.vx * Math.cos(p.yaw) - p.vz * Math.sin(p.yaw);
    this.ph += dt * (3 + sp * 1.75) * (sp > .4 ? 1 : 0); const a = Math.min(1, sp / 5) * .75, s = Math.sin(this.ph) * a, hip = .85 - .52 * p.cr, k = hip / .85, dir = sp > .4 ? fw / sp : 0, sdir = sp > .4 ? sd / sp : 0;
    if (!p.ground) { this.l.rotation.x = .5; this.r.rotation.x = -.35; } else { this.l.rotation.x = s * dir; this.r.rotation.x = -s * dir; }
    this.l.rotation.z = -.04 - s * sdir * .6; this.r.rotation.z = .04 - s * sdir * -.6;
    this.l.position.y = this.r.position.y = hip; this.l.scale.y = this.r.scale.y = k; this.l.position.z = this.r.position.z = p.cr * .08;
    up.position.y = hip + Math.abs(Math.cos(this.ph)) * a * .045; up.rotation.x = p.pitch * .55 - p.cr * .1;
    this.gun.rotation.x = p.pitch * .45 + (p.reload ? -.7 : 0); this.gun.position.z = -.46;
  }
  remove() { this.scene.remove(this.g); this.blob.geometry.dispose(); }
}

// ---------- birinci şahıs elleri ----------
export class ViewModel {
  constructor() {
    this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(52, 1, .01, 5); this.scene.add(new T.HemisphereLight(0xcdeaf0, 0x9a7a5a, 2.1)); const l = new T.DirectionalLight(0xffdfb4, 2.6); l.position.set(-1, 2, 1); this.scene.add(l);
    this.g = new T.Group(); this.scene.add(this.g); this.gun = new T.Mesh(gunGeometry(0), bodyMat); this.g.add(this.gun); this.arms = null; this.setTeam(0);
    this.flash = new T.Mesh(new T.PlaneGeometry(.22, .22), new T.MeshBasicMaterial({ map: flashTex(), transparent: true, blending: T.AdditiveBlending, depthWrite: false })); this.flash.visible = false; this.g.add(this.flash);
    this.id = -1; this.kick = 0; this.sway = [0, 0]; this.bob = 0; this.draw = 1; this.swing = 0;
  }
  setTeam(t) { if (this.arms) this.g.remove(this.arms); const c = TEAM[t], gl = 0x6b4a34; this.arms = new T.Mesh(merge([cap(.036, .26, .05, -.17, .2, c, 1.0, 0, .12), cap(.026, .035, .012, -.085, .025, gl, .3, 0, 0), cap(.036, .3, -.1, -.15, .02, c, 1.1, 0, -.5), cap(.024, .05, -.004, -.05, -.125, gl, 0, 0, 1.2), cap(.012, .05, -.03, -.02, -.11, gl, 0, 0, .1)]), bodyMat); this.g.add(this.arms); }
  shot(w) { this.kick = Math.min(1.4, this.kick + (w.melee ? 0 : w.kick > .04 ? 1.3 : .62)); if (w.melee) this.swing = 1; else if (!w.frag) { this.flash.visible = true; this.fl = .035; this.flash.rotation.z = Math.random() * 6; const s = .8 + Math.random() * .7 + (w.kick > .04 ? .8 : 0); this.flash.scale.set(s, s, s); } }
  update(dt, s, w, mx, my, speed) {
    if (this.id !== w.id) { this.id = w.id; this.gun.geometry = gunGeometry(w.id); this.draw = 1; this.flash.position.set(0, .02, -MUZZLE[w.id] - .02); }
    this.kick *= Math.exp(-dt * 13); this.draw *= Math.exp(-dt * 11); this.swing = Math.max(0, this.swing - dt * 3.4); if (this.flash.visible && (this.fl -= dt) <= 0) this.flash.visible = false;
    this.sway[0] += (Math.max(-.05, Math.min(.05, -mx * .0011)) - this.sway[0]) * Math.min(1, dt * 11); this.sway[1] += (Math.max(-.05, Math.min(.05, my * .0011)) - this.sway[1]) * Math.min(1, dt * 11);
    if (s.g && speed > .5) this.bob += dt * (4 + speed * 1.15); const a = Math.min(1, speed / 5.5) * (s.g ? 1 : .2), rl = s.rl > 0 ? Math.sin(Math.min(1, 1 - s.rl / (w.reload || 1)) * Math.PI) : 0, aim = this.aim = (this.aim || 0) + ((s.am ? 1 : 0) - (this.aim || 0)) * Math.min(1, dt * 14), sw = Math.sin(this.swing * Math.PI), fine = 1 - aim * .85;
    this.g.position.set(.17 * (1 - aim) + this.sway[0] * fine + Math.sin(this.bob) * .009 * a * fine - sw * .14, -.185 + aim * .06 + this.sway[1] * fine - Math.abs(Math.cos(this.bob)) * .011 * a * fine - this.draw * .22 - rl * .11, -.5 + this.kick * .055 - sw * .16);
    this.g.rotation.set(this.kick * .075 - this.draw * .8 - rl * .55 - sw * .5, this.sway[0] * 1.6 + sw * .7, rl * .42 + this.sway[0] * 1.4);
    this.g.visible = !(s.am && w.aim > 2);
  }
}
let fT = null; const flashTex = () => fT ||= tex((x, s) => { x.clearRect(0, 0, s, s); x.translate(s / 2, s / 2); for (let i = 0; i < 9; i++) { x.rotate(.7); const g = x.createLinearGradient(0, 0, s * .46, 0); g.addColorStop(0, 'rgba(255,240,190,.95)'); g.addColorStop(1, 'rgba(255,120,30,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(0, -s * .05); x.lineTo(s * (.28 + R() * .2), 0); x.lineTo(0, s * .05); x.fill(); } const g = x.createRadialGradient(0, 0, 0, 0, 0, s * .22); g.addColorStop(0, 'rgba(255,255,235,1)'); g.addColorStop(1, 'rgba(255,170,60,0)'); x.fillStyle = g; x.fillRect(-s / 2, -s / 2, s, s); }, 128);

// ---------- efekt havuzları ----------
export class FX {
  constructor(scene) {
    const dummy = this.d = new T.Object3D(); dummy.position.set(0, -99, 0); dummy.scale.setScalar(0); dummy.updateMatrix();
    const inst = (g, m, n) => { const o = new T.InstancedMesh(g, m, n); o.frustumCulled = false; for (let i = 0; i < n; i++) { o.setMatrixAt(i, dummy.matrix); o.setColorAt(i, new C(1, 1, 1)); } scene.add(o); return o; };
    this.bits = inst(new T.BoxGeometry(1, 1, 1), new T.MeshLambertMaterial(), 220); this.bl = Array.from({ length: 220 }, () => ({ t: 0 })); this.bi = 0;
    this.tr = inst(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ transparent: true, opacity: .75, blending: T.AdditiveBlending, depthWrite: false }), 48); this.tl = Array.from({ length: 48 }, () => ({ t: 0 })); this.ti = 0;
    this.holes = inst(new T.CircleGeometry(.045, 8), new T.MeshBasicMaterial({ color: 0x1c1a1a, transparent: true, opacity: .75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5 }), 140); this.hi = 0;
    this.fl = Array.from({ length: 6 }, () => { const s = new T.Sprite(new T.SpriteMaterial({ map: flashTex(), blending: T.AdditiveBlending, depthWrite: false, transparent: true })); s.visible = false; scene.add(s); return { s, t: 0 }; }); this.fi = 0;
    this.balls = new Map(); this.scene = scene; this.boomL = new T.PointLight(0xffa850, 0, 22, 1.6); scene.add(this.boomL); this.smoke = [];
    this.sm = new T.SpriteMaterial({ map: blobTex(), color: 0xffffff }); this.c = new C(); this.v = new V3(); this.q = new V3(0, 0, 1);
  }
  bit(x, y, z, vx, vy, vz, size, life, c) { const i = this.bi = (this.bi + 1) % this.bl.length; Object.assign(this.bl[i], { x, y, z, vx, vy, vz, s: size, t: life, L: life }); this.bits.setColorAt(i, this.c.set(c)); this.bits.instanceColor.needsUpdate = true; }
  tracer(a, b, team) { const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); if (l < 1.5) return; const i = this.ti = (this.ti + 1) % this.tl.length; Object.assign(this.tl[i], { a, b, l, t: .001, s: 170 }); this.tr.setColorAt(i, this.c.set(team === undefined ? 0xffe6a0 : team ? 0xffb08a : 0xa8fff0)); this.tr.instanceColor.needsUpdate = true; }
  impact(p, n, player) {
    const c = player ? [0xfff4e0, 0xe0533a] : [0xd9cbb0, 0x8d8069];
    for (let i = 0; i < (player ? 7 : 6); i++) this.bit(p[0] + n[0] * .04, p[1] + n[1] * .04, p[2] + n[2] * .04, n[0] * 2 + (Math.random() - .5) * 2.6, n[1] * 2 + Math.random() * 2.2, n[2] * 2 + (Math.random() - .5) * 2.6, .02 + Math.random() * .035, .35 + Math.random() * .3, c[i % 2]);
    if (!player) { const o = this.d; o.position.set(p[0] + n[0] * .008, p[1] + n[1] * .008, p[2] + n[2] * .008); o.quaternion.setFromUnitVectors(this.q, this.v.set(...n)); o.scale.setScalar(.8 + Math.random() * .5); o.updateMatrix(); this.holes.setMatrixAt(this.hi = (this.hi + 1) % 140, o.matrix); this.holes.instanceMatrix.needsUpdate = true; }
  }
  flash(x, y, z, big) { const f = this.fl[this.fi = (this.fi + 1) % 6]; f.s.position.set(x, y, z); f.s.scale.setScalar(big ? 1.1 : .65); f.s.material.rotation = Math.random() * 6; f.s.visible = true; f.t = .045; }
  boom(x, y, z) {
    this.boomL.position.set(x, y + .8, z); this.boomL.intensity = 260; for (let i = 0; i < 44; i++) { const a = Math.random() * 6.28, u = Math.random() * 7 + 2; this.bit(x, y + .2, z, Math.cos(a) * u, 2 + Math.random() * 8, Math.sin(a) * u, .04 + Math.random() * .1, .6 + Math.random() * .6, [0xffb03a, 0x3f8f4a, 0xe0533a, 0x4a4038][i % 4]); }
    const f = this.fl[this.fi = (this.fi + 1) % 6]; f.s.position.set(x, y + .6, z); f.s.scale.setScalar(6); f.s.visible = true; f.t = .09;
    for (let i = 0; i < 9; i++) { const s = new T.Sprite(new T.SpriteMaterial({ map: this.sm.map, color: 0xd8c8b4, transparent: true, opacity: .8, depthWrite: false })); s.position.set(x + (Math.random() - .5) * 2, y + .5 + Math.random(), z + (Math.random() - .5) * 2); this.scene.add(s); this.smoke.push({ s, t: 0, L: 1.3 + Math.random(), r: 1.6 + Math.random() * 1.6 }); }
  }
  frags(list, dt) {
    const seen = new Set(); for (const [id, x, y, z] of list) { seen.add(id); let b = this.balls.get(id); if (!b) { b = new T.Mesh(gunGeometry(6), bodyMat); b.position.set(x, y, z); this.scene.add(b); this.balls.set(id, b); } b.position.lerp(this.v.set(x, y, z), Math.min(1, dt * 20)); b.rotation.x += dt * 9; b.rotation.z += dt * 5; }
    for (const [id, b] of this.balls) if (!seen.has(id)) { this.scene.remove(b); this.balls.delete(id); }
  }
  update(dt) {
    const o = this.d; o.quaternion.identity(); let live = false;
    for (let i = 0; i < this.bl.length; i++) { const b = this.bl[i]; if (b.t <= 0) continue; live = true; b.t -= dt; b.vy -= 13 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y < .02) { b.y = .02; b.vy *= -.3; b.vx *= .6; b.vz *= .6; } o.position.set(b.x, b.y, b.z); o.rotation.set(b.t * 9, b.t * 7, 0); o.scale.setScalar(b.t <= 0 ? 0 : b.s * Math.min(1, b.t / b.L * 2)); o.updateMatrix(); this.bits.setMatrixAt(i, o.matrix); }
    if (live) this.bits.instanceMatrix.needsUpdate = true; live = false;
    for (let i = 0; i < this.tl.length; i++) { const t = this.tl[i]; if (!t.t) continue; live = true; t.t += dt; const h = t.t * t.s, e = Math.min(t.l, h), s = Math.max(0, h - 7); if (s >= t.l) { t.t = 0; o.scale.setScalar(0); } else { const k = (s + e) / 2 / t.l; o.position.set(t.a[0] + (t.b[0] - t.a[0]) * k, t.a[1] + (t.b[1] - t.a[1]) * k, t.a[2] + (t.b[2] - t.a[2]) * k); o.lookAt(...t.b); o.scale.set(.022, .022, Math.max(.01, e - s)); } o.updateMatrix(); this.tr.setMatrixAt(i, o.matrix); }
    if (live) this.tr.instanceMatrix.needsUpdate = true;
    for (const f of this.fl) if (f.s.visible && (f.t -= dt) <= 0) f.s.visible = false;
    this.boomL.intensity *= Math.exp(-dt * 11);
    this.smoke = this.smoke.filter(q => { q.t += dt; const k = q.t / q.L; if (k >= 1) { this.scene.remove(q.s); q.s.material.dispose(); return false; } q.s.scale.setScalar(q.r * (1 + k * 1.8)); q.s.position.y += dt * .8; q.s.material.opacity = .7 * (1 - k); return true; });
  }
}
export { T };
