#pragma once
// Fizika un spēles noteikumi bez grafikas.
#include "level.h"
#include <memory>
#include <string>
constexpr float DT = 1.f / 120.f, ROUND_TIME = 120.f;
struct Xf { vec3 p{0}; quat q{1, 0, 0, 0}; };
struct Input { float steer = 0, gas = 0, brake = 0; bool nitro = false; };  // steer: + = pa kreisi
enum { C_RALLY, C_BUGGY, C_JEEP, C_SPORT, NCAR };
enum { U_ENGINE, U_TYRES, U_BRAKES, U_NITRO, U_SUSP, U_ARMOR, NUPG };
struct CarSpec { const char* name; const char* desc; int price, unlock; float mass, power, top, grip, turn, nitro, armor, offroad; float wr, wx, wzf, wzr, wy, stiff; vec3 boxH, boxC, cabH, cabC; };
extern const CarSpec CSPEC[NCAR];
struct CarStats { float power = 1, top = 40, grip = 1, brake = 1, nitro = 1, susp = 1, armor = 1; };
CarStats makeStats(int type, const int up[NUPG]);
enum Mode { M_POINTS, M_FREE, M_RACE, M_BOSS };
struct Rival { int type = 0; float skill = 1; int up = 0; };
struct Setup { Mode mode = M_POINTS; int car = 0; int up[NUPG] = {}; std::vector<Rival> rivals; int laps = 2; };
enum Ev { E_HIT, E_PROPHIT, E_EXPLODE, E_SMASH, E_BREAK, E_LAND, E_JUMP, E_STAR, E_REPAIR, E_RECOVER, E_OVER, E_COUNT, E_LAP, E_DRIFT, E_CHASE, E_ESCAPE, E_BUSTED, E_TAKEDOWN };
struct Event { Ev type; vec3 pos{0}, local{0}, normal{0}; float v = 0, sev = 0, damage = 0; bool belly = false, big = false, clean = false, all = false, wreck = false; int prop = -1, pts = 0, left = 0, flips = 0, spins = 0; float dist = 0, time = 0; int car = 0; };
struct WheelState { bool contact = false; vec3 hit{0}; float susp = .4f, steer = 0, force = 0, skid = 1; };
struct PropState { PropType type; int tint; Xf now, prev; vec3 home; bool hit = false, dead = false, awake = false; };
struct Plank { Xf now, prev; bool on = false; };
struct Stats { float bestJump = 0, bestAir = 0; int flips = 0, smashed = 0, stars = 0, jumps = 0, takedowns = 0; float drift = 0; };
struct CarState {  // viena mašīna (spēlētājs vai pretinieks)
  Xf car, carPrev; vec3 vel{0}, angVel{0}; float speed = 0; int grounded = 0; WheelState wheels[4]; float health = 100, nitro = 60; bool boosting = false, braking = false; int type = 0; CarStats cs;
  int ri = 0; float prog = 0; int place = 1; bool done = false; float doneT = 0, offRoute = 0;
};
class Sim : public CarState {
public:
  Sim(); ~Sim();
  void start(const Setup& s); void start(bool timed) { Setup s; s.mode = timed ? M_POINTS : M_FREE; start(s); } void step(); void recover(); void place(float x, float z, float yaw, float y = .95f);
  Input in; std::vector<Event> events; std::vector<CarState> ai; Setup setup;
  bool autopilot = false, timed = true, over = false, airborne = false; float time = ROUND_TIME, clock = 0; int score = 0; Stats stats; float airTime = 0, airHeight = 0;
  float count = 0, raceT = 0, lapT = 0, bestLap = 0, lastLap = 0; int lap = 0; bool race() const { return setup.mode >= M_RACE; }
  float drift = 0, driftT = 0, heat = 0, bust = 0, away = 0; bool chase = false; float chaseT = 0;
  std::vector<PropState> props; std::vector<Plank> planks; bool star[NSTAR]; float repair[NREP];
  void setVel(vec3 v); void setUpsideDown(); const CarState& at(int i) const { return i ? ai[i - 1] : *this; } CarState& at(int i) { return i ? ai[i - 1] : *this; } bool mustReset() const { return clock > .5f && (health < 100 || !ai.empty() || glm::distance(vec2(car.p.x, car.p.z), vec2(LV->start.x, LV->start.y)) > 3); } int place_() const { return CarState::place; } int cars() const { return 1 + (int)ai.size(); }
private:
  struct Impl; std::unique_ptr<Impl> d;
  void finish(bool wreck); void settle(bool force); void explode(int prop); void addScore(int n) { if (!over) score += n; } void jumpLogic(); void contacts(); void control(int i, const Input& in, bool on); void sync(int i); void putCar(int i, vec3 p, float yaw); void toRoute(int i, bool keepSpeed = false); Input drive(int i); Input police(int i); void raceLogic(); void driftLogic(); void heatLogic();
};
