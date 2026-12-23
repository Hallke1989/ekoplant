// Fizika un spēles noteikumi (bez grafikas, lai var testēt ar Node).
import * as C from 'cannon-es';
import { HALF, START, RAMPS, TABLE, rampY, PROPS, placeProps, STARS, REPAIRS } from './level.js';

const G_STATIC = 1, G_PROP = 2, G_CAR = 4;
const V = (x, y, z) => new C.Vec3(x, y, z);
const UP = V(0, 1, 0);
const yawQ = (a) => new C.Quaternion().setFromAxisAngle(UP, a);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const ROUND_TIME = 120;

// Rampas šķēle; virsotnes centrētas ap savu vidu, kā to prasa Cannon
function prism(w, zA, zB, yA, yB) {
  const h = w / 2, cz = (zA + zB) / 2, cy = (Math.min(yA, yB) - 1) / 2;
  const b = -1 - cy, y0 = yA - cy, y1 = yB - cy, z0 = zA - cz, z1 = zB - cz;
  const shape = new C.ConvexPolyhedron({
    vertices: [V(-h, b, z0), V(h, b, z0), V(h, b, z1), V(-h, b, z1), V(-h, y0, z0), V(h, y0, z0), V(h, y1, z1), V(-h, y1, z1)],
    faces: [[0, 1, 2, 3], [7, 6, 5, 4], [4, 5, 1, 0], [6, 7, 3, 2], [5, 6, 2, 1], [7, 4, 0, 3]],
  });
  return [shape, V(0, cy, cz)];
}

export class Sim {
  constructor(emit = () => {}) {
    this.emit = emit;
    this.input = { left: 0, right: 0, gas: 0, brake: 0, nitro: 0 };
    const w = this.world = new C.World({ gravity: V(0, -12.5, 0) });
    w.broadphase = new C.SAPBroadphase(w);
    w.allowSleep = true;
    w.solver.iterations = 8;
    w.defaultContactMaterial.friction = 0.35;
    w.defaultContactMaterial.restitution = 0.12;
    // virsbūve pa virsmām slīd, nevis ieķeras
    this.carMat = new C.Material('car');
    this.statMat = new C.Material('static');
    w.addContactMaterial(new C.ContactMaterial(this.carMat, this.statMat, { friction: 0.08, restitution: 0.1 }));
    this.buildStatics();
    this.buildProps();
    this.buildCar();
    w.addEventListener('preStep', () => this.preStep());
    w.addEventListener('postStep', () => this.postStep());
    this.start('timed');
  }

  buildStatics() {
    const stat = (o) => {
      const b = new C.Body({ mass: 0, material: this.statMat, collisionFilterGroup: G_STATIC, collisionFilterMask: -1, ...o });
      this.world.addBody(b); return b;
    };
    this.ground = stat({ shape: new C.Plane() });
    this.ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
    this.ground.updateAABB(); // citādi riteņu stari zemi redz tikai pie z < 0
    for (const [x, z, hx, hz] of [[0, HALF + 2, HALF + 4, 2], [0, -HALF - 2, HALF + 4, 2], [HALF + 2, 0, 2, HALF + 4], [-HALF - 2, 0, 2, HALF + 4]])
      stat({ shape: new C.Box(V(hx, 15, hz)), position: V(x, 14, z) });
    for (const r of RAMPS) {
      const b = stat({ position: V(r.x, 0, r.z), quaternion: yawQ(r.yaw) });
      const n = Math.max(6, Math.round(r.len / 2.2));
      for (let i = 0; i < n; i++) b.addShape(...prism(r.w, (i / n) * r.len, ((i + 1) / n) * r.len, rampY(r, i / n), rampY(r, (i + 1) / n)));
      b.updateAABB();
    }
    const { base: a, top: t, h } = TABLE;
    stat({
      position: V(TABLE.x, 0, TABLE.z),
      shape: new C.ConvexPolyhedron({
        vertices: [V(-a, 0, -a), V(a, 0, -a), V(a, 0, a), V(-a, 0, a), V(-t, h, -t), V(t, h, -t), V(t, h, t), V(-t, h, t)],
        faces: [[0, 1, 2, 3], [7, 6, 5, 4], [4, 5, 1, 0], [6, 7, 3, 2], [5, 6, 2, 1], [7, 4, 0, 3]],
      }),
    });
  }

