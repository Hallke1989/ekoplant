// Rallija mašīna: gluda virsbūve, kas tiešām lokās, un nokrītošas detaļas.
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { std, phys, paintMat, cabinMat, ZW } from './materials.js';
import { canvasTex, smooth } from './noise.js';

const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
export const tinted = (geo, color) => { const g = geo.index ? geo.toNonIndexed() : geo, c = new T.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new T.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; };
export const rbox = (w, h, l, r = 0.03, s = 2) => new RoundedBoxGeometry(w, h, l, s, Math.min(r, w / 2.01, h / 2.01, l / 2.01));
const L = 2.15;
export const topY = (z) => (z > 0.7 ? 0.44 - 0.17 * Math.pow((z - 0.7) / 1.45, 1.7) : 0.44 + 0.03 * smooth(-0.9, -1.9, z));
const botY = (z) => -0.24 + 0.1 * Math.pow(Math.abs(z / L), 4);

// Režģis no parametriskas virsmas f(u,v); v ir noslēgts pa apli
function loft(nu, nv, f) {
  const p = new Float32Array((nu + 1) * nv * 3), idx = [], o = [0, 0, 0];
  for (let i = 0; i <= nu; i++) for (let j = 0; j < nv; j++) { f(i / nu, j / nv, o); p.set(o, (i * nv + j) * 3); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * nv + j, b = i * nv + ((j + 1) % nv), c = a + nv, d = b + nv; idx.push(a, b, c, b, d, c); }
  return finish(p, idx);
}
function finish(p, idx) {
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('aOrig', new T.BufferAttribute(p.slice(), 3)); g.setAttribute('aDmg', new T.BufferAttribute(new Float32Array(p.length / 3), 1)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
export const bodyGeo = (nu, nv) => loft(nu, nv, (u, v, o) => {
  const s = u * 2 - 1, e = 1 - Math.pow(1 - Math.abs(s), 1.9), z = Math.sign(s) * e * L, k = Math.pow(Math.max(0, 1 - Math.pow(e, 11)), 1 / 5);
  const th = v * Math.PI * 2, c = Math.cos(th), q = Math.sin(th), n = 5.2, r = 1 / Math.pow(Math.pow(Math.abs(c), n) + Math.pow(Math.abs(q), n), 1 / n), sx = r * c, sy = r * q;
  const yt = topY(z), yb = botY(z), y = (yt + yb) / 2 + (k * (yt - yb) / 2) * sy;
  let W = 0.9 - 0.12 * Math.pow(e, 5); const low = smooth(0.42, 0.22, y);
  for (const zw of ZW) W += 0.095 * smooth(0.74, 0.46, Math.abs(z - zw)) * low;
  W += 0.018 * Math.exp(-Math.pow((y - 0.25) / 0.05, 2)) - 0.02 * Math.exp(-Math.pow((y - 0.05) / 0.12, 2)) * smooth(0.95, 0.5, Math.abs(z));
  o[0] = k * W * sx * (1 - 0.09 * Math.pow(Math.max(0, sy), 3)) * (1 - 0.05 * Math.pow(Math.max(0, -sy), 2)); o[1] = y; o[2] = z;
});
export const cabinGeo = (nu, nv) => loft(nu, nv, (u, v, o) => {
  const h = 1 - Math.pow(1 - u, 2.4), k = Math.pow(Math.max(0, 1 - Math.pow(h, 9)), 1 / 3.4), a = 0.8 - 0.21 * Math.pow(h, 1.2), zf = 0.88 - 0.64 * h, zr = -1.55 + 0.44 * h;
  const th = -v * Math.PI * 2, c = Math.cos(th), q = Math.sin(th), n = 4.6, r = 1 / Math.pow(Math.pow(Math.abs(c), n) + Math.pow(Math.abs(q), n), 1 / n);
  o[0] = k * a * r * c; o[1] = 0.38 + 0.5 * h; o[2] = (zf + zr) / 2 + (k * (zf - zr) / 2) * r * q;
});
function hoodGeo() {
  const nx = 28, nz = 28, p = new Float32Array((nx + 1) * (nz + 1) * 3), idx = [];
  for (let i = 0; i <= nz; i++) for (let j = 0; j <= nx; j++) {
    const z = 0.8 + (i / nz) * 1.17, x = (j / nx - 0.5) * 1.34 * (1 - 0.05 * (z - 0.8)), e = Math.min(i, nz - i, j, nx - j) === 0 ? -0.02 : 0;
    const crown = 0.03 * smooth(0.62, 0.4, Math.abs(x)) * smooth(0.8, 1, z) + 0.018 * Math.exp(-Math.pow((Math.abs(x) - 0.44) / 0.05, 2));
    p.set([x, topY(z) + 0.014 + crown + e, z], (i * (nx + 1) + j) * 3);
    if (i < nz && j < nx) { const a = i * (nx + 1) + j; idx.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2); }
  }
  return finish(p, idx);
}
// Josla, kas seko deguna vai astes izliekumam
const bent = (w, h, l, y, z0, dir, r = 0.03, curve = 0.16) => { const g = new T.BoxGeometry(w, h, l, 24, 4, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), k = Math.pow(Math.abs(x) / (w / 2), 3.5), yy = p.getY(i), zz = p.getZ(i); const fr = Math.max(0, zz * dir / (l / 2)); p.setXYZ(i, x, y + yy * (1 - 0.25 * fr * fr), z0 + zz - dir * k * curve); } g.computeVertexNormals(); return g; };
export function wheelGeo(lo) {
  const pr = [[0.27, -0.135], [0.3, -0.155], [0.36, -0.162], [0.395, -0.15], [0.415, -0.125], [0.42, -0.09], [0.42, 0.09], [0.415, 0.125], [0.395, 0.15], [0.36, 0.162], [0.3, 0.155], [0.27, 0.135]].map((q) => new T.Vector2(...q));
  const N = lo ? 20 : 44, tyre = [tinted(new T.LatheGeometry(pr, N).rotateZ(Math.PI / 2), '#121214')];
  if (!lo) for (let i = 0; i < 44; i++) for (const s of [-1, 1]) { const a = (i / 44) * Math.PI * 2 + (s > 0 ? 0.07 : 0); tyre.push(tinted(new T.BoxGeometry(0.115, 0.022, 0.034).rotateY(s * 0.35).translate(s * 0.075, 0.421, 0).rotateX(a), '#1a1a1c')); }
  const C = lo ? '#9a9da3' : '#d9d2bf', rim = [];
  const prof = [[0.2, -0.05], [0.245, -0.12], [0.275, -0.14], [0.285, -0.125], [0.262, -0.1], [0.255, 0.1], [0.285, 0.125], [0.275, 0.14], [0.245, 0.12], [0.235, 0.06]].map((q) => new T.Vector2(...q));
  rim.push(tinted(new T.LatheGeometry(prof, N).rotateZ(Math.PI / 2), C));
  const n = lo ? 5 : 7;
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) for (const d of lo ? [0] : [-0.085, 0.085]) rim.push(tinted((lo ? new T.BoxGeometry(0.032, 0.2, 0.075) : rbox(0.032, 0.2, 0.03, 0.01, 1)).rotateZ(s * -0.14).translate(s * 0.098, 0.155, 0).rotateX((i / n) * Math.PI * 2 + d), C));
  for (const s of [-1, 1]) { rim.push(tinted(new T.CylinderGeometry(0.055, 0.075, 0.05, lo ? 8 : 16).rotateZ(-s * Math.PI / 2).translate(s * 0.115, 0, 0), C)); if (!lo) for (let i = 0; i < 5; i++) rim.push(tinted(new T.CylinderGeometry(0.009, 0.009, 0.02, 6).rotateZ(Math.PI / 2).translate(s * 0.135, 0.045, 0).rotateX(i * 1.257), '#77706a')); }
  return [mergeGeometries(tyre), mergeGeometries(rim)];
}
export const lampTex = canvasTex(256, 64, (g) => { g.fillStyle = '#200'; g.fillRect(0, 0, 256, 64); for (let i = 0; i < 12; i++) for (let j = 0; j < 3; j++) { const r = g.createRadialGradient(i * 21.3 + 10.6, j * 21.3 + 10.6, 1, i * 21.3 + 10.6, j * 21.3 + 10.6, 11); r.addColorStop(0, '#fff'); r.addColorStop(0.5, '#ccc'); r.addColorStop(1, '#333'); g.fillStyle = r; g.fillRect(i * 21.3, j * 21.3, 20, 20); } });

