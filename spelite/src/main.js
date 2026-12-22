import * as T from 'three';
import { Sim } from './sim.js';
import { CarModel, rbox } from './carmodel.js';
import { Sound } from './audio.js';
import { HALF, STARS, REPAIRS } from './level.js';
import { SUN, phys, onRoad } from './materials.js';
import { buildWorld } from './world.js';
import { buildProps } from './props.js';
import { buildFx, buildSkids } from './fx.js';
import { buildPost } from './post.js';

const $ = (id) => document.getElementById(id);
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const store = { get: (k) => { try { return +localStorage.getItem('tt_' + k) || 0; } catch { return 0; } }, set: (k, v) => { try { localStorage.setItem('tt_' + k, v); } catch { /* nav pieejams */ } } };
const fixedQ = new URLSearchParams(location.search).has('hq');

// ---------- Aina ----------
const renderer = new T.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
const scene = new T.Scene();
scene.fog = new T.Fog('#c98f66', 60, 620);
const camera = new T.PerspectiveCamera(62, 1, 0.25, 2200);
const sun = new T.DirectionalLight('#ffd3a0', 4.6);
sun.castShadow = true; scene.add(sun, sun.target);
const world = buildWorld(scene), sky = world.sky;
{ // apkārtnes gaisma un atspīdumi no tām pašām debesīm
  const env = new T.Scene(), s = sky.clone(); s.scale.setScalar(0.01); env.add(s);
  const pm = new T.PMREMGenerator(renderer), tm = renderer.toneMapping; scene.environment = pm.fromScene(env, 0.01, 0.1, 100).texture; scene.environmentIntensity = 0.8; renderer.toneMapping = tm; pm.dispose();
}

// Kvalitātes līmeņi; "Auto" sāk ar augstāko un pielāgojas telefonam
const LEVELS = [
  { n: 'Zema', dpr: 1, shadow: 1024, box: 34, post: null },
  { n: 'Vidēja', dpr: 1.25, shadow: 1024, box: 38, post: { samples: 0, rays: false } },
  { n: 'Augsta', dpr: 1.6, shadow: 2048, box: 46, post: { samples: 4, rays: false } },
  { n: 'Ultra', dpr: 2, shadow: 4096, box: 60, post: { samples: 4, rays: true } },
];
let auto = !localStorageGet('q'), level = auto ? (store.get('auto') || 4) - 1 : store.get('q') - 1, post = null, shadowBox = 60;
function localStorageGet(k) { return store.get(k); }
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, LEVELS[level].dpr);
  renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  if (post) { post.c.setPixelRatio(dpr); post.c.setSize(innerWidth, innerHeight); }
}
function applyLevel(l) {
  level = clamp(l, 0, 3); const L = LEVELS[level];
  if (post) post.dispose(); post = L.post ? buildPost(renderer, scene, camera, L.post) : null;
  const size = Math.min(L.shadow, renderer.capabilities.maxTextureSize); sun.shadow.mapSize.set(size, size); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  shadowBox = L.box; Object.assign(sun.shadow.camera, { left: -L.box, right: L.box, top: L.box, bottom: -L.box, near: 10, far: 260 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04; sun.shadow.radius = 1.6;
  world.veg.forEach((v) => { v.visible = level > 0; });
  // vājākiem telefoniem apkārtne ēnas nemet, tikai mašīna, rampas un priekšmeti
  for (const m of scene.children) if (m.isMesh && !m.isInstancedMesh && m.geometry.attributes.position.count > 6000) { m.userData.sh ??= m.castShadow; m.castShadow = m.userData.sh && level > 1; } resize();
}
addEventListener('resize', resize);
function render() {
  if (!post) { renderer.render(scene, camera); return; }
  const p = SV.copy(camera.position).addScaledVector(SUN, 800).project(camera), f = camera.getWorldDirection(SV2).dot(SUN);
  post.u.sun.value.set(p.x * 0.5 + 0.5, p.y * 0.5 + 0.5, f > 0 ? Math.min(1, f * 1.6) * clamp(1.8 - Math.hypot(p.x, p.y) * 0.7, 0, 1) : 0); post.u.t.value = (performance.now() % 1000) / 1000;
  post.c.render();
}
const SV = new T.Vector3(), SV2 = new T.Vector3();

// ---------- Spēles stāvoklis ----------
const sound = new Sound(), car = new CarModel();
scene.add(car.group);
const events = [];
const sim = new Sim((n, d) => events.push([n, d]));
const props = buildProps(scene, sim), syncProps = (f) => props.sync(f);
const fx = buildFx(scene), skids = buildSkids(scene), spark = fx.spark, explosion = fx.explosion;
const V1 = new T.Vector3(), V2 = new T.Vector3();

// zvaigznes un remonts
const starMeshes = (() => {
  const s = new T.Shape(); for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283 + Math.PI / 2, r = i % 2 ? 0.6 : 1.25; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  const g = new T.ExtrudeGeometry(s, { depth: 0.16, bevelSize: 0.16, bevelThickness: 0.16, bevelSegments: 5 }).translate(0, 0, -0.08), m = phys({ color: '#ffae12', emissive: '#ff8a00', emissiveIntensity: 0.55, metalness: 0.9, roughness: 0.2, clearcoat: 1 });
  return STARS.map((p) => { const o = new T.Mesh(g, m); o.position.set(...p); o.castShadow = true; scene.add(o); return o; });
})();
const repairMeshes = REPAIRS.map(([x, z]) => {
  const m = phys({ color: '#1fae4a', emissive: '#18c04a', emissiveIntensity: 0.7, roughness: 0.25, clearcoat: 1 }), o = new T.Group(); o.add(new T.Mesh(rbox(1.9, 0.62, 0.5, 0.12, 4), m), new T.Mesh(rbox(0.62, 1.9, 0.5, 0.12, 4), m)); o.children.forEach((c) => { c.castShadow = true; }); o.position.set(x, 1.7, z);
  const ring = new T.Mesh(new T.RingGeometry(2.6, 2.85, 64).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: new T.Color(0.3, 2.4, 0.8), transparent: true, opacity: 0.8 })); ring.position.set(x, 0.04, z); scene.add(o, ring); return o;
});

