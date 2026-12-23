#include "sim.h"
#include <btBulletDynamicsCommon.h>
#include <BulletCollision/CollisionShapes/btHeightfieldTerrainShape.h>
#include <BulletDynamics/Vehicle/btRaycastVehicle.h>
#include <algorithm>
#include <random>
#include <set>
using glm::clamp;
// nosaukums, apraksts, cena, līmenis | masa jauda max saķere stūre nitro bruņas bezceļš | ritenis: r x zf zr y stingrums | kaste, kabīne
const CarSpec CSPEC[NCAR] = {
  {"Rallija auto", "Līdzsvarots – der visām trasēm", 0, 1, 1000, 1, 40, 1, 1, 1, 1, 1, .42f, .82f, 1.32f, -1.3f, .12f, 42, {.9f, .27f, 2.08f}, {0, .12f, 0}, {.66f, .24f, .9f}, {0, .62f, -.25f}},
  {"Bagijs", "Viegls, lec tālu un kūleņo ātrāk", 6000, 4, 760, 1.12f, 38, .97f, 1.12f, 1.1f, .8f, 1.12f, .48f, .92f, 1.38f, -1.28f, .12f, 32, {.78f, .24f, 1.9f}, {0, .1f, 0}, {.6f, .34f, .8f}, {0, .6f, -.25f}},
  {"Džips", "Smags un izturīgs, stumj visu nost", 14000, 7, 1650, .97f, 37, 1.02f, .92f, .95f, 1.7f, 1.2f, .54f, .88f, 1.32f, -1.3f, .06f, 40, {.93f, .36f, 2.0f}, {0, .22f, 0}, {.78f, .34f, 1.2f}, {0, .9f, -.4f}},
  {"Sporta auto", "Ātrākais, bet jūtīgs pret bedrēm", 30000, 10, 1080, 1.22f, 47, 1.14f, 1.02f, 1.15f, .85f, .82f, .37f, .82f, 1.34f, -1.3f, .13f, 56, {.94f, .23f, 2.12f}, {0, .06f, 0}, {.62f, .2f, .8f}, {0, .46f, -.3f}}};
CarStats makeStats(int t, const int u[NUPG]) { auto& c = CSPEC[t]; CarStats s; s.power = c.power * (1 + .07f * u[U_ENGINE]); s.top = c.top + 1.5f * u[U_ENGINE]; s.grip = c.grip * (1 + .045f * u[U_TYRES]); s.brake = 1 + .16f * u[U_BRAKES]; s.nitro = c.nitro * (1 + .16f * u[U_NITRO]); s.susp = 1 + .14f * u[U_SUSP]; s.armor = c.armor * (1 + .22f * u[U_ARMOR]); return s; }
static btVector3 B(vec3 v) { return {v.x, v.y, v.z}; }
static vec3 G(const btVector3& v) { return {v.x(), v.y(), v.z()}; }
static quat G(const btQuaternion& q) { return quat(q.w(), q.x(), q.y(), q.z()); }
enum { G_STAT = 1, G_PROP = 2, G_CAR = 4, G_PLANK = 8 };
struct Tag { int kind, i; };  // 0 statisks, 1 mašīna, 2 priekšmets, 3 dēlis
struct NotMe : btCollisionWorld::ClosestRayResultCallback { const btCollisionObject* me; NotMe(const btVector3& a, const btVector3& b, const btCollisionObject* m) : ClosestRayResultCallback(a, b), me(m) {}
  btScalar addSingleResult(btCollisionWorld::LocalRayResult& r, bool n) override { return r.m_collisionObject == me ? 1.f : ClosestRayResultCallback::addSingleResult(r, n); } };
struct Caster : btVehicleRaycaster { btDynamicsWorld* w; btCollisionObject* me = nullptr;
  void* castRay(const btVector3& a, const btVector3& b, btVehicleRaycasterResult& r) override { NotMe c(a, b, me); c.m_collisionFilterMask = G_STAT | G_PROP | G_CAR; w->rayTest(a, b, c); if (!c.hasHit()) return nullptr; auto* o = (btRigidBody*)btRigidBody::upcast(c.m_collisionObject); if (!o) return nullptr; r.m_hitPointInWorld = c.m_hitPointWorld; r.m_hitNormalInWorld = c.m_hitNormalWorld.normalized(); r.m_distFraction = c.m_closestHitFraction; return o; } };
struct Air { float t, x, z, y, rx = 0, ry = 0; };
struct Pending { float t, dist, time; int flips, spins; };
struct Veh { btRigidBody* rb = nullptr; std::unique_ptr<btRaycastVehicle> v; Caster caster; vec3 pv{0}, pw{0}; float steer = 0, stuck = 0, touching = -1, lastHit = -1, slowT = 0, wreckT = 0, lane = 0, laneT = 0, far = 0, skill = 1, slide = 0; bool hasAir = false; Air air{}; };
struct Sim::Impl {
  btDefaultCollisionConfiguration cfg; btCollisionDispatcher disp{&cfg}; btDbvtBroadphase bp; btSequentialImpulseConstraintSolver sol; btDiscreteDynamicsWorld w{&disp, &bp, &sol, &cfg};
  std::vector<std::unique_ptr<btCollisionShape>> shapes; std::vector<std::unique_ptr<btRigidBody>> bodies; std::vector<std::unique_ptr<Tag>> tags; std::vector<std::unique_ptr<Veh>> c;
  std::vector<btRigidBody*> props, planks; std::vector<vec3> preV, preW; std::set<std::pair<const void*, const void*>> prevPairs; std::mt19937 rng{5}; struct Boom { int i; float t; }; std::vector<Boom> booms; bool hasPend = false; Pending pend{}; int plankI = 0;
  ~Impl() { for (auto& x : c) w.removeAction(x->v.get()); for (auto& b : bodies) w.removeRigidBody(b.get()); }
  float r(float a, float b) { return std::uniform_real_distribution<float>(a, b)(rng); }
  template <class S> S* own(S* s) { shapes.emplace_back(s); return s; }
  btRigidBody* add(float m, btCollisionShape* s, vec3 p, quat q, int grp, int mask, int kind, int i) {
    btVector3 in(0, 0, 0); if (m > 0) s->calculateLocalInertia(m, in); btRigidBody::btRigidBodyConstructionInfo ci(m, nullptr, s, in); ci.m_startWorldTransform = btTransform(btQuaternion(q.x, q.y, q.z, q.w), B(p));
    auto* b = new btRigidBody(ci); bodies.emplace_back(b); tags.emplace_back(new Tag{kind, i}); b->setUserPointer(tags.back().get()); b->setFriction(.6f); b->setRestitution(.12f); w.addRigidBody(b, grp, mask); return b; }
  btRigidBody* stat(btCollisionShape* s, vec3 p, quat q = quat(1, 0, 0, 0)) { return add(0, s, p, q, G_STAT, -1, 0, 0); }
  bool clear(vec3 a, vec3 b) { btVector3 x = B(a), y = B(b); NotMe k(x, y, nullptr); k.m_collisionFilterMask = G_STAT; w.rayTest(x, y, k); return !k.hasHit(); }
};
static quat yawQ(float a) { return glm::angleAxis(a, vec3(0, 1, 0)); }
Sim::Sim() { if (!LV) loadLevel(0); start(true); }
Sim::~Sim() {}
static void setXf(btRigidBody* b, const Xf& x) { btTransform t(btQuaternion(x.q.x, x.q.y, x.q.z, x.q.w), B(x.p)); b->setWorldTransform(t); b->setInterpolationWorldTransform(t); b->setLinearVelocity({0, 0, 0}); b->setAngularVelocity({0, 0, 0}); b->setInterpolationLinearVelocity({0, 0, 0}); b->setInterpolationAngularVelocity({0, 0, 0}); b->clearForces(); }

