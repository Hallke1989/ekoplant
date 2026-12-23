// Izbrauc parku bez grafikas un pārbauda fiziku un noteikumus.
#include "sim.h"
#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <functional>
static Sim* s; static std::vector<Event> L; static int fails = 0;
static void run(float sec, Input in = {}, std::function<void()> f = {}) { for (int i = 0; i < sec * 120; i++) { s->in = in; if (f) f(); s->step(); for (auto& e : s->events) L.push_back(e); s->events.clear(); } }
static void fresh(float x, float z, float yaw) { s->start(false); s->place(x, z, yaw); L.clear(); run(.5f); }
static bool has(Ev t, std::function<bool(const Event&)> f = {}) { for (auto& e : L) if (e.type == t && (!f || f(e))) return true; return false; }
static void show(const char* n) { printf("%-20s x%.1f y%.2f z%.1f v%.1f hp%.0f pts%d smash%d ", n, s->car.p.x, s->car.p.y, s->car.p.z, s->speed, s->health, s->score, s->stats.smashed); for (auto& e : L) if (e.type == E_JUMP) printf("[%.0fm %.1fs f%d s%d %s]", e.dist, e.time, e.flips, e.spins, e.clean ? "ok" : "BAD"); puts(""); }
#define CHECK(c) do { if (!(c)) { fails++; printf("  KLUDA: %s\n", #c); } } while (0)
int main() {
  Sim S; s = &S; const Input G{0, 1, 0, false}, N{0, 1, 0, true}; auto jump = [](float d) { return [d](const Event& e) { return e.dist > d && e.clean; }; };
  fresh(0, -108, 0); run(1); show("stav"); CHECK(std::abs(S.speed) < .3f && S.grounded == 4); for (auto& p : S.props) CHECK(!p.hit);
  run(1, G); show("gaze 1s"); CHECK(S.speed > 5); fresh(0, -108, 0); run(1, G); run(1.2f, {1, 1, 0, false}); show("pa kreisi"); CHECK(S.car.p.x > 1);
  fresh(0, 0, 0); run(1.5f, {0, 0, 1, false}); show("atpakal"); CHECK(S.speed < -3);
  fresh(0, -108, 0); run(6.4f, G); show("1. tramplins"); CHECK(has(E_JUMP, jump(18)));
  fresh(0, -108, 0); run(6, N); show("1. nitro");
  fresh(72, 112, PI); run(8.6f, G); show("mega"); CHECK(has(E_JUMP, jump(35)));
  fresh(72, 112, PI); S.nitro = 100; float rx = 0; run(8, N, [&] { if (S.airborne && S.car.p.y > 5) rx -= (glm::inverse(S.car.q) * S.angVel).x * DT; S.in.brake = S.airborne && S.car.p.y > 5 && rx < 5.2f ? 1.f : 0.f; }); show("mega salto"); CHECK(has(E_JUMP, [](const Event& e) { return e.flips >= 1 && e.clean; }));
  fresh(-70, -112, 0); run(6, G); show("kegli"); CHECK(has(E_SMASH, [](const Event& e) { return s->props[e.prop].type == PIN; }));
  fresh(108, 92, -PI / 2); run(8, G); show("skerslec"); fresh(0, 5, 0); run(5, G); show("kastes"); CHECK(has(E_EXPLODE)); CHECK(has(E_BREAK)); CHECK(S.stats.smashed > 8);
  fresh(-34, -20, 0); run(5, G); show("galds"); fresh(-70, 5, 0); run(6, G); show("kamieli"); fresh(100, -60, PI / 2); run(4, G); show("siena"); CHECK(S.health < 100);
  fresh(20, 10.5f, PI / 2); S.setVel({24, 0, 0}); run(1, G); show("stavvieta"); CHECK(has(E_PROPHIT, [](const Event& e) { return e.sev > 5; }));
  fresh(0, 0, 0); S.setUpsideDown(); run(4); show("uz jumta"); CHECK((S.car.q * vec3(0, 1, 0)).y > .9f);
  auto t0 = std::chrono::steady_clock::now(); int n = 0; float worst = 0; srand(3); auto R = [] { return rand() / (float)RAND_MAX; };
  for (int r = 0; r < 4; r++) { S.start(true); L.clear(); for (int k = 0; k < 125; k++) { float q = R(); run(1, {R() < .25f ? 1.f : R() < .33f ? -1.f : 0.f, q < .9f ? 1.f : 0.f, q > .9f ? 1.f : 0.f, R() < .3f}); n += 120; CHECK(std::isfinite(S.car.p.x + S.car.p.y)); worst = std::max({worst, std::abs(S.car.p.x), std::abs(S.car.p.z)}); } CHECK(S.over); show("nejausi"); }
  CHECK(worst < 135); printf("ms/solis %.3f\n%s\n", std::chrono::duration<float, std::milli>(std::chrono::steady_clock::now() - t0).count() / n, fails ? "IR KLUDAS" : "VISS LABI"); return fails;
}
