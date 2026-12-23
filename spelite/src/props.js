// Gāžamie priekšmeti: katram tipam vairākas instancētas detaļas.
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { canvasTex, woodH, woodN, rng } from './noise.js';
import { std, phys, paintMat, cabinMat } from './materials.js';
import { bodyGeo, cabinGeo, wheelGeo, rbox, lampTex } from './carmodel.js';
import { vc } from './world.js';

const V2 = (l) => l.map((p) => new T.Vector2(...p));
function wood() {
  return canvasTex(256, 256, (g) => { const im = g.createImageData(256, 256), R = rng(3); for (let i = 0; i < 65536; i++) { const k = 0.55 + woodH[i] * 0.55 + (R() - 0.5) * 0.06; im.data.set([186 * k, 128 * k, 72 * k, 255], i * 4); } g.putImageData(im, 0, 0); });
}
function crate() {
  const out = [], S = 0.65, put = (w, h, x, y, rot, d = 0.045) => { for (const [ax, ang] of [['y', 0], ['y', 1.5708], ['y', 3.1416], ['y', -1.5708], ['x', 1.5708], ['x', -1.5708]]) { const g = new T.BoxGeometry(w, h, d); const uv = g.attributes.uv, p = g.attributes.position; const o = out.length * 0.137; for (let i = 0; i < uv.count; i++) { const L = w > h; uv.setXY(i, (L ? p.getY(i) : p.getX(i)) * 1.1 + o, (L ? p.getX(i) : p.getY(i)) * 0.8 + o * 1.7); } g.rotateZ(rot).translate(x, y, S - d / 2); ax === 'y' ? g.rotateY(ang) : g.rotateX(ang); out.push(g); } };
  for (let i = 0; i < 5; i++) put(0.225, 1.2, -0.468 + i * 0.234, 0, 0, 0.03);
  for (const s of [-1, 1]) { put(1.3, 0.16, 0, s * 0.57, 0); put(0.16, 1.0, s * 0.57, 0, 0); } put(0.15, 1.42, 0, 0, 0.785, 0.04);
  const g = mergeGeometries(out), n = g.attributes.position.count, c = new Float32Array(n * 3), R = rng(8), per = n / out.length; for (let b = 0; b < out.length; b++) { const k = 1.25 + R() * 0.6; for (let i = 0; i < per; i++) c.fill(k, (b * per + i) * 3, (b * per + i) * 3 + 3); } g.setAttribute('color', new T.BufferAttribute(c, 3)); return g;
}
const barrelG = () => new T.LatheGeometry(V2([[0, -0.6], [0.4, -0.6], [0.41, -0.625], [0.45, -0.625], [0.455, -0.59], [0.435, -0.57], [0.435, -0.24], [0.46, -0.21], [0.435, -0.18], [0.435, 0.18], [0.46, 0.21], [0.435, 0.24], [0.435, 0.57], [0.455, 0.59], [0.45, 0.625], [0.41, 0.625], [0.4, 0.595], [0, 0.595]]), 32);
const barrelT = (base, haz) => canvasTex(512, 256, (g) => { const R = rng(haz ? 4 : 6); g.fillStyle = base; g.fillRect(0, 0, 512, 256); if (haz) { g.fillStyle = '#f0b310'; g.fillRect(0, 92, 512, 72); g.fillStyle = '#16161a'; for (let x = -80; x < 512; x += 44) { g.beginPath(); g.moveTo(x, 164); g.lineTo(x + 72, 92); g.lineTo(x + 94, 92); g.lineTo(x + 22, 164); g.fill(); } } else { g.fillStyle = '#e8dfcc'; g.fillRect(0, 100, 512, 56); g.fillStyle = base; g.font = '900 40px sans-serif'; for (const x of [40, 296]) g.fillText('EĻĻA 200L', x, 143); } for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(${R() < 0.6 ? '96,48,22' : '25,22,22'},${0.1 + R() * 0.35})`; g.beginPath(); g.ellipse(R() * 512, R() < 0.5 ? R() * 256 : 225 + R() * 30, 1 + R() * 9, 1 + R() * 5, 0, 0, 7); g.fill(); } });

export function buildProps(scene, sim) {
  const zero = { value: 0.25 }, w = wood(), TI = ['#1f6f94', '#d8930c', '#3c7f45', '#cfc8bb', '#b8461c', '#4d3f86'].map((c) => new T.Color(c)), [tg, rg] = wheelGeo(true);
  const ws = (g, x, zs, y, s = 1) => zs.flatMap((z) => [-1, 1].map((k) => g.clone().scale(s, s, s).translate(k * x, y, z))), bits = (l) => mergeGeometries(l.map(([c, g, x = 0, y = 0, z = 0]) => vc(g.translate(x, y, z), c)));
  const Y = -0.12, down = (g) => g.translate(0, Y, 0), rubber = std({ vertexColors: true, roughness: 0.85 }), rim = std({ vertexColors: true, metalness: 0.8, roughness: 0.3 }), dark = std({ vertexColors: true, roughness: 0.5 }), tubM = std({ color: '#050506', roughness: 1, side: T.DoubleSide });
  const lampW = std({ color: '#e8eef2', metalness: 0.9, roughness: 0.08 }), lampR = std({ color: '#8a0a06', emissive: '#ff1206', emissiveMap: lampTex, emissiveIntensity: 0.35, roughness: 0.15 });
  const carBits = bits([['#0d0e11', rbox(1.5, 0.12, 0.1, 0.03, 1), 0, -0.06, 2.13], ['#0d0e11', rbox(1.5, 0.12, 0.1, 0.03, 1), 0, -0.04, -2.13], ['#15161a', rbox(0.7, 0.13, 0.05, 0.02, 1), 0, 0.14, 2.14], ['#e8e8e4', rbox(0.46, 0.1, 0.02, 0.005, 1), 0, -0.04, 2.19], ['#e8e8e4', rbox(0.46, 0.1, 0.02, 0.005, 1), 0, 0.02, -2.19], ...[-1, 1].flatMap((s) => [['#0d0e11', rbox(0.18, 0.12, 0.11, 0.04, 1), s * 0.96, 0.5, 0.52], ['#0d0e11', rbox(0.02, 0.028, 0.15, 0.008, 1), s * 0.905, 0.29, -0.36], ['#0b0c0e', rbox(0.38, 0.15, 0.08, 0.03, 1), s * 0.56, 0.14, 2.09], ['#0b0c0e', rbox(0.42, 0.13, 0.08, 0.03, 1), s * 0.52, 0.23, -2.11]])]);
  const quad = (a, b, x, y, z, back) => { const g = new T.PlaneGeometry(a, b); if (back) g.rotateY(Math.PI); return g.translate(x, y, z); }, tub = mergeGeometries([1.32, -1.3].flatMap((z) => [-1, 1].map((s) => new T.CylinderGeometry(0.5, 0.5, 0.42, 16, 1, true).rotateZ(Math.PI / 2).translate(s * 0.7, -0.2, z))));
  const sphereL = (l) => mergeGeometries(l.map(([x, y, z]) => new T.SphereGeometry(0.06, 12, 8).scale(1, 1, 0.4).translate(x, y, z)));
  const busBits = bits([...[-1, 1].flatMap((s) => [['#0d0e11', rbox(2.4, 0.34, 0.16, 0.06), 0, -0.86, s * 4.58], ['#0d0e11', rbox(0.1, 0.2, 9, 0.03), s * 1.2, -0.88, 0], ['#0d0e11', rbox(0.12, 0.42, 0.22, 0.05), s * 1.42, 0.7, 4.45], ['#d9d9d6', rbox(0.02, 0.06, 8.9, 0.008), s * 1.253, -0.2, 0]]), ['#d9d9d6', rbox(1.7, 0.24, 2.2, 0.08), 0, 1.43, -1.2], ['#d9d9d6', rbox(1.5, 0.18, 1.2, 0.07), 0, 1.42, 2.3], ['#101114', rbox(1.7, 0.26, 0.05, 0.02), 0, 1.16, 4.6]]);
  const busGlass = mergeGeometries([...[-1, 1].flatMap((s) => [...[-3.35, -1.95, -0.55, 0.85, 2.25].map((z) => rbox(0.03, 0.8, 1.32, 0.012).translate(s * 1.245, 0.6, z)), rbox(0.03, 1.72, 0.95, 0.012).translate(s * 1.245, 0.12, 3.75)]), rbox(2.2, 1.0, 0.04, 0.02).translate(0, 0.48, 4.595), rbox(2.0, 0.8, 0.04, 0.02).translate(0, 0.6, -4.595)]);
  const ballT = canvasTex(1024, 512, (g) => { const c = ['#b3150f', '#f4ecdc', '#e8a90c', '#f4ecdc', '#1d7fa3', '#f4ecdc']; c.forEach((k, i) => { g.fillStyle = k; g.fillRect((i * 1024) / 6, 0, 172, 512); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect((i * 1024) / 6 - 2, 0, 4, 512); }); g.fillStyle = '#f4ecdc'; g.fillRect(0, 0, 1024, 34); g.fillRect(0, 478, 1024, 34); });
  const glass = phys({ color: '#07090b', roughness: 0.05, clearcoat: 1 }), pinM = phys({ vertexColors: true, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.05 });
  const pinG = () => { const g = new T.LatheGeometry(new T.CatmullRomCurve3([[0.01, -1.5], [0.27, -1.5], [0.36, -1.3], [0.5, -0.8], [0.5, -0.45], [0.34, 0.2], [0.21, 0.62], [0.2, 0.82], [0.29, 1.1], [0.29, 1.27], [0.17, 1.45], [0.01, 1.5]].map((p) => new T.Vector3(p[0], p[1], 0))).getPoints(48).map((p) => new T.Vector2(Math.max(0, p.x), p.y)), 32), p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const y = p.getY(i), r = (y > 0.4 && y < 0.54) || (y > 0.66 && y < 0.8); c.set(r ? [0.5, 0.01, 0.008] : [0.86, 0.82, 0.72], i * 3); } g.setAttribute('color', new T.BufferAttribute(c, 3)); return g; };
  const defs = {
    crate: [[crate(), std({ map: w, normalMap: woodN, vertexColors: true, roughness: 0.8 })]],
    barrel: [[barrelG(), std({ map: barrelT('#1c607f'), metalness: 0.35, roughness: 0.42 })]], boom: [[barrelG(), std({ map: barrelT('#b0120c', true), metalness: 0.35, roughness: 0.38 })]],
    cone: [[bits([['#e2470a', new T.LatheGeometry(V2([[0.2, -0.36], [0.17, -0.2]]), 24)], ['#f0ede6', new T.LatheGeometry(V2([[0.17, -0.2], [0.135, -0.02]]), 24)], ['#e2470a', new T.LatheGeometry(V2([[0.135, -0.02], [0.105, 0.12]]), 24)], ['#f0ede6', new T.LatheGeometry(V2([[0.105, 0.12], [0.08, 0.24]]), 24)], ['#e2470a', new T.LatheGeometry(V2([[0.08, 0.24], [0.05, 0.38], [0.035, 0.4], [0, 0.4]]), 24)], ['#1a1a1c', rbox(0.56, 0.05, 0.56, 0.02), 0, -0.375, 0]]), std({ vertexColors: true, roughness: 0.5 })]],
    pin: [[pinG(), pinM]],
    car: [[down(bodyGeo(44, 44)), paintMat({ dirt: zero }), 1], [down(cabinGeo(16, 40)), cabinMat({ dirt: zero }), 1], [down(carBits), dark], [down(tub), tubM], [mergeGeometries(ws(tg, 0.82, [1.32, -1.3], -0.2)), rubber], [mergeGeometries(ws(rg, 0.82, [1.32, -1.3], -0.2)), rim], [down(sphereL([[-0.64, 0.14, 2.13], [-0.49, 0.14, 2.13], [0.49, 0.14, 2.13], [0.64, 0.14, 2.13]])), lampW], [down(mergeGeometries([-0.52, 0.52].map((x) => quad(0.38, 0.075, x, 0.23, -2.155, 1)))), lampR]],
    bus: [[rbox(2.5, 2.35, 9.2, 0.22, 5).translate(0, 0.2, 0), phys({ roughness: 0.35, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.06 }), 1], [busGlass, glass], [busBits, dark], [mergeGeometries(ws(tg, 1.12, [2.9, -2.7], -0.9, 1.18)), rubber], [mergeGeometries(ws(rg, 1.12, [2.9, -2.7], -0.9, 1.18)), rim], [sphereL([[-0.95, -0.55, 4.6], [-0.75, -0.55, 4.6], [0.75, -0.55, 4.6], [0.95, -0.55, 4.6]]).scale(1, 1, 1), lampW], [mergeGeometries([-0.95, 0.95].map((x) => quad(0.3, 0.16, x, -0.5, -4.612, 1))), lampR]],
    ball: [[new T.SphereGeometry(2.2, 48, 32), phys({ map: ballT, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.15 })]],
  };
  // paint šeideris atstumj `aOrig`; pārbīde Y skar tikai pozīciju, tāpēc raksts paliek vietā
  const sets = Object.entries(defs).map(([type, ms]) => { const list = sim.props.filter((p) => p.type === type); return { type, list, ims: ms.map(([g, m, tint]) => { const im = new T.InstancedMesh(g, m, list.length); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; if (tint) list.forEach((p, i) => im.setColorAt(i, TI[p.tint % 6])); scene.add(im); return im; }) }; });
  // mīksta ēna saskares vietā ar zemi
  const bt = canvasTex(128, 128, (g) => { const d = g.createImageData(128, 128); for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const a = Math.max(0, Math.abs(x - 63.5) / 63.5 - 0.35) / 0.65, b = Math.max(0, Math.abs(y - 63.5) / 63.5 - 0.35) / 0.65, r = Math.min(1, Math.hypot(a, b)); d.data[(y * 128 + x) * 4 + 3] = 235 * Math.pow(1 - r, 1.8); } g.putImageData(d, 0, 0); });
  const blob = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: bt, transparent: true, depthWrite: false, opacity: 0.75, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, fog: false }), sim.props.length + 1); blob.frustumCulled = false; blob.renderOrder = 1; scene.add(blob);
  const M = new T.Matrix4(), Q = new T.Quaternion(), P = new T.Vector3(), S = new T.Vector3(), ONE = new T.Vector3(1, 1, 1), Z = new T.Vector3(0, 0, 0), F = new T.Vector3(), UP = new T.Vector3(0, 1, 0), base = {}; let n = 0; for (const s of sets) { base[s.type] = n; n += s.list.length; }
  const put = (i, p, q, hx, hy, hz, ground = 0) => { F.set(0, 0, 1).applyQuaternion(q); const up = Math.abs(F.set(0, 1, 0).applyQuaternion(q).y), gap = p.y - ground - hy; F.set(0, 0, 1).applyQuaternion(q); const k = gap > 0.5 ? 0 : 1 - Math.max(0, gap) * 1.6, r = up > 0.8 ? 1 : 0; S.set((r ? hx : (hx + hz) / 2) * 2.5 * k, 1, (r ? hz : (hy + hz) / 2) * 2.4 * k); if (k <= 0) S.set(0, 0, 0); Q2.setFromAxisAngle(UP, Math.atan2(F.x, F.z)); blob.setMatrixAt(i, M.compose(P.set(p.x, ground + 0.03, p.z), Q2, S)); }, Q2 = new T.Quaternion(), pp = new T.Vector3();
  return {
    sync(force) {
      let any = force;
      for (const { type, list, ims } of sets) { let dirty = force; const d = list[0].def, hx = d.half ? d.half[0] : d.r, hz = d.half ? d.half[2] : d.r, hy = d.half ? d.half[1] : d.h ? d.h / 2 : d.r;
        list.forEach((p, i) => { if (!force && p.body.sleepState === 2 && p.wasAsleep) return; p.wasAsleep = p.body.sleepState === 2; dirty = true; const b = p.wasAsleep ? [p.body.position, p.body.quaternion] : [p.body.interpolatedPosition, p.body.interpolatedQuaternion]; pp.copy(b[0]); Q.copy(b[1]); M.compose(pp, Q, p.dead ? Z : ONE); for (const im of ims) im.setMatrixAt(i, M); put(base[type] + i, p.dead ? { x: 0, y: 99, z: 0 } : pp, Q, hx * (type === 'ball' ? 0.6 : 1), hy, hz * (type === 'ball' ? 0.6 : 1)); });
        if (dirty) { any = true; for (const im of ims) im.instanceMatrix.needsUpdate = true; } }
      return any;
    },
    carBlob(p, q, g) { put(n, p, q, 0.95, 0.62, 2.1, g); blob.instanceMatrix.needsUpdate = true; },
  };
}