  buildProps() {
    this.props = placeProps().map((p) => {
      const d = PROPS[p.type];
      let shape, hy;
      if (d.half) { shape = new C.Box(V(...d.half)); hy = d.half[1]; }
      else if (d.h) { shape = new C.Cylinder(d.r, d.r, d.h, 10); hy = d.h / 2; }
      else { shape = new C.Sphere(d.r); hy = d.r; }
      const body = new C.Body({
        mass: d.mass, shape, collisionFilterGroup: G_PROP, collisionFilterMask: -1,
        linearDamping: p.type === 'ball' ? 0.12 : 0.08, angularDamping: p.type === 'ball' ? 0.1 : 0.25,
        allowSleep: true, sleepSpeedLimit: 0.35, sleepTimeLimit: 0.6,
      });
      const prop = { ...p, def: d, body, home: V(p.x, p.y + hy + 0.005, p.z), homeQ: yawQ(p.yaw), hit: false, dead: false };
      body.prop = prop;
      if (p.type === 'boom') body.addEventListener('collide', (e) => {
        if (!prop.dead && Math.abs(e.contact.getImpactVelocityAlongNormal()) > 5) this.booms.push({ prop, t: 0.03 });
      });
      this.world.addBody(body);
      return prop;
    });
  }

  buildCar() {
    const b = this.car = new C.Body({ mass: 1000, material: this.carMat, collisionFilterGroup: G_CAR, collisionFilterMask: -1, angularDamping: 0.25, linearDamping: 0.01, allowSleep: false });
    b.addShape(new C.Box(V(0.9, 0.27, 2.08)), V(0, 0.12, 0));
    b.addShape(new C.Box(V(0.66, 0.24, 0.9)), V(0, 0.62, -0.25));
    const v = this.vehicle = new C.RaycastVehicle({ chassisBody: b, indexRightAxis: 0, indexUpAxis: 1, indexForwardAxis: 2 });
    for (const [x, z] of [[0.82, 1.32], [-0.82, 1.32], [0.82, -1.3], [-0.82, -1.3]])
      v.addWheel({
        radius: 0.42, directionLocal: V(0, -1, 0), axleLocal: V(1, 0, 0), chassisConnectionPointLocal: V(x, 0.12, z),
        suspensionRestLength: 0.42, suspensionStiffness: 42, dampingRelaxation: 3.2, dampingCompression: 4.2,
        maxSuspensionForce: 60000, maxSuspensionTravel: 0.4, frictionSlip: 2.4, rollInfluence: 0.02,
        customSlidingRotationalSpeed: -40, useCustomSlidingRotationalSpeed: true,
      });
    v.addToWorld(this.world);
    b.addEventListener('collide', (e) => this.onCollide(e));
  }

  start(mode) {
    this.mode = mode;
    this.time = ROUND_TIME; this.clock = 0;
    this.score = 0; this.health = 100; this.nitro = 60; this.over = false;
    this.stats = { bestJump: 0, bestAir: 0, flips: 0, smashed: 0, stars: 0, jumps: 0 };
    this.booms = []; this.stars = STARS.map((p) => ({ p, got: false }));
    this.repairs = REPAIRS.map((p) => ({ p, wait: 0 }));
    this.steer = 0; this.air = null; this.pending = null; this.stuck = 0; this.touching = 0; this.lastHit = 0;
    for (const p of this.props) {
      p.hit = p.dead = false;
      p.body.collisionResponse = true; p.body.collisionFilterMask = -1;
      p.body.position.copy(p.home); p.body.quaternion.copy(p.homeQ);
      p.body.velocity.setZero(); p.body.angularVelocity.setZero();
      this.snap(p.body); p.body.sleep();
    }
    this.place(START.x, START.z, START.yaw);
  }

