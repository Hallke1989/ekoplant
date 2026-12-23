// Debesis, reljefs, rampas un parka apkārtne.
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { HALF, RAMPS, TABLE, rampY, START } from './level.js';
import { TX, woodN, fbmField, canvasTex, fbm3, noise3, rng, smooth, mix, clamp } from './noise.js';
import { SUN, std, phys, rockMat, groundMat, onRoad, hook } from './materials.js';
import { tinted, rbox } from './carmodel.js';

const P = (o) => { const g = o; for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k); return g; };
export const vc = (geo, c) => P(tinted(geo, c));

export function buildSky(scene) {
  const m = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false, uniforms: { s: { value: SUN }, tN: { value: TX.noise }, t: { value: 0 } },
    vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `varying vec3 p; uniform vec3 s; uniform sampler2D tN; uniform float t;
      float cl(vec2 q){ return texture2D(tN,q).b*.55+texture2D(tN,q*2.7+.4).b*.28+texture2D(tN,q*7.3).a*.17; }
      void main(){ vec3 d = normalize(p); float h = max(d.y,0.), sd = max(dot(d,s),0.);
      vec3 c = mix(vec3(.98,.56,.28), vec3(.62,.60,.58), smoothstep(0.,.16,h)); c = mix(c, vec3(.16,.36,.62), smoothstep(.06,.42,h)); c = mix(c, vec3(.045,.15,.38), smoothstep(.35,1.,h));
      c += vec3(1.,.55,.2)*(pow(sd,5.)*.35 + pow(sd,40.)*.8);
      if(d.y>.015){ vec2 q = d.xz/(d.y+.12); vec2 w = vec2(t*.0012,0.); float n = cl(q*.085+w), n2 = cl((q+s.xz*.35)*.085+w); float cov = smoothstep(.50,.72,n)*smoothstep(.015,.14,d.y);
        float lit = clamp(.55+(n-n2)*4.5,0.,1.); vec3 cc = mix(vec3(.42,.36,.42), vec3(1.5,1.12,.78), lit); cc += vec3(1.6,.9,.4)*pow(sd,10.)*(1.-cov*.6); c = mix(c, cc, cov*.88);
        float ci = smoothstep(.45,.9,texture2D(tN, q*vec2(.02,.11)+.2).b)*.25*smoothstep(.1,.4,d.y); c = mix(c, vec3(1.15,.95,.8), ci*(1.-cov)); }
      c += vec3(26.,20.,12.)*smoothstep(.99935,.9997,sd);
      if(d.y<0.) c = mix(c, vec3(.52,.32,.18), smoothstep(0.,-.05,d.y));
      gl_FragColor = vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`,
  });
  const sky = new T.Mesh(new T.SphereGeometry(1500, 32, 20), m); sky.renderOrder = -1; sky.frustumCulled = false; scene.add(sky); return sky;
}

const ground = (x, z) => { const d = Math.max(Math.abs(x), Math.abs(z)) - HALF - 6; if (d <= 0) return 0; const r = Math.hypot(x, z); return smooth(0, 70, d) * (fbm3(x * 0.012 + 40, 3, z * 0.012 + 40, 4) * 17 - 5.5 + smooth(500, 1200, r) * 30); };

