#include "sim.h"
#include <btBulletDynamicsCommon.h>
#include <BulletDynamics/Vehicle/btRaycastVehicle.h>
#include <algorithm>
#include <random>
#include <set>
using glm::clamp;
static btVector3 B(vec3 v) { return {v.x, v.y, v.z}; }
static vec3 G(const btVector3& v) { return {v.x(), v.y(), v.z()}; }
static quat G(const btQuaternion& q) { return quat(q.w(), q.x(), q.y(), q.z()); }
enum { G_STAT = 1, G_PROP = 2, G_CAR = 4, G_PLANK = 8 };
struct Tag { int kind, i; };  // 0 statisks, 1 mašīna, 2 priekšmets, 3 dēlis
struct NotMe : btCollisionWorld::ClosestRayResultCallback { const btCollisionObject* me; NotMe(const btVector3& a, const btVector3& b, const btCollisionObject* m) : ClosestRayResultCallback(a, b), me(m) {}
  btScalar addSingleResult(btCollisionWorld::LocalRayResult& r, bool n) override { return r.m_collisionObject == me ? 1.f : ClosestRayResultCallback::addSingleResult(r, n); } };
struct Caster : btVehicleRaycaster { btDynamicsWorld* w; btCollisionObject* me = nullptr;
  void* castRay(const btVector3& a, const btVector3& b, btVehicleRaycasterResult& r) override { NotMe c(a, b, me); c.m_collisionFilterMask = G_STAT | G_PROP; w->rayTest(a, b, c); if (!c.hasHit()) return nullptr; auto* o = (btRigidBody*)btRigidBody::upcast(c.m_collisionObject); if (!o) return nullptr; r.m_hitPointInWorld = c.m_hitPointWorld; r.m_hitNormalInWorld = c.m_hitNormalWorld.normalized(); r.m_distFraction = c.m_closestHitFraction; return o; } };
struct Air { float t, x, z, y, rx = 0, ry = 0; };
struct Pending { float t, dist, time; int flips, spins; };
struct Sim::Impl {
  btDefaultCollisionConfiguration cfg; btCollisionDispatcher disp{&cfg}; btDbvtBroadphase bp; btSequentialImpulseConstraintSolver sol; btDiscreteDynamicsWorld w{&disp, &bp, &sol, &cfg};
  std::vector<std::unique_ptr<btCollisionShape>> shapes; std::vector<std::unique_ptr<btRigidBody>> bodies; std::vector<std::unique_ptr<Tag>> tags;
  btRigidBody* car = nullptr; std::unique_ptr<btRaycastVehicle> veh; Caster caster; std::vector<btRigidBody*> props, planks; std::vector<vec3> preV, preW; vec3 carV{0}, carW{0};
  std::set<std::pair<const void*, const void*>> prevPairs; std::mt19937 rng{5}; struct Boom { int i; float t; }; std::vector<Boom> booms;
  float steer = 0, stuck = 0, touching = -1, lastHit = -1; bool hasAir = false, hasPend = false; Air air{}; Pending pend{}; int plankI = 0; std::vector<Xf> homes;
  float r(float a, float b) { return std::uniform_real_distribution<float>(a, b)(rng); }
  template <class S> S* own(S* s) { shapes.emplace_back(s); return s; }
  btRigidBody* add(float m, btCollisionShape* s, vec3 p, quat q, int grp, int mask, int kind, int i) {
    btVector3 in(0, 0, 0); if (m > 0) s->calculateLocalInertia(m, in); btRigidBody::btRigidBodyConstructionInfo ci(m, nullptr, s, in); ci.m_startWorldTransform = btTransform(btQuaternion(q.x, q.y, q.z, q.w), B(p));
    auto* b = new btRigidBody(ci); bodies.emplace_back(b); tags.emplace_back(new Tag{kind, i}); b->setUserPointer(tags.back().get()); b->setFriction(.6f); b->setRestitution(.12f); w.addRigidBody(b, grp, mask); return b; }
  btRigidBody* stat(btCollisionShape* s, vec3 p, quat q = quat(1, 0, 0, 0)) { return add(0, s, p, q, G_STAT, -1, 0, 0); }
};
static quat yawQ(float a) { return glm::angleAxis(a, vec3(0, 1, 0)); }

