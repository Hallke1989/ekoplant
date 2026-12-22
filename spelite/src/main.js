import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Sim } from './sim.js';
import { CarModel } from './carmodel.js';
import { Sound } from './audio.js';
import { HALF, RAMPS, TABLE, rampY, STARS, REPAIRS } from './level.js';

const $ = (id) => document.getElementById(id);
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const store = { get: (k) => { try { return +localStorage.getItem('tt_' + k) || 0; } catch { return 0; } }, set: (k, v) => { try { localStorage.setItem('tt_' + k, v); } catch { /* nav pieejams */ } } };
const fixedQ = new URLSearchParams(location.search).has('hq');

// ---------- Aina ----------
const renderer = new T.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
const scene = new T.Scene();
const FOG = new T.Color('#f3b27a');
scene.fog = new T.Fog(FOG, 110, 430);
const camera = new T.PerspectiveCamera(62, 1, 0.3, 900);
scene.add(new T.HemisphereLight('#bcd9ff', '#c98a55', 1.5));
const sun = new T.DirectionalLight('#ffe0ad', 3.4);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 10, far: 190 });
sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05;
const SUN = new T.Vector3(-0.62, 0.62, 0.5).normalize();
scene.add(sun, sun.target);

let ratio = Math.min(window.devicePixelRatio || 1, 2);
function resize() { renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

const mat = (o) => new T.MeshStandardMaterial({ flatShading: true, roughness: 0.85, metalness: 0, ...o });
const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };

function buildSky() {
  const sky = new T.Mesh(new T.SphereGeometry(700, 24, 14), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false, uniforms: { s: { value: SUN } },
    vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `varying vec3 p; uniform vec3 s; void main(){ vec3 d = normalize(p); float h = max(d.y,0.);
      vec3 c = mix(vec3(.96,.67,.42), vec3(.93,.78,.62), smoothstep(0.,.12,h)); c = mix(c, vec3(.33,.62,.78), smoothstep(.08,.42,h)); c = mix(c, vec3(.12,.36,.6), smoothstep(.4,1.,h));
      float a = max(dot(d, normalize(vec3(s.x,.22,s.z))),0.); c += vec3(1.,.75,.4)*pow(a,14.)*.45; c = mix(c, vec3(1.,.95,.8), smoothstep(.9965,.9975,a)); gl_FragColor = vec4(c,1.); }`,
  }));
  sky.renderOrder = -1; scene.add(sky); return sky;
}
const sky = buildSky();

function buildGround() {
  const S = 2048, span = HALF * 2, k = S / span, X = (x) => (x + HALF) * k;
  // tekstūra: u = x, v = -z
  const tex = canvasTex(S, S, (g) => {
    g.fillStyle = '#d7995c'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '120,70,35' : '255,214,150'},${rnd(0.03, 0.1)})`; g.beginPath(); g.ellipse(rnd(0, S), rnd(0, S), rnd(6, 60), rnd(4, 26), rnd(0, 3), 0, 7); g.fill(); }
    const road = (x0, z0, x1, z1, w) => {
      const x = X(Math.min(x0, x1) - (x0 === x1 ? w / 2 : 0)), y = X(Math.min(z0, z1) - (z0 === z1 ? w / 2 : 0)), W = (x0 === x1 ? w : Math.abs(x1 - x0)) * k, H = (z0 === z1 ? w : Math.abs(z1 - z0)) * k;
      g.fillStyle = '#4b4a55'; g.fillRect(x, y, W, H);
      g.fillStyle = '#f3e6cf'; if (x0 === x1) { g.fillRect(x + 4, y, 4, H); g.fillRect(x + W - 8, y, 4, H); } else { g.fillRect(x, y + 4, W, 4); g.fillRect(x, y + H - 8, W, 4); }
      g.fillStyle = '#ffc531'; const L = Math.max(W, H); for (let q = 14; q < L - 20; q += 58) x0 === x1 ? g.fillRect(x + W / 2 - 3, y + q, 6, 28) : g.fillRect(x + q, y + H / 2 - 3, 28, 6);
    };
    road(-112, 92, 112, 92, 15); road(-112, -84, 112, -84, 13); road(72, -118, 72, 118, 17); road(-70, -118, -70, 118, 13); road(0, -120, 0, 118, 15); road(-112, -14, 112, -14, 11);
    // starta līnija
    for (let i = 0; i < 16; i++) for (let j = 0; j < 3; j++) { g.fillStyle = (i + j) % 2 ? '#fff' : '#1d1a2b'; g.fillRect(X(-7.5) + i * 7.7, X(-102) + j * 7.7, 7.8, 7.8); }
    // stāvvieta
    g.fillStyle = '#5a5863'; g.fillRect(X(26), X(4), 26 * k, 18 * k); g.fillStyle = '#f3e6cf'; for (let i = 0; i < 8; i++) g.fillRect(X(28.3 + i * 3.4), X(6), 3, 8 * k);
    for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(20,16,30,${rnd(0.02, 0.07)})`; g.fillRect(rnd(0, S), rnd(0, S), rnd(2, 26), rnd(2, 26)); }
  });
  tex.flipY = false;
  const g = new T.PlaneGeometry(span, span); g.rotateX(-Math.PI / 2);
  // PlaneGeometry: v krīt līdz ar z; tekstūrā y aug līdz ar z
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
  const m = new T.Mesh(g, new T.MeshStandardMaterial({ map: tex, roughness: 0.95 })); m.receiveShadow = true; scene.add(m);
  const far = new T.Mesh(new T.CircleGeometry(620, 40).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: '#d7995c', roughness: 1 })); far.position.y = -0.12; scene.add(far);
}
buildGround();