// ---------- Vadība ----------
const keys = {}, touch = {}, BTN = ['left', 'right', 'gas', 'brake', 'nitro'];
const KEYMAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'brake', KeyS: 'brake', Space: 'nitro', ShiftLeft: 'nitro' };
addEventListener('keydown', (e) => { if (KEYMAP[e.code]) { keys[KEYMAP[e.code]] = 1; e.preventDefault(); } if (e.code === 'KeyR') sim.recover(); if (e.code === 'Escape') back(); });
addEventListener('keyup', (e) => { if (KEYMAP[e.code]) keys[KEYMAP[e.code]] = 0; });
// pirksts drīkst slīdēt no pogas uz pogu
function readTouches(e) {
  for (const b of BTN) touch[b] = 0;
  for (const t of e.touches) { const el = document.elementFromPoint(t.clientX, t.clientY), k = el && el.closest('.key'); if (k) touch[k.id] = 1; }
  if (e.cancelable && !(e.target.closest && e.target.closest('button'))) e.preventDefault();
}
for (const n of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) document.addEventListener(n, readTouches, { passive: false });
for (const b of BTN) { $(b).addEventListener('mousedown', () => { touch[b] = 1; }); }
addEventListener('mouseup', () => BTN.forEach((b) => { touch[b] = 0; }));
addEventListener('contextmenu', (e) => e.preventDefault());