Sim::Sim() : d(new Impl) {
  auto& I = *d; I.w.setGravity({0, -12.5f, 0}); I.caster.w = &I.w; I.w.getSolverInfo().m_numIterations = 14; I.w.setForceUpdateAllAabbs(false);
  I.stat(I.own(new btStaticPlaneShape({0, 1, 0}, 0)), vec3(0));
  for (vec4 b : {vec4(0, HALF + 2, HALF + 4, 2), vec4(0, -HALF - 2, HALF + 4, 2), vec4(HALF + 2, 0, 2, HALF + 4), vec4(-HALF - 2, 0, 2, HALF + 4)}) I.stat(I.own(new btBoxShape({b.z, 20, b.w})), {b.x, 19, b.y});
  for (auto& r : RAMPS) { auto* c = I.own(new btCompoundShape); int n = std::max(8, (int)std::lround(r.len / 1.2f));
    for (int i = 0; i < n; i++) { float z0 = r.len * i / n, z1 = r.len * (i + 1) / n, h = r.w / 2; auto* s = I.own(new btConvexHullShape); for (float x : {-h, h}) { s->addPoint({x, -1, z0}, false); s->addPoint({x, -1, z1}, false); s->addPoint({x, rampY(r, (float)i / n), z0}, false); s->addPoint({x, rampY(r, (float)(i + 1) / n), z1}, false); } s->recalcLocalAabb(); s->setMargin(.01f); btTransform t; t.setIdentity(); c->addChildShape(t, s); }
    I.stat(c, {r.x, 0, r.z}, yawQ(r.yaw)); }
  { auto* s = I.own(new btConvexHullShape); float a = TABLE.base, t = TABLE.top; for (float x : {-1.f, 1.f}) for (float z : {-1.f, 1.f}) { s->addPoint({x * a, 0, z * a}, false); s->addPoint({x * t, TABLE.h, z * t}, false); } s->recalcLocalAabb(); s->setMargin(.01f); I.stat(s, {TABLE.x, 0, TABLE.z}); }
  btCollisionShape* ps[NPROP]; for (int i = 0; i < NPROP; i++) { auto& p = PDEF[i]; ps[i] = I.own(p.shape == 0 ? (btCollisionShape*)new btBoxShape(B(p.half)) : p.shape == 1 ? (btCollisionShape*)new btCylinderShape(B(p.half)) : new btSphereShape(p.half.x)); }
  int k = 0; for (auto& p : placeProps()) { PropState s; s.type = p.type; s.tint = p.tint; s.home = {p.x, p.y + PDEF[p.type].half.y + .003f, p.z}; Xf h{s.home, yawQ(p.yaw)}; I.homes.push_back(h); s.now = s.prev = h; props.push_back(s);
    auto* b = I.add(PDEF[p.type].mass, ps[p.type], h.p, h.q, G_PROP, -1, 2, k++); b->setSleepingThresholds(.35f, .4f); b->setDamping(p.type == BALL ? .12f : .06f, p.type == BALL ? .1f : .22f); I.props.push_back(b); }
  auto* pl = I.own(new btBoxShape({.62f, .1f, .022f})); planks.resize(110); for (int i = 0; i < (int)planks.size(); i++) { auto* b = I.add(3, pl, {0, -60 - i * 2.f, 0}, quat(1, 0, 0, 0), G_PLANK, G_STAT | G_PLANK, 3, i); b->setActivationState(DISABLE_SIMULATION); b->setDamping(.1f, .3f); I.planks.push_back(b); }
  I.preV.resize(props.size()); I.preW.resize(props.size());
  auto* c = I.own(new btCompoundShape); btTransform t; t.setIdentity(); t.setOrigin({0, .12f, 0}); auto* bx = I.own(new btBoxShape({.9f, .27f, 2.08f})); c->addChildShape(t, bx); t.setOrigin({0, .62f, -.25f}); c->addChildShape(t, I.own(new btBoxShape({.66f, .24f, .9f})));
  I.car = I.add(1000, c, {0, 1, 0}, quat(1, 0, 0, 0), G_CAR, G_STAT | G_PROP, 1, 0); I.car->setActivationState(DISABLE_DEACTIVATION); I.car->setDamping(.01f, .25f); I.car->setFriction(.14f); I.caster.me = I.car;
  btRaycastVehicle::btVehicleTuning tu; I.veh.reset(new btRaycastVehicle(tu, I.car, &I.caster)); I.veh->setCoordinateSystem(0, 1, 2); I.w.addAction(I.veh.get());
  for (vec2 p : {vec2(.82f, 1.32f), vec2(-.82f, 1.32f), vec2(.82f, -1.3f), vec2(-.82f, -1.3f)}) { auto& wi = I.veh->addWheel({p.x, .12f, p.y}, {0, -1, 0}, {1, 0, 0}, .42f, .42f, tu, p.y > 0); wi.m_suspensionStiffness = 42; wi.m_wheelsDampingRelaxation = 3.2f; wi.m_wheelsDampingCompression = 4.2f; wi.m_maxSuspensionForce = 60000; wi.m_maxSuspensionTravelCm = 40; wi.m_frictionSlip = 2.4f; wi.m_rollInfluence = .02f; }
  start(true);
}
Sim::~Sim() { auto& I = *d; I.w.removeAction(I.veh.get()); for (auto& b : I.bodies) I.w.removeRigidBody(b.get()); }