  snap(b) {
    b.previousPosition.copy(b.position); b.interpolatedPosition.copy(b.position);
    b.previousQuaternion.copy(b.quaternion); b.interpolatedQuaternion.copy(b.quaternion);
    b.updateAABB();
  }

  place(x, z, yaw, y = 0.95) {
    const b = this.car;
    b.position.set(x, y, z); b.quaternion.copy(yawQ(yaw));
    b.velocity.setZero(); b.angularVelocity.setZero(); b.force.setZero(); b.torque.setZero();
    this.snap(b); this.air = null; this.pending = null; this.stuck = 0;
  }

  // Noliek mašīnu atpakaļ uz riteņiem tajā pašā vietā
  recover() {
    const f = this.dir(V(0, 0, 1)), p = this.car.position;
    const x = clamp(p.x, -HALF + 4, HALF - 4), z = clamp(p.z, -HALF + 4, HALF - 4);
    // virsmas augstums zem mašīnas, lai neiesprūst rampā
    const r = new C.RaycastResult();
    this.world.raycastClosest(V(x, 25, z), V(x, -2, z), { collisionFilterMask: G_STATIC | G_PROP, skipBackfaces: true }, r);
    this.place(x, z, Math.atan2(f.x, f.z), (r.hasHit ? r.hitPointWorld.y : 0) + 1.1);
    this.emit('recover');
  }

  dir(v) { return this.car.quaternion.vmult(v); }
  get speed() { return this.car.velocity.dot(this.dir(V(0, 0, 1))); }
  get grounded() { return this.vehicle.wheelInfos.reduce((n, w) => n + (w.isInContact ? 1 : 0), 0); }

  addScore(n) { if (!this.over) this.score += Math.round(n); }

  onCollide(e) {
    const c = e.contact, isBi = c.bi === this.car;
    const v = Math.abs(c.getImpactVelocityAlongNormal());
    const other = e.body, m = other.type === C.Body.STATIC ? 1 : other.mass / (other.mass + 260);
    // normāle, kas rāda uz mašīnu
    const n = isBi ? c.ni.negate() : c.ni.clone();
    const rel = isBi ? c.ri : c.rj;
    const belly = other.type === C.Body.STATIC && n.y > 0.6 && this.dir(UP).y > 0.6;
    const sev = v * m, limit = belly ? 11 : 4;
    this.touching = this.clock;
    if (v < 2) return;
    const inv = this.car.quaternion.inverse();
    const hit = { v, sev, belly, prop: other.prop, local: inv.vmult(rel), normal: inv.vmult(n), world: rel.vadd(this.car.position), damage: 0 };
    if (sev > limit && !this.over && this.clock - this.lastHit > 0.12) {
      this.lastHit = this.clock;
      hit.damage = clamp((sev - limit) * 1.5, 0.5, 32);
      this.health = Math.max(0, this.health - hit.damage);
    }
    this.emit('hit', hit);
    if (this.health <= 0 && !this.over) this.wreck();
  }

  wreck() {
    this.emit('explode', { pos: this.car.position.clone(), big: true });
    this.car.velocity.y += 7;
    this.car.angularVelocity.vadd(V(2, 1, 3), this.car.angularVelocity);
    this.finish('wreck');
  }

  finish(why) {
    if (this.over) return;
    this.settle(true);
    this.over = true;
    this.emit('over', { why });
  }

  explode(prop) {
    if (prop.dead) return;
    prop.dead = true;
    if (!prop.hit) { prop.hit = true; this.stats.smashed++; }
    this.addScore(prop.def.pts);
    const pos = prop.body.position.clone();
    prop.body.position.set(pos.x, -50, pos.z); prop.body.collisionFilterMask = 0; prop.body.velocity.setZero(); prop.body.angularVelocity.setZero(); prop.body.sleep(); this.snap(prop.body);
    this.emit('explode', { pos, pts: prop.def.pts });
    const push = (b, k) => {
      const d = b.position.vsub(pos), r = d.length();
      if (r > 9) return;
      b.wakeUp();
      d.normalize(); d.y += 0.7;
      const s = k * (1 - r / 9);
      b.velocity.vadd(d.scale(s), b.velocity);
      b.angularVelocity.vadd(V((Math.random() - 0.5) * s, 0, (Math.random() - 0.5) * s), b.angularVelocity);
    };
    for (const p of this.props) if (!p.dead) {
      push(p.body, clamp(400 / p.def.mass, 0.4, 13));
      if (p.type === 'boom' && p.body.position.distanceTo(pos) < 5) this.booms.push({ prop: p, t: 0.18 });
    }
    if (this.car.position.distanceTo(pos) < 9) push(this.car, 5);
  }