// ---------- Ekrāni ----------
let state = 'menu', shake = 0, slow = 1, hold = 0, endTimer = 0, smokeT = 0, lastUi = {};
const show = (id) => { for (const s of ['menu', 'paused', 'end']) $(s).classList.toggle('hidden', s !== id); $('hud').classList.toggle('hidden', state === 'menu' || state === 'end'); };
const m1 = (v) => v.toFixed(1).replace('.', ',') + ' m';
function menu() { state = 'menu'; sound.quiet(); const s = store.get('score'), j = store.get('jump'); $('rec').innerHTML = s || j ? `Rekords <b>${s}</b> punkti<br>Tālākais lēciens <b>${m1(j)}</b>` : 'Uzstādi savu pirmo rekordu!'; show('menu'); }
function start(mode) {
  sound.init(); events.length = 0; sim.start(mode); car.repair(scene); skids.clear(); syncProps(true); state = 'play'; endTimer = 0; slow = 1; camInit = false; $('toast').innerHTML = ''; show(null);
  $('time').classList.toggle('hidden', mode !== 'timed');
  toast(mode === 'timed' ? 'Aiziet!' : 'Brīvais brauciens', mode === 'timed' ? 'Pirmais tramplīns ir taisni priekšā' : 'Brauc, kur gribi');
}
function pause() { if (state !== 'play') return; state = 'paused'; sound.quiet(); show('paused'); }
function resume() { state = 'play'; sound.init(); show(null); $('time').classList.toggle('hidden', sim.mode !== 'timed'); }
// Android "atpakaļ" poga; false = var aizvērt lietotni
function back() { if (state === 'play') { pause(); return true; } if (state === 'paused') { resume(); return true; } if (state === 'end') { menu(); return true; } return false; }
function finishScreen(why) {
  state = 'end'; sound.quiet();
  const s = sim.stats, old = store.get('score'), rec = sim.mode === 'timed' && sim.score > old;
  if (rec) store.set('score', sim.score);
  $('endt').textContent = why === 'wreck' ? 'Mašīna beigta!' : 'Laiks beidzies!';
  $('ends').textContent = sim.score;
  $('endr').innerHTML = rec ? '<b>Jauns rekords!</b>' : sim.mode === 'timed' ? `Rekords <b>${old}</b>` : 'Brīvajā braucienā rekordu neskaita';
  $('endl').innerHTML = [['Tālākais lēciens', m1(s.bestJump)], ['Salto', s.flips], ['Sasisti priekšmeti', s.smashed], ['Zvaigznes', `${s.stars} no ${STARS.length}`]].map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('');
  show('end'); if (rec) sound.notes([523, 659, 784, 1047, 1319]);
}
function toast(a, b, bad) { $('toast').innerHTML = `<div class="${bad ? 'bad' : ''}"><b>${a}</b><span>${b || ''}</span></div>`; }
const tap = (id, f) => $(id).addEventListener('click', f);
tap('play', () => start('timed')); tap('free', () => start('free')); tap('pause', pause); tap('resume', resume); tap('again', () => start(sim.mode)); tap('again2', () => start(sim.mode)); tap('quit', menu); tap('quit2', menu); tap('reset', () => { if (state === 'play' && !sim.over) sim.recover(); });
tap('snd', () => { $('snd').textContent = 'Skaņa: ' + (sound.toggle() ? 'ieslēgta' : 'izslēgta'); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); sound.ctx && sound.ctx.suspend(); } });
window.gameBack = back; window.gamePause = () => { pause(); sound.ctx && sound.ctx.suspend(); };
const buzz = (ms) => { try { navigator.vibrate && navigator.vibrate(ms); } catch { /* nav */ } };