function terrain(scene) {
  const a = new T.Mesh(new T.PlaneGeometry(HALF * 2 + 12, HALF * 2 + 12).rotateX(-Math.PI / 2), groundMat); a.receiveShadow = true; scene.add(a);
  // ārējais reljefs: blīvāks tuvumā
  const N = 72, A = 128, p = [], idx = [], IN = HALF + 5;
  for (let i = 0; i <= N; i++) for (let j = 0; j < A; j++) {
    const th = (j / A) * Math.PI * 2, c = Math.cos(th), s = Math.sin(th), sq = 1 / Math.max(Math.abs(c), Math.abs(s)), t = i / N, r0 = IN * sq, r = r0 + Math.pow(t, 2.1) * (1400 - r0); const x = c * r, z = s * r;
    p.push(x, ground(x, z) - (i ? 0 : 0.02), z); if (i < N) { const q = i * A + j, w = i * A + ((j + 1) % A); idx.push(q, w, q + A, w, w + A, q + A); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); g.setIndex(idx); g.computeVertexNormals();
  scene.add(new T.Mesh(g, groundMat));
}

const C = (h) => new T.Color(h), BANDS = ['#8a3d20', '#b55a30', '#c97843', '#9c4826', '#d69a66', '#a9502b', '#c46c3a', '#7d3820'].map(C), TOP = C('#a3683c'), SCREE = C('#b87145');
function mesa(x, z, r, h, seed) {
  const A = 76, H = 28, p = [], col = [], idx = [], c = new T.Color(), y0 = ground(x, z) - 6;
  for (let i = 0; i <= H; i++) for (let j = 0; j < A; j++) {
    const th = (j / A) * Math.PI * 2, t = Math.min(1, i / (H - 3)), ca = Math.cos(th), sa = Math.sin(th), cap = i > H - 3 ? (H - i) / 3 : 1;
    // plāna forma ar izvirzījumiem, terases un nobiras
    const plan = 0.72 + 0.62 * fbm3(ca * 1.5 + seed, sa * 1.5, seed, 3), slope = t < 0.34 ? mix(1.75, 1.06, Math.pow(t / 0.34, 0.62)) : 1.02 - 0.1 * (t - 0.34) - 0.1 * smooth(0.62, 0.66, t) - 0.05 * smooth(0.84, 0.87, t);
    const cr = noise3(ca * 9 + seed, t * 1.3, sa * 9), cr2 = noise3(ca * 26 + seed, t * 3, sa * 26), cliff = smooth(0.26, 0.4, t), R = r * plan * slope * (1 - cliff * 0.16 * Math.pow(1 - Math.abs(cr * 2 - 1), 3) - cliff * 0.05 * cr2) * cap;
    const top = i > H - 3 ? fbm3(ca * R * 0.06, seed, sa * R * 0.06, 3) * 4 : 0; const y = t * h + top + cliff * (cr - 0.5) * 2;
    p.push(x + ca * R, y0 + y, z + sa * R);
    const band = (y / 5.5 + cr * 0.8 + seed) % BANDS.length, b0 = Math.floor(band); c.copy(BANDS[b0]).lerp(BANDS[(b0 + 1) % BANDS.length], smooth(0.75, 1, band - b0)); if (t < 0.4) c.lerp(SCREE, 1 - smooth(0.2, 0.38, t)); if (i > H - 3) c.lerp(TOP, 0.8); c.multiplyScalar(0.72 + 0.3 * smooth(0.2, 0.8, 1 - Math.pow(1 - Math.abs(cr * 2 - 1), 4))); col.push(c.r, c.g, c.b);
    if (i < H) { const q = i * A + j, w = i * A + ((j + 1) % A); idx.push(q, q + A, w, w, q + A, w + A); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function rock(x, y, z, s, seed, lo) {
  const g = lo ? new T.SphereGeometry(1, 7, 5) : new T.SphereGeometry(1, 20, 14), p = g.attributes.position, c = C(seed % 2 ? '#a65f38' : '#b97248'), col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), d = p.getZ(i), n = 0.55 + 0.8 * fbm3(a * 1.5 + seed, b * 1.5, d * 1.5, 4), q = Math.round(n * 5) / 5 * 0.45 + n * 0.55; p.setXYZ(i, x + a * q * s, y + b * q * s * 0.72, z + d * q * s * 1.15); const k = 0.7 + n * 0.35; col.set([c.r * k, c.g * k, c.b * k], i * 3); }
  g.setAttribute('color', new T.BufferAttribute(col, 3)); g.deleteAttribute('uv'); g.computeVertexNormals(); return g;
}
function cactus(x, z, s, R) {
  const out = [], y = ground(x, z), rib = (pts, rad) => {
    const cv = new T.CatmullRomCurve3(pts), g = new T.TubeGeometry(cv, 16, rad, 18, false), p = g.attributes.position, uv = g.attributes.uv, n = g.attributes.normal, col = new Float32Array(p.count * 3), a = C('#2f5a33'), b = C('#6f9350'), c = new T.Color();
    for (let i = 0; i < p.count; i++) { const u = uv.getX(i), w = 0.5 + 0.5 * Math.cos(uv.getY(i) * Math.PI * 2 * 9), k = rad * (0.13 * (w - 1) - (1 - Math.pow(Math.max(0, 1 - Math.pow(u, 12)), 0.4)) * 0.96); p.setXYZ(i, p.getX(i) + n.getX(i) * k, p.getY(i) + n.getY(i) * k, p.getZ(i) + n.getZ(i) * k); c.copy(a).lerp(b, w); col.set([c.r, c.g, c.b], i * 3); }
    g.setAttribute('color', new T.BufferAttribute(col, 3)); g.deleteAttribute('uv'); g.computeVertexNormals(); g.rotateY(rot); g.scale(s, s, s).translate(x, y - 0.2, z); out.push(g);
  }; const rot = R() * 6.28, V = (a, b, c) => new T.Vector3(a, b, c);
  rib([V(0, 0, 0), V(0, 2, 0.03), V(0, 4, -0.03), V(0, 5.6, 0)], 0.42);
  const h1 = 1.8 + R(), h2 = 2.2 + R(); rib([V(0.2, h1, 0), V(0.95, h1 + 0.1, 0), V(1.3, h1 + 0.6, 0), V(1.32, h1 + 2, 0)], 0.25); if (R() < 0.75) rib([V(-0.2, h2, 0), V(-0.8, h2 + 0.1, 0.1), V(-1.1, h2 + 0.55, 0.1), V(-1.12, h2 + 1.5, 0.1)], 0.22);
  return out;
}

const planks = (paint) => canvasTex(512, 512, (g) => { // krāsotas saplākšņa loksnes ar nodilumu
  paint(g); const R = rng(77);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '70,48,30' : '255,250,240'},${0.03 + R() * 0.1})`; g.fillRect(R() * 512, R() * 512, 1 + R() * 3, 10 + R() * 90); }
  for (let i = 0; i < 40; i++) { const x = [170, 342][(R() * 2) | 0] + (R() - 0.5) * 220, y = R() * 512, gr = g.createRadialGradient(x, y, 0, x, y, 30 + R() * 40); gr.addColorStop(0, 'rgba(60,40,28,.22)'); gr.addColorStop(1, 'rgba(60,40,28,0)'); g.fillStyle = gr; g.fillRect(0, 0, 512, 512); }
  g.fillStyle = 'rgba(15,12,14,.75)'; for (const y of [0, 256]) g.fillRect(0, y, 512, 3); for (const x of [0, 170, 341]) g.fillRect(x, 0, 2, 512);
  for (const y of [14, 242, 270, 498]) for (let x = 14; x < 512; x += 52) { g.fillStyle = 'rgba(20,18,20,.8)'; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.arc(x - 1, y - 1, 1.2, 0, 7); g.fill(); }
});
export const banner = (txt, bg, fg, w = 1024, h = 128) => canvasTex(w, h, (g) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,.16)'; for (let x = -h; x < w; x += 46) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + h, 0); g.lineTo(x + h + 14, 0); g.lineTo(x + 14, h); g.fill(); } g.fillStyle = fg; g.font = `italic 900 ${h * 0.72}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, h * 0.54, w * 0.94); });
const SLOGANS = [['TRAKIE TRAMPLĪNI', '#c5120d', '#fff4e2'], ['GĀZI GRĪDĀ!', '#15161c', '#ffc531'], ['SALTO · SALTO · SALTO', '#e8a90c', '#15161c'], ['LIDO TĀLĀK', '#0c5f7d', '#fff4e2']].map((s) => banner(...s));