  preStep() {
    const dt = 1 / 60, i = this.input, b = this.car, v = this.vehicle;
    this.clock += dt;
    const on = !this.over, sp = this.speed, abs = Math.abs(sp);
    const steerIn = on ? i.left - i.right : 0;
    const max = clamp(0.56 - abs * 0.0125, 0.085, 0.56);
    this.steer += clamp(steerIn * max - this.steer, -2.4 * dt, 2.4 * dt);
    v.setSteeringValue(this.steer, 0); v.setSteeringValue(this.steer, 1);
    this.boosting = on && i.nitro && this.nitro > 0 && sp > -2;
    if (this.boosting) this.nitro = Math.max(0, this.nitro - 30 * dt);
    else this.nitro = Math.min(100, this.nitro + 3.5 * dt);
    const top = this.boosting ? 48 : 40;
    let force = 0, brake = 0;
    if (on && (i.gas || this.boosting)) force = sp < -1 ? 0 : 1000 * (this.boosting ? 17 : 10) * clamp(1.15 - sp / top, 0, 1);
    if (on && (i.gas && sp < -1)) brake = 60;
    if (on && i.brake && !i.gas) { if (sp > 1) brake = 45; else force = -1000 * 7 * clamp(1 + sp / 13, 0, 1); }
    if (!on) brake = 25; else if (!force && !brake) brake = 3;
    this.drifting = on && i.brake && steerIn && abs > 8;
    for (let w = 0; w < 4; w++) {
      // Cannon virziena zīme: negatīvs spēks dzen +Z virzienā
      v.applyEngineForce(-force / 4, w);
      v.setBrake(this.drifting && w < 2 ? 0 : brake, w);
      v.wheelInfos[w].frictionSlip = w < 2 ? 2.5 : this.drifting ? 1.05 : 2.35;
    }
    const g = this.grounded;
    if (g >= 3) b.applyForce(this.dir(V(0, -1, 0)).scale(abs * 55)); // pieķeres zemei
    if (g === 0 && on) {
      const inv = b.quaternion.inverse(), w = inv.vmult(b.angularVelocity), k = 1 - Math.exp(-5 * dt);
      const high = this.air && this.clock - this.air.t > 0.12;
      if (high) {
        if (i.brake) w.x += (-6.2 - w.x) * k;
        if (steerIn) w.y += (steerIn * 3.4 - w.y) * k;
        if (!i.brake) {
          const up = this.dir(UP);
          if (up.y > -0.2) { // maiga izlīdzināšana
            const vel = b.velocity, f = this.dir(V(0, 0, 1)), lean = clamp(-vel.y / Math.max(8, vel.length()), -0.5, 0.5) * 0.7;
            const goal = V(f.x * lean, 1, f.z * lean); goal.normalize(); // deguns seko lidojuma līknei
            // tuvu zemei pielāgojas virsmai, uz kuras krītam
            const from = b.position, to = from.vadd(vel.scale(0.45)); to.y -= 1.2;
            const hit = new C.RaycastResult();
            if (vel.y < 0 && this.world.raycastClosest(from, to, { collisionFilterMask: G_STATIC }, hit) && hit.hitNormalWorld.y > 0.7) goal.copy(hit.hitNormalWorld);
            const tq = inv.vmult(up.cross(goal));
            w.x += (tq.x * 6 - w.x) * k * 0.9; w.z += (tq.z * 6 - w.z) * k * 0.9;
          }
        }
        if (this.boosting) b.applyForce(this.dir(V(0, 0, 1)).scale(3000));
        b.quaternion.vmult(w, b.angularVelocity);
      }
    }
  }