// ---------- Notikumi ----------
let knockT = 0;
function handle([n, d]) {
  if (n === 'hit') {
    const k = clamp((d.sev - 3) / 22, 0, 1);
    if (d.damage || (d.sev > 3.5 && !d.belly)) {
      car.dent(d.local, d.normal, clamp(0.06 + d.sev * 0.022, 0, 0.6) * (d.belly ? 0.35 : 1));
      if (d.sev > 11 && !d.belly) car.tear(d.local, scene, sim.car.velocity, k * 0.4);
      sound.crash(k); shake = Math.max(shake, 0.25 + k); buzz(20 + k * 90);
    } else if (performance.now() - knockT > 60) { knockT = performance.now(); sound.knock(); }
    if (d.v > 6) spark(d.world, d.damage ? 30 : 8, 4 + k * 8);
    if (d.damage > 3) for (let i = 0; i < 6; i++) fx.puff(d.world.x, d.world.y, d.world.z, rnd(-2, 2), rnd(0.5, 2), rnd(-2, 2), { size: 0.35, grow: 2, life: rnd(0.5, 1), color: '#8d7a69', alpha: 0.3 });
    if (d.sev > 14 && !d.belly && !sim.over) hold = 0.07;
  } else if (n === 'explode') {
    explosion(d.pos, d.big ? 1.6 : 1); sound.boom(); shake = 1.4; buzz(160);
    if (d.big) { for (const p of Object.values(car.parts)) if (!p.off) car.tear({ x: p.zone[0], y: p.zone[1], z: p.zone[2] }, scene, sim.car.velocity, 0); for (let i = 0; i < 7; i++) car.dent({ x: rnd(-0.9, 0.9), y: rnd(0, 0.8), z: rnd(-2, 2) }, new T.Vector3(rnd(-1, 1), -0.7, rnd(-0.6, 0.6)), 0.4); }
    else toast('BUUUM!', '+' + d.pts);
  } else if (n === 'smash') { if (d.prop.type === 'crate') { const q = d.prop.body.position; for (let i = 0; i < 2; i++) fx.puff(q.x, q.y, q.z, rnd(-2, 2), rnd(0, 2), rnd(-2, 2), { size: 0.4, life: 0.8, color: '#b08a5c', alpha: 0.28 }); } if (d.prop.type === 'crate' || d.prop.type === 'pin') sound.knock(); }
  else if (n === 'land') { sound.thud(); shake = Math.max(shake, 0.35); buzz(35); const p = sim.car.position; for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283; fx.puff(p.x + Math.cos(a) * 1.2, 0.3 + Math.max(0, p.y - 0.8), p.z + Math.sin(a) * 1.8, Math.cos(a) * rnd(3, 6), rnd(0.4, 1.6), Math.sin(a) * rnd(3, 6), { size: rnd(0.35, 0.7), grow: 2.4, life: rnd(0.7, 1.4), color: '#c08f62', alpha: 0.42, drag: 2.4 }); } }
  else if (n === 'jump') {
    const best = store.get('jump'), nr = d.clean && d.dist > best; if (nr) store.set('jump', d.dist.toFixed(2));
    const x = []; if (d.flips) x.push(d.flips > 1 ? d.flips + '× salto' : 'Salto'); if (d.spins) x.push(d.spins * 360 + '°');
    toast(d.clean ? m1(d.dist) + (x.length && d.clean ? ' + ' + x.join(' + ') : '') : 'Šķība piezemēšanās', `+${d.pts}${nr && best ? ' · tālākais lēciens!' : ''}`, !d.clean);
    if (d.clean) sound.notes(d.flips || nr ? [523, 659, 784, 1047] : [523, 784]);
  } else if (n === 'star') { sound.notes([784, 988, 1319]); spark({ x: d.pos[0], y: d.pos[1], z: d.pos[2] }, 60, 9, ['#ffb52b', '#fff0c0'], 9); toast(d.all ? 'Visas zvaigznes!' : 'Zvaigzne', d.all ? '+3250' : `+250 · nitro pilns · vēl ${d.left}`); }
  else if (n === 'repair') { car.repair(); sound.notes([392, 523, 659]); toast('Kā jauna!', 'Mašīna salabota'); }
  else if (n === 'recover') { camInit = false; }
  else if (n === 'over') { endTimer = d.why === 'wreck' ? 2.6 : 1.4; endWhy = d.why; if (d.why === 'time') { toast('Laiks!', ''); sound.notes([784, 587, 392]); } }
}
let endWhy = '';
// ēnu lauks seko mašīnai pa veseliem tekseļiem, lai malas neņirb
const LX = new T.Vector3().crossVectors(new T.Vector3(0, 1, 0), SUN).normalize(), LY = new T.Vector3().crossVectors(SUN, LX);
function aimSun(p) {
  const f = camera.getWorldDirection(SV), k = shadowBox * 0.55, tx = (shadowBox * 2) / sun.shadow.mapSize.x, c = sun.target.position.set(p.x + f.x * k, 0, p.z + f.z * k);
  const a = c.dot(LX), b = c.dot(LY); c.addScaledVector(LX, Math.round(a / tx) * tx - a).addScaledVector(LY, Math.round(b / tx) * tx - b); sun.position.copy(c).addScaledVector(SUN, 130);
}