void Sim::start(const Setup& su) {
  setup = su; d.reset(new Impl); auto& I = *d; const float H = LV->half; I.w.setGravity({0, -12.5f, 0}); I.w.getSolverInfo().m_numIterations = 14; I.w.setForceUpdateAllAabbs(false);
  if (LV->hn) { auto* s = I.own(new btHeightfieldTerrainShape(LV->hn, LV->hn, LV->hgt.data(), 1, LV->hmin, LV->hmax, 1, PHY_FLOAT, false)); s->setLocalScaling({LV->hs, 1, LV->hs}); s->buildAccelerator(); I.stat(s, {0, (LV->hmin + LV->hmax) / 2, 0}); } else I.stat(I.own(new btStaticPlaneShape({0, 1, 0}, 0)), vec3(0));
  for (vec4 b : {vec4(0, H + 2, H + 4, 2), vec4(0, -H - 2, H + 4, 2), vec4(H + 2, 0, 2, H + 4), vec4(-H - 2, 0, 2, H + 4)}) I.stat(I.own(new btBoxShape({b.z, 30, b.w})), {b.x, 20, b.y});
  for (auto& r : LV->ramps) { auto* c = I.own(new btCompoundShape); int n = std::max(8, (int)std::lround(r.len / 1.2f));
    for (int i = 0; i < n; i++) { float z0 = r.len * i / n, z1 = r.len * (i + 1) / n, h = r.w / 2; auto* s = I.own(new btConvexHullShape); for (float x : {-h, h}) { s->addPoint({x, -1, z0}, false); s->addPoint({x, -1, z1}, false); s->addPoint({x, rampY(r, (float)i / n), z0}, false); s->addPoint({x, rampY(r, (float)(i + 1) / n), z1}, false); } s->recalcLocalAabb(); s->setMargin(.01f); btTransform t; t.setIdentity(); c->addChildShape(t, s); }
    I.stat(c, {r.x, 0, r.z}, yawQ(r.yaw)); }
  if (LV->id == L_DESERT) { auto* s = I.own(new btConvexHullShape); float a = TABLE.base, t = TABLE.top; for (float x : {-1.f, 1.f}) for (float z : {-1.f, 1.f}) { s->addPoint({x * a, 0, z * a}, false); s->addPoint({x * t, TABLE.h, z * t}, false); } s->recalcLocalAabb(); s->setMargin(.01f); I.stat(s, {TABLE.x, 0, TABLE.z}); }
  for (auto& s : LV->solids) { btCollisionShape* q = s.kind == 0 ? (btCollisionShape*)new btBoxShape(B(s.h)) : s.kind == 1 ? (btCollisionShape*)new btCylinderShape({s.h.x, s.h.y, s.h.x}) : (btCollisionShape*)new btConeShape(s.h.x, s.h.y); I.stat(I.own(q), s.c + vec3(0, s.kind == 2 ? s.h.y / 2 : 0, 0), yawQ(s.yaw)); }
  props.clear(); planks.clear(); btCollisionShape* ps[NPROP]; for (int i = 0; i < NPROP; i++) { auto& p = PDEF[i]; ps[i] = I.own(p.shape == 0 ? (btCollisionShape*)new btBoxShape(B(p.half)) : p.shape == 1 ? (btCollisionShape*)new btCylinderShape(B(p.half)) : p.shape == 3 ? (btCollisionShape*)new btCylinderShapeX(B(p.half)) : new btSphereShape(p.half.x)); }
  int k = 0; for (auto& p : LV->props) { PropState s; s.type = p.type; s.tint = p.tint; s.home = {p.x, p.y + PDEF[p.type].half.y + .003f, p.z}; Xf h{s.home, yawQ(p.yaw)}; s.now = s.prev = h; bool off = false; if (race() && p.type != CONE) for (auto& r : LV->route) if (glm::distance(r.p, vec2(p.x, p.z)) < 7.5f + (p.type == BUS ? 3 : 0)) { off = true; break; } s.dead = off; if (off) h.p.y = -50 - k * 3.f; props.push_back(s);
    auto* b = I.add(PDEF[p.type].mass, ps[p.type], h.p, h.q, G_PROP, -1, 2, k++); b->setSleepingThresholds(.35f, .4f); b->setDamping(p.type == BALL ? .12f : .06f, p.type == BALL ? .1f : .22f); b->forceActivationState(off ? DISABLE_SIMULATION : ISLAND_SLEEPING); I.props.push_back(b); }
  auto* pl = I.own(new btBoxShape({.62f, .1f, .022f})); planks.resize(110); for (int i = 0; i < (int)planks.size(); i++) { auto* b = I.add(3, pl, {0, -60 - i * 2.f, 0}, quat(1, 0, 0, 0), G_PLANK, G_STAT | G_PLANK, 3, i); b->forceActivationState(DISABLE_SIMULATION); b->setDamping(.1f, .3f); I.planks.push_back(b); }
  I.preV.resize(props.size()); I.preW.resize(props.size());
  // mašīnas
  (CarState&)*this = CarState{}; ai.clear(); ai.resize(std::min((int)su.rivals.size(), MAXCAR - 1)); type = su.car; cs = makeStats(type, su.up);
  for (int i = 0; i < cars(); i++) { auto& C = at(i); auto v = std::make_unique<Veh>(); if (i) { auto& r = su.rivals[i - 1]; C.type = r.type; int u[NUPG]; for (int& x : u) x = r.up; C.cs = makeStats(r.type, u); v->skill = r.skill; v->lane = v->laneT = i % 2 ? 2.f : -2.f; } auto& sp = CSPEC[C.type];
    auto* c = I.own(new btCompoundShape); btTransform t; t.setIdentity(); t.setOrigin(B(sp.boxC)); c->addChildShape(t, I.own(new btBoxShape(B(sp.boxH)))); t.setOrigin(B(sp.cabC)); c->addChildShape(t, I.own(new btBoxShape(B(sp.cabH))));
    v->rb = I.add(sp.mass, c, {0, 1, i * 6.f}, quat(1, 0, 0, 0), G_CAR, G_STAT | G_PROP | G_CAR, 1, i); v->rb->setActivationState(DISABLE_DEACTIVATION); v->rb->setDamping(.01f, .25f); v->rb->setFriction(.14f); v->caster.me = v->rb; v->caster.w = &I.w;
    btRaycastVehicle::btVehicleTuning tu; v->v.reset(new btRaycastVehicle(tu, v->rb, &v->caster)); v->v->setCoordinateSystem(0, 1, 2); I.w.addAction(v->v.get());
    for (vec2 p : {vec2(sp.wx, sp.wzf), vec2(-sp.wx, sp.wzf), vec2(sp.wx, sp.wzr), vec2(-sp.wx, sp.wzr)}) { auto& wi = v->v->addWheel({p.x, sp.wy, p.y}, {0, -1, 0}, {1, 0, 0}, .42f, sp.wr, tu, p.y > 0); wi.m_suspensionStiffness = sp.stiff * (1 + (C.cs.susp - 1) * .3f); wi.m_wheelsDampingRelaxation = 3.2f * C.cs.susp; wi.m_wheelsDampingCompression = 4.2f * C.cs.susp; wi.m_maxSuspensionForce = 60000 * sp.mass / 1000; wi.m_maxSuspensionTravelCm = 40; wi.m_frictionSlip = 2.4f; wi.m_rollInfluence = .02f; }
    I.c.push_back(std::move(v)); }
  timed = su.mode == M_POINTS; over = false; time = ROUND_TIME; clock = 0; score = 0; stats = {}; events.clear(); airTime = 0; airborne = false; count = race() ? 3.6f : 0; raceT = lapT = bestLap = lastLap = 0; lap = 0; drift = driftT = heat = bust = away = chaseT = 0; chase = false; for (bool& s : star) s = false; for (float& r : repair) r = 0;
  if (race()) { int n = cars(); for (int i = 0; i < n; i++) { int slot = i == 0 ? n - 1 : i - 1; float s = -5.f - slot * 5.5f; auto r = LV->at(s); float ln = slot % 2 ? -2.3f : 2.3f; vec2 q = r.p + vec2(r.d.y, -r.d.x) * ln; auto& c = at(i); c.ri = LV->nearest(q); c.prog = s; I.c[i]->lane = I.c[i]->laneT = ln; putCar(i, {q.x, LV->ground(q.x, q.y) + 1.f, q.y}, std::atan2(r.d.x, r.d.y)); } }
  else { place(LV->start.x, LV->start.y, LV->start.z, LV->ground(LV->start.x, LV->start.y) + .95f); ri = LV->nearest({car.p.x, car.p.z}); const vec2 P[3] = {{LV->half - 8, LV->half - 12}, {-LV->half + 8, LV->half - 12}, {LV->half - 8, -LV->half + 12}}; for (int i = 1; i < cars(); i++) { vec2 q = P[(i - 1) % 3]; putCar(i, {q.x, LV->ground(q.x, q.y) + 1.f, q.y}, PI); } }
}
void Sim::putCar(int i, vec3 p, float yaw) { auto& I = *d; auto& v = *I.c[i]; setXf(v.rb, {p, yawQ(yaw)}); I.w.updateSingleAabb(v.rb); v.v->resetSuspension(); v.hasAir = false; v.stuck = v.slowT = v.far = 0; v.steer = 0; if (!i) { I.hasPend = false; airborne = false; airTime = 0; } sync(i); at(i).carPrev = at(i).car; }
void Sim::place(float x, float z, float yaw, float y) { putCar(0, {x, y, z}, yaw); ri = LV->nearest({x, z}); }
void Sim::setVel(vec3 v) { d->c[0]->rb->setLinearVelocity(B(v)); }
void Sim::setUpsideDown() { setXf(d->c[0]->rb, {car.p + vec3(0, .5f, 0), glm::angleAxis(PI, vec3(0, 0, 1))}); }
void Sim::toRoute(int i, bool keep) { auto& c = at(i); auto& r = LV->route[c.ri]; vec2 n(r.d.y, -r.d.x); float ln = 0; for (float t : {0.f, 2.6f, -2.6f, 4.2f, -4.2f}) { bool ok = true; vec2 q = r.p + n * t; for (int k = 0; k < cars(); k++) if (k != i && glm::distance(vec2(at(k).car.p.x, at(k).car.p.z), q) < 3.2f) ok = false; if (ok) { ln = t; break; } } vec2 q = r.p + n * ln; putCar(i, {q.x, LV->ground(q.x, q.y) + 1.1f, q.y}, std::atan2(r.d.x, r.d.y)); if (keep) d->c[i]->rb->setLinearVelocity(B(vec3(r.d.x, 0, r.d.y) * 12.f)); }
void Sim::recover() { if (race()) { toRoute(0); events.push_back({E_RECOVER}); return; } float H = LV->half; vec3 f = car.q * vec3(0, 0, 1), p = car.p; float x = clamp(p.x, -H + 4, H - 4), z = clamp(p.z, -H + 4, H - 4); if (LV->water(x, z)) z = riverZ(x) + (z > riverZ(x) ? 14.f : -14.f); float g = LV->ground(x, z), y = g; btVector3 a(x, std::max(p.y, g) + 3.5f, z), b(x, g - 2, z); NotMe c(a, b, d->c[0]->rb); c.m_collisionFilterMask = G_STAT | G_PROP; d->w.rayTest(a, b, c); if (c.hasHit()) y = c.m_hitPointWorld.y(); place(x, z, std::atan2(f.x, f.z), y + 1.1f); events.push_back({E_RECOVER}); }