  postStep() {
    const dt = 1 / 60, b = this.car, p = b.position;
    if (this.mode === 'timed' && !this.over) {
      this.time -= dt;
      if (this.time <= 0) { this.time = 0; this.finish('time'); }
    }
    for (const x of this.booms) x.t -= dt;
    const due = this.booms.filter((x) => x.t <= 0);
    if (due.length) { this.booms = this.booms.filter((x) => x.t > 0); due.forEach((x) => this.explode(x.prop)); }

    // sasistie priekšmeti
    for (const q of this.props) if (!q.hit && q.body.sleepState !== C.Body.SLEEPING && q.body.position.distanceTo(q.home) > 0.9) {
      q.hit = true;
      if (!this.over) { this.stats.smashed++; this.addScore(q.def.pts); this.emit('smash', { prop: q, pts: q.def.pts }); }
    }

    this.jumpLogic(dt);

    for (const s of this.stars) if (!s.got && !this.over && Math.hypot(p.x - s.p[0], p.y - s.p[1], p.z - s.p[2]) < 3.8) {
      s.got = true; this.stats.stars++; this.addScore(250); this.nitro = 100;
      const all = this.stars.every((q) => q.got);
      if (all) this.addScore(3000);
      this.emit('star', { pos: s.p, all, left: this.stars.filter((q) => !q.got).length });
    }
    for (const r of this.repairs) {
      if (r.wait > 0) r.wait -= dt;
      else if (!this.over && this.health < 100 && Math.hypot(p.x - r.p[0], p.z - r.p[1]) < 3.2 && p.y < 3) { r.wait = 20; this.health = 100; this.emit('repair', {}); }
    }
    // apgāzies vai iesprūdis
    const tipped = this.dir(UP).y < 0.35 && b.velocity.length() < 2.5;
    this.stuck = tipped && !this.over ? this.stuck + dt : 0;
    if (this.stuck > 1.3 || p.y < -4 || Math.abs(p.x) > HALF + 6 || Math.abs(p.z) > HALF + 6) this.recover();
  }

  jumpLogic(dt) {
    const p = this.car.position, g = this.grounded;
    const touch = this.clock - this.touching < 0.03;
    if (!this.air) {
      if (g === 0 && !touch) this.air = { t: this.clock, x: p.x, z: p.z, y: p.y, max: p.y, rx: 0, ry: 0 };
    } else {
      const a = this.air, w = this.car.quaternion.inverse().vmult(this.car.angularVelocity);
      a.max = Math.max(a.max, p.y); a.rx += w.x * dt; a.ry += w.y * dt;
      if (g >= 1 || touch) {
        const time = this.clock - a.t, dist = Math.hypot(p.x - a.x, p.z - a.z);
        this.air = null;
        if (time > 0.45 && dist > 5) {
          this.settle(false);
          const turns = (r) => Math.floor(Math.abs(r) / (2 * Math.PI) + 0.25);
          this.pending = { t: this.clock, dist, time, flips: turns(a.rx), spins: turns(a.ry), vy: this.car.velocity.y };
          this.emit('land', this.pending);
        }
      }
    }
    if (this.pending && this.clock - this.pending.t > 0.55) this.settle(false);
  }

  // Lēciens ieskaitīts, kad mašīna pēc piezemēšanās stāv uz riteņiem
  settle(force) {
    const j = this.pending;
    if (!j || this.over) return;
    this.pending = null;
    const clean = this.dir(UP).y > 0.5;
    let pts = j.dist * 10 + j.time * 100;
    if (clean) pts += j.flips * 750 + j.spins * 500; else pts *= 0.4;
    pts = Math.round(pts / 5) * 5;
    this.addScore(pts);
    const s = this.stats;
    s.jumps++; s.bestJump = Math.max(s.bestJump, j.dist); s.bestAir = Math.max(s.bestAir, j.time);
    if (clean) { s.flips += j.flips; this.nitro = Math.min(100, this.nitro + 15 + j.dist * 0.5 + j.flips * 30); }
    this.emit('jump', { ...j, clean, pts });
  }

  step(dt) { this.world.step(1 / 60, dt, 4); }
}