// ---------- Kamera ----------
let camInit = false, camYaw = 0, orbit = 0;
const camPos = new T.Vector3(), camLook = new T.Vector3(), cp = new T.Vector3(), fwd = new T.Vector3();
function updateCamera(dt, real) {
  cp.copy(sim.car.interpolatedPosition);
  if (state === 'menu' || (state === 'end')) {
    orbit += real * 0.22; const r = 7.2;
    camera.position.set(cp.x + Math.sin(orbit + 2.4) * r, cp.y + 1.9, cp.z + Math.cos(orbit + 2.4) * r);
    camera.position.x = clamp(camera.position.x, -HALF + 1.5, HALF - 1.5); camera.position.z = clamp(camera.position.z, -HALF + 1.5, HALF - 1.5); if (state === 'end') camera.position.y = Math.max(1.6, cp.y + 2.3);
    // mašīna ekrāna labajā pusē, teksts kreisajā
    V1.set(cp.x, cp.y + 0.35, cp.z); camera.lookAt(V1); camera.fov = 46; camera.setViewOffset(innerWidth, innerHeight, -innerWidth * 0.25, 0, innerWidth, innerHeight); camera.updateProjectionMatrix(); return;
  }
  camera.clearViewOffset();
  fwd.set(0, 0, 1).applyQuaternion(car.group.quaternion);
  const v = sim.car.velocity, vs = Math.hypot(v.x, v.z);
  let yaw = Math.atan2(fwd.x, fwd.z); const air = sim.air && sim.clock - sim.air.t > 0.12;
  if (vs > 4 && (air || v.x * fwd.x + v.z * fwd.z > 0)) { const vy = Math.atan2(v.x, v.z), d = Math.atan2(Math.sin(vy - yaw), Math.cos(vy - yaw)); yaw = air ? vy : yaw + d * 0.45; }
  if (!camInit) camYaw = yaw;
  camYaw += Math.atan2(Math.sin(yaw - camYaw), Math.cos(yaw - camYaw)) * (1 - Math.exp(-(air ? 3 : 5.5) * dt));
  const dist = 7.4 + vs * 0.055 + (air ? 1.6 : 0), h = 2.9 + (air ? 0.5 : 0);
  V1.set(cp.x - Math.sin(camYaw) * dist, Math.max(cp.y + h, 1.2), cp.z - Math.cos(camYaw) * dist);
  V1.x = clamp(V1.x, -HALF + 0.6, HALF - 0.6); V1.z = clamp(V1.z, -HALF + 0.6, HALF - 0.6);
  V2.set(cp.x + Math.sin(camYaw) * 3.5, cp.y + 1, cp.z + Math.cos(camYaw) * 3.5);
  if (!camInit) { camPos.copy(V1); camLook.copy(V2); camInit = true; }
  // horizontāli kamera seko cieši, vertikāli mīkstāk
  camPos.x = V1.x; camPos.z = V1.z; camPos.y += (V1.y - camPos.y) * (1 - Math.exp(-7 * dt));
  camLook.x = V2.x; camLook.z = V2.z; camLook.y += (V2.y - camLook.y) * (1 - Math.exp(-11 * dt));
  camera.position.copy(camPos);
  shake = Math.max(0, shake - real * 2.2); const s = shake * shake * 0.35;
  camera.position.x += rnd(-s, s); camera.position.y += rnd(-s, s); camera.lookAt(camLook);
  const f = 60 + clamp(vs * 0.42, 0, 19) + (sim.boosting ? 7 : 0); camera.fov += (f - camera.fov) * (1 - Math.exp(-5 * real)); camera.updateProjectionMatrix();
}

