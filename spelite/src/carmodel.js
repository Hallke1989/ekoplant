// Mašīna: paneļi ar īstu metāla locīšanos un nokrītošām detaļām.
import * as T from 'three';

const RED = new T.Color('#e5261f'), WHITE = new T.Color('#fff4e2'), DARK = new T.Color('#17181d'), ENGINE = new T.Color('#3a3d45');
const std = (o) => new T.MeshStandardMaterial({ flatShading: true, roughness: 0.42, metalness: 0.15, ...o });

// Kaste ar blīvu režģi, kuras virsotnes pārbīda funkcija shape(v), bet krāsu izvēlas paint(centrs, normāle)
function panel(w, h, l, sx, sy, sz, shape, paint) {
  const g = new T.BoxGeometry(w, h, l, sx, sy, sz).toNonIndexed();
  const p = g.attributes.position, v = new T.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); shape && shape(v); p.setXYZ(i, v.x, v.y, v.z); }
  const col = new Float32Array(p.count * 3), a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), m = new T.Vector3(), n = new T.Vector3();
  for (let i = 0; i < p.count; i += 6) { // viens četrstūris = 6 virsotnes, viena krāsa
    m.set(0, 0, 0); for (let j = 0; j < 6; j++) m.add(a.fromBufferAttribute(p, i + j)); m.divideScalar(6);
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    n.copy(b).sub(a).cross(c.sub(a)).normalize();
    const k = paint(m, n);
    for (let j = 0; j < 6; j++) k.toArray(col, (i + j) * 3);
  }
  g.setAttribute('color', new T.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
const stripe = (m) => Math.abs(m.x) > 0.11 && Math.abs(m.x) < 0.38;

const halfW = (z) => 0.93 - 0.13 * Math.pow(Math.abs(z / 2.15), 3);
const topY = (z) => (z > 0.75 ? 0.43 - 0.17 * Math.pow((z - 0.75) / 1.4, 1.5) : z < -1.2 ? 0.45 + 0.03 * ((-z - 1.2) / 0.95) : 0.44);
const botY = (z) => -0.2 + 0.1 * Math.pow(Math.abs(z / 2.15), 4);

export class CarModel {
  constructor() {
    this.group = new T.Group();
    const paint = std({ vertexColors: true });
    this.dents = [];
    const mk = (geo, mat, parent = this.group) => { const m = new T.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
    const soft = (m) => { m.userData.orig = m.geometry.attributes.position.array.slice(); this.dents.push(m); return m; };

    // virsbūve
    soft(mk(panel(2, 1, 4.3, 10, 5, 22, (v) => {
      const t = v.y + 0.5, z = v.z, w = halfW(z) * (t < 0.55 ? 0.94 + 0.11 * t : 1 - 0.2 * Math.pow((t - 0.55) / 0.45, 2));
      v.set(v.x * w, botY(z) + (topY(z) - botY(z)) * t, z);
    }, (m, n) => {
      if (m.y < -0.08) return DARK;
      if (n.y > 0.7 && m.z > 0.72 && m.z < 1.95 && Math.abs(m.x) < 0.68) return ENGINE;
      return n.y > 0.6 && stripe(m) ? WHITE : RED;
    }), paint));
    // dzinējs zem pārsega
    const eng = mk(new T.BoxGeometry(0.62, 0.1, 0.7), std({ color: '#8d939e', metalness: 0.6 })); eng.position.set(0, 0.4, 1.25);

    // salons
    const taper = (v) => {
      const t = v.y / 0.5 + 0.5;
      v.x *= 1 - 0.24 * t;
      v.z = v.z > 0 ? v.z * (1 - 0.46 * t) : v.z * (1 - 0.3 * t);
      v.set(v.x, 0.4 + t * 0.48, v.z - 0.3);
    };
    const glass = std({ color: '#ffffff', vertexColors: true, roughness: 0.12, metalness: 0.5 });
    const GL = new T.Color('#1b3350'), GL2 = new T.Color('#2b5178');
    soft(mk(panel(1.56, 0.5, 2.3, 6, 3, 8, taper, (m) => (hash(m.x, m.y, m.z) > 0.8 ? GL2 : GL)), glass));
    soft(mk(panel(1.22, 0.07, 1.46, 6, 1, 6, (v) => v.set(v.x * (v.y > 0 ? 0.96 : 1), v.y + 0.9 - 0.03 * v.z * v.z, v.z - 0.21), (m, n) => (stripe(m) && n.y > 0.5 ? WHITE : RED)), paint));
    const pil = std({ color: RED });
    for (const s of [1, -1]) {
      const bar = (x0, y0, z0, x1, y1, z1, th) => {
        const d = new T.Vector3(x1 - x0, y1 - y0, z1 - z0), m = mk(new T.BoxGeometry(th, d.length(), th * 1.5), pil);
        m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); this.dents.push(m);
      };
      bar(s * 0.77, 0.4, 0.83, s * 0.59, 0.88, 0.32, 0.07); bar(s * 0.71, 0.4, -0.35, s * 0.6, 0.89, -0.35, 0.08); bar(s * 0.77, 0.4, -1.42, s * 0.59, 0.88, -1.08, 0.1);
      const mir = mk(new T.BoxGeometry(0.2, 0.12, 0.12), pil); mir.position.set(s * 0.93, 0.52, 0.55); this.dents.push(mir);
    }
    // riteņu arkas
    const archG = new T.CylinderGeometry(0.5, 0.5, 0.12, 18); archG.rotateZ(Math.PI / 2);
    const archM = new T.MeshStandardMaterial({ color: '#0c0d10', roughness: 1 });
    for (const [x, z] of [[0.86, 1.32], [-0.86, 1.32], [0.87, -1.3], [-0.87, -1.3]]) mk(archG, archM).position.set(x, -0.18, z);

    // nokrītošās detaļas
    this.parts = {};
    const part = (name, zone) => { const g = new T.Group(); this.group.add(g); this.parts[name] = { g, zone, off: false }; return g; };
    const black = std({ color: '#22242b', roughness: 0.7 }), chrome = std({ color: '#c9ced6', metalness: 0.8, roughness: 0.3 });
    const box = (w, h, l, x, y, z, mat, parent, hard) => { const m = mk(new T.BoxGeometry(w, h, l), mat, parent); m.position.set(x, y, z); if (!hard) this.dents.push(m); return m; };
    const hood = part('hood', [0, 0.35, 1.7]);
    soft(mk(panel(1.4, 0.05, 1.22, 8, 1, 8, (v) => v.set(v.x * (1 - 0.06 * (v.z + 0.6)), v.y + topY(v.z + 1.34) + 0.045 + 0.03 * (1 - v.x * v.x), v.z + 1.34), (m, n) => (stripe(m) && n.y > 0.3 ? WHITE : RED)), paint, hood));
    box(0.34, 0.1, 0.42, 0, 0.47, 1.1, black, hood);
    const fb = part('front', [0, 0, 2.15]);
    box(1.68, 0.2, 0.2, 0, -0.06, 2.12, black, fb); box(0.9, 0.07, 0.08, 0, -0.04, 2.23, chrome, fb); box(1.5, 0.04, 0.34, 0, -0.18, 2.16, black, fb);
    const rb = part('rear', [0, 0, -2.15]);
    box(1.68, 0.22, 0.2, 0, -0.03, -2.13, black, rb);
    for (const x of [-0.5, 0.5]) { const e = mk(new T.CylinderGeometry(0.07, 0.07, 0.3, 8).rotateX(Math.PI / 2), chrome, rb); e.position.set(x, -0.16, -2.15); }
    const sp = part('spoiler', [0, 0.7, -1.9]);
    box(1.66, 0.05, 0.36, 0, 0.82, -1.95, std({ color: RED }), sp); for (const x of [-0.6, 0.6]) box(0.06, 0.34, 0.22, x, 0.64, -1.9, black, sp);
    for (const s of [-1, 1]) box(0.05, 0.16, 0.42, s * 0.83, 0.82, -1.95, black, sp);

    // lukturi
    this.head = new T.MeshStandardMaterial({ color: '#fff7d6', emissive: '#ffe9a8', emissiveIntensity: 1.6 });
    this.tail = new T.MeshStandardMaterial({ color: '#7a0b0b', emissive: '#ff1a10', emissiveIntensity: 0.6 });
    for (const s of [-1, 1]) { box(0.36, 0.11, 0.08, s * 0.55, 0.13, 2.11, this.head, this.group); box(0.42, 0.1, 0.06, s * 0.52, 0.25, -2.14, this.tail, this.group); }
    box(0.6, 0.12, 0.06, 0, 0.12, 2.13, black, this.group);

    // riteņi
    this.wheels = [];
    const tyreG = new T.CylinderGeometry(0.42, 0.42, 0.32, 20).rotateZ(Math.PI / 2), rimG = new T.CylinderGeometry(0.27, 0.27, 0.34, 14).rotateZ(Math.PI / 2);
    const tyreM = std({ color: '#1b1b1f', roughness: 0.95, metalness: 0 }), rimM = std({ color: '#2b2e36', metalness: 0.5 }), spoke = std({ color: '#e8e3d6', metalness: 0.4 });
    for (let i = 0; i < 4; i++) {
      const steer = new T.Group(), spin = new T.Group(); steer.add(spin); this.group.add(steer);
      mk(tyreG, tyreM, spin); mk(rimG, rimM, spin);
      for (let k = 0; k < 5; k++) { const s = mk(new T.BoxGeometry(0.36, 0.5, 0.075), spoke, spin); s.rotation.x = (k / 5) * Math.PI; s.castShadow = false; }
      this.wheels.push({ steer, spin });
    }
    for (const m of this.dents) { m.userData.pos = m.position.clone(); m.userData.quat = m.quaternion.clone(); }
    this.debris = [];
  }

  // Iespiež metālu punktā `at` virzienā `dir` (lokālās koordinātas)
  dent(at, dir, amount) {
    const R = 0.75 + amount * 1.1, max = 0.55;
    const move = (ox, oy, oz, cx, cy, cz, scale) => {
      const dx = ox - at.x, dy = (oy - at.y) * 0.8, dz = oz - at.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d > R) return null;
      const f = Math.pow(1 - d / R, 1.4) * amount * scale * (0.55 + 0.9 * hash(ox, oy, oz));
      const crumple = (hash(oz, ox, oy) - 0.5) * f * 0.5;
      let x = cx + dir.x * f + crumple, y = cy + dir.y * f + crumple * 0.8, z = cz + dir.z * f - crumple;
      const ex = x - ox, ey = y - oy, ez = z - oz, l = Math.hypot(ex, ey, ez);
      if (l > max) { x = ox + (ex / l) * max; y = oy + (ey / l) * max; z = oz + (ez / l) * max; }
      return [x, y, z];
    };
    for (const m of this.dents) {
      if (m.userData.orig) {
        const a = m.geometry.attributes.position, o = m.userData.orig; let any = false;
        for (let i = 0; i < a.array.length; i += 3) {
          const r = move(o[i], o[i + 1], o[i + 2], a.array[i], a.array[i + 1], a.array[i + 2], 1);
          if (r) { a.array[i] = r[0]; a.array[i + 1] = r[1]; a.array[i + 2] = r[2]; any = true; }
        }
        if (any) a.needsUpdate = true;
      } else {
        const o = m.userData.pos, r = move(o.x, o.y, o.z, m.position.x, m.position.y, m.position.z, 0.9);
        if (r) { m.position.set(...r); m.rotation.z += (hash(o.x, o.y, amount) - 0.5) * amount * 0.5; }
      }
    }
    if (at.z > 1.5 && amount > 0.25) this.head.emissiveIntensity = 0;
  }

  // Norauj tuvāko detaļu; atgriež true, ja kaut kas nokrita
  tear(at, scene, vel, force) {
    for (const p of Object.values(this.parts)) {
      if (p.off || Math.hypot(at.x - p.zone[0], at.y - p.zone[1], at.z - p.zone[2]) > 1.35 + force) continue;
      p.off = true;
      // pārnes detaļu uz ainu ar centru tās vidū
      this.group.updateMatrixWorld(true);
      const holder = new T.Group(), copy = p.g.clone(true), c = new T.Vector3(...p.zone);
      copy.position.copy(c).negate(); holder.add(copy);
      holder.position.copy(this.group.localToWorld(c)); holder.quaternion.copy(this.group.quaternion);
      scene.add(holder); p.g.visible = false;
      this.debris.push({ o: holder, v: new T.Vector3(vel.x * 0.6 + (Math.random() - 0.5) * 6, 4 + Math.random() * 4, vel.z * 0.6 + (Math.random() - 0.5) * 6), w: new T.Vector3(Math.random() * 9 - 4, Math.random() * 6 - 3, Math.random() * 9 - 4), t: 0 });
      return true;
    }
    return false;
  }

  tick(dt, scene) {
    for (const d of this.debris) {
      d.t += dt;
      d.v.y -= 12.5 * dt; d.o.position.addScaledVector(d.v, dt);
      d.o.rotation.x += d.w.x * dt; d.o.rotation.y += d.w.y * dt; d.o.rotation.z += d.w.z * dt;
      if (d.o.position.y < 0.18) { d.o.position.y = 0.18; d.v.y = Math.abs(d.v.y) > 1 ? -d.v.y * 0.4 : 0; d.v.x *= 0.75; d.v.z *= 0.75; d.w.multiplyScalar(0.7); }
      if (d.t > 14) scene.remove(d.o);
    }
    this.debris = this.debris.filter((d) => d.t <= 14);
  }

  repair(scene) {
    for (const m of this.dents) {
      if (m.userData.orig) { m.geometry.attributes.position.array.set(m.userData.orig); m.geometry.attributes.position.needsUpdate = true; }
      else { m.position.copy(m.userData.pos); m.quaternion.copy(m.userData.quat); }
    }
    for (const p of Object.values(this.parts)) { p.off = false; p.g.visible = true; }
    this.head.emissiveIntensity = 1.6;
    if (scene) { this.debris.forEach((d) => scene.remove(d.o)); this.debris = []; }
  }
}