function buildRamps() {
  const chevron = canvasTex(256, 256, (g) => {
    g.fillStyle = '#f4ead6'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#e5261f';
    for (const y of [0, 128]) { g.beginPath(); g.moveTo(0, y + 74); g.lineTo(128, y + 10); g.lineTo(256, y + 74); g.lineTo(256, y + 128); g.lineTo(128, y + 64); g.lineTo(0, y + 128); g.fill(); }
  });
  chevron.wrapS = chevron.wrapT = T.RepeatWrapping;
  const top = mat({ map: chevron, roughness: 0.6, side: T.DoubleSide }), side = mat({ color: '#2f6f86', side: T.DoubleSide }), lip = mat({ color: '#ffc531' });
  for (const r of RAMPS) {
    const g = new T.Group(); g.position.set(r.x, 0, r.z); g.rotation.y = r.yaw; scene.add(g);
    const N = 16, h = r.w / 2, tp = [], tu = [], ti = [], sp = [];
    for (let i = 0; i <= N; i++) { const t = i / N, y = rampY(r, t) + 0.012, z = t * r.len; tp.push(-h, y, z, h, y, z); tu.push(0, -z / 5, 1, -z / 5); if (i < N) { const a = i * 2; ti.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
    if (r.kind === 'down') for (let i = 0; i < tu.length; i += 2) tu[i + 1] *= 1;
    const tg = new T.BufferGeometry(); tg.setAttribute('position', new T.Float32BufferAttribute(tp, 3)); tg.setAttribute('uv', new T.Float32BufferAttribute(tu, 2)); tg.setIndex(ti); tg.computeVertexNormals();
    const tri = (a, b, c) => sp.push(...a, ...b, ...c);
    for (const s of [-h, h]) for (let i = 0; i < N; i++) { const a = i / N, b = (i + 1) / N, A = [s, 0, a * r.len], B = [s, 0, b * r.len], C = [s, rampY(r, b), b * r.len], D = [s, rampY(r, a), a * r.len]; tri(A, B, C); tri(A, C, D); }
    const ze = r.kind === 'up' ? r.len : 0; tri([-h, 0, ze], [h, 0, ze], [h, r.h, ze]); tri([-h, 0, ze], [h, r.h, ze], [-h, r.h, ze]);
    const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute(sp, 3)); sg.computeVertexNormals();
    for (const [geo, m] of [[tg, top], [sg, side]]) { const q = new T.Mesh(geo, m); q.castShadow = q.receiveShadow = true; g.add(q); }
    const e = new T.Mesh(new T.BoxGeometry(r.w + 0.2, 0.22, 0.2), lip); e.position.set(0, r.h - 0.1, ze + (r.kind === 'up' ? 0.06 : -0.06)); e.castShadow = true; g.add(e);
    if (r.kind === 'up' && r.h > 1.5) for (const s of [-1, 1]) { // karogi
      const pole = new T.Mesh(new T.CylinderGeometry(0.07, 0.07, 4.5), mat({ color: '#f4ead6' })); pole.position.set(s * (h + 0.4), r.h + 1.2, ze); pole.castShadow = true;
      const flag = new T.Mesh(new T.BoxGeometry(0.05, 0.9, 1.6), mat({ color: s > 0 ? '#ffc531' : '#e5261f' })); flag.position.set(s * (h + 0.4), r.h + 3, ze - 0.85); g.add(pole, flag);
    }
  }
  const { base: a, top: t, h } = TABLE, f = new T.CylinderGeometry(t * Math.SQRT2, a * Math.SQRT2, h, 4, 1).rotateY(Math.PI / 4), m = new T.Mesh(f, mat({ color: '#2f8a83' }));
  m.position.set(TABLE.x, h / 2 + 0.01, TABLE.z); m.castShadow = m.receiveShadow = true; scene.add(m);
  const cap = new T.Mesh(new T.PlaneGeometry(t * 2, t * 2).rotateX(-Math.PI / 2), mat({ map: chevron })); cap.position.set(TABLE.x, h + 0.03, TABLE.z); cap.receiveShadow = true; scene.add(cap);
}
buildRamps();

// krāsaina ģeometrija vienā zīmēšanas reizē
const tinted = (geo, color) => { const g = geo.index ? geo.toNonIndexed() : geo, c = new T.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new T.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; };
const boxAt = (w, h, l, x, y, z, c) => tinted(new T.BoxGeometry(w, h, l).translate(x, y, z), c);

function buildScenery() {
  const parts = [], far = [];
  for (let i = -HALF; i < HALF; i += 5) { // barjera
    const c = ((i + HALF) / 5) % 2 ? '#f4ead6' : '#e5261f', m = i + 2.5;
    parts.push(boxAt(5, 1.5, 1, m, 0.75, HALF + 0.5, c), boxAt(5, 1.5, 1, m, 0.75, -HALF - 0.5, c), boxAt(1, 1.5, 5, HALF + 0.5, 0.75, m, c), boxAt(1, 1.5, 5, -HALF - 0.5, 0.75, m, c));
  }
  const cactus = (x, z, s) => { const c = '#3f7d4e', q = (r, h, dx, y) => parts.push(tinted(new T.CylinderGeometry(r * s, r * s * 1.05, h * s, 7).translate(x + dx * s, y * s, z), c)); q(0.5, 5, 0, 2.5); q(0.3, 2, 1.3, 3.2); q(0.3, 1.6, -1.2, 2.5); parts.push(boxAt(1.4 * s, 0.5 * s, 0.5 * s, x + 0.6 * s, 2.4 * s, z, c), boxAt(1.3 * s, 0.5 * s, 0.5 * s, x - 0.6 * s, 1.9 * s, z, c)); };
  let seed = 7; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 64; i++) {
    const a = R() * 6.283, d = 190 + R() * 90, x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (R() < 0.6) cactus(x, z, 1 + R() * 0.9);
    else { const s = 2 + R() * 6; parts.push(tinted(new T.DodecahedronGeometry(s).scale(1, 0.7, 1.2).rotateY(R() * 6).translate(x, s * 0.3, z), R() < 0.5 ? '#b56a3f' : '#c47d4c')); }
  }
  for (let i = 0; i < 26; i++) { // galdkalni
    const a = (i / 26) * 6.283 + R() * 0.15, d = 330 + R() * 130, r = 26 + R() * 44, h = 34 + R() * 70, x = Math.cos(a) * d, z = Math.sin(a) * d; let y = 0;
    [['#a9552f', 1.25, 0.35], ['#c26a3b', 0.95, 0.4], ['#8f4629', 0.88, 0.1], ['#d28450', 0.8, 0.25]].forEach(([c, k, f]) => { const hh = h * f; far.push(tinted(new T.CylinderGeometry(r * k * 0.88, r * k, hh, 9).rotateY(i + k).translate(x, y + hh / 2, z), c)); y += hh; });
  }
  // tribīne un starta vārti
  for (let i = 0; i < 6; i++) parts.push(boxAt(46, 1.3 * (i + 1), 2.4, -36, 0.65 * (i + 1), -HALF - 5 - i * 2.4, i % 2 ? '#2f6f86' : '#e9dcc3'));
  for (const [x, w] of [[-9, 1], [9, 1]]) parts.push(boxAt(w, 9, w, x, 4.5, -101, '#2b2838'));
  parts.push(boxAt(19, 2.4, 0.9, 0, 9, -101, '#e5261f'));
  for (let i = 0; i < 18; i++) for (let j = 0; j < 2; j++) parts.push(boxAt(1, 0.5, 1, -8.5 + i, 10.5 + j * 0.5, -101, (i + j) % 2 ? '#fff' : '#1d1a2b'));
  const crowdC = ['#e5261f', '#ffc531', '#37a0c8', '#f4ead6', '#5fae5b', '#8a4fa3'];
  for (let i = 0; i < 6; i++) for (let k = 0; k < 28; k++) if (R() < 0.75) parts.push(boxAt(0.8, 1.2, 0.6, -57.5 + k * 1.6 + R() * 0.5, 1.3 * (i + 1) + 0.6, -HALF - 5 - i * 2.4, crowdC[(R() * 6) | 0]));
  const a = new T.Mesh(mergeGeometries(parts), mat({ vertexColors: true })); a.receiveShadow = true; scene.add(a);
  scene.add(new T.Mesh(mergeGeometries(far), mat({ vertexColors: true })));
  const sign = canvasTex(1024, 128, (g) => { g.fillStyle = '#e5261f'; g.fillRect(0, 0, 1024, 128); g.fillStyle = '#fff4e2'; g.font = 'italic 900 92px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('TRAKIE TRAMPLĪNI', 512, 68, 960); });
  const sm = new T.Mesh(new T.PlaneGeometry(18, 2.2), new T.MeshBasicMaterial({ map: sign })); sm.position.set(0, 9, -101.5); sm.rotation.y = Math.PI; scene.add(sm);
}
buildScenery();

// ---------- Spēles stāvoklis ----------
const sound = new Sound(), car = new CarModel();
scene.add(car.group);
const events = [];
const sim = new Sim((n, d) => events.push([n, d]));

// ---------- Priekšmeti (instancēti) ----------
const instanced = {};
(function buildProps() {
  const wood = canvasTex(128, 128, (g) => { g.fillStyle = '#c98d4b'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#8f5c2a'; for (const y of [30, 62, 94]) g.fillRect(0, y, 128, 3); g.fillStyle = '#a86f35'; g.fillRect(0, 0, 128, 15); g.fillRect(0, 113, 128, 15); g.fillRect(0, 0, 15, 128); g.fillRect(113, 0, 15, 128); g.save(); g.translate(64, 64); g.rotate(-0.785); g.fillRect(-68, -8, 136, 16); g.restore(); });
  const cyl = (r0, r1, h, y, c, n = 12) => tinted(new T.CylinderGeometry(r0, r1, h, n).translate(0, y, 0), c);
  const vc = () => mat({ vertexColors: true, roughness: 0.55 });
  const ballTex = canvasTex(256, 128, (g) => { ['#e5261f', '#fff4e2', '#ffc531', '#fff4e2', '#37a0c8', '#fff4e2'].forEach((c, i) => { g.fillStyle = c; g.fillRect((i * 256) / 6, 0, 43, 128); }); });
  const wheels = (hx, zs, r) => zs.flatMap((z) => [-1, 1].map((s) => tinted(new T.CylinderGeometry(r, r, 0.3, 12).rotateZ(Math.PI / 2).translate(s * hx, 0, z), '#17171b')));
  const drop = (geos, y) => { const g = mergeGeometries(geos); return g.translate(0, y, 0); };
  // parastās mašīnas un autobusi: balts = instances krāsa
  const carG = mergeGeometries([boxAt(1.84, 0.58, 4.2, 0, -0.05, 0, '#ffffff'), tinted(new T.CylinderGeometry(0.86, 1.16, 0.52, 4).rotateY(Math.PI / 4).scale(1, 1, 1.42).translate(0, 0.49, -0.2), '#22384f'), boxAt(1.2, 0.06, 1.7, 0, 0.77, -0.2, '#ffffff'), boxAt(1.7, 0.16, 0.1, 0, -0.2, 2.12, '#2a2a30'), boxAt(1.7, 0.16, 0.1, 0, -0.2, -2.12, '#2a2a30'), ...[-0.6, 0.6].flatMap((x) => [boxAt(0.34, 0.13, 0.06, x, 0.06, 2.11, '#fff3c4'), boxAt(0.36, 0.12, 0.06, x, 0.08, -2.11, '#c01812')]), ...drop2(wheels(0.82, [1.3, -1.3], 0.36), -0.26)]);
  function drop2(l, y) { return l.map((g) => g.translate(0, y, 0)); }
  const busG = mergeGeometries([boxAt(2.5, 2.3, 9.2, 0, 0.25, 0, '#ffffff'), boxAt(2.56, 0.75, 8.4, 0, 0.75, -0.1, '#22384f'), boxAt(2.3, 0.95, 0.1, 0, 0.6, 4.6, '#22384f'), boxAt(2.56, 0.14, 9.26, 0, -0.35, 0, '#f4ead6'), ...[-3, -1, 1, 3].map((z) => boxAt(2.6, 0.75, 0.16, 0, 0.75, z, '#ffffff')), ...drop2(wheels(1.12, [2.9, -2.7], 0.5), -0.9)]);
  const defs = {
    crate: [new T.BoxGeometry(1.3, 1.3, 1.3), mat({ map: wood })],
    barrel: [mergeGeometries([cyl(0.45, 0.45, 1.25, 0, '#3587a8'), cyl(0.48, 0.48, 0.07, 0.25, '#f4ead6'), cyl(0.48, 0.48, 0.07, -0.25, '#f4ead6')]), vc()],
    boom: [mergeGeometries([cyl(0.45, 0.45, 1.25, 0, '#e5261f'), cyl(0.47, 0.47, 0.34, 0, '#ffc531'), cyl(0.48, 0.48, 0.07, 0.5, '#1d1a2b'), cyl(0.48, 0.48, 0.07, -0.5, '#1d1a2b')]), vc()],
    cone: [mergeGeometries([cyl(0.05, 0.25, 0.74, 0.03, '#ff6a1f', 10), cyl(0.12, 0.19, 0.18, 0.06, '#fff', 10), boxAt(0.56, 0.06, 0.56, 0, -0.37, 0, '#ff6a1f')]), vc()],
    pin: [mergeGeometries([tinted(new T.LatheGeometry([[0, -1.5], [0.3, -1.5], [0.52, -0.75], [0.46, -0.1], [0.22, 0.6], [0.2, 0.82], [0.32, 1.15], [0.25, 1.42], [0, 1.5]].map((p) => new T.Vector2(...p)), 14), '#fff8ec'), cyl(0.235, 0.265, 0.12, 0.5, '#e5261f', 14), cyl(0.215, 0.215, 0.1, 0.72, '#e5261f', 14)]), vc()],
    car: [carG, vc()], bus: [busG, vc()],
    ball: [new T.SphereGeometry(2.2, 24, 16), new T.MeshStandardMaterial({ map: ballTex, roughness: 0.35 })],
  };
  const tints = ['#4aa3c4', '#f2b632', '#6bb36a', '#e8e0d0', '#d9683a', '#8f6bb0'];
  for (const [type, [g, m]] of Object.entries(defs)) {
    const list = sim.props.filter((p) => p.type === type), im = new T.InstancedMesh(g, m, list.length);
    im.castShadow = im.receiveShadow = true; im.frustumCulled = false;
    if (type === 'car' || type === 'bus') list.forEach((p, i) => im.setColorAt(i, new T.Color(tints[p.tint % 6])));
    scene.add(im); instanced[type] = { im, list };
  }
})();
const M = new T.Matrix4(), Q = new T.Quaternion(), P3 = new T.Vector3(), ONE = new T.Vector3(1, 1, 1), ZERO = new T.Vector3(0, 0, 0);
function syncProps(force) {
  for (const { im, list } of Object.values(instanced)) {
    let dirty = force;
    list.forEach((p, i) => {
      if (!force && p.body.sleepState === 2 && p.wasAsleep) return;
      p.wasAsleep = p.body.sleepState === 2; dirty = true;
      const b = p.wasAsleep ? [p.body.position, p.body.quaternion] : [p.body.interpolatedPosition, p.body.interpolatedQuaternion];
      M.compose(P3.copy(b[0]), Q.copy(b[1]), p.dead ? ZERO : ONE); im.setMatrixAt(i, M);
    });
    if (dirty) im.instanceMatrix.needsUpdate = true;
  }
}

// zvaigznes un remonts
const starMeshes = (() => {
  const s = new T.Shape(); for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283 + Math.PI / 2, r = i % 2 ? 0.62 : 1.4; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  const g = new T.ExtrudeGeometry(s, { depth: 0.35, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 1 }).translate(0, 0, -0.17), m = mat({ color: '#ffc531', emissive: '#ff9d00', emissiveIntensity: 0.55, roughness: 0.3 });
  return STARS.map((p) => { const o = new T.Mesh(g, m); o.position.set(...p); o.castShadow = true; scene.add(o); return o; });
})();
const repairMeshes = REPAIRS.map(([x, z]) => {
  const g = mergeGeometries([boxAt(2, 0.65, 0.65, 0, 0, 0, '#5fe07a'), boxAt(0.65, 2, 0.65, 0, 0, 0, '#5fe07a')]), o = new T.Mesh(g, mat({ vertexColors: true, emissive: '#1f8a3a', emissiveIntensity: 0.6 })); o.position.set(x, 1.7, z); o.castShadow = true;
  const ring = new T.Mesh(new T.RingGeometry(2.5, 3, 28).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#5fe07a' })); ring.position.set(x, 0.03, z); scene.add(o, ring); return o;
});

// ---------- Daļiņas ----------
class Pool {
  constructor(n, geo, material) { this.im = new T.InstancedMesh(geo, material, n); this.im.frustumCulled = false; this.p = Array.from({ length: n }, () => ({ life: 0 })); this.i = 0; for (let k = 0; k < n; k++) { this.im.setMatrixAt(k, M.makeScale(0, 0, 0)); this.im.setColorAt(k, new T.Color('#fff')); } scene.add(this.im); }
  add(x, y, z, vx, vy, vz, size, life, color, grow = 1, g = 0) { const q = this.p[this.i]; Object.assign(q, { x, y, z, vx, vy, vz, size, life, max: life, grow, g, r: rnd(0, 6) }); this.im.setColorAt(this.i, C1.set(color)); this.im.instanceColor.needsUpdate = true; this.i = (this.i + 1) % this.p.length; }
  tick(dt) {
    this.p.forEach((q, i) => {
      if (q.life <= 0) return;
      q.life -= dt; q.vy -= q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.y < 0.05) { q.y = 0.05; q.vy *= -0.4; }
      const t = 1 - Math.max(0, q.life) / q.max, s = q.life <= 0 ? 0 : q.size * (1 + q.grow * t) * Math.min(1, (1 - t) * 2.2);
      M.compose(P3.set(q.x, q.y, q.z), Q.setFromAxisAngle(UPV, q.r + t), V1.set(s, s, s)); this.im.setMatrixAt(i, M);
    });
    this.im.instanceMatrix.needsUpdate = true;
  }
}
const C1 = new T.Color(), UPV = new T.Vector3(0, 1, 0), V1 = new T.Vector3(), V2 = new T.Vector3();
const puffs = new Pool(190, new T.IcosahedronGeometry(1, 0), mat({ roughness: 1 }));
const sparks = new Pool(150, new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ toneMapped: false }));
const spark = (p, n, sp, cols = ['#ffd36b', '#ff9a3c', '#fff3c4']) => { for (let i = 0; i < n; i++) sparks.add(p.x, p.y, p.z, rnd(-sp, sp), rnd(0.5, sp), rnd(-sp, sp), rnd(0.05, 0.13), rnd(0.3, 0.8), cols[i % cols.length], 0, 14); };
function explosion(p, k) {
  for (let i = 0; i < 26 * k; i++) puffs.add(p.x + rnd(-1, 1), p.y + rnd(0, 1.5), p.z + rnd(-1, 1), rnd(-7, 7), rnd(1, 9), rnd(-7, 7), rnd(0.35, 0.8) * k, rnd(0.5, 1.5), ['#ffd257', '#ff8a24', '#f0441e', '#4a4148', '#6b6068'][i % 5], 1.3, -1);
  spark(p, 40, 15);
}

// bremžu pēdas
const skids = (() => {
  const N = 700, pos = new Float32Array(N * 18), g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3));
  const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: '#1b1820', transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: T.DoubleSide })); m.frustumCulled = false; scene.add(m);
  let i = 0; const last = [null, null, null, null];
  return {
    clear() { pos.fill(0); g.attributes.position.needsUpdate = true; last.fill(null); },
    mark(w, p, on) {
      if (!on) { last[w] = null; return; }
      const l = last[w]; if (!l) { last[w] = { x: p.x, y: p.y, z: p.z }; return; }
      const dx = p.x - l.x, dz = p.z - l.z, d = Math.hypot(dx, dz); if (d < 0.35) return;
      if (d < 4) { const nx = (-dz / d) * 0.14, nz = (dx / d) * 0.14, e = 0.025; pos.set([l.x - nx, l.y + e, l.z - nz, l.x + nx, l.y + e, l.z + nz, p.x + nx, p.y + e, p.z + nz, l.x - nx, l.y + e, l.z - nz, p.x + nx, p.y + e, p.z + nz, p.x - nx, p.y + e, p.z - nz], i * 18); i = (i + 1) % N; g.attributes.position.needsUpdate = true; }
      last[w] = { x: p.x, y: p.y, z: p.z };
    },
  };
})();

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
    if (d.v > 6) spark(d.world, d.damage ? 16 : 5, 4 + k * 8);
    if (d.sev > 14 && !d.belly && !sim.over) hold = 0.07;
  } else if (n === 'explode') {
    explosion(d.pos, d.big ? 1.6 : 1); sound.boom(); shake = 1.4; buzz(160);
    if (d.big) { for (const p of Object.values(car.parts)) if (!p.off) car.tear({ x: p.zone[0], y: p.zone[1], z: p.zone[2] }, scene, sim.car.velocity, 0); for (let i = 0; i < 7; i++) car.dent({ x: rnd(-0.9, 0.9), y: rnd(0, 0.8), z: rnd(-2, 2) }, new T.Vector3(rnd(-1, 1), -0.7, rnd(-0.6, 0.6)), 0.4); }
    else toast('BUUUM!', '+' + d.pts);
  } else if (n === 'smash') { if (d.prop.type === 'crate' || d.prop.type === 'pin') sound.knock(); }
  else if (n === 'land') { sound.thud(); shake = Math.max(shake, 0.35); buzz(35); const p = sim.car.position; for (let i = 0; i < 16; i++) puffs.add(p.x + rnd(-1.5, 1.5), 0.3 + Math.max(0, p.y - 0.8), p.z + rnd(-2, 2), rnd(-4, 4), rnd(0.5, 2), rnd(-4, 4), rnd(0.25, 0.55), rnd(0.5, 1), '#dcb083', 1.2); }
  else if (n === 'jump') {
    const best = store.get('jump'), nr = d.clean && d.dist > best; if (nr) store.set('jump', d.dist.toFixed(2));
    const x = []; if (d.flips) x.push(d.flips > 1 ? d.flips + '× salto' : 'Salto'); if (d.spins) x.push(d.spins * 360 + '°');
    toast(d.clean ? m1(d.dist) + (x.length && d.clean ? ' + ' + x.join(' + ') : '') : 'Šķība piezemēšanās', `+${d.pts}${nr && best ? ' · tālākais lēciens!' : ''}`, !d.clean);
    if (d.clean) sound.notes(d.flips || nr ? [523, 659, 784, 1047] : [523, 784]);
  } else if (n === 'star') { sound.notes([784, 988, 1319]); spark({ x: d.pos[0], y: d.pos[1], z: d.pos[2] }, 34, 9, ['#ffc531', '#fff3c4']); toast(d.all ? 'Visas zvaigznes!' : 'Zvaigzne', d.all ? '+3250' : `+250 · nitro pilns · vēl ${d.left}`); }
  else if (n === 'repair') { car.repair(); sound.notes([392, 523, 659]); toast('Kā jauna!', 'Mašīna salabota'); }
  else if (n === 'recover') { camInit = false; }
  else if (n === 'over') { endTimer = d.why === 'wreck' ? 2.6 : 1.4; endWhy = d.why; if (d.why === 'time') { toast('Laiks!', ''); sound.notes([784, 587, 392]); } }
}
let endWhy = '';