// ---------- Kadrs ----------
const setUi = (id, v) => { if (lastUi[id] !== v) { lastUi[id] = v; $(id).textContent = v; } };
let shownScore = 0;
function updateHud() {
  shownScore = state === 'play' && sim.score > shownScore ? Math.min(sim.score, shownScore + Math.max(5, Math.ceil((sim.score - shownScore) * 0.15))) : sim.score;
  setUi('score', shownScore);
  setUi('sub', sim.mode === 'timed' ? 'Rekords ' + store.get('score') : 'Tālākais ' + m1(store.get('jump')));
  const t = Math.ceil(sim.time); setUi('time', `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`); $('time').classList.toggle('low', t <= 10 && !sim.over);
  setUi('speed', Math.round(Math.abs(sim.speed) * 3.6));
  const h = $('hbar').firstChild; h.style.transform = `scaleX(${sim.health / 100})`; h.style.background = sim.health > 55 ? '#5fd068' : sim.health > 25 ? '#ffc531' : '#ff4a3a';
  $('nbar').firstChild.style.transform = `scaleX(${sim.nitro / 100})`;
  for (const b of BTN) $(b).classList.toggle('on', !!(keys[b] || touch[b]));
}
function effects(dt) {
  const v = sim.vehicle, vel = sim.car.velocity, q = car.group.quaternion; let slip = 0;
  const side = V1.set(1, 0, 0).applyQuaternion(q).dot(vel), sp = Math.abs(sim.speed);
  const sliding = Math.abs(side) > 3.2 || (sim.input.brake && sim.speed > 6) || (sim.input.gas && sp < 6);
  v.wheelInfos.forEach((w, i) => {
    const on = w.isInContact && sliding && (i > 1 || Math.abs(side) > 3); if (on) slip = Math.max(slip, clamp(Math.abs(side) / 8 + 0.3, 0, 1));
    const h = w.raycastResult.hitPointWorld; skids.mark(i, h, on, clamp(0.35 + Math.abs(side) * 0.05, 0, 0.75));
    const road = h.y > 0.05 || onRoad(h.x, h.z, 0);
    if (w.isInContact && Math.random() < dt * (on ? 34 : sp > 9 && i > 1 ? (road ? 5 : 30) : 0)) fx.puff(h.x, h.y + 0.2, h.z, rnd(-0.8, 0.8) + vel.x * 0.18, rnd(0.4, 1.5), rnd(-0.8, 0.8) + vel.z * 0.18, { size: rnd(0.22, 0.42), grow: road ? 3 : 4, life: rnd(0.7, 1.5), color: road ? (on ? '#c9c4c0' : '#a88f78') : '#c08a58', alpha: on ? 0.4 : road ? 0.12 : 0.32, drag: 1.5 });
    if (!road && w.isInContact) car.dirt.value = Math.min(0.85, car.dirt.value + dt * sp * 0.0006);
  });
  if (sim.boosting) { for (const x of [-0.5, 0.5]) for (let k = 0; k < 3; k++) { V1.set(x, -0.15, -2.35 - k * 0.22).applyQuaternion(q).add(car.group.position); V2.set(0, 0, -5).applyQuaternion(q); fx.puff(V1.x, V1.y, V1.z, V2.x + vel.x, V2.y + vel.y, V2.z + vel.z, { size: rnd(0.12, 0.2) * (1 - k * 0.2), grow: 0.3, life: rnd(0.06, 0.13), color: k ? '#2a7dff' : '#a8dcff', alpha: 0.9, fire: 1, drag: 0 }); } fx.light.color.set('#4aa0ff'); fx.light.position.copy(V1); fx.flash = Math.max(fx.flash, 0.22); }
  // jo vairāk sasists, jo vairāk dūmo
  if (sim.health < 60) { smokeT -= dt; if (smokeT < 0) { smokeT = 0.03 + sim.health * 0.002; V1.set(rnd(-0.3, 0.3), 0.5, 1.4).applyQuaternion(q).add(car.group.position); const fire = sim.health < 25 && Math.random() < 0.55; fx.puff(V1.x, V1.y, V1.z, vel.x * 0.4 + rnd(-0.4, 0.4), rnd(1.5, 2.8), vel.z * 0.4 + rnd(-0.4, 0.4), { size: rnd(0.2, 0.38), grow: fire ? 0.6 : 3.4, life: fire ? 0.4 : rnd(0.9, 1.8), color: fire ? '#ff8420' : sim.health < 30 ? '#24201f' : '#8b8683', alpha: fire ? 0.9 : 0.42, fire: fire ? 1 : 0, g: -0.6 }); } }
  sound.update(sim.speed, sim.input.gas || sim.boosting, slip, sim.grounded === 0, sim.boosting);
}