function ramps(scene, flags) {
  const top = planks((g) => { g.fillStyle = '#ece2cf'; g.fillRect(0, 0, 512, 512); g.fillStyle = '#c8170f'; for (const y of [0, 256]) { g.beginPath(); g.moveTo(0, y + 150); g.lineTo(256, y + 22); g.lineTo(512, y + 150); g.lineTo(512, y + 256); g.lineTo(256, y + 128); g.lineTo(0, y + 256); g.fill(); } }); top.wrapS = top.wrapT = T.RepeatWrapping;
  const sideT = planks((g) => { g.fillStyle = '#17566d'; g.fillRect(0, 0, 512, 512); }); sideT.wrapS = sideT.wrapT = T.RepeatWrapping;
  const topM = phys({ map: top, normalMap: woodN, normalScale: new T.Vector2(0.35, 0.35), roughness: 0.55, clearcoat: 0.35, clearcoatRoughness: 0.35, side: T.DoubleSide }), sideM = std({ map: sideT, normalMap: woodN, normalScale: new T.Vector2(0.4, 0.4), roughness: 0.7, side: T.DoubleSide }), steel = std({ vertexColors: true, metalness: 0.65, roughness: 0.38 }), bar = [];
  const add = (g, m) => { const q = new T.Mesh(g, m); q.castShadow = q.receiveShadow = true; scene.add(q); return q; };
  RAMPS.forEach((r, ri) => {
    const M4 = new T.Matrix4().makeRotationY(r.yaw).setPosition(r.x, 0, r.z), N = 28, h = r.w / 2, tp = [], tu = [], ti = [], sp = [], su = [];
    for (let i = 0; i <= N; i++) { const t = i / N, y = rampY(r, t) + 0.015, z = t * r.len; tp.push(-h, y, z, h, y, z); tu.push(0, -z / 5.5, 1, -z / 5.5); if (i < N) { const a = i * 2; ti.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
    const tg = new T.BufferGeometry(); tg.setAttribute('position', new T.Float32BufferAttribute(tp, 3)); tg.setAttribute('uv', new T.Float32BufferAttribute(tu, 2)); tg.setIndex(ti); tg.computeVertexNormals(); add(tg.applyMatrix4(M4), topM);
    const v = (x, y, z, u) => { sp.push(x, y, z); su.push(u / 4, y / 4); };
    for (const s of [-1, 1]) for (let i = 0; i < N; i++) { const a = (i / N) * r.len, b = ((i + 1) / N) * r.len, ya = rampY(r, i / N), yb = rampY(r, (i + 1) / N), x = s * (h - 0.12); v(x, 0, a, a); v(x, 0, b, b); v(x, yb, b, b); v(x, 0, a, a); v(x, yb, b, b); v(x, ya, a, a); }
    const ze = r.kind === 'up' ? r.len : 0, zi = ze + (r.kind === 'up' ? -0.12 : 0.12); v(-h, 0, zi, 0); v(h, 0, zi, r.w); v(h, r.h, zi, r.w); v(-h, 0, zi, 0); v(h, r.h, zi, r.w); v(-h, r.h, zi, 0);
    const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute(sp, 3)); sg.setAttribute('uv', new T.Float32BufferAttribute(su, 2)); sg.computeVertexNormals(); add(sg.applyMatrix4(M4), sideM);
    // tērauda karkass
    const tube = (a, b, rad, c) => { const d = new T.Vector3().subVectors(b, a), g = new T.CylinderGeometry(rad, rad, d.length(), 8); g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2).applyMatrix4(M4); bar.push(vc(g, c)); }, V = (x, y, z) => new T.Vector3(x, y, z);
    for (const s of [-1, 1]) {
      const n = Math.max(3, Math.round(r.len / 2.4)); let prev = null;
      for (let i = 0; i <= n; i++) { const t = i / n, z = t * r.len, y = rampY(r, t); if (y > 0.3) { tube(V(s * h, 0, z), V(s * h, y, z), 0.055, '#c9ccd0'); } const q = V(s * h, y + 0.01, z); if (prev) { tube(prev, q, 0.075, '#e3a008'); if (Math.min(prev.y, y) > 0.5) tube(V(s * h, 0.1, prev.z), V(s * h, y - 0.1, z), 0.035, '#9ea3a9'); } prev = q; }
      tube(V(s * h, 0.06, 0), V(s * h, 0.06, r.len), 0.06, '#c9ccd0');
    }
    tube(V(-h, r.h - 0.02, ze), V(h, r.h - 0.02, ze), 0.09, '#e3a008');
    if (r.h > 2) { const b = new T.Mesh(new T.PlaneGeometry(r.w * 0.86, r.w * 0.86 / 8), std({ map: SLOGANS[ri % 4], roughness: 0.6 })); b.position.set(0, r.h * 0.55, ze + (r.kind === 'up' ? 0.02 : -0.02)).applyMatrix4(M4); b.rotation.y = r.yaw + (r.kind === 'up' ? 0 : Math.PI); scene.add(b); }
    if (r.kind === 'up' && r.h > 1.5) for (const s of [-1, 1]) {
      tube(V(s * (h + 0.35), 0, ze - 0.3), V(s * (h + 0.35), r.h + 3.9, ze - 0.3), 0.05, '#e8e8ea');
      const g = new T.PlaneGeometry(1.9, 0.95, 14, 4).translate(0.95, 0, 0), f = new T.Mesh(g, flags[s > 0 ? 0 : 1]); f.position.set(s * (h + 0.35), r.h + 3.35, ze - 0.3).applyMatrix4(M4); f.rotation.y = 0.5; f.castShadow = true; scene.add(f);
    }
  });
  const { base: a, top: t, h } = TABLE, g = new T.CylinderGeometry(t * Math.SQRT2, a * Math.SQRT2, h, 4, 1).rotateY(Math.PI / 4).toNonIndexed(), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), side = Math.floor(i / 6) % 2; uv.setXY(i, (Math.abs(z) > Math.abs(x) ? x : z) / 5, p.getY(i) / 2.4 + side * 0); } g.computeVertexNormals();
  add(g.translate(TABLE.x, h / 2 + 0.01, TABLE.z), sideM); add(new T.PlaneGeometry(t * 2, t * 2).rotateX(-Math.PI / 2).translate(TABLE.x, h + 0.03, TABLE.z), topM);
  add(mergeGeometries(bar), steel);
}