// ---------- Kamera ----------
let camInit = false, camYaw = 0, orbit = 0;
const camPos = new T.Vector3(), camLook = new T.Vector3(), cp = new T.Vector3(), fwd = new T.Vector3();
function updateCamera(dt, real) {
  cp.copy(sim.car.interpolatedPosition);
  if (state === 'menu' || (state === 'end')) {
    orbit += real * 0.22; const r = 7.2;
    camera.position.set(cp.x + Math.sin(orbit + 2.4) * r, cp.y + 1.9, cp.z + Math.cos(orbit + 2.4) * r);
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
    const h = w.raycastResult.hitPointWorld; skids.mark(i, h, on);
    if (w.isInContact && Math.random() < dt * (on ? 22 : sp > 12 && i > 1 ? 9 : 0)) puffs.add(h.x, h.y + 0.15, h.z, rnd(-1, 1) + vel.x * 0.15, rnd(0.4, 1.6), rnd(-1, 1) + vel.z * 0.15, rnd(0.16, 0.34), rnd(0.4, 0.9), on ? '#e8ddd0' : '#d9a873', 1.8);
  });
  if (sim.boosting) for (const x of [-0.5, 0.5]) { V1.set(x, -0.16, -2.35).applyQuaternion(q).add(car.group.position); V2.set(0, 0, -9).applyQuaternion(q); sparks.add(V1.x, V1.y, V1.z, V2.x + vel.x + rnd(-1, 1), V2.y + vel.y + rnd(-1, 1), V2.z + vel.z + rnd(-1, 1), rnd(0.12, 0.26), rnd(0.08, 0.2), Math.random() < 0.5 ? '#7fe3ff' : '#ffffff', -0.6); }
  // jo vairāk sasists, jo vairāk dūmo
  if (sim.health < 60) { smokeT -= dt; if (smokeT < 0) { smokeT = 0.035 + sim.health * 0.0025; V1.set(rnd(-0.3, 0.3), 0.5, 1.4).applyQuaternion(q).add(car.group.position); const fire = sim.health < 25 && Math.random() < 0.5; puffs.add(V1.x, V1.y, V1.z, vel.x * 0.35 + rnd(-0.5, 0.5), rnd(1.5, 3), vel.z * 0.35 + rnd(-0.5, 0.5), rnd(0.16, 0.32), fire ? 0.4 : rnd(0.7, 1.3), fire ? '#ff8a24' : sim.health < 30 ? '#3c3840' : '#a9a3a6', 2.2); } }
  sound.update(sim.speed, sim.input.gas || sim.boosting, slip, sim.grounded === 0, sim.boosting);
}