export class CarModel {
  constructor() {
    this.group = new T.Group(); this.dents = []; this.dirt = { value: 0 }; this.hoodOn = { value: 1 };
    const decal = canvasTex(256, 256, (g) => { g.beginPath(); g.arc(128, 128, 120, 0, 7); g.fillStyle = '#f7f1e2'; g.fill(); g.lineWidth = 9; g.strokeStyle = '#14141a'; g.stroke(); g.fillStyle = '#14141a'; g.font = 'italic 900 148px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('07', 120, 138); });
    const RED = '#c20d0a', paint = paintMat({ player: true, dirt: this.dirt, hood: this.hoodOn, decal, color: RED }), cab = cabinMat({ player: true, dirt: this.dirt, color: RED });
    const mk = (geo, mat, parent = this.group) => { const m = new T.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
    const soft = (m) => { m.userData.orig = m.geometry.attributes.position.array.slice(); this.dents.push(m); return m; };
    const hard = (geo, x, y, z, mat, parent) => { const m = mk(geo, mat, parent); m.position.set(x, y, z); this.dents.push(m); return m; };
    const black = std({ color: '#0d0e11', roughness: 0.55 }), gloss = phys({ color: '#08090b', roughness: 0.15, clearcoat: 1 }), chrome = std({ color: '#d8dade', metalness: 1, roughness: 0.16 }), red = phys({ color: RED, roughness: 0.32, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.04 });
    const carbon = phys({ color: '#141519', roughness: 0.4, clearcoat: 0.8, clearcoatRoughness: 0.1 });
    soft(mk(bodyGeo(104, 88), paint)); soft(mk(cabinGeo(30, 72), cab));

    // riteņu nišas un dzinēja nodalījums
    const tub = new T.CylinderGeometry(0.5, 0.5, 0.42, 26, 1, true).rotateZ(Math.PI / 2), tubM = std({ color: '#050506', roughness: 1, side: T.DoubleSide });
    for (const z of ZW) for (const s of [-1, 1]) { const t = mk(tub, tubM); t.position.set(s * 0.7, -0.2, z); t.castShadow = false; const w = mk(new T.CircleGeometry(0.5, 26).rotateY(Math.PI / 2), tubM); w.position.set(s * 0.5, -0.2, z); w.castShadow = false; }
    const E = [['#8b9099', rbox(0.5, 0.12, 0.62, 0.03), 0, 0.36, 1.26], ['#b3201a', rbox(0.17, 0.07, 0.54, 0.025), -0.13, 0.44, 1.26], ['#b3201a', rbox(0.17, 0.07, 0.54, 0.025), 0.13, 0.44, 1.26], ['#c9ccd2', new T.CylinderGeometry(0.1, 0.1, 0.12, 18), 0.44, 0.38, 1.0], ['#15161a', rbox(0.24, 0.13, 0.2, 0.02), -0.48, 0.36, 0.98], ['#2b6fb0', new T.CylinderGeometry(0.05, 0.05, 0.12, 12), -0.5, 0.36, 1.5]];
    this.engine = mk(mergeGeometries(E.map(([c, g, x, y, z]) => tinted(g.translate(x, y, z), c))), std({ vertexColors: true, roughness: 0.38, metalness: 0.55 })); this.engine.visible = false;

    this.parts = {};
    const part = (name, zone) => { const g = new T.Group(); this.group.add(g); this.parts[name] = { g, zone, off: false }; return g; };
    const hood = part('hood', [0, 0.35, 1.5]); soft(mk(hoodGeo(), paint, hood));
    for (const s of [-1, 1]) { hard(rbox(0.2, 0.022, 0.3, 0.01), s * 0.47, 0.45, 1.16, black, hood).rotation.x = 0.09; for (let i = 0; i < 4; i++) hard(rbox(0.18, 0.014, 0.03, 0.006, 1), s * 0.47, 0.468 - i * 0.007, 1.05 + i * 0.07, gloss, hood).rotation.x = 0.55; hard(new T.CylinderGeometry(0.018, 0.018, 0.03, 12), s * 0.52, 0.365, 1.84, chrome, hood); }

    // priekša
    const gr = canvasTex(256, 64, (g) => { g.fillStyle = '#050506'; g.fillRect(0, 0, 256, 64); g.strokeStyle = '#4a4d55'; g.lineWidth = 2; for (let y = 0; y < 7; y++) for (let x = 0; x < 24; x++) { const X = x * 11.5 + (y % 2) * 5.7, Y = y * 10; g.beginPath(); for (let k = 0; k <= 6; k++) g.lineTo(X + 5.4 * Math.sin(k * 1.047), Y + 5.4 * Math.cos(k * 1.047)); g.stroke(); } });
    hard(new T.PlaneGeometry(0.72, 0.14), 0, 0.14, 2.156, std({ map: gr, roughness: 0.4, metalness: 0.3 })); hard(new T.TorusGeometry(0.05, 0.012, 8, 24), 0, 0.14, 2.165, chrome);
    this.head = std({ color: '#ffffff', emissive: '#fff0cf', emissiveIntensity: 5 }); this.tail = std({ color: '#3a0202', emissive: '#ff1206', emissiveMap: lampTex, emissiveIntensity: 1.5, roughness: 0.2 });
    const refl = std({ color: '#ffffff', metalness: 1, roughness: 0.08 });
    for (const s of [-1, 1]) {
      const h = hard(rbox(0.34, 0.155, 0.14, 0.04, 3), s * 0.57, 0.14, 2.07, gloss); h.rotation.y = s * 0.13;
      for (const [dx, r] of [[-0.075, 0.056], [0.065, 0.056]]) { const c = mk(new T.CylinderGeometry(r, r * 0.8, 0.03, 24).rotateX(Math.PI / 2), refl, h); c.position.set(dx, 0, 0.064); const b = mk(new T.SphereGeometry(r * 0.66, 18, 10).scale(1, 1, 0.4), this.head, h); b.position.set(dx, 0, 0.076); }
      const drl = mk(rbox(0.29, 0.012, 0.012, 0.005, 1), this.head, h); drl.position.set(0, -0.066, 0.07);
      const t = hard(rbox(0.46, 0.12, 0.09, 0.03, 3), s * 0.5, 0.23, -2.125, gloss); t.rotation.y = s * 0.1; const tl = mk(new T.PlaneGeometry(0.4, 0.07).rotateY(Math.PI), this.tail, t); tl.position.z = -0.047;
      const ind = mk(rbox(0.06, 0.05, 0.02, 0.008), std({ color: '#c85a08', emissive: '#ff7a10', emissiveIntensity: 0.5 }), h); ind.position.set(s * 0.145, 0.03, 0.05);
      const mir = hard(rbox(0.2, 0.125, 0.12, 0.045, 3), s * 0.98, 0.5, 0.52, red); const mg = mk(new T.PlaneGeometry(0.15, 0.085).rotateY(Math.PI), refl, mir); mg.position.z = -0.0615; hard(rbox(0.14, 0.03, 0.05, 0.01), s * 0.86, 0.46, 0.53, black);
      hard(rbox(0.02, 0.028, 0.15, 0.008), s * 0.905, 0.29, -0.36, gloss); hard(rbox(0.05, 0.05, 1.42, 0.02), s * 0.87, -0.2, 0, carbon);
      const flap = hard(rbox(0.26, 0.26, 0.015, 0.006, 1), s * 0.84, -0.33, -1.86, std({ color: '#b3120d', roughness: 0.6 })); flap.rotation.x = -0.12;
      const wp = hard(rbox(0.5, 0.012, 0.02, 0.005, 1), s * 0.3 - 0.05, 0.47, 0.86, black); wp.rotation.z = 0.1;
    }
    const fb = part('front', [0, 0, 2.1]);
    hard(bent(1.72, 0.17, 0.16, -0.05, 2.13, 1), 0, 0, 0, red, fb); hard(bent(1.02, 0.09, 0.05, -0.05, 2.2, 1, 0, 0.01), 0, 0, 0, gloss, fb); hard(bent(1.78, 0.025, 0.34, -0.17, 2.14, 1), 0, 0, 0, carbon, fb);
    for (const s of [-1, 1]) { hard(new T.CylinderGeometry(0.062, 0.05, 0.05, 22).rotateX(Math.PI / 2), s * 0.62, -0.05, 2.185, chrome, fb); hard(new T.SphereGeometry(0.05, 16, 8).scale(1, 1, 0.35), s * 0.62, -0.05, 2.21, std({ color: '#ffd257', emissive: '#ffb020', emissiveIntensity: 0.7, roughness: 0.1 }), fb); hard(new T.TorusGeometry(0.035, 0.009, 8, 16), s * 0.3, -0.11, 2.24, red, fb); }
    const plate = canvasTex(256, 64, (g) => { g.fillStyle = '#f5f5f0'; g.fillRect(0, 0, 256, 64); g.strokeStyle = '#111'; g.lineWidth = 4; g.strokeRect(3, 3, 250, 58); g.fillStyle = '#0b3fa8'; g.fillRect(5, 5, 24, 54); g.fillStyle = '#fff'; g.font = '700 16px sans-serif'; g.fillText('LV', 7, 52); g.fillStyle = '#111'; g.font = '800 44px sans-serif'; g.textAlign = 'center'; g.fillText('TT·2026', 144, 48); });
    const pm = std({ map: plate, roughness: 0.35 });
    const rb = part('rear', [0, 0, -2.1]);
    hard(bent(1.72, 0.2, 0.16, -0.02, -2.13, -1), 0, 0, 0, red, rb); hard(bent(1.3, 0.1, 0.12, -0.14, -2.14, -1, 0, 0.06), 0, 0, 0, carbon, rb); hard(new T.PlaneGeometry(0.46, 0.115).rotateY(Math.PI), 0, 0.02, -2.222, pm, rb); hard(new T.PlaneGeometry(0.4, 0.1), 0, -0.05, 2.232, pm, fb);
    for (let i = -3; i <= 3; i++) if (i) hard(rbox(0.012, 0.1, 0.16, 0.004, 1), i * 0.13, -0.17, -2.15, black, rb);
    for (const x of [-0.5, 0.5]) hard(new T.LatheGeometry([[0.05, -0.16], [0.066, -0.16], [0.07, 0.1], [0.075, 0.12], [0.06, 0.12], [0.052, 0.0]].map((q) => new T.Vector2(...q)), 22).rotateX(-Math.PI / 2), x, -0.15, -2.16, chrome, rb);
    const sp = part('spoiler', [0, 0.7, -1.9]);
    const wing = (w, c, th) => { const g = new T.BoxGeometry(w, th, c, 1, 2, 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getZ(i) / c + 0.5; p.setY(i, p.getY(i) * Math.sin(Math.PI * (0.12 + 0.8 * t)) + 0.05 * (1 - t) * (1 - t)); } g.computeVertexNormals(); return g; };
    hard(wing(1.7, 0.34, 0.05), 0, 0.84, -1.97, red, sp); hard(wing(1.6, 0.18, 0.03), 0, 0.72, -1.86, carbon, sp);
    for (const s of [-1, 1]) { hard(rbox(0.022, 0.24, 0.44, 0.01), s * 0.85, 0.82, -1.97, carbon, sp); const m = hard(rbox(0.03, 0.4, 0.2, 0.012), s * 0.52, 0.63, -1.88, carbon, sp); m.rotation.x = 0.2; }
    // jumts: gaisa ieplūde, lukturu rinda, antena
    hard(rbox(0.34, 0.07, 0.36, 0.03, 3), 0, 0.905, -0.1, carbon); hard(rbox(0.26, 0.035, 0.02, 0.01), 0, 0.908, 0.085, black);
    const an = hard(new T.CylinderGeometry(0.005, 0.009, 0.5, 6), 0.4, 1.1, -0.85, black); an.rotation.x = -0.4;

    // riteņi
    this.wheels = []; const [tg, rg] = wheelGeo(), tyreM = std({ vertexColors: true, roughness: 0.88 }), rimM = std({ vertexColors: true, metalness: 0.75, roughness: 0.28 });
    const disc = new T.CylinderGeometry(0.2, 0.2, 0.025, 30).rotateZ(Math.PI / 2), cal = rbox(0.07, 0.17, 0.09, 0.02);
    for (let i = 0; i < 4; i++) {
      const steer = new T.Group(), spin = new T.Group(), s = i % 2 ? -1 : 1; steer.add(spin); this.group.add(steer);
      mk(tg, tyreM, spin); mk(rg, rimM, spin); const d = mk(disc, std({ color: '#8d8f93', metalness: 1, roughness: 0.35 }), spin); d.position.x = s * 0.02; const c = mk(cal, std({ color: '#f0a500', roughness: 0.4 }), steer); c.position.set(s * 0.035, 0.05, -0.16);
      this.wheels.push({ steer, spin });
    }
    for (const m of this.dents) { m.userData.pos = m.position.clone(); m.userData.quat = m.quaternion.clone(); if (!m.userData.orig) { m.geometry.computeBoundingSphere(); m.userData.ctr = m.geometry.boundingSphere.center.clone().add(m.position); } }
    this.debris = [];
  }

  // Iespiež metālu punktā `at` virzienā `dir` (lokālās koordinātas)
  dent(at, dir, amount) {
    const R = 0.75 + amount * 1.1, max = 0.5;
    const move = (ox, oy, oz, cx, cy, cz, scale) => {
      const dx = ox - at.x, dy = (oy - at.y) * 0.8, dz = oz - at.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d > R) return null;
      // rupjas krokas: troksnis pa ~18 cm šūnām, tāpēc metāls lokās, nevis kļūst graudains
      const n = wrinkle(ox, oy, oz), f = Math.pow(1 - d / R, 1.3) * amount * scale * (0.6 + 0.8 * n), c = (n - 0.5) * f * 0.75;
      let x = cx + dir.x * f + c * (1 - Math.abs(dir.x)), y = cy + dir.y * f + c * 0.8, z = cz + dir.z * f - c * (1 - Math.abs(dir.z));
      const ex = x - ox, ey = y - oy, ez = z - oz, l = Math.hypot(ex, ey, ez);
      if (l > max) { x = ox + (ex / l) * max; y = oy + (ey / l) * max; z = oz + (ez / l) * max; }
      return [x, y, z, f];
    };
    for (const m of this.dents) {
      if (m.userData.orig) {
        const at2 = m.geometry.attributes, a = at2.position, o = m.userData.orig; let any = false;
        for (let i = 0, j = 0; i < a.array.length; i += 3, j++) {
          const r = move(o[i], o[i + 1], o[i + 2], a.array[i], a.array[i + 1], a.array[i + 2], 1);
          if (r) { a.array[i] = r[0]; a.array[i + 1] = r[1]; a.array[i + 2] = r[2]; at2.aDmg.array[j] = Math.min(1, at2.aDmg.array[j] + r[3] * 1.6); any = true; }
        }
        if (any) { a.needsUpdate = at2.aDmg.needsUpdate = true; m.geometry.computeVertexNormals(); }
      } else {
        const o = m.userData.ctr, p = m.position, q = m.userData.pos, r = move(o.x, o.y, o.z, o.x + p.x - q.x, o.y + p.y - q.y, o.z + p.z - q.z, 0.9);
        if (r) { p.set(q.x + r[0] - o.x, q.y + r[1] - o.y, q.z + r[2] - o.z); m.rotation.z += (hash(o.x, o.y, amount) - 0.5) * amount * 0.5; }
      }
    }
    if (at.z > 1.5 && amount > 0.25) this.head.emissiveIntensity = 0;
  }

  // Norauj tuvāko detaļu; atgriež true, ja kaut kas nokrita
  tear(at, scene, vel, force) {
    for (const [name, p] of Object.entries(this.parts)) {
      if (p.off || Math.hypot(at.x - p.zone[0], at.y - p.zone[1], at.z - p.zone[2]) > 1.35 + force) continue;
      p.off = true; if (name === 'hood') { this.engine.visible = true; this.hoodOn.value = 0; }
      this.group.updateMatrixWorld(true);
      const holder = new T.Group(), copy = p.g.clone(true), c = new T.Vector3(...p.zone);
      // savs metāla stāvoklis, lai remonts neiztaisno jau nokritušo detaļu
      copy.traverse((m) => { if (m.userData.orig) { m.geometry = m.geometry.clone(); } });
      copy.position.copy(c).negate(); holder.add(copy);
      holder.position.copy(this.group.localToWorld(c)); holder.quaternion.copy(this.group.quaternion);
      scene.add(holder); p.g.visible = false;
      this.debris.push({ o: holder, v: new T.Vector3(vel.x * 0.6 + (Math.random() - 0.5) * 6, 4 + Math.random() * 4, vel.z * 0.6 + (Math.random() - 0.5) * 6), w: new T.Vector3(Math.random() * 9 - 4, Math.random() * 6 - 3, Math.random() * 9 - 4), t: 0 });
      return true;
    }
    return false;
  }
  drop(d, scene) { scene.remove(d.o); d.o.traverse((m) => { if (m.userData.orig) m.geometry.dispose(); }); }

  tick(dt, scene) {
    for (const d of this.debris) {
      d.t += dt;
      d.v.y -= 12.5 * dt; d.o.position.addScaledVector(d.v, dt);
      d.o.rotation.x += d.w.x * dt; d.o.rotation.y += d.w.y * dt; d.o.rotation.z += d.w.z * dt;
      if (d.o.position.y < 0.18) { d.o.position.y = 0.18; d.v.y = Math.abs(d.v.y) > 1 ? -d.v.y * 0.4 : 0; d.v.x *= 0.75; d.v.z *= 0.75; d.w.multiplyScalar(0.7); }
      if (d.t > 14) this.drop(d, scene);
    }
    this.debris = this.debris.filter((d) => d.t <= 14);
  }

  repair(scene) {
    for (const m of this.dents) {
      if (m.userData.orig) { const a = m.geometry.attributes; a.position.array.set(m.userData.orig); a.aDmg.array.fill(0); a.position.needsUpdate = a.aDmg.needsUpdate = true; m.geometry.computeVertexNormals(); }
      else { m.position.copy(m.userData.pos); m.quaternion.copy(m.userData.quat); }
    }
    for (const p of Object.values(this.parts)) { p.off = false; p.g.visible = true; }
    this.engine.visible = false; this.hoodOn.value = 1; this.head.emissiveIntensity = 5; this.dirt.value = 0;
    if (scene) { this.debris.forEach((d) => this.drop(d, scene)); this.debris = []; }
  }
}
const cell = (x, y, z) => { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), s = (t) => t * t * (3 - 2 * t), a = s(x - X), b = s(y - Y), c = s(z - Z); let v = 0; for (let i = 0; i < 8; i++) { const p = i & 1, q = (i >> 1) & 1, r = i >> 2; v += hash(X + p, Y + q, Z + r) * (p ? a : 1 - a) * (q ? b : 1 - b) * (r ? c : 1 - c); } return v; };
const wrinkle = (x, y, z) => cell(x * 5.5 + 9, y * 5.5 + 3, z * 5.5 + 7) * 0.7 + cell(x * 13, y * 13, z * 13) * 0.3;