function surroundings(scene, flags) {
  const R = rng(7), hard = [], rocks = [], mesas = [], green = [], metal = [];
  // betona barjera ar profilu
  const sh = new T.Shape([[-0.5, 0], [0.5, 0], [0.5, 0.18], [0.24, 0.5], [0.16, 1.45], [-0.16, 1.45], [-0.24, 0.5], [-0.5, 0.18]].map((q) => new T.Vector2(...q)));
  const seg = new T.ExtrudeGeometry(sh, { depth: 4.9, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 });
  for (let i = 0; i < 50; i++) { const o = -HALF + i * 5 + 0.05, c = i % 2 ? '#ddd3c0' : '#b3150f'; for (const s of [-1, 1]) { hard.push(vc(seg.clone().translate(s * (HALF + 0.5), 0, o), c), vc(seg.clone().rotateY(Math.PI / 2).translate(o, 0, s * (HALF + 0.5)), c)); } }
  // riepu kaudzes stūros un pie taišņu galiem
  const tyre = new T.TorusGeometry(0.38, 0.17, 6, 12).rotateX(Math.PI / 2);
  for (const [cx, cz, dx, dz] of [[0, 123.6, 1, 0], [72, -123.6, 1, 0], [-70, 123.6, 1, 0], [-123.6, 92, 0, 1], [123.6, -84, 0, 1], [123.6, 92, 0, 1]]) for (let i = -7; i <= 7; i++) for (let k = 0; k < 4; k++) hard.push(vc(tyre.clone().rotateY(R() * 3).translate(cx + dx * i * 1.08 + R() * 0.06, 0.18 + k * 0.34, cz + dz * i * 1.08 + R() * 0.06), i % 3 ? '#17171a' : '#cfc7b6'));
  // reklāmas aiz barjeras
  SLOGANS.forEach((m, k) => { const pl = [], n = 5; for (let i = 0; i < n; i++) { const o = -105 + ((i * 4 + k) / (n * 4)) * 215; pl.push(new T.PlaneGeometry(9.6, 1.2).rotateY(Math.PI).translate(o, 2.25, HALF + 1), new T.PlaneGeometry(9.6, 1.2).rotateY(-Math.PI / 2).translate(HALF + 1, 2.25, o), new T.PlaneGeometry(9.6, 1.2).rotateY(Math.PI / 2).translate(-HALF - 1, 2.25, o)); for (const e of [-4.6, 4.6]) metal.push(vc(new T.CylinderGeometry(0.05, 0.05, 3, 6).translate(o + e, 1.5, HALF + 1.1), '#8d9298'), vc(new T.CylinderGeometry(0.05, 0.05, 3, 6).translate(HALF + 1.1, 1.5, o + e), '#8d9298'), vc(new T.CylinderGeometry(0.05, 0.05, 3, 6).translate(-HALF - 1.1, 1.5, o + e), '#8d9298')); } scene.add(new T.Mesh(mergeGeometries(pl), std({ map: m, roughness: 0.55, side: T.DoubleSide }))); });
  // tribīnes ar skatītājiem un jumtu
  const shirts = ['#b3150f', '#e8a90c', '#1d7fa3', '#e9dfcb', '#3f8745', '#6b3f86', '#22242c', '#d2602a'], skin = ['#e0ac86', '#b77b52', '#7d4d33', '#f0c4a2'];
  for (const cx of [-40, 40]) {
    for (let i = 0; i < 8; i++) { hard.push(vc(new T.BoxGeometry(50, 0.16, 1.3).translate(cx, 1.4 + i * 0.85, -HALF - 6 - i * 1.7), '#a9a59c'), vc(new T.BoxGeometry(50, 0.1, 0.5).translate(cx, 1.85 + i * 0.85, -HALF - 6.2 - i * 1.7), i % 2 ? '#12526a' : '#a81510'));
      for (let k = 0; k < 56; k++) if (R() < 0.8) { const x = cx - 24.4 + k * 0.88 + R() * 0.2, y = 1.95 + i * 0.85, z = -HALF - 6.1 - i * 1.7, up = R() < 0.3 ? 0.28 : 0; hard.push(vc(new T.CapsuleGeometry(0.2, 0.36, 2, 7).translate(x, y + 0.3 + up, z), shirts[(R() * 8) | 0]), vc(new T.SphereGeometry(0.135, 7, 6).translate(x, y + 0.8 + up, z), skin[(R() * 4) | 0])); if (up) for (const s of [-1, 1]) hard.push(vc(new T.CylinderGeometry(0.045, 0.05, 0.55, 5).rotateZ(-s * 0.45).translate(x + s * 0.3, y + 0.95, z), skin[(R() * 4) | 0])); } }
    metal.push(vc(new T.BoxGeometry(53, 0.18, 17).rotateX(0.12).translate(cx, 12.4, -HALF - 12.5), '#d9d4c8')); for (let i = -3; i <= 3; i++) { metal.push(vc(new T.CylinderGeometry(0.14, 0.14, 13, 8).translate(cx + i * 8.4, 6, -HALF - 20), '#7f858c')); metal.push(vc(new T.BoxGeometry(0.14, 0.4, 17).rotateX(0.12).translate(cx + i * 8.4, 12.15, -HALF - 12.5), '#7f858c')); }
    const b = new T.Mesh(new T.PlaneGeometry(50, 1.25), std({ map: SLOGANS[cx > 0 ? 1 : 0], roughness: 0.6 })); b.position.set(cx, 2.3, -HALF - 1.2); b.scale.x = 0.2; scene.add(b); const b2 = b.clone(); b2.scale.x = 0.62; b2.scale.y = 1.6; b2.position.set(cx, 12.6, -HALF - 3.9); scene.add(b2);
  }
  // starta vārti no kopnēm
  const strut = (a, b, r = 0.05, c = '#aab0b7') => { const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), g = new T.CylinderGeometry(r, r, d.length(), 6).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize())); A.add(B).multiplyScalar(0.5); metal.push(vc(g.translate(A.x, A.y, A.z), c)); };
  const truss = (x, y0, z, len, horiz) => { const q = 0.45, at = (u, i, k) => (horiz ? [x + u, y0 + i * q, z + k * q] : [x + i * q, y0 + u, z + k * q]); for (const i of [-1, 1]) for (const k of [-1, 1]) strut(at(0, i, k), at(len, i, k), 0.06); const n = Math.round(len / 1); for (let j = 0; j < n; j++) { const a = (j / n) * len, b = ((j + 1) / n) * len; for (const i of [-1, 1]) { strut(at(a, i, -1), at(b, i, 1), 0.028); strut(at(a, -1, i), at(b, 1, i), 0.028); } } };
  truss(-9.5, 0, -101, 9.6, false); truss(9.5, 0, -101, 9.6, false); truss(-9.9, 9.6, -101, 19.8, true);
  for (const s of [-1, 1]) { const m = new T.Mesh(new T.PlaneGeometry(17.6, 2.2), std({ map: SLOGANS[0], roughness: 0.5, emissive: '#ffffff', emissiveMap: SLOGANS[0], emissiveIntensity: 0.18 })); m.position.set(0, 8, -101 + s * 0.5); if (s < 0) m.rotation.y = Math.PI; m.castShadow = s > 0; scene.add(m); }
  // prožektoru masti
  const lamps = [];
  for (const [x, z] of [[-HALF - 6, -HALF - 6], [HALF + 6, -HALF - 6], [HALF + 6, HALF + 6], [-HALF - 6, HALF + 6], [HALF + 6, 0], [-HALF - 6, 0]]) { truss(x, 0, z, 24, false); const a = Math.atan2(-x, -z); for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const put = (g) => g.translate((i - 1.5) * 1.25, 24.6 + j * 1.2, 0.3).rotateY(a).translate(x, 0, z); metal.push(vc(put(new T.CylinderGeometry(0.5, 0.3, 0.45, 14).rotateX(Math.PI / 2)), '#3a3d44')); lamps.push(put(new T.CircleGeometry(0.44, 16).translate(0, 0, 0.24))); } }
  scene.add(new T.Mesh(mergeGeometries(lamps), std({ color: '#fff', emissive: '#fff2d0', emissiveIntensity: 3 })));
  // augi un akmeņi
  for (let i = 0; i < 74; i++) { const a = R() * 6.283, d = 150 + R() * R() * 190, x = Math.cos(a) * d * 1.15, z = Math.sin(a) * d * 1.15; if (Math.max(Math.abs(x), Math.abs(z)) < HALF + 14 || (z < -HALF && Math.abs(x) < 72 && z > -HALF - 30)) continue; if (R() < 0.52) green.push(...cactus(x, z, 0.9 + R() * 0.9, R)); else { const s = 1 + R() * R() * 8; rocks.push(rock(x, ground(x, z) + s * 0.12, z, s, i)); if (R() < 0.6) rocks.push(rock(x + s * 1.1, ground(x + s, z), z + s * 0.6, s * 0.45, i + 90)); } }
  for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.283 + R() * 0.16, d = 390 + R() * 330; mesas.push(mesa(Math.cos(a) * d, Math.sin(a) * d, 30 + R() * 62, 46 + R() * 88, 3 + i * 1.7)); }
  // pa 8 sektoriem, lai neredzamā puse netiktu zīmēta
  const M = (g, m, sh2 = true) => { const sec = Array.from({ length: 8 }, () => []); for (const e of g) { e.computeBoundingSphere(); const c = e.boundingSphere.center; sec[Math.floor((Math.atan2(c.z, c.x) / 6.2832 + 0.5) * 7.999)].push(e); } for (const l of sec) if (l.length) { const q = new T.Mesh(mergeGeometries(l), m); q.castShadow = sh2; q.receiveShadow = true; scene.add(q); } };
  M(hard, std({ vertexColors: true, roughness: 0.78 })); M(metal, std({ vertexColors: true, metalness: 0.55, roughness: 0.4 })); M(green, std({ vertexColors: true, roughness: 0.75 })); M(rocks, rockMat); M(mesas, rockMat, false);
  // gaisa baloni
  const bal = [];
  [['#b3150f', '#f2e7d2', 170, 95, 260, 1], ['#e8a90c', '#17566d', -230, 120, 180, 1.2], ['#1d7fa3', '#f2e7d2', -120, 80, -300, 0.9], ['#6b3f86', '#e8a90c', 280, 140, -120, 1.3]].forEach(([a, b, x, y, z, s]) => {
    const prof = []; for (let i = 0; i <= 26; i++) { const t = i / 26; prof.push(new T.Vector2(Math.max(0.01, 11 * Math.sin(Math.PI * Math.pow(t, 0.72)) * (t < 0.5 ? 1 : 1) + (t < 0.05 ? 1.6 : 0)), t * 27)); }
    const g = new T.LatheGeometry(prof, 64), p = g.attributes.position, col = new Float32Array(p.count * 3), A = C(a), B = C(b); for (let i = 0; i < p.count; i++) { const u = g.attributes.uv.getX(i) * 16, c = (Math.floor(u + 0.001) + (p.getY(i) > 11 && p.getY(i) < 15 ? 1 : 0)) % 2 ? A : B; col.set([c.r, c.g, c.b], i * 3); const k = 1 + 0.035 * Math.abs(Math.sin(u * Math.PI)); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
    g.setAttribute('color', new T.BufferAttribute(col, 3)); g.deleteAttribute('uv'); g.computeVertexNormals(); const q = [g.toNonIndexed(), vc(rbox(2.2, 1.7, 2.2, 0.2).translate(0, -4.5, 0), '#7a5230')]; for (const i of [-1, 1]) for (const k of [-1, 1]) q.push(vc(new T.CylinderGeometry(0.04, 0.04, 4.2, 4).translate(i, -1.8, k), '#333')); const m = new T.Mesh(mergeGeometries(q.map((e) => P(e))), std({ vertexColors: true, roughness: 0.6, side: T.DoubleSide })); m.position.set(x, y, z); m.scale.setScalar(s); m.userData.y = y; scene.add(m); bal.push(m);
  });
  return bal;
}

