import * as S from './shared.js';
import { T, buildWorld, Figure, ViewModel, FX, TEAM_CSS, MUZZLE } from './world.js';
import { snd, ears, wake, setVol } from './sound.js';
const { K, DT, WEAPONS } = S;
const $ = id => document.getElementById(id), now = () => performance.now(), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const store = { get(k, d) { try { return localStorage.getItem('pl_' + k) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('pl_' + k, v); } catch { } } };
const sess = { get(k) { try { return sessionStorage.getItem('pl_' + k); } catch { return null; } }, set(k, v) { try { v === null ? sessionStorage.removeItem('pl_' + k) : sessionStorage.setItem('pl_' + k, v); } catch { } } };
const fatal = (a, b) => { $('fatal').hidden = false; $('fatal').children[0].textContent = a; $('fatal').children[1].textContent = b; };

// ---------- çizim ----------
let ren;
try { ren = new T.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' }); }
catch { fatal('3D görüntü açılamadı', 'Tarayıcı ayarlarından donanım hızlandırmayı aç ya da Chrome / Edge ile gir.'); throw new Error('webgl yok'); }
ren.toneMapping = T.ACESFilmicToneMapping; ren.toneMappingExposure = 1.02; ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFShadowMap; ren.autoClear = false;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(78, 1, .05, 900); cam.rotation.order = 'YXZ';
const world = buildWorld(scene), fx = new FX(scene), vm = new ViewModel();
ren.shadowMap.autoUpdate = false; ren.shadowMap.needsUpdate = true; // güneş sabit: gölgeyi bir kez hesapla
$('c').addEventListener('webglcontextlost', e => { e.preventDefault(); fatal('Ekran kartı durdu', 'Sayfayı yenile, oyuna kaldığın yerden dönersin.'); });
let pr = 1;
const set = { sens: +store.get('sens', 1), fov: +store.get('fov', 78), vol: +store.get('vol', .7), q: store.get('q', 'auto') };
function resize() { const w = innerWidth || 1, h = innerHeight || 1; ren.setPixelRatio(pr); ren.setSize(w, h, false); cam.aspect = vm.cam.aspect = w / h; cam.updateProjectionMatrix(); vm.cam.updateProjectionMatrix(); }
function quality() { pr = Math.min(devicePixelRatio || 1, set.q === 'auto' ? 1.5 : +set.q || 1); if (set.q !== 'auto' && +set.q < 1) pr = +set.q; resize(); }
addEventListener('resize', resize); quality();

// ---------- durum ----------
let ws = null, me = null, team = 0, room = '', tok = null, joined = false, want = null, retry = 0, retryT = 0;
let pred = null, prev = null, pend = [], seq = 0, acc = 0, vit = { hp: 100, ar: 0, mo: 0, b: 0 }, alive = false, snapN = 0;
let yaw = 0, pitch = 0, rp = 0, ry = 0, lastShot = 0, slot = 1, lastSlot = 0, keys = 0, mdx = 0, mdy = 0;
let off = null, delay = 100, late = [], shots = [], outq = [], outT = 0, gs = { ph: 'warm', l: 0, sc: [0, 0], c: 0, f: [] }, gsT = 0, eyeY = null;
const err = new T.Vector3(), ppl = new Map(); let roster = [], spec = 0, specP = new T.Vector3(), rtt = 0;
let aimK = 0, hmT = 0, vig = 0, shake = 0, moving = 0, stepD = 0, wasG = 1, bigT = 0;

// ---------- ağ ----------
function connect() {
  if (ws && ws.readyState < 2) return;
  const s = ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
  s.binaryType = 'arraybuffer'; const guard = setTimeout(() => { if (s.readyState === 0) s.close(); }, 9000);
  s.onopen = () => { clearTimeout(guard); if (s !== ws) return s.close(); send({ y: 'j', name: want.name, ...(joined ? { room } : want), tok }); };
  s.onmessage = e => { if (s !== ws) return; let m; try { m = typeof e.data === 'string' ? JSON.parse(e.data) : S.decodeSnap(e.data); } catch { return; } got(m); };
  s.onclose = e => {
    clearTimeout(guard); if (s !== ws) return; ws = null; late = [];
    if (e.code === 4001) { leave('Oyunu başka bir sekmede açtın.'); return; }
    if (!want) return;
    if (!joined && retry >= 5) { const w = want; want = null; busy(false); if (document.pointerLockElement) document.exitPointerLock(); $('msg').textContent = 'Sunucuya ulaşılamadı. İnternetini kontrol edip tekrar dene.'; return void w; }
    if (joined) $('lost').hidden = false; else $('msg').textContent = 'Bağlanıyor, tekrar deneniyor…';
    retry++; clearTimeout(retryT); retryT = setTimeout(connect, Math.min(4000, 300 * 1.7 ** retry));
  };
}
const send = o => { if (ws && ws.readyState === 1) { ws.send(JSON.stringify(o)); return true; } return false; };
const busy = b => { for (const i of ['play', 'make', 'join']) $(i).disabled = b; };
function got(m) {
  if (m.y === 's') return snap(m);
  if (m.y === 'p') { const r = now() - m.c; if (r >= 0 && r < 20000) rtt = rtt ? rtt + (r - rtt) * .3 : r; return; }
  if (m.y === 'r') { roster = m.l; board(); return; }
  if (m.y === 'x') {
    if (joined) return leave('Oda kapanmış. Yeni bir oyuna girebilirsin.');
    want = null; busy(false); if (document.pointerLockElement) document.exitPointerLock(); noInvite(); $('msg').textContent = String(m.m); const s = ws; ws = null; s?.close(); sess.set('t', null); return;
  }
  if (m.y === 'w') {
    me = m.id; if (team !== m.team || !joined) { team = m.team; vm.setTeam(team); } room = m.room; tok = m.tok; joined = true; retry = 0; pend = []; off = null; outq = []; ws.ready = true; // seq asla geri sarmaz
    sess.set('t', JSON.stringify({ room, tok })); $('lost').hidden = true; $('menu').hidden = true; $('hud').hidden = false; $('rc').textContent = room; busy(false);
    try { history.replaceState(null, '', '?oda=' + room); } catch { }
    if (!locked()) lock(); else $('pause').hidden = true;
  }
}
function leave(msg) { want = null; joined = false; clearTimeout(retryT); sess.set('t', null); const s = ws; ws = null; try { s?.close(4000); } catch { } tok = null; pred = null; alive = seenAlive = false; for (const p of ppl.values()) p.fig.remove(); ppl.clear(); $('hud').hidden = $('pause').hidden = $('lost').hidden = true; $('menu').hidden = false; noInvite(); $('msg').textContent = msg || ''; busy(false); if (locked()) document.exitPointerLock(); try { history.replaceState(null, '', location.pathname); } catch { } }
setInterval(() => { if (joined) send({ y: 'p', c: now(), g: rtt }); }, 1000);
// Unutulan sekme sunucunun trafik hakkını yemesin
let active = now(); for (const k of ['mousemove', 'keydown', 'mousedown', 'wheel']) addEventListener(k, () => active = now(), { passive: true });
setInterval(() => { if (joined && !test.on && now() - active > (document.hidden ? 5 : 10) * 60000) leave('Uzun süre hareketsiz kaldın, oyundan çıkarıldın.'); }, 5000);

function snap(m) {
  const t = now(), o = m.t - t;
  // saat farkı: en az geciken paketlere göre; gecikme payı: son paketlerin oynaklığına göre
  if (off === null || Math.abs(o - off) > 1500) { off = o; late = []; } else off = o > off ? o : off + (o - off) * .002;
  late.push(off - o); if (late.length > 90) late.shift(); const srt = late.slice().sort((a, b) => a - b), tgt = clamp(48 + srt[Math.floor(srt.length * .95)], 55, 320); delay += (tgt - delay) * (tgt > delay ? .2 : .02);
  gs = m; gsT = t; snapN++;
  const seen = new Set();
  for (const a of m.p) {
    const id = a[0]; seen.add(id); if (id === me) continue; let p = ppl.get(id); const r = roster.find(q => q[0] === id), tm = r ? r[2] : p?.team;
    if (tm === undefined) continue;
    if (p && p.team !== tm) { p.fig.remove(); ppl.delete(id); p = null; }
    if (!p) { p = { id, team: tm, buf: [], fig: new Figure(scene, tm, id), step: 0, last: 0 }; ppl.set(id, p); }
    p.buf.push({ t: m.t, x: a[1], y: a[2], z: a[3], yaw: a[4], pitch: a[5], cr: a[6], vx: a[7], vz: a[8], alive: !!(a[9] & 1), ground: !!(a[9] & 2), reload: !!(a[9] & 4), wid: a[10] }); p.hp = a[11]; if (p.buf.length > 40) p.buf.shift();
  }
  for (const [id, p] of ppl) if (!seen.has(id)) { p.fig.remove(); ppl.delete(id); }
  // kendi durumum: sunucudakini al, onaylanmamış komutları yeniden oyna
  const mine = m.p.find(a => a[0] === me), was = alive; alive = !!mine && !!(mine[9] & 1); vit = m.m;
  for (const e of m.e) if (e[0] === 'sp') { yaw = e[1]; pitch = rp = ry = 0; pend = []; pred = null; err.set(0, 0, 0); eyeY = null; slot = m.m.s.sl; closeBuy(); }
  pend = pend.filter(c => c.q > m.a);
  if (alive) {
    const s = S.cloneState(m.m.s), old = pred, fresh = !old || !was;
    for (const c of pend) { const w = S.step(s, c); if (w && !w.frag) S.shotDirs(s, w, c.q, me); }
    if (!fresh) { const dx = old.x - s.x, dy = old.y - s.y, dz = old.z - s.z, d = Math.hypot(dx, dy, dz); if (d > .002 && d < 1.6) { err.x += dx; err.y += dy; err.z += dz; if (err.length() > 1.6) err.set(0, 0, 0); if (prev) { prev.x -= dx; prev.y -= dy; prev.z -= dz; } } else if (d >= 1.6) { err.set(0, 0, 0); prev = null; } stats.err = Math.max(stats.err * .995, d); if (s.w[0] !== old.w[0] && s.w[0] >= 0) slot = 0; if (old.sl === 3 && s.sl !== 3) slot = s.sl; }
    pred = s; if (fresh || !prev) prev = S.cloneState(s); if (s.w[slot] < 0) slot = s.sl;
  } else { if (was && pred) specP.set(pred.x, pred.y + 1, pred.z); pred = null; pend = []; }
  for (const e of m.e) event(e);
}
const nameOf = id => roster.find(r => r[0] === id)?.[1] || '?', teamOf = id => roster.find(r => r[0] === id)?.[2] ?? 0;
function event(e) {
  const k = e[0];
  if (k === 's' || k === 'th') { const p = ppl.get(e[1]); if (!p) return; if (k === 's') { p.fired = now(); shots.push({ at: gs.t, p, w: e[2], ends: e[3] }); } }
  else if (k === 'h') { hmT = .22; const h = $('hm'); h.className = e[4] ? 'k' : e[3] ? 'h' : ''; if (e[4]) snd.kill(); else e[3] ? snd.head() : snd.hit(); }
  else if (k === 'd') { if (e[3] > 0) { vig = Math.min(1, vig + .25 + e[3] / 90); shake = Math.min(1, shake + .3); snd.hurt(); if (pred) { const i = document.createElement('i'); i.a = Math.atan2(-(e[1] - pred.x), -(e[2] - pred.z)); i.t = now(); $('dirs').append(i); } } }
  else if (k === 'k') feed(e);
  else if (k === 'x') { const p = [e[1], e[2], e[3]]; fx.boom(...p); snd.boom(p); const d = Math.hypot(cam.position.x - p[0], cam.position.z - p[2]); if (d < 14) shake = Math.min(1.5, shake + (14 - d) / 9); }
  else if (k === 'rs') { big(`${e[1]}. tur`, 'Silahını al: B'); snd.tick(); }
  else if (k === 'go') { big('Başla!', '', 1.2); snd.horn(); closeBuy(); }
  else if (k === 're') { const w = e[1]; big(w < 0 ? 'Berabere' : (w ? 'Lodos' : 'Poyraz') + ' turu aldı', { temiz: 'Rakip takım temizlendi', fener: 'Fener ele geçirildi', sure: 'Süre doldu, fener üstünlüğü', berabere: 'Kimse ayakta kalmadı' }[e[2]] || '', 4, w); w === team ? snd.win() : w >= 0 && snd.lose(); }
  else if (k === 'mo') big((e[1] ? 'Lodos' : 'Poyraz') + ' maçı kazandı!', e[1] === team ? 'Eline sağlık. Yeni maç birazdan.' : 'Rövanş birazdan başlıyor.', 10, e[1]);
  else if (k === 'c') { const d = document.createElement('div'), b = document.createElement('b'); b.className = 'c' + teamOf(e[1]); b.textContent = nameOf(e[1]) + ': '; d.append(b, String(e[2])); $('log').append(d); while ($('log').children.length > 6) $('log').firstChild.remove(); setTimeout(() => d.remove(), 12000); }
}
function feed(e) {
  const d = document.createElement('div'), mk = id => { const b = document.createElement('b'); b.className = 'c' + teamOf(id); b.textContent = nameOf(id); return b; }, s = document.createElement('s');
  s.textContent = WEAPONS[e[3]].name + (e[4] ? ' · kafadan' : ''); if (e[1] !== e[2]) d.append(mk(e[1])); d.append(s, mk(e[2])); if (e[1] === me || e[2] === me) d.className = 'me';
  $('feed').append(d); while ($('feed').children.length > 5) $('feed').firstChild.remove(); setTimeout(() => d.remove(), 6500);
  if (e[2] === me) { big('Vuruldun', e[1] === me ? 'Kendi bomban' : nameOf(e[1]) + ' · ' + WEAPONS[e[3]].name, 2.4); spec = 0; }
}
function big(a, b, t = 2.6, tm) { const g = $('big'); g.children[0].textContent = a; g.children[1].textContent = b; g.children[0].style.color = tm === 0 || tm === 1 ? TEAM_CSS[tm] : ''; g.classList.add('on'); bigT = t; }

// ---------- girdi ----------
const locked = () => document.pointerLockElement === $('c') || test.on;
const test = { on: false };
function lock() {
  wake(); if (!want || test.on || document.pointerLockElement) return; closeBuy(true);
  const fallback = () => { try { const p = $('c').requestPointerLock(); p?.catch?.(() => pauseUI()); } catch { pauseUI(); } };
  try { const p = $('c').requestPointerLock({ unadjustedMovement: true }); if (p?.catch) p.catch(e => e.name === 'NotSupportedError' ? fallback() : pauseUI()); } catch { fallback(); }
}
function pauseUI() { if (joined && !locked() && $('buy').hidden && $('say').hidden) { $('pause').hidden = false; $('go').textContent = 'Devam'; } }
document.addEventListener('pointerlockchange', () => { if (locked()) { $('pause').hidden = true; closeBuy(true); } else { keys = 0; pauseUI(); } });
document.addEventListener('pointerlockerror', () => setTimeout(pauseUI, 50));
addEventListener('mousemove', e => {
  if (!locked() || !joined) return; let x = e.movementX || 0, y = e.movementY || 0; if (Math.abs(x) > 700 || Math.abs(y) > 700) return; // bazı fare sürücülerinin sahte sıçraması
  const z = cam.fov / set.fov, k = .0022 * set.sens * (z < .98 ? z : 1); yaw -= x * k; pitch = clamp(pitch - y * k, -1.54, 1.54); mdx += x; mdy += y;
});
const CODE = { KeyW: K.F, ArrowUp: K.F, KeyS: K.B, ArrowDown: K.B, KeyA: K.L, ArrowLeft: K.L, KeyD: K.R, ArrowRight: K.R, Space: K.JUMP, KeyC: K.CROUCH, ShiftLeft: K.WALK, KeyR: K.RELOAD };
const pick = s => { if (!pred || pred.w[s] < 0 || s === slot) return; lastSlot = slot; slot = s; snd.swap(); };
addEventListener('keydown', e => {
  if (!joined) return; const say = $('say');
  if (!say.hidden) { if (e.code === 'Enter' || e.code === 'NumpadEnter') { if (say.value.trim()) send({ y: 'c', t: say.value }); say.value = ''; say.hidden = true; lock(); } else if (e.code === 'Escape') { say.hidden = true; pauseUI(); } return; }
  if (e.code === 'Tab') { e.preventDefault(); board(); $('board').hidden = false; return; }
  if (/^(INPUT|SELECT)$/.test(e.target.tagName)) return;
  if (!$('buy').hidden) { const n = /^(?:Digit|Numpad)([1-6])$/.exec(e.code); if (n) { buy(BUY[n[1] - 1]); e.preventDefault(); return; } if (e.code === 'KeyB' || e.code === 'Escape') { closeBuy(true); lock(); return; } }
  if (!locked()) return;
  if (CODE[e.code]) { keys |= CODE[e.code]; e.preventDefault(); return; }
  if (e.repeat) return; const n = /^Digit([1-4])$/.exec(e.code);
  if (n) { pick(n[1] - 1); e.preventDefault(); } else if (e.code === 'KeyQ') pick(lastSlot); else if (e.code === 'KeyG') pick(3); else if (e.code === 'KeyF') pick(2);
  else if (e.code === 'KeyB') openBuy(); else if (e.code === 'Enter' || e.code === 'KeyT') { say.hidden = false; keys = 0; e.preventDefault(); if (document.pointerLockElement) document.exitPointerLock(); say.focus(); }
  else if (e.ctrlKey || e.code === 'F3') e.preventDefault();
});
addEventListener('keyup', e => { if (CODE[e.code]) keys &= ~CODE[e.code]; if (e.code === 'Tab') $('board').hidden = true; });
addEventListener('mousedown', e => { if (!joined) return; if (locked()) { e.preventDefault(); if (e.button === 0) { keys |= K.FIRE; clickN = 2; if (!pred) spec++; } if (e.button === 2) keys |= K.AIM; } else if (e.target === $('c') && $('say').hidden) lock(); });
addEventListener('mouseup', e => { if (e.button === 0) keys &= ~K.FIRE; if (e.button === 2) keys &= ~K.AIM; });
let clickN = 0;
addEventListener('wheel', e => { if (!locked() || !pred || Math.abs(e.deltaY) < 2) return; const t = now(); if (t - (pick.t || 0) < 90) return; pick.t = t; let s = slot; for (let i = 0; i < 4; i++) { s = (s + (e.deltaY > 0 ? 1 : 3)) % 4; if (pred.w[s] >= 0) break; } pick(s); }, { passive: true });
addEventListener('contextmenu', e => { if (joined) e.preventDefault(); });
addEventListener('blur', () => { keys = 0; $('board').hidden = true; });
addEventListener('beforeunload', e => { if (joined && gs.ph !== 'over' && locked() && !test.on) e.preventDefault(); });

// ---------- satın alma, tablo, menü ----------
const BUY = [1, 3, 2, 4, 'z', 6], INFO = { 1: 'Seri, yakında güçlü', 3: 'Dar yerde tek atış', 2: 'Dengeli, uzağı da tutar', 4: 'Uzaktan tek kurşun', z: 'Alınan hasarı azaltır', 6: 'Atılır, 1,7 saniyede patlar' };
const cost = i => i === 'z' ? S.ARMOR_PRICE : WEAPONS[i].price;
$('items').append(...BUY.map((i, n) => { const b = document.createElement('button'); for (const [t, x] of [['kbd', n + 1], ['b', i === 'z' ? 'Zırh' : WEAPONS[i].name], ['span', '₺' + cost(i)], ['small', INFO[i]]]) { const q = document.createElement(t); q.textContent = x; b.append(q); } b.type = 'button'; b.onclick = () => buy(i); return b; }));
function buy(i) { const own = i === 'z' ? vit.ar >= 100 : pred?.w[WEAPONS[i].slot] === i; if (!vit.b || own || (gs.ph !== 'warm' && vit.mo < cost(i))) return snd.no(); send({ y: 'b', i }); snd.buy(); }
function openBuy() { if (!vit.b) { big('Şu an alışveriş yok', 'Tur başında, kendi alanında B\'ye bas', 1.6); return; } $('buy').hidden = false; keys = 0; if (document.pointerLockElement) document.exitPointerLock(); }
function closeBuy(quiet) { if ($('buy').hidden) return; $('buy').hidden = true; if (!quiet && !locked()) lock(); }
function board() {
  for (const t of [0, 1]) {
    const tb = document.querySelector(`.bt.t${t} table`), row = (a, tag, c) => { const r = document.createElement('tr'); r.className = c || ''; for (const x of a) { const d = document.createElement(tag); d.textContent = x; r.append(d); } return r; };
    tb.replaceChildren(row(['Oyuncu', 'Vurdu', 'Öldü', 'Ping'], 'th'), ...roster.filter(r => r[2] === t).sort((a, b) => b[4] - a[4]).map(r => row([r[1], r[4], r[5], r[3] ? 'bot' : r[7] ? r[6] + ' ms' : 'koptu'], 'td', (r[0] === me ? 'me ' : '') + (r[7] ? '' : 'off'))));
  }
}
const nm = $('name'); nm.value = store.get('name', '');
const url = new URLSearchParams(location.search), inviteCode = (url.get('oda') || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
let invite = inviteCode; const noInvite = () => { invite = ''; $('code').value = ''; $('play').textContent = 'Hemen oyna'; try { history.replaceState(null, '', location.pathname); } catch { } };
if (invite) { $('code').value = invite; $('play').textContent = `${invite} odasına gir`; }
function start(w) { wake(); const name = nm.value.trim() || 'Misafir' + Math.floor(Math.random() * 90 + 10); store.set('name', nm.value.trim()); want = { name, ...w }; retry = 0; busy(true); $('msg').textContent = 'Bağlanıyor…'; let old = null; try { old = JSON.parse(sess.get('t')); } catch { } tok = old && w.room === old.room ? old.tok : null; const s = ws; ws = null; s?.close(); connect(); lock(); } // kilit, tıklama anında istenir
$('form').onsubmit = e => { e.preventDefault(); start(invite && $('code').value.toUpperCase() === invite ? { room: invite } : {}); };
$('make').onclick = () => start({ make: 1, fill: +$('fill').value, level: +$('level').value });
$('join').onclick = () => { const c = $('code').value.toUpperCase().replace(/İ/g, 'I').replace(/[^A-Z]/g, ''); if (c.length !== 4) return void ($('msg').textContent = 'Kod 4 harf olmalı.'); start({ room: c }); };
$('go').onclick = lock; $('quit').onclick = () => leave(); $('swap').onclick = () => { if (gs.ph === 'live' && alive) { $('swap').textContent = 'Tur bitince dene'; setTimeout(() => $('swap').textContent = 'Takım değiştir', 1800); } else { send({ y: 't' }); lock(); } };
$('copy').onclick = async () => { const l = location.origin + '/?oda=' + room; try { await navigator.clipboard.writeText(l); $('copy').textContent = 'Kopyalandı'; } catch { $('copy').textContent = l; } setTimeout(() => $('copy').textContent = 'Davet linkini kopyala', 3500); };
for (const [k, f] of [['sens', v => (+v).toFixed(2)], ['fov', v => v + '°'], ['vol', v => Math.round(v * 100) + '%']]) { const i = $(k), o = $(k + 'O'); i.value = set[k]; o.textContent = f(set[k]); i.oninput = () => { set[k] = +i.value; o.textContent = f(i.value); store.set(k, i.value); if (k === 'vol') setVol(set.vol); }; }
$('q').value = set.q; $('q').onchange = () => { set.q = $('q').value; store.set('q', set.q); quality(); }; setVol(set.vol);
if (matchMedia('(pointer:coarse)').matches && !matchMedia('(any-pointer:fine)').matches) $('msg').textContent = 'Bu oyun klavye ve fare ister. Bilgisayardan gir.';

// ---------- mini harita ----------
const mc = $('map').getContext('2d'), base = document.createElement('canvas'); base.width = 190; base.height = 136; const MX = x => 95 + x * 2.8, MZ = z => 68 + z * 2.8;
{ const b = base.getContext('2d'); for (const o of S.BOXES) { b.fillStyle = o.m === 'stone' ? 'rgba(255,210,90,.28)' : o.y1 > 1.5 ? 'rgba(243,239,226,.62)' : 'rgba(243,239,226,.3)'; b.fillRect(MX(o.x0), MZ(o.z0), (o.x1 - o.x0) * 2.8, (o.z1 - o.z0) * 2.8); } }
function minimap() {
  mc.clearRect(0, 0, 190, 136); mc.drawImage(base, 0, 0); const t = now();
  for (const p of ppl.values()) { if (!p.cur?.alive || (p.team !== team && !(t - (p.fired || -9e9) < 1600))) continue; mc.fillStyle = TEAM_CSS[p.team]; mc.beginPath(); mc.arc(MX(p.cur.x), MZ(p.cur.z), 3.6, 0, 7); mc.fill(); }
  if (pred) { mc.save(); mc.translate(MX(pred.x), MZ(pred.z)); mc.rotate(-yaw); mc.fillStyle = '#ffd25a'; mc.beginPath(); mc.moveTo(0, -7); mc.lineTo(4.5, 5); mc.lineTo(-4.5, 5); mc.fill(); mc.restore(); }
}

// ---------- oyun döngüsü ----------
const stats = { fps: 60, err: 0, frames: 0, shots: 0 };
function command() {
  const open = locked() && $('say').hidden; let k = open ? keys : 0; if (open && clickN > 0) { k |= K.FIRE; clickN--; }
  const c = { q: ++seq, k, yaw: Math.round((yaw + ry) * 1e4) / 1e4, pitch: Math.round(clamp(pitch + rp, -1.54, 1.54) * 1e4) / 1e4, s: slot };
  prev = S.cloneState(pred); const rl = pred.rl, w = S.step(pred, c); pend.push(c); outq.push([c.q, c.k, c.yaw, c.pitch, c.s]); if (pend.length > 240) pend.shift();
  if (!rl && pred.rl) snd.reload(null, S.curWeapon(pred).reload);
  if (w) myShot(w, c);
  const sp = Math.hypot(pred.vx, pred.vz); if (pred.g && sp > 3.1 && !pred.cr) { stepD += sp * DT; if (stepD > 2.35) { stepD = 0; snd.step(null); } } if (pred.g && !wasG) { snd.land(null); shake = Math.min(1, shake + .12); } wasG = pred.g; moving = sp;
}
function myShot(w, c) {
  stats.shots++; vm.shot(w); if (w.frag) { snd.swap(); slot = pred.sl; return; } snd.shot(w.id, null); lastShot = now();
  const o = [pred.x, pred.y + S.eyeH(pred.cr), pred.z], f = S.lookDir(c.yaw, c.pitch), mz = [o[0] + f[0] * .7 + Math.cos(c.yaw) * .13, o[1] + f[1] * .7 - .1, o[2] + f[2] * .7 - Math.sin(c.yaw) * .13];
  let n = 0; for (const d of S.shotDirs(pred, w, c.q, me)) {
    const r = S.rayWorld(o, d, w.melee || 150); let t = r.t, who = null; for (const p of ppl.values()) if (p.cur?.alive && p.team !== team) { const h = S.rayPlayer(o, d, p.cur); if (h && h.t < t) { t = h.t; who = p; } }
    const e = [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t]; if (who || r.n) fx.impact(e, who ? d.map(v => -v) : r.n, !!who); if (!w.melee && (w.pellets < 2 || n % 3 === 0)) fx.tracer(mz, e); n++;
  }
  const [a, b] = S.recoil(w, pred.n), am = pred.am ? .8 : 1; rp += a * am * (1 - .2 * pred.cr); ry += b * am;
}
function others(dt) {
  if (off === null) return; const rt = now() + off - delay;
  for (const p of ppl.values()) {
    const b = p.buf; if (!b.length) continue; while (b.length > 2 && b[1].t <= rt) b.shift();
    let a = b[0], c = b[1] || a, f = c === a ? 0 : clamp((rt - a.t) / (c.t - a.t || 1), 0, 1); if (Math.hypot(c.x - a.x, c.z - a.z) > 3) f = 1;
    const cur = p.cur ||= {}; let dy = (c.yaw - a.yaw) % 6.28319; if (dy > 3.14159) dy -= 6.28319; if (dy < -3.14159) dy += 6.28319;
    for (const k of ['x', 'y', 'z', 'pitch', 'cr', 'vx', 'vz']) cur[k] = a[k] + (c[k] - a[k]) * f; cur.yaw = a.yaw + dy * f; const l = f > .5 ? c : a; cur.alive = l.alive; cur.reload = l.reload; cur.wid = l.wid;
    if (rt > c.t && l.alive) { const x = Math.min(.1, (rt - c.t) / 1000), nx = cur.x + c.vx * x, nz = cur.z + c.vz * x; if (!S.blocked(nx, cur.y + .02, nz, 1.2)) { cur.x = nx; cur.z = nz; } }
    if (cur.ground === false && l.ground && l.alive) snd.land([cur.x, cur.y, cur.z]); cur.ground = l.ground; if (l.reload && !p.rl) snd.reload([cur.x, cur.y + 1, cur.z], 2); p.rl = l.reload;
    const sp = Math.hypot(cur.vx, cur.vz); if (cur.alive && cur.ground && sp > 3.1 && cur.cr < .5) { p.step += sp * dt; if (p.step > 2.35) { p.step = 0; snd.step([cur.x, cur.y, cur.z]); } }
    p.fig.set(cur, dt); if (p.id === specId) p.fig.g.visible = true;
  }
  shots = shots.filter(s => {
    if (s.at > rt) return true; const c = s.p.cur; if (!c || c.x === undefined || rt - s.at > 700) return false; const d = S.lookDir(c.yaw, c.pitch), y = c.y + S.eyeH(c.cr) - .28, z = .5 + MUZZLE[s.w], m = [c.x + d[0] * z + Math.cos(c.yaw) * .13, y + d[1] * z, c.z + d[2] * z - Math.sin(c.yaw) * .13];
    snd.shot(s.w, m); if (s.w !== 5) fx.flash(...m, s.w > 2);
    for (let i = 0; i < s.ends.length; i += 4) { const e = s.ends.slice(i, i + 3), v = [e[0] - m[0], e[1] - m[1], e[2] - m[2]], l = Math.hypot(...v) || 1; if (s.w !== 5 && (i / 4) % 3 === 0) fx.tracer(m, e, s.p.team); if (s.ends[i + 3] === 0) { const o = [c.x, c.y + S.eyeH(c.cr), c.z], q = [e[0] - o[0], e[1] - o[1], e[2] - o[2]], L = Math.hypot(...q) || 1, r = S.rayWorld(o, q.map(k => k / L), L + .3); if (r.n) fx.impact(e, r.n, false); } else if (s.ends[i + 3] === 1) fx.impact(e, v.map(k => -k / l), true); if (i === 0 && s.ends[i + 3] !== 1 && Math.hypot(e[0] - cam.position.x, e[1] - cam.position.y, e[2] - cam.position.z) < 5) snd.ping(e); }
    return false;
  });
}
let specId = 0, seenAlive = false;
function camera(dt) {
  shake *= Math.exp(-dt * 7); const sh = shake * .02, jx = (Math.random() - .5) * sh, jy = (Math.random() - .5) * sh;
  if (pred && prev) {
    specId = 0; seenAlive = true; const a = clamp(acc / DT, 0, 1), L = k => prev[k] + (pred[k] - prev[k]) * a, y = L('y'); err.multiplyScalar(Math.exp(-dt * 12));
    if (eyeY === null || Math.abs(eyeY - y) > 1.2) eyeY = y; eyeY += (y - eyeY) * (pred.g ? Math.min(1, dt * 18) : 1); if (!pred.g) eyeY = y;
    cam.position.set(L('x') + err.x, eyeY + err.y + S.eyeH(L('cr')), L('z') + err.z); cam.rotation.set(clamp(pitch + rp, -1.55, 1.55) + jx, yaw + ry + jy, 0);
    const w = S.curWeapon(pred), z = pred.am && w.aim ? set.fov / w.aim : set.fov; aimK = cam.fov + (z - cam.fov) * Math.min(1, dt * (w.aim > 2 ? 30 : 16));
  } else if (joined && (seenAlive || [...ppl.values()].some(p => p.team === team && p.cur?.alive))) {
    const mates = [...ppl.values()].filter(p => p.team === team && p.cur?.alive); aimK = set.fov;
    if (mates.length) { const p = mates[spec % mates.length]; specId = p.id; specP.set(p.cur.x, p.cur.y + 1.55, p.cur.z); }
    const d = S.lookDir(yaw, clamp(pitch - .12, -1.3, 1.1)), b = d.map(v => -v), o = [specP.x, specP.y, specP.z], r = Math.max(.3, Math.min(3.2, S.rayWorld(o, b, 4).t - .25)); cam.position.set(o[0] + b[0] * r, Math.max(.2, o[1] + b[1] * r), o[2] + b[2] * r); cam.rotation.set(clamp(pitch - .12, -1.3, 1.1), yaw, 0);
  } else { specId = 0; const t = now() / 1000 * .05 + 2.6; cam.position.set(Math.sin(t) * 27, 11.5 + Math.sin(t * 2.1) * 2, Math.cos(t) * 21); cam.lookAt(0, 3.4, 0); aimK = 62; }
  if (Math.abs(cam.fov - aimK) > .01) { cam.fov = aimK; cam.updateProjectionMatrix(); }
  ears.x = cam.position.x; ears.y = cam.position.y; ears.z = cam.position.z; ears.yaw = cam.rotation.y;
}
const hudV = {}; const txt = (id, v) => { if (hudV[id] !== v) { hudV[id] = v; $(id).textContent = v; } };
let hudT = 0;
function hud(dt) {
  hmT = Math.max(0, hmT - dt); $('hm').style.opacity = Math.min(1, hmT * 9); vig = Math.max(0, vig - dt * 1.4); $('vig').style.opacity = Math.min(.85, vig + (alive && vit.hp < 30 ? .25 : 0));
  if (bigT > 0 && (bigT -= dt) <= 0) $('big').classList.remove('on');
  for (const i of [...$('dirs').children]) { const a = now() - i.t; if (a > 1100) i.remove(); else { i.style.opacity = 1 - a / 1100; i.style.transform = `rotate(${(yaw - i.a)}rad) translateY(-120px)`; } }
  const w = pred && S.curWeapon(pred), scoped = !!(pred?.am && w.aim > 2); $('scope').classList.toggle('on', scoped); $('x').style.display = pred && !scoped && w.id !== 4 ? '' : 'none';
  if (pred) $('x').style.setProperty('--g', (3 + Math.min(90, S.spreadOf(pred, w) * (innerHeight / 2) / Math.tan(cam.fov * Math.PI / 360))).toFixed(1) + 'px');
  if ((hudT += dt) < .08) return; hudT = 0; minimap();
  const left = Math.max(0, gs.l - (now() - gsT) / 1000), c = Math.ceil(left); txt('time', gs.ph === 'warm' ? '∞' : Math.floor(c / 60) + ':' + String(c % 60).padStart(2, '0')); txt('phase', { warm: 'Isınma', freeze: 'Hazırlık', live: 'Tur', end: 'Tur bitti', over: 'Maç bitti' }[gs.ph]); $('clock').classList.toggle('hot', gs.ph === 'freeze' || (gs.ph === 'live' && left < 15)); if (gs.ph === 'freeze' && c <= 3 && c !== hud.c) { hud.c = c; snd.tick(); }
  txt('s0', gs.sc[0]); txt('s1', gs.sc[1]);
  for (const t of [0, 1]) { const l = roster.filter(r => r[2] === t).map(r => r[0] === me ? alive : !!(gs.p?.find(a => a[0] === r[0])?.[9] & 1)).sort((a, b) => b - a), key = l.join(); if (hudV['al' + t] !== key) { hudV['al' + t] = key; $('al' + t).replaceChildren(...l.map(v => { const i = document.createElement('i'); if (!v) i.className = 'o'; return i; })); } }
  const cb = $('cap'), v = Math.abs(gs.c); cb.style.display = gs.ph === 'live' || gs.ph === 'end' ? '' : 'none'; cb.children[0].style.cssText = `width:${v}%;background:${gs.c >= 0 ? '#0f8b80' : '#c94c2b'}`; const ct = gs.q ? 'Fenerde çatışma var' : v > 0 ? `Fener: ${gs.c > 0 ? 'Poyraz' : 'Lodos'} %${Math.floor(v)}` : 'Fener boş'; if (hudV.cap !== ct) { hudV.cap = ct; cb.children[1].textContent = ct; }
  txt('hp', alive ? vit.hp : 0); txt('ar', alive ? vit.ar : 0); $('hp').parentNode.classList.toggle('low', vit.hp < 30); txt('mo', '₺' + vit.mo); txt('bm', '₺' + vit.mo);
  $('gun').style.visibility = pred ? '' : 'hidden'; if (pred) { txt('am', w.reload ? pred.a[pred.sl] : '—'); txt('mg', w.reload ? '/' + w.mag : ''); $('am').parentNode.classList.toggle('low', !!w.reload && pred.a[pred.sl] <= w.mag * .25); txt('wn', w.name + (pred.rl ? ' · dolduruluyor' : '')); const key = pred.w.join() + pred.sl; if (hudV.sl !== key) { hudV.sl = key; $('slots').replaceChildren(...pred.w.map((id, i) => { if (id < 0) return ''; const d = document.createElement('div'); d.textContent = `${i + 1} ${WEAPONS[id].name}`; if (i === pred.sl) d.className = 'on'; return d; }).filter(Boolean)); } }
  txt('net', `${Math.round(stats.fps)} fps · ${Math.round(rtt)} ms`);
  const hint = !pred ? (specId ? nameOf(specId) + ' izleniyor. Tıkla: sıradaki' : 'Yeni turu bekle') : vit.b && $('buy').hidden ? 'b' : ''; if (hudV.hint !== hint) { hudV.hint = hint; if (hint === 'b') { const b = document.createElement('b'); b.textContent = 'B'; $('hint').replaceChildren(b, ' silah al'); } else $('hint').textContent = hint; }
  if (!$('buy').hidden) { if (!vit.b) closeBuy(); [...$('items').children].forEach((b, n) => { const i = BUY[n], own = i === 'z' ? vit.ar >= 100 : pred?.w[WEAPONS[i].slot] === i; b.classList.toggle('own', own); b.disabled = own || (gs.ph !== 'warm' && vit.mo < cost(i)); }); }
}
let lastT = now(), slowT = 0, okN = 0;
function frame() {
  requestAnimationFrame(frame); const t = now(), raw = (t - lastT) / 1000; lastT = t; const dt = Math.min(raw, .1); stats.frames++;
  if (raw < .5) stats.fps += (1 / Math.max(raw, .001) - stats.fps) * .04;
  if (set.q === 'auto' && joined && raw < .3) { slowT = stats.fps < 45 ? slowT + raw : Math.max(0, slowT - raw); if (slowT > 2.5 && pr > .65) { pr = Math.max(.65, pr * .8); slowT = 0; stats.fps = 60; resize(); } }
  const dead = now() - lastShot; if (dead > 90) { const f = Math.exp(-dt * 8.5); rp *= f; ry *= f; }
  if (pred && ws?.ready && ws.readyState === 1 && now() - gsT < 3000) { acc = Math.min(acc + Math.min(raw, .25), .25); while (acc >= DT) { acc -= DT; command(); } } else acc = 0;
  if (outq.length && t - outT > 30) { if (ws?.ready && ws.bufferedAmount < 30000) { send({ y: 'i', i: outq.slice(-40), rt: off === null ? 0 : Math.round(t + off - delay) }); outT = t; } outq = []; }
  others(dt); if (joined) fx.frags(gs.f, dt); fx.update(dt); camera(dt); world.update(t / 1000, joined ? gs.c : 0);
  ren.clear(); ren.render(scene, cam);
  if (pred) { vm.update(dt, pred, S.curWeapon(pred), mdx, mdy, moving); mdx *= Math.exp(-dt * 20); mdy *= Math.exp(-dt * 20); ren.clearDepth(); ren.render(vm.scene, vm.cam); }
  if (joined) hud(dt);
}
requestAnimationFrame(frame);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { lastT = now(); acc = 0; if (want && !ws) { clearTimeout(retryT); connect(); } } });
addEventListener('online', () => { if (want && !ws) { clearTimeout(retryT); connect(); } });
// Yalnızca kendi bilgisayarımdaki testler için
if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.__t = { test, stats, S, K, get pred() { return pred; }, get gs() { return gs; }, get vit() { return vit; }, get ppl() { return ppl; }, get delay() { return delay; }, get rtt() { return rtt; }, get pr() { return pr; }, key: k => keys = k, look: (y, p) => { yaw = y; pitch = p; }, slot: s => pick(s), buy, start, cam, dropNet: () => ws?.close(), ren };