void Sim::finish(bool wreck) { if (over) return; settle(true); over = true; Event e{E_OVER}; e.wreck = wreck; events.push_back(e); }
void Sim::settle(bool) {
  auto& I = *d; if (!I.hasPend || over) return; I.hasPend = false; auto j = I.pend; bool clean = (car.q * vec3(0, 1, 0)).y > .5f; float pts = j.dist * 10 + j.time * 100; if (clean) pts += j.flips * 750 + j.spins * 500; else pts *= .4f;
  Event e{E_JUMP}; e.pts = (int)std::lround(pts / 5) * 5; addScore(e.pts); stats.jumps++; stats.bestJump = std::max(stats.bestJump, j.dist); stats.bestAir = std::max(stats.bestAir, j.time); if (clean) { stats.flips += j.flips; nitro = std::min(100.f, nitro + 15 + j.dist * .5f + j.flips * 30); }
  e.clean = clean; e.dist = j.dist; e.time = j.time; e.flips = j.flips; e.spins = j.spins; events.push_back(e);
}
void Sim::explode(int i) {
  auto& I = *d; auto& p = props[i]; if (p.dead) return; p.dead = true; if (!p.hit) { p.hit = true; if (!over) stats.smashed++; } addScore(PDEF[BOOM].pts); vec3 pos = p.now.p; setXf(I.props[i], {{pos.x, -50 - i * 3.f, pos.z}, quat(1, 0, 0, 0)}); I.w.updateSingleAabb(I.props[i]); I.props[i]->forceActivationState(DISABLE_SIMULATION);
  Event e{E_EXPLODE}; e.pos = pos; e.pts = PDEF[BOOM].pts; e.car = -1; events.push_back(e);
  auto push = [&](btRigidBody* b, float k) { vec3 dd = G(b->getCenterOfMassPosition()) - pos; float r = glm::length(dd); if (r > 9) return; b->activate(true); dd = dd / std::max(r, .01f); dd.y += .7f; float s = k * (1 - r / 9); b->setLinearVelocity(b->getLinearVelocity() + B(dd * s)); b->setAngularVelocity(b->getAngularVelocity() + btVector3(I.r(-.5f, .5f) * s, 0, I.r(-.5f, .5f) * s)); };
  for (size_t k = 0; k < props.size(); k++) if (!props[k].dead) { push(I.props[k], clamp(400 / PDEF[props[k].type].mass, .4f, 13.f)); if (props[k].type == BOOM && glm::distance(props[k].now.p, pos) < 5) I.booms.push_back({(int)k, .18f}); }
  for (int k = 0; k < cars(); k++) push(I.c[k]->rb, 5 * 1000 / CSPEC[at(k).type].mass); if (setup.mode < M_RACE) heat += .5f;
}
void Sim::control(int ci, const Input& u, bool on) {
  auto& I = *d; auto& C = at(ci); auto& W = *I.c[ci]; auto* b = W.rb; auto& v = *W.v; auto& sp0 = CSPEC[C.type]; const float M = sp0.mass / 1000; float sp = C.speed, ab = std::abs(sp), st = on ? clamp(u.steer, -1.f, 1.f) : 0, mx = clamp(.56f - ab * .0125f, .085f, .56f) * sp0.turn;
  float gr = LV->grip(C.car.p.x, C.car.p.z); if (gr < 1 && !LV->road(C.car.p.x, C.car.p.z)) gr = std::min(1.f, gr * (.5f + .5f * sp0.offroad)); if (gr < .75f) mx = std::min(.5f, mx * 1.35f);
  W.steer += clamp(st * mx - W.steer, -2.4f * DT, 2.4f * DT); v.setSteeringValue(W.steer, 0); v.setSteeringValue(W.steer, 1);
  C.boosting = on && u.nitro && C.nitro > 0 && sp > -2; C.nitro = C.boosting ? std::max(0.f, C.nitro - 30 * DT / C.cs.nitro) : std::min(100.f, C.nitro + 3.5f * C.cs.nitro * DT);
  float top = C.cs.top + (C.boosting ? 8 : 0), force = 0, brake = 0, gas = on ? u.gas : 0, br = on ? u.brake : 0; bool G1 = gas > .05f, B1 = br > .05f; C.braking = B1;
  if (G1 || C.boosting) force = sp < -1 ? 0 : 1000 * (C.boosting ? 17 + 5 * (C.cs.nitro - 1) : 10 * gas * C.cs.power) * clamp(1.15f - sp / top, 0.f, 1.f);
  if (G1 && sp < -1) brake = 60; if (B1 && !G1) { if (sp > 1) brake = 45 * br * C.cs.brake; else force = -7000 * br * clamp(1 + sp / 13, 0.f, 1.f); }
  if (!on) brake = 25; else if (force == 0 && brake == 0) brake = 3; bool drift = B1 && std::abs(st) > .3f && ab > 8, hold = false;
  if (!ci && !autopilot) { vec3 f0 = C.car.q * vec3(0, 0, 1); float vs = std::hypot(C.vel.x, C.vel.z), sl = vs > 5 ? std::asin(clamp((f0.x * C.vel.z - f0.z * C.vel.x) / vs, -1.f, 1.f)) : 0;  // slīdiens turas ar gāzi; pārāk lielu leņķi bremzē
    if (drift) W.slide = .35f; hold = !drift && W.slide > 0 && G1 && vs > 7 && std::abs(sl) > .13f && std::abs(st) > .1f && C.grounded >= 3; if (hold) W.slide = .35f; else if (!drift) W.slide -= DT;
    if ((drift || hold) && C.grounded >= 3 && std::abs(sl) > .42f) { vec3 up0 = C.car.q * vec3(0, 1, 0); float w = glm::dot(G(b->getAngularVelocity()), up0), over = (std::abs(sl) - .42f) * 5; if (w * sl > 0) b->setAngularVelocity(b->getAngularVelocity() - B(up0 * w * std::min(1.f, over) * std::min(1.f, 9 * DT))); } }
  for (int i = 0; i < 4; i++) { v.applyEngineForce(-force * M / 4, i); v.setBrake((drift && i < 2 ? 0 : brake) * .5f * M, i); v.getWheelInfo(i).m_frictionSlip = (i < 2 ? 2.5f : drift ? 1.05f : hold ? 1.30f : 2.35f) * gr * C.cs.grip; }
  vec3 up = C.car.q * vec3(0, 1, 0), f = C.car.q * vec3(0, 0, 1);
  if (C.grounded >= 3) b->applyCentralForce(B(up * -ab * 55.f * M)); if (LV->id == L_MISA && C.car.p.y < .1f && LV->water(C.car.p.x, C.car.p.z)) b->applyCentralForce(B(-C.vel * vec3(520, 200, 520) * M));
  if (C.grounded == 0 && on && W.hasAir && clock - W.air.t > .12f) {
    quat inv = glm::inverse(C.car.q); vec3 w = inv * G(b->getAngularVelocity()); float k = 1 - std::exp(-5 * DT), q = std::sqrt(sp0.turn); if (B1 && !ci) w.x += (-6.2f * q * br - w.x) * k; if (std::abs(st) > .05f && !ci) w.y += (st * 3.4f * q - w.y) * k;
    if ((!B1 || ci) && up.y > -.2f) { float L = clamp(-C.vel.y / std::max(8.f, glm::length(C.vel)), -.5f, .5f) * .7f; vec3 goal = glm::normalize(vec3(f.x * L, 1, f.z * L));
      if (C.vel.y < 0) { btVector3 a = B(C.car.p), e = B(C.car.p + C.vel * .45f - vec3(0, 1.2f, 0)); NotMe c(a, e, b); c.m_collisionFilterMask = G_STAT; I.w.rayTest(a, e, c); if (c.hasHit() && c.m_hitNormalWorld.y() > .7f) goal = G(c.m_hitNormalWorld.normalized()); }
      vec3 tq = inv * glm::cross(up, goal); w.x += (tq.x * 6 - w.x) * k * .9f; w.z += (tq.z * 6 - w.z) * k * .9f; }
    if (C.boosting) b->applyCentralForce(B(f * 3000.f * M)); b->setAngularVelocity(B(C.car.q * w));
  }
}
// ---------- Pretinieki ----------
Input Sim::drive(int i) {
  auto& I = *d; auto& C = at(i); auto& W = *I.c[i]; Input o; vec2 p(C.car.p.x, C.car.p.z); float s = LV->route[C.ri].s, sp = std::abs(C.speed), gr = LV->grip(p.x, p.y) * C.cs.grip, hw = LV->id == L_DESERT ? 2.6f : 3.6f;
  // apdzīšana: ja priekšā kāds lēnāks, izvēlas otru pusi
  auto rt = LV->at(s); vec2 n(rt.d.y, -rt.d.x); for (int k = 0; k < cars(); k++) if (k != i) { auto& q = at(k); vec2 r = vec2(q.car.p.x, q.car.p.z) - p; float a = glm::dot(r, rt.d), l = glm::dot(r, n); if (a > 0 && a < 7 + sp * .35f && std::abs(l) < 2.3f && q.speed < C.speed + 2) { float me = glm::dot(p - rt.p, n); W.laneT = clamp(me + (l > 0 ? -3.2f : 3.2f), -hw, hw); if (std::abs(W.laneT - me) < 1.2f) W.laneT = -std::copysign(hw, me); } }
  if (I.r(0, 1) < DT * .15f) W.laneT = I.r(-hw, hw); W.lane += clamp(W.laneT - W.lane, -2.6f * DT, 2.6f * DT);
  auto t = LV->at(s + 6 + sp * .55f); vec2 g = t.p + vec2(t.d.y, -t.d.x) * W.lane, r = g - p; vec3 f = C.car.q * vec3(0, 0, 1); float a = std::atan2(r.x, r.y) - std::atan2(f.x, f.z); a = std::atan2(std::sin(a), std::cos(a)); o.steer = clamp(a * 2.6f, -1.f, 1.f);
  float gap = prog - C.prog, sk = W.skill + clamp(gap / 260, -.12f, .14f), lim = 90; for (float q = 0; q < 14 + sp * 2.2f; q += 4) { auto z = LV->at(s + q); float vm = std::sqrt(10.5f * gr * sk / std::max(z.curv, .004f)); lim = std::min(lim, std::sqrt(vm * vm + 2 * 7.5f * std::min(1.f, gr) * q)); }
  lim = std::min(lim, C.cs.top * sk); if (std::abs(a) > .7f) lim = std::min(lim, 9.f); o.gas = sp < lim ? 1.f : 0.f; o.brake = sp > lim + 2.5f ? 1.f : 0.f; o.nitro = !o.brake && lim > sp + 6 && sp > 12 && C.nitro > (C.boosting ? 4 : 70) && std::abs(a) < .12f; return o;
}
Input Sim::police(int i) {
  auto& I = *d; auto& C = at(i); auto& W = *I.c[i]; Input o; if (!chase || over) { o.brake = C.speed > 1 ? 1.f : 0.f; return o; } vec2 p(C.car.p.x, C.car.p.z), t(car.p.x + vel.x * .35f, car.p.z + vel.z * .35f); float dist = glm::distance(p, vec2(car.p.x, car.p.z));
  if (!I.clear(C.car.p + vec3(0, 1.2f, 0), car.p + vec3(0, 1.2f, 0))) { const float S[4] = {-110, -37, 37, 110}; float b = 1e9f; vec2 goal = t; for (float x : S) for (float z : S) { vec2 q(x, z); float l = glm::distance(p, q); if (l < 7 || l > 95 || !(std::abs(p.x - x) < 8 || std::abs(p.y - z) < 8)) continue; float c = l + std::abs(q.x - car.p.x) + std::abs(q.y - car.p.z); if (c < b) { b = c; goal = q; } } t = goal; if (b > 1e8f) { float bx = 1e9f; for (float x : S) { if (std::abs(p.x - x) < bx) { bx = std::abs(p.x - x); t = {x, p.y}; } if (std::abs(p.y - x) < bx) { bx = std::abs(p.y - x); t = {p.x, x}; } } } }
  vec2 r = t - p; vec3 f = C.car.q * vec3(0, 0, 1); float a = std::atan2(r.x, r.y) - std::atan2(f.x, f.z); a = std::atan2(std::sin(a), std::cos(a)); float sp = std::abs(C.speed), lim = std::abs(a) > .6f ? 9.f : std::min(C.cs.top, 10 + glm::length(r) * .75f); if (dist < 25) lim = std::max(lim, std::min(C.cs.top, speed + 7)); if (std::abs(a) > 2 && glm::length(r) < 14) { o.steer = a > 0 ? -1.f : 1.f; o.brake = 1; return o; } o.steer = clamp(a * 2.4f, -1.f, 1.f); o.gas = sp < lim ? 1.f : 0.f; o.brake = sp > lim + 3 ? 1.f : 0.f; o.nitro = dist > 40 && std::abs(a) < .1f && sp > 15;
  // iestrēga vai pazaudēja: parādās krustojumā netālu no spēlētāja
  W.slowT = sp < 1.5f && dist > 9 ? W.slowT + DT : 0; W.far = dist > 95 ? W.far + DT : 0; if (W.slowT > 2.5f || W.far > 3.5f || (C.car.q * vec3(0, 1, 0)).y < .2f) { float b = 1e9f; vec2 bq(110, 110); for (float x : {-110.f, -37.f, 37.f, 110.f}) for (float z : {-110.f, -37.f, 37.f, 110.f}) { vec2 q(x, z); float l = glm::distance(q, vec2(car.p.x, car.p.z)); bool busy = false; for (int k = 0; k < cars(); k++) if (k != i && glm::distance(vec2(at(k).car.p.x, at(k).car.p.z), q) < 7) busy = true; if (busy || l < 48) continue; if (l < b) { b = l; bq = q; } } putCar(i, {bq.x, 1, bq.y}, std::atan2(car.p.x - bq.x, car.p.z - bq.y)); at(i).health = 100; }
  return o;
}
void Sim::contacts() {
  auto& I = *d; std::set<std::pair<const void*, const void*>> now; std::vector<int> breakIt;
  for (int i = 0; i < I.disp.getNumManifolds(); i++) { auto* m = I.disp.getManifoldByIndexInternal(i); int best = -1; float dep = .02f; for (int k = 0; k < m->getNumContacts(); k++) if (m->getContactPoint(k).getDistance() < dep) { dep = m->getContactPoint(k).getDistance(); best = k; } if (best < 0) continue;
    auto *a = (const btRigidBody*)m->getBody0(), *b = (const btRigidBody*)m->getBody1(); Tag *ta = (Tag*)a->getUserPointer(), *tb = (Tag*)b->getUserPointer(); if (ta->kind == 3 || tb->kind == 3) continue;
    for (Tag* t : {ta, tb}) if (t->kind == 1) I.c[t->i]->touching = clock; std::pair<const void*, const void*> key(a, b); now.insert(key); if (I.prevPairs.count(key)) continue;
    auto& cp = m->getContactPoint(best); vec3 P = G(cp.getPositionWorldOnB()), n = G(cp.m_normalWorldOnB); auto V = [&](Tag* t, const btRigidBody* o) { if (t->kind == 0) return vec3(0); vec3 r = P - G(o->getCenterOfMassPosition()); return t->kind == 1 ? I.c[t->i]->pv + glm::cross(I.c[t->i]->pw, r) : I.preV[t->i] + glm::cross(I.preW[t->i], r); };
    float v = std::abs(glm::dot(V(ta, a) - V(tb, b), n)); auto mf = [](Tag* t, const btRigidBody* o, float k) { if (t->kind == 0) return 1.f; float M = 1 / o->getInvMass(); return M / (M + k); };
    for (int s = 0; s < 2; s++) { Tag *me = s ? tb : ta, *ot = s ? ta : tb; auto *mb = s ? b : a, *ob = s ? a : b; vec3 nn = s ? -n : n; /* pret "me" */
      if (me->kind == 2) { auto& p = props[me->i]; if (p.dead) continue; if (p.type == BOOM && v > 5) I.booms.push_back({me->i, .03f});
        float sv = v * mf(ot, ob, PDEF[p.type].mass * .6f); if ((p.type == CRATE || p.type == SNOWMAN) && sv > (ot->kind == 0 ? 9.f : 7.f) && (ot->kind != 1 || me->i % 2 == 0 || sv > 26 || p.type == SNOWMAN)) breakIt.push_back(me->i);
        if (sv > 3) { Event e{E_PROPHIT}; e.prop = me->i; e.v = v; e.sev = sv; e.pos = P; quat q = glm::inverse(G(mb->getOrientation())); e.local = q * (P - G(mb->getCenterOfMassPosition())); e.normal = q * nn; e.car = ot->kind == 1 ? ot->i : -1; events.push_back(e); } }
      else if (me->kind == 1 && v > 2) { auto& C = at(me->i); auto& W = *I.c[me->i]; Event e{E_HIT}; e.car = me->i; e.v = v; e.sev = v * mf(ot, ob, 260); vec3 up = C.car.q * vec3(0, 1, 0); e.belly = ot->kind == 0 && nn.y > .6f && up.y > .6f; float lim = e.belly ? 11 * C.cs.susp : 4; quat q = glm::inverse(C.car.q); e.pos = P; e.local = q * (P - C.car.p); e.normal = q * nn; e.prop = ot->kind == 2 ? ot->i : -1;
        if (e.sev > lim && !over && clock - W.lastHit > .12f && !(race() && count > 0)) { W.lastHit = clock; e.damage = clamp((e.sev - lim) * 1.5f, .5f, 32.f) / C.cs.armor * (me->i ? 1.25f : race() ? .7f : 1.f); C.health = std::max(0.f, C.health - e.damage); } events.push_back(e);
        if (C.health <= 0 && W.wreckT <= 0 && !over) { Event x{E_EXPLODE}; x.pos = C.car.p; x.big = true; x.car = me->i; events.push_back(x); W.rb->setLinearVelocity(W.rb->getLinearVelocity() + btVector3(0, 7, 0)); W.rb->setAngularVelocity(W.rb->getAngularVelocity() + btVector3(2, 1, 3)); if (me->i || race()) { W.wreckT = 2.6f; if (me->i) { bool mine = ot->kind == 1 && ot->i == 0; if (mine) { stats.takedowns++; addScore(500); } Event k{E_TAKEDOWN}; k.car = me->i; k.clean = mine; k.pts = 500; k.pos = C.car.p; events.push_back(k); } } else finish(true); } } }
  }
  I.prevPairs.swap(now);
  for (int i : breakIt) { auto& p = props[i]; if (p.dead) continue; p.dead = true; if (!p.hit) { p.hit = true; if (!over) stats.smashed++; addScore(PDEF[p.type].pts); } vec3 v = G(I.props[i]->getLinearVelocity()), w = G(I.props[i]->getAngularVelocity()); Xf x = p.now; bool ot0 = glm::distance(car.p, x.p) < 4; Event e{E_BREAK}; e.pos = x.p; e.prop = i; events.push_back(e);
    setXf(I.props[i], {{x.p.x, -50 - i * 3.f, x.p.z}, quat(1, 0, 0, 0)}); I.w.updateSingleAabb(I.props[i]); I.props[i]->forceActivationState(DISABLE_SIMULATION); if (p.type != CRATE) continue;
    for (size_t k = 0; k < props.size(); k++) if (!props[k].dead && glm::distance(props[k].now.p, x.p) < 3.4f) { // atbalsts pazudis, un trieciens iet tālāk kaudzē
      auto* b = I.props[k]; b->activate(true); if (props[k].type == CRATE) { vec3 o = glm::normalize(props[k].now.p - x.p); b->setLinearVelocity(b->getLinearVelocity() + B(I.preV[i] * .2f + v * .3f + (ot0 ? vel * .16f : vec3(0)) + o * I.r(.6f, 2.2f))); b->setAngularVelocity(b->getAngularVelocity() + btVector3(I.r(-2, 2), I.r(-1, 1), I.r(-2, 2))); } }
    for (int k = 0; k < 8; k++) { int s = I.plankI = (I.plankI + 1) % planks.size(); quat q = yawQ((k % 4) * PI / 2); vec3 o = q * vec3(0, k < 4 ? .33f : -.33f, .6f); auto* b = I.planks[s]; Xf t{x.p + x.q * o, x.q * q * glm::angleAxis(I.r(-.4f, .4f), vec3(0, 0, 1))}; setXf(b, t); I.w.updateSingleAabb(b); b->forceActivationState(ACTIVE_TAG); b->setDeactivationTime(0); b->setLinearVelocity(B(v + x.q * o * I.r(2, 6) + vec3(0, I.r(0, 4), 0))); b->setAngularVelocity(B(w + vec3(I.r(-9, 9), I.r(-9, 9), I.r(-9, 9)))); planks[s].on = true; planks[s].now = planks[s].prev = t; } }
}
void Sim::jumpLogic() {
  auto& I = *d; for (int i = 1; i < cars(); i++) { auto& W = *I.c[i]; auto& C = at(i); bool t = clock - W.touching < .02f; if (C.grounded == 0 && !t) { if (!W.hasAir) { W.hasAir = true; W.air = {clock, C.car.p.x, C.car.p.z, C.car.p.y}; } } else W.hasAir = false; }
  auto& W = *I.c[0]; vec3 p = car.p; bool touch = clock - W.touching < .02f; airborne = false;
  if (!W.hasAir) { if (grounded == 0 && !touch) { W.hasAir = true; W.air = {clock, p.x, p.z, p.y}; } }
  else { vec3 w = glm::inverse(car.q) * angVel; W.air.rx += w.x * DT; W.air.ry += w.y * DT;
    if (grounded >= 1 || touch) { float t = clock - W.air.t, dist = std::hypot(p.x - W.air.x, p.z - W.air.z); W.hasAir = false; if (t > .45f && dist > 5) { settle(false); auto tn = [](float r) { return (int)std::floor(std::abs(r) / (2 * PI) + .25f); }; I.pend = {clock, dist, t, tn(W.air.rx), tn(W.air.ry)}; I.hasPend = true; Event e{E_LAND}; e.pos = p; e.dist = dist; e.v = std::abs(W.pv.y); events.push_back(e); } } }
  airTime = W.hasAir ? clock - W.air.t : 0; airborne = airTime > .12f; airHeight = p.y - LV->ground(p.x, p.z); if (I.hasPend && clock - I.pend.t > .55f) settle(false);
}
void Sim::sync(int k) {
  auto& W = *d->c[k]; auto& C = at(k); C.car = {G(W.rb->getCenterOfMassPosition()), G(W.rb->getOrientation())}; C.vel = G(W.rb->getLinearVelocity()); C.angVel = G(W.rb->getAngularVelocity()); C.speed = glm::dot(C.vel, C.car.q * vec3(0, 0, 1)); C.grounded = 0;
  for (int i = 0; i < 4; i++) { auto& w = W.v->getWheelInfo(i); C.wheels[i] = {w.m_raycastInfo.m_isInContact, G(w.m_raycastInfo.m_contactPointWS), w.m_raycastInfo.m_suspensionLength, w.m_steering, w.m_wheelsSuspensionForce, w.m_skidInfo}; C.grounded += C.wheels[i].contact; }
}
void Sim::raceLogic() {
  int n = (int)LV->route.size(); float seg = LV->routeLen / n; if (count > 0) { int a = (int)std::ceil(count); count -= DT; int b = (int)std::ceil(count); if (a != b && b < 4) { Event e{E_COUNT}; e.left = std::max(0, b); events.push_back(e); } } else if (!over) { raceT += DT; lapT += DT; }
  for (int i = 0; i < cars(); i++) { auto& c = at(i); vec2 p(c.car.p.x, c.car.p.z); int k = LV->nearest(p, c.ri, 14); int dl = k - c.ri; if (dl > n / 2) dl -= n; if (dl < -n / 2) dl += n; c.ri = k; c.prog += dl * seg; c.offRoute = glm::distance(LV->route[k].p, p);
    if (!c.done && c.prog >= setup.laps * LV->routeLen) { c.done = true; c.doneT = raceT; } }
  for (int i = 0; i < cars(); i++) { auto& c = at(i); int pl = 1; for (int k = 0; k < cars(); k++) if (k != i) { auto& o = at(k); if (o.done && c.done ? o.doneT < c.doneT || (o.doneT == c.doneT && k < i) : o.done || (!c.done && o.prog > c.prog)) pl++; } if (!over || i) c.place = pl; }
  int L = clamp((int)std::floor(prog / LV->routeLen), 0, setup.laps); if (L > lap && !over) { lap = L; Event e{E_LAP}; e.time = lapT; e.left = setup.laps - L; e.clean = bestLap == 0 || lapT < bestLap; if (e.clean) bestLap = lapT; lastLap = lapT; lapT = 0; events.push_back(e); } if (done && !over) finish(false);
}
void Sim::driftLogic() {
  vec3 f = car.q * vec3(0, 0, 1); float vs = std::hypot(vel.x, vel.z), a = vs > 7 && speed > 3 ? std::abs(std::asin(clamp((f.x * vel.z - f.z * vel.x) / std::max(vs, .1f), -1.f, 1.f))) : 0; bool on = grounded >= 3 && a > .17f && !over && count <= 0;
  if (on) { drift += vs * a * 14 * DT; driftT = .7f; } else if (driftT > 0) { driftT -= DT; if (driftT <= 0) { if (drift >= 40) { Event e{E_DRIFT}; e.pts = (int)(drift / 5) * 5; addScore(e.pts); stats.drift += drift; nitro = std::min(100.f, nitro + drift * .06f); events.push_back(e); } drift = 0; } }
}
void Sim::heatLogic() {
  if (LV->id != L_CITY || race() || ai.empty() || over) return; if (!chase) { heat = std::max(0.f, heat - .03f * DT); if (heat >= 3) { chase = true; chaseT = away = bust = 0; events.push_back({E_CHASE}); for (int i = 1; i < cars(); i++) d->c[i]->far = 9; } return; }
  chaseT += DT; float mn = 1e9f; for (auto& c : ai) mn = std::min(mn, glm::distance(c.car.p, car.p)); away = mn > 62 ? away + DT : std::max(0.f, away - 2 * DT); bust = mn < 7.5f && std::abs(speed) < 2.5f ? bust + DT : std::max(0.f, bust - DT);
  if (away > 6 || chaseT > 75) { chase = false; heat = 0; Event e{E_ESCAPE}; e.pts = 1000 + (int)(chaseT * 20) / 10 * 10; addScore(e.pts); events.push_back(e); } else if (bust > 2.2f) { chase = false; heat = 0; bust = 0; events.push_back({E_BUSTED}); }
}
void Sim::step() {
  auto& I = *d; clock += DT; for (int i = 0; i < cars(); i++) at(i).carPrev = at(i).car; for (size_t i = 0; i < props.size(); i++) { props[i].prev = props[i].now; I.preV[i] = G(I.props[i]->getLinearVelocity()); I.preW[i] = G(I.props[i]->getAngularVelocity()); } for (auto& p : planks) p.prev = p.now;
  for (int i = 0; i < cars(); i++) { auto& W = *I.c[i]; auto& C = at(i); bool on = count <= 0 && W.wreckT <= 0 && (i || !over); Input u = i ? (race() ? drive(i) : police(i)) : autopilot ? drive(0) : in; if (i && C.done) { u.gas *= .5f; u.nitro = false; } control(i, u, on); W.pv = G(W.rb->getLinearVelocity()); W.pw = G(W.rb->getAngularVelocity()); }
  I.w.stepSimulation(DT, 0); I.w.clearForces(); for (int i = 0; i < cars(); i++) sync(i);
  for (size_t i = 0; i < props.size(); i++) { auto& p = props[i]; if (p.dead) { p.awake = false; continue; } auto* b = I.props[i]; p.awake = b->isActive(); if (p.awake) { p.now = {G(b->getCenterOfMassPosition()), G(b->getOrientation())};
      if (!p.hit && glm::distance(p.now.p, p.home) > .9f) { p.hit = true; if (!over && (ai.empty() || glm::distance(car.p, p.now.p) < 14)) { stats.smashed++; addScore(PDEF[p.type].pts); heat += p.type == PCAR || p.type == BUS ? .8f : .12f; Event e{E_SMASH}; e.prop = (int)i; e.pts = PDEF[p.type].pts; e.pos = p.now.p; events.push_back(e); } } } }
  for (size_t i = 0; i < planks.size(); i++) if (planks[i].on) planks[i].now = {G(I.planks[i]->getCenterOfMassPosition()), G(I.planks[i]->getOrientation())};
  contacts(); if (timed && !over) { time -= DT; if (time <= 0) { time = 0; finish(false); } }
  auto due = I.booms; I.booms.clear(); for (auto& b : due) { b.t -= DT; if (b.t > 0) I.booms.push_back(b); } for (auto& b : due) if (b.t <= 0) explode(b.i);
  jumpLogic(); if (race()) raceLogic(); driftLogic(); heatLogic(); vec3 p = car.p;
  for (int i = 0; i < NSTAR; i++) if (!star[i] && !over && glm::distance(p, LV->stars[i]) < 3.8f) { star[i] = true; stats.stars++; addScore(250); nitro = 100; Event e{E_STAR}; e.pos = LV->stars[i]; e.left = NSTAR - stats.stars; e.all = e.left == 0; if (e.all) addScore(3000); events.push_back(e); }
  for (int i = 0; i < NREP; i++) { if (repair[i] > 0) repair[i] -= DT; else if (!over && health < 100 && glm::distance(vec2(p.x, p.z), LV->repairs[i]) < 3.2f && airHeight < 3) { repair[i] = 20; health = 100; Event e{E_REPAIR}; e.pos = p; events.push_back(e); } }
  // apgāzušies, iestrēguši un sasistie
  float H = LV->half; for (int i = 0; i < cars(); i++) { auto& W = *I.c[i]; auto& C = at(i); if (W.wreckT > 0) { W.wreckT -= DT; if (W.wreckT <= 0) { C.health = i ? 100.f : 70.f; if (race()) { toRoute(i); if (!i) { Event e{E_RECOVER}; e.wreck = true; events.push_back(e); } } else W.slowT = 9; if (i) { Event e{E_REPAIR}; e.car = i; e.pos = C.car.p; events.push_back(e); } } continue; }
    bool tip = (C.car.q * vec3(0, 1, 0)).y < .35f && glm::length(C.vel) < 2.5f, out = C.car.p.y < LV->hmin - 4 || std::abs(C.car.p.x) > H + 6 || std::abs(C.car.p.z) > H + 6; W.stuck = tip && (!over || i) ? W.stuck + DT : 0;
    if (!i) { if (W.stuck > 1.3f || out) recover(); if (race() && !over) { W.far = offRoute > 38 ? W.far + DT : 0; if (W.far > 5) recover(); } }
    else if (race()) { W.slowT = count <= 0 && std::abs(C.speed) < 1.6f ? W.slowT + DT : 0; W.far = C.offRoute > 16 && C.grounded ? W.far + DT : 0; if (W.stuck > 1.3f || out || W.slowT > 2.2f || W.far > 2.5f) toRoute(i, true); } else if (out) putCar(i, {H - 8, 1, H - 12}, PI); }
}