let last = performance.now(), slowFrames = 0, frames = 0, acc = 0;
function quality(real) { // ja telefons netiek līdzi, samazina izšķirtspēju un ēnas
  if (fixedQ || state !== 'play' || real > 0.25) return;
  acc += real; frames++;
  if (acc < 1.5) return;
  const fps = frames / acc; acc = frames = 0;
  slowFrames = fps < 48 ? slowFrames + 1 : 0;
  if (slowFrames >= 2) {
    slowFrames = 0;
    if (ratio > 1) { ratio = Math.max(1, ratio - 0.35); resize(); }
    else if (sun.shadow.mapSize.x > 1024) { sun.shadow.mapSize.set(1024, 1024); sun.shadow.map && sun.shadow.map.dispose(); sun.shadow.map = null; }
    else if (ratio > 0.7) { ratio = 0.7; resize(); }
  }
}
function frame(now) {
  const real = Math.min(0.1, (now - last) / 1000); last = now; quality(real);
  if (state !== 'paused') tick(real);
  renderer.render(scene, camera);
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
  car.tail.emissiveIntensity = sim.input.brake ? 3 : 0.6;
  syncProps(false);
  const t = performance.now() / 1000;
  starMeshes.forEach((o, i) => { o.visible = !sim.stars[i].got; o.rotation.y = t * 1.8 + i; o.position.y = STARS[i][1] + Math.sin(t * 2 + i) * 0.2 + 0.3; });
  repairMeshes.forEach((o, i) => { o.visible = sim.repairs[i].wait <= 0; o.rotation.y = t * 1.5; });
  if (state === 'play') { effects(dt); updateHud(); }
  puffs.tick(dt); sparks.tick(dt); car.tick(dt, scene);
  updateCamera(dt, real);
  const p = car.group.position; sun.target.position.set(p.x, 0, p.z); sun.position.copy(sun.target.position).addScaledVector(SUN, 95); sky.position.set(camera.position.x, 0, camera.position.z);
  if (state === 'play' && sim.over) { endTimer -= real; if (endTimer <= 0) finishScreen(endWhy); }
}
menu(); syncProps(true);
renderer.setAnimationLoop(frame);
window.__t = { cam: camera, sim, car, start, tick, handle, render: () => renderer.render(scene, camera), info: renderer.info, stop: () => renderer.setAnimationLoop(null), get state() { return state; }, get ratio() { return ratio; } };