function grass(scene, wind) {
  const tx = canvasTex(128, 128, (g) => { const R = rng(5); g.clearRect(0, 0, 128, 128); for (let i = 0; i < 90; i++) { const x = 64 + (R() - 0.5) * 50, l = 40 + R() * 80, b = (R() - 0.5) * 90, c = R(); g.strokeStyle = `rgb(${150 + c * 70},${118 + c * 62},${52 + c * 40})`; g.lineWidth = 1.4 + R() * 1.6; g.beginPath(); g.moveTo(x, 128); g.quadraticCurveTo(x + b * 0.2, 128 - l * 0.6, x + b, 128 - l); g.stroke(); } });
  const pl = [0, 1, 2].map((i) => new T.PlaneGeometry(1.1, 0.8).translate(0, 0.38, 0).rotateY(i * 1.047)), g = mergeGeometries(pl), n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
  const m = std({ map: tx, alphaTest: 0.35, side: T.DoubleSide, roughness: 1 }); m.onBeforeCompile = (s) => { s.uniforms.uT = wind; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.x += sin(uT*2.2+instanceMatrix[3][0]*.6+instanceMatrix[3][2]*.4)*.09*position.y;'); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);'); }; m.customProgramCacheKey = () => 'grass';
  const N = 3000, im = new T.InstancedMesh(g, m, N), R = rng(99), M = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), c = new T.Color(); let k = 0, i = 0;
  const hitRamp = (x, z) => RAMPS.some((r) => Math.hypot(x - r.x - Math.sin(r.yaw) * r.len / 2, z - r.z - Math.cos(r.yaw) * r.len / 2) < r.len / 2 + 5) || Math.max(Math.abs(x - TABLE.x), Math.abs(z - TABLE.z)) < TABLE.base + 1;
  while (k < N && i++ < 30000) { const inn = R() < 0.62, x = (R() - 0.5) * (inn ? 246 : 560), z = (R() - 0.5) * (inn ? 246 : 560), e = Math.max(Math.abs(x), Math.abs(z)); if (e > 122.5 && e < 132) continue; if (z < -HALF && z > -HALF - 26 && Math.abs(x) < 72) continue; if (onRoad(x, z, 0.7) || hitRamp(x, z) || noise3(x * 0.045, 1, z * 0.045) < 0.44) continue; const s = 0.55 + R() * 0.9; im.setMatrixAt(k, M.compose(new T.Vector3(x, ground(x, z), z), q.setFromAxisAngle(up, R() * 6), new T.Vector3(s, s * (0.7 + R() * 0.6), s))); im.setColorAt(k, c.setHSL(0.09 + R() * 0.06, 0.5, 0.5 + R() * 0.3)); k++; }
  im.count = k; im.receiveShadow = true; im.frustumCulled = false; scene.add(im);
  const pg = rock(0, 0, 0, 1, 1, true), pi = new T.InstancedMesh(pg, std({ vertexColors: true, roughness: 0.95 }), 700); let w = 0; i = 0; while (w < 700 && i++ < 9000) { const x = (R() - 0.5) * 244, z = (R() - 0.5) * 244; if (onRoad(x, z, 0.3) || hitRamp(x, z)) continue; const s = 0.05 + R() * R() * R() * 0.34; pi.setMatrixAt(w++, M.compose(new T.Vector3(x, s * 0.2, z), q.setFromAxisAngle(up, R() * 6), new T.Vector3(s, s, s))); } pi.count = w; pi.receiveShadow = true; pi.frustumCulled = false; scene.add(pi);
  return [im, pi];
}

export function buildWorld(scene) {
  const wind = { value: 0 }, sky = buildSky(scene);
  const flags = ['#e8a90c', '#b3150f'].map((c) => { const m = std({ color: c, side: T.DoubleSide, roughness: 0.7 }); m.onBeforeCompile = (s) => { s.uniforms.uT = wind; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <beginnormal_vertex>', 'float fw = position.x*3.4-uT*7.;\nvec3 objectNormal = normalize(vec3(-cos(fw)*.55*min(1.,position.x),0.,1.));').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.z += sin(fw)*.16*min(1.,position.x); transformed.y -= position.x*position.x*.05;'); }; m.customProgramCacheKey = () => 'flag'; return m; });
  terrain(scene); ramps(scene, flags); const bal = surroundings(scene, flags), veg = grass(scene, wind);
  return { sky, veg, tick(t) { wind.value = t; sky.material.uniforms.t.value = t; bal.forEach((b, i) => { b.position.y = b.userData.y + Math.sin(t * 0.25 + i * 2) * 3; b.rotation.y = t * 0.04 + i; }); } };
}