let last = performance.now(), slowFrames = 0, frames = 0, acc = 0;
function quality(real) { // Auto: ja telefons netiek līdzi, pakāpjas zemāk
  if (fixedQ || !auto || state !== 'play' || real >= 0.1) { if (real < 0.1) return; }
  if (fixedQ || !auto || state !== 'play' || sim.clock < 1) return;
  acc += real; frames++; if (acc < 1.5) return;
  const fps = frames / acc; acc = frames = 0; slowFrames = fps < 47 ? slowFrames + (fps < 30 ? 2 : 1) : 0;
  if (slowFrames >= 2 && level > 0) { slowFrames = -1; applyLevel(level - 1); store.set('auto', level + 1); qLabel(); }
}
const qLabel = () => { for (const e of document.querySelectorAll('.gfx')) e.textContent = 'Grafika: ' + (auto ? `Auto (${LEVELS[level].n})` : LEVELS[level].n); };
for (const e of document.querySelectorAll('.gfx')) e.addEventListener('click', () => { if (auto) { auto = false; applyLevel(3); } else if (level > 0) applyLevel(level - 1); else { auto = true; applyLevel(3); store.set('auto', 0); } store.set('q', auto ? 0 : level + 1); qLabel(); });
function frame(now) {
  const real = Math.min(0.1, (now - last) / 1000); last = now; quality(real);
  if (state !== 'paused') tick(real);
  render();
}
function tick(real) {
  let dt = real;
  if (state === 'play') {
    for (const b of BTN) sim.input[b] = keys[b] || touch[b] ? 1 : 0;
    // palēninājums lielos lēcienos
    const a = sim.air, big = a && sim.clock - a.t > 0.35 && sim.car.position.y > 5.5 && !sim.over;
    slow += ((big ? 0.55 : endTimer > 0 ? 0.5 : 1) - slow) * (1 - Math.exp(-6 * real));
    if (hold > 0) { hold -= real; dt = real * 0.08; } else dt = real * slow;
  } else if (state === 'menu') for (const b of BTN) sim.input[b] = 0;
  if (state === 'menu') { if (sim.car.position.z > -90 || sim.over || sim.health < 100) { sim.start('free'); car.repair(scene); skids.clear(); syncProps(true); events.length = 0; } }
  sim.step(dt);
  while (events.length) { const e = events.shift(); if (state !== 'menu') handle(e); }
  car.group.position.copy(sim.car.interpolatedPosition); car.group.quaternion.copy(sim.car.interpolatedQuaternion);
  sim.vehicle.wheelInfos.forEach((w, i) => { const c = w.chassisConnectionPointLocal, o = car.wheels[i]; o.steer.position.set(c.x, c.y - w.suspensionLength, c.z); o.steer.rotation.y = w.steering; o.spin.rotation.x += (sim.speed / 0.42) * dt * (sim.input.brake && sim.speed > 6 && i > 1 ? 0.15 : 1); });
  car.tail.emissiveIntensity = sim.input.brake ? 7 : 1.5;
  if (post) post.u.blur.value += ((state === 'play' ? clamp((Math.abs(sim.speed) - 24) / 30, 0, 0.7) + (sim.boosting ? 0.4 : 0) : 0) - post.u.blur.value) * 0.12;
  syncProps(false);
  const t = performance.now() / 1000;
  starMeshes.forEach((o, i) => { o.visible = !sim.stars[i].got; o.rotation.y = t * 1.8 + i; o.position.y = STARS[i][1] + Math.sin(t * 2 + i) * 0.2 + 0.3; });
  repairMeshes.forEach((o, i) => { o.visible = sim.repairs[i].wait <= 0; o.rotation.y = t * 1.5; });
  if (state === 'play') { effects(dt); updateHud(); }
  fx.tick(dt); props.carBlob(car.group.position, car.group.quaternion, 0); world.tick(t); car.tick(dt, scene);
  updateCamera(dt, real);
  const p = car.group.position; aimSun(p); sky.position.set(camera.position.x, 0, camera.position.z);
  if (state === 'play' && sim.over) { endTimer -= real; if (endTimer <= 0) finishScreen(endWhy); }
}
applyLevel(level); qLabel(); menu(); syncProps(true); $('load').remove();
renderer.setAnimationLoop(frame);
window.__t = { cam: camera, scene, sim, car, start, tick, handle, render, applyLevel, info: renderer.info, stop: () => renderer.setAnimationLoop(null), get state() { return state; }, get level() { return level; } };