static void setXf(btRigidBody* b, const Xf& x) { btTransform t(btQuaternion(x.q.x, x.q.y, x.q.z, x.q.w), B(x.p)); b->setWorldTransform(t); b->setInterpolationWorldTransform(t); b->setLinearVelocity({0, 0, 0}); b->setAngularVelocity({0, 0, 0}); b->setInterpolationLinearVelocity({0, 0, 0}); b->setInterpolationAngularVelocity({0, 0, 0}); b->clearForces(); }
void Sim::start(bool tm) {
  auto& I = *d; timed = tm; over = false; time = ROUND_TIME; clock = 0; health = 100; nitro = 60; score = 0; stats = {}; events.clear(); I.booms.clear(); I.prevPairs.clear(); I.steer = I.stuck = 0; I.touching = I.lastHit = -1; I.hasAir = I.hasPend = false; airTime = 0;
  for (bool& s : star) s = false; for (float& r : repair) r = 0;
  for (size_t i = 0; i < props.size(); i++) { auto& p = props[i]; p.hit = p.dead = p.awake = false; p.now = p.prev = I.homes[i]; auto* b = I.props[i]; setXf(b, p.now); I.w.updateSingleAabb(b); b->forceActivationState(ISLAND_SLEEPING); }
  for (size_t i = 0; i < planks.size(); i++) { planks[i].on = false; setXf(I.planks[i], {{0, -60 - i * 2.f, 0}, quat(1, 0, 0, 0)}); I.w.updateSingleAabb(I.planks[i]); I.planks[i]->forceActivationState(DISABLE_SIMULATION); }
  I.bp.getOverlappingPairCache()->cleanProxyFromPairs(I.car->getBroadphaseHandle(), &I.disp); place(0, -108, 0);
}
void Sim::place(float x, float z, float yaw, float y) { auto& I = *d; setXf(I.car, {{x, y, z}, yawQ(yaw)}); I.w.updateSingleAabb(I.car); I.veh->resetSuspension(); I.hasAir = I.hasPend = false; I.stuck = 0; airborne = false; airTime = 0; sync(); carPrev = car; }
void Sim::setVel(vec3 v) { d->car->setLinearVelocity(B(v)); }
void Sim::setUpsideDown() { setXf(d->car, {car.p + vec3(0, .5f, 0), glm::angleAxis(PI, vec3(0, 0, 1))}); }
void Sim::recover() { vec3 f = car.q * vec3(0, 0, 1), p = car.p; float x = clamp(p.x, -HALF + 4, HALF - 4), z = clamp(p.z, -HALF + 4, HALF - 4); btVector3 a(x, 25, z), b(x, -2, z); NotMe c(a, b, d->car); c.m_collisionFilterMask = G_STAT | G_PROP; d->w.rayTest(a, b, c); float y = c.hasHit() ? c.m_hitPointWorld.y() : 0; place(x, z, std::atan2(f.x, f.z), y + 1.1f); events.push_back({E_RECOVER}); }

void Sim::finish(bool wreck) { if (over) return; settle(true); over = true; Event e{E_OVER}; e.wreck = wreck; events.push_back(e); }
void Sim::settle(bool) {
  auto& I = *d; if (!I.hasPend || over) return; I.hasPend = false; auto j = I.pend; bool clean = (car.q * vec3(0, 1, 0)).y > .5f; float pts = j.dist * 10 + j.time * 100; if (clean) pts += j.flips * 750 + j.spins * 500; else pts *= .4f;
  Event e{E_JUMP}; e.pts = (int)std::lround(pts / 5) * 5; addScore(e.pts); stats.jumps++; stats.bestJump = std::max(stats.bestJump, j.dist); stats.bestAir = std::max(stats.bestAir, j.time); if (clean) { stats.flips += j.flips; nitro = std::min(100.f, nitro + 15 + j.dist * .5f + j.flips * 30); }
  e.clean = clean; e.dist = j.dist; e.time = j.time; e.flips = j.flips; e.spins = j.spins; events.push_back(e);
}
void Sim::explode(int i) {
  auto& I = *d; auto& p = props[i]; if (p.dead) return; p.dead = true; if (!p.hit) { p.hit = true; if (!over) stats.smashed++; } addScore(PDEF[BOOM].pts); vec3 pos = p.now.p; setXf(I.props[i], {{pos.x, -50 - i * 3.f, pos.z}, quat(1, 0, 0, 0)}); I.w.updateSingleAabb(I.props[i]); I.props[i]->forceActivationState(DISABLE_SIMULATION);
  Event e{E_EXPLODE}; e.pos = pos; e.pts = PDEF[BOOM].pts; events.push_back(e);
  auto push = [&](btRigidBody* b, float k) { vec3 dd = G(b->getCenterOfMassPosition()) - pos; float r = glm::length(dd); if (r > 9) return; b->activate(true); dd = dd / std::max(r, .01f); dd.y += .7f; float s = k * (1 - r / 9); b->setLinearVelocity(b->getLinearVelocity() + B(dd * s)); b->setAngularVelocity(b->getAngularVelocity() + btVector3(I.r(-.5f, .5f) * s, 0, I.r(-.5f, .5f) * s)); };
  for (size_t k = 0; k < props.size(); k++) if (!props[k].dead) { push(I.props[k], clamp(400 / PDEF[props[k].type].mass, .4f, 13.f)); if (props[k].type == BOOM && glm::distance(props[k].now.p, pos) < 5) I.booms.push_back({(int)k, .18f}); }
  push(I.car, 5);
}
void Sim::control() {
  auto& I = *d; auto* b = I.car; auto& v = *I.veh; clock += DT; bool on = !over; float sp = speed, ab = std::abs(sp); float st = on ? clamp(in.steer, -1.f, 1.f) : 0; float mx = clamp(.56f - ab * .0125f, .085f, .56f);
  I.steer += clamp(st * mx - I.steer, -2.4f * DT, 2.4f * DT); v.setSteeringValue(I.steer, 0); v.setSteeringValue(I.steer, 1);
  boosting = on && in.nitro && nitro > 0 && sp > -2; nitro = boosting ? std::max(0.f, nitro - 30 * DT) : std::min(100.f, nitro + 3.5f * DT);
  float top = boosting ? 48 : 40, force = 0, brake = 0, gas = on ? in.gas : 0, br = on ? in.brake : 0; bool G1 = gas > .05f, B1 = br > .05f;
  if (G1 || boosting) force = sp < -1 ? 0 : 1000 * (boosting ? 17 : 10 * gas) * clamp(1.15f - sp / top, 0.f, 1.f);
  if (G1 && sp < -1) brake = 60; if (B1 && !G1) { if (sp > 1) brake = 45 * br; else force = -7000 * br * clamp(1 + sp / 13, 0.f, 1.f); }
  if (!on) brake = 25; else if (force == 0 && brake == 0) brake = 3; bool drift = B1 && std::abs(st) > .3f && ab > 8;
  for (int i = 0; i < 4; i++) { v.applyEngineForce(-force / 4, i); v.setBrake((drift && i < 2 ? 0 : brake) * .5f, i); v.getWheelInfo(i).m_frictionSlip = i < 2 ? 2.5f : drift ? 1.05f : 2.35f; }
  vec3 up = car.q * vec3(0, 1, 0), f = car.q * vec3(0, 0, 1);
  if (grounded >= 3) b->applyCentralForce(B(up * -ab * 55.f));
  if (grounded == 0 && on && I.hasAir && clock - I.air.t > .12f) {
    quat inv = glm::inverse(car.q); vec3 w = inv * G(b->getAngularVelocity()); float k = 1 - std::exp(-5 * DT); if (B1) w.x += (-6.2f * br - w.x) * k; if (std::abs(st) > .05f) w.y += (st * 3.4f - w.y) * k;
    if (!B1 && up.y > -.2f) { float L = clamp(-vel.y / std::max(8.f, glm::length(vel)), -.5f, .5f) * .7f; vec3 goal = glm::normalize(vec3(f.x * L, 1, f.z * L));
      if (vel.y < 0) { btVector3 a = B(car.p), e = B(car.p + vel * .45f - vec3(0, 1.2f, 0)); NotMe c(a, e, b); c.m_collisionFilterMask = G_STAT; I.w.rayTest(a, e, c); if (c.hasHit() && c.m_hitNormalWorld.y() > .7f) goal = G(c.m_hitNormalWorld.normalized()); }
      vec3 tq = inv * glm::cross(up, goal); w.x += (tq.x * 6 - w.x) * k * .9f; w.z += (tq.z * 6 - w.z) * k * .9f; }
    if (boosting) b->applyCentralForce(B(f * 3000.f)); b->setAngularVelocity(B(car.q * w));
  }
}
void Sim::contacts() {
  auto& I = *d; std::set<std::pair<const void*, const void*>> now; std::vector<int> breakIt;
  for (int i = 0; i < I.disp.getNumManifolds(); i++) { auto* m = I.disp.getManifoldByIndexInternal(i); int best = -1; float dep = .02f; for (int k = 0; k < m->getNumContacts(); k++) if (m->getContactPoint(k).getDistance() < dep) { dep = m->getContactPoint(k).getDistance(); best = k; } if (best < 0) continue;
    auto *a = (const btRigidBody*)m->getBody0(), *b = (const btRigidBody*)m->getBody1(); Tag *ta = (Tag*)a->getUserPointer(), *tb = (Tag*)b->getUserPointer(); if (ta->kind == 3 || tb->kind == 3) continue;
    bool isCar = ta->kind == 1 || tb->kind == 1; if (isCar) I.touching = clock; std::pair<const void*, const void*> key(a, b); now.insert(key); if (I.prevPairs.count(key)) continue;
    auto& cp = m->getContactPoint(best); vec3 P = G(cp.getPositionWorldOnB()), n = G(cp.m_normalWorldOnB); auto V = [&](Tag* t, const btRigidBody* o) { if (t->kind == 0) return vec3(0); vec3 r = P - G(o->getCenterOfMassPosition()); return t->kind == 1 ? I.carV + glm::cross(I.carW, r) : I.preV[t->i] + glm::cross(I.preW[t->i], r); };
    float v = std::abs(glm::dot(V(ta, a) - V(tb, b), n)); auto mf = [](Tag* t, const btRigidBody* o, float k) { if (t->kind == 0) return 1.f; float M = 1 / o->getInvMass(); return M / (M + k); };
    for (int s = 0; s < 2; s++) { Tag *me = s ? tb : ta, *ot = s ? ta : tb; auto *mb = s ? b : a, *ob = s ? a : b; vec3 nn = s ? -n : n; /* pret "me" */ if (me->kind != 2) continue; auto& p = props[me->i]; if (p.dead) continue;
      if (p.type == BOOM && v > 5) I.booms.push_back({me->i, .03f});
      float sv = v * mf(ot, ob, PDEF[p.type].mass * .6f); if (p.type == CRATE && sv > (ot->kind == 0 ? 9.f : 7.f) && (ot->kind != 1 || me->i % 2 == 0 || sv > 26)) breakIt.push_back(me->i);
      if (sv > 3) { Event e{E_PROPHIT}; e.prop = me->i; e.v = v; e.sev = sv; e.pos = P; quat q = glm::inverse(G(mb->getOrientation())); e.local = q * (P - G(mb->getCenterOfMassPosition())); e.normal = q * nn; events.push_back(e); } }
    if (isCar && v > 2) { bool s = tb->kind == 1; Tag* ot = s ? ta : tb; auto* ob = s ? a : b; vec3 nn = s ? -n : n; Event e{E_HIT}; e.v = v; e.sev = v * mf(ot, ob, 260); vec3 up = car.q * vec3(0, 1, 0); e.belly = ot->kind == 0 && nn.y > .6f && up.y > .6f; float lim = e.belly ? 11 : 4; quat q = glm::inverse(car.q); e.pos = P; e.local = q * (P - car.p); e.normal = q * nn; e.prop = ot->kind == 2 ? ot->i : -1;
      if (e.sev > lim && !over && clock - I.lastHit > .12f) { I.lastHit = clock; e.damage = clamp((e.sev - lim) * 1.5f, .5f, 32.f); health = std::max(0.f, health - e.damage); } events.push_back(e);
      if (health <= 0 && !over) { Event x{E_EXPLODE}; x.pos = car.p; x.big = true; events.push_back(x); I.car->setLinearVelocity(I.car->getLinearVelocity() + btVector3(0, 7, 0)); I.car->setAngularVelocity(I.car->getAngularVelocity() + btVector3(2, 1, 3)); finish(true); } }
  }
  I.prevPairs.swap(now);
  for (int i : breakIt) { auto& p = props[i]; if (p.dead) continue; p.dead = true; if (!p.hit) { p.hit = true; if (!over) stats.smashed++; addScore(PDEF[CRATE].pts); } vec3 v = G(I.props[i]->getLinearVelocity()), w = G(I.props[i]->getAngularVelocity()); Xf x = p.now; bool ot0 = glm::distance(car.p, x.p) < 4; Event e{E_BREAK}; e.pos = x.p; e.prop = i; events.push_back(e);
    setXf(I.props[i], {{x.p.x, -50 - i * 3.f, x.p.z}, quat(1, 0, 0, 0)}); I.w.updateSingleAabb(I.props[i]); I.props[i]->forceActivationState(DISABLE_SIMULATION);
    for (size_t k = 0; k < props.size(); k++) if (!props[k].dead && glm::distance(props[k].now.p, x.p) < 3.4f) { // atbalsts pazudis, un trieciens iet tālāk kaudzē
      auto* b = I.props[k]; b->activate(true); if (props[k].type == CRATE) { vec3 o = glm::normalize(props[k].now.p - x.p); b->setLinearVelocity(b->getLinearVelocity() + B(I.preV[i] * .2f + v * .3f + (ot0 ? vel * .16f : vec3(0)) + o * I.r(.6f, 2.2f))); b->setAngularVelocity(b->getAngularVelocity() + btVector3(I.r(-2, 2), I.r(-1, 1), I.r(-2, 2))); } }
    for (int k = 0; k < 8; k++) { int s = I.plankI = (I.plankI + 1) % planks.size(); quat q = yawQ((k % 4) * PI / 2); vec3 o = q * vec3(0, k < 4 ? .33f : -.33f, .6f); auto* b = I.planks[s]; Xf t{x.p + x.q * o, x.q * q * glm::angleAxis(I.r(-.4f, .4f), vec3(0, 0, 1))}; setXf(b, t); I.w.updateSingleAabb(b); b->forceActivationState(ACTIVE_TAG); b->setDeactivationTime(0); b->setLinearVelocity(B(v + x.q * o * I.r(2, 6) + vec3(0, I.r(0, 4), 0))); b->setAngularVelocity(B(w + vec3(I.r(-9, 9), I.r(-9, 9), I.r(-9, 9)))); planks[s].on = true; planks[s].now = planks[s].prev = t; } }
}
void Sim::jumpLogic() {
  auto& I = *d; vec3 p = car.p; bool touch = clock - I.touching < .02f; airborne = false;
  if (!I.hasAir) { if (grounded == 0 && !touch) { I.hasAir = true; I.air = {clock, p.x, p.z, p.y}; } }
  else { vec3 w = glm::inverse(car.q) * angVel; I.air.rx += w.x * DT; I.air.ry += w.y * DT;
    if (grounded >= 1 || touch) { float t = clock - I.air.t, dist = std::hypot(p.x - I.air.x, p.z - I.air.z); I.hasAir = false; if (t > .45f && dist > 5) { settle(false); auto tn = [](float r) { return (int)std::floor(std::abs(r) / (2 * PI) + .25f); }; I.pend = {clock, dist, t, tn(I.air.rx), tn(I.air.ry)}; I.hasPend = true; Event e{E_LAND}; e.pos = p; e.dist = dist; e.v = std::abs(I.carV.y); events.push_back(e); } } }
  airTime = I.hasAir ? clock - I.air.t : 0; airborne = airTime > .12f; airHeight = p.y; if (I.hasPend && clock - I.pend.t > .55f) settle(false);
}
void Sim::sync() {
  auto& I = *d; car = {G(I.car->getCenterOfMassPosition()), G(I.car->getOrientation())}; vel = G(I.car->getLinearVelocity()); angVel = G(I.car->getAngularVelocity()); speed = glm::dot(vel, car.q * vec3(0, 0, 1)); grounded = 0;
  for (int i = 0; i < 4; i++) { auto& w = I.veh->getWheelInfo(i); wheels[i] = {w.m_raycastInfo.m_isInContact, G(w.m_raycastInfo.m_contactPointWS), w.m_raycastInfo.m_suspensionLength, w.m_steering, w.m_wheelsSuspensionForce, w.m_skidInfo}; grounded += wheels[i].contact; }
}
void Sim::step() {
  auto& I = *d; carPrev = car; for (size_t i = 0; i < props.size(); i++) { props[i].prev = props[i].now; I.preV[i] = G(I.props[i]->getLinearVelocity()); I.preW[i] = G(I.props[i]->getAngularVelocity()); } for (auto& p : planks) p.prev = p.now;
  control(); I.carV = G(I.car->getLinearVelocity()); I.carW = G(I.car->getAngularVelocity()); I.w.stepSimulation(DT, 0); I.w.clearForces(); sync();
  for (size_t i = 0; i < props.size(); i++) { auto& p = props[i]; if (p.dead) { p.awake = false; continue; } auto* b = I.props[i]; p.awake = b->isActive(); if (p.awake) { p.now = {G(b->getCenterOfMassPosition()), G(b->getOrientation())};
      if (!p.hit && glm::distance(p.now.p, p.home) > .9f) { p.hit = true; if (!over) { stats.smashed++; addScore(PDEF[p.type].pts); Event e{E_SMASH}; e.prop = (int)i; e.pts = PDEF[p.type].pts; e.pos = p.now.p; events.push_back(e); } } } }
  for (size_t i = 0; i < planks.size(); i++) if (planks[i].on) planks[i].now = {G(I.planks[i]->getCenterOfMassPosition()), G(I.planks[i]->getOrientation())};
  contacts(); if (timed && !over) { time -= DT; if (time <= 0) { time = 0; finish(false); } }
  auto due = I.booms; I.booms.clear(); for (auto& b : due) { b.t -= DT; if (b.t > 0) I.booms.push_back(b); } for (auto& b : due) if (b.t <= 0) explode(b.i);
  jumpLogic(); vec3 p = car.p;
  for (int i = 0; i < NSTAR; i++) if (!star[i] && !over && glm::distance(p, STARS[i]) < 3.8f) { star[i] = true; stats.stars++; addScore(250); nitro = 100; Event e{E_STAR}; e.pos = STARS[i]; e.left = NSTAR - stats.stars; e.all = e.left == 0; if (e.all) addScore(3000); events.push_back(e); }
  for (int i = 0; i < NREP; i++) { if (repair[i] > 0) repair[i] -= DT; else if (!over && health < 100 && glm::distance(vec2(p.x, p.z), REPAIRS[i]) < 3.2f && p.y < 3) { repair[i] = 20; health = 100; Event e{E_REPAIR}; e.pos = p; events.push_back(e); } }
  bool tip = (car.q * vec3(0, 1, 0)).y < .35f && glm::length(vel) < 2.5f; I.stuck = tip && !over ? I.stuck + DT : 0; if (I.stuck > 1.3f || p.y < -4 || std::abs(p.x) > HALF + 6 || std::abs(p.z) > HALF + 6) recover();
}
