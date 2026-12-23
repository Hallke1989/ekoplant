#pragma once
// Fizika un spēles noteikumi bez grafikas.
#include "level.h"
#include <memory>
#include <string>
constexpr float DT = 1.f / 120.f, ROUND_TIME = 120.f;
struct Xf { vec3 p{0}; quat q{1, 0, 0, 0}; };
struct Input { float steer = 0, gas = 0, brake = 0; bool nitro = false; };  // steer: + = pa kreisi
enum Ev { E_HIT, E_PROPHIT, E_EXPLODE, E_SMASH, E_BREAK, E_LAND, E_JUMP, E_STAR, E_REPAIR, E_RECOVER, E_OVER };
struct Event { Ev type; vec3 pos{0}, local{0}, normal{0}; float v = 0, sev = 0, damage = 0; bool belly = false, big = false, clean = false, all = false, wreck = false; int prop = -1, pts = 0, left = 0, flips = 0, spins = 0; float dist = 0, time = 0; };
struct WheelState { bool contact = false; vec3 hit{0}; float susp = .4f, steer = 0, force = 0, skid = 1; };
struct PropState { PropType type; int tint; Xf now, prev; vec3 home; bool hit = false, dead = false, awake = false; };
struct Plank { Xf now, prev; bool on = false; };
struct Stats { float bestJump = 0, bestAir = 0; int flips = 0, smashed = 0, stars = 0, jumps = 0; };
class Sim {
public:
  Sim(); ~Sim();
  void start(bool timed); void step(); void recover(); void place(float x, float z, float yaw, float y = .95f);
  Input in; std::vector<Event> events;
  bool timed = true, over = false, boosting = false, airborne = false; float time = ROUND_TIME, clock = 0, health = 100, nitro = 60; int score = 0; Stats stats;
  Xf car, carPrev; vec3 vel{0}, angVel{0}; float speed = 0, airTime = 0, airHeight = 0; int grounded = 0; WheelState wheels[4];
  std::vector<PropState> props; std::vector<Plank> planks; bool star[NSTAR]; float repair[NREP];
  void setVel(vec3 v); void setUpsideDown();
private:
  struct Impl; std::unique_ptr<Impl> d;
  void finish(bool wreck); void settle(bool force); void explode(int prop); void addScore(int n) { if (!over) score += n; } void jumpLogic(); void contacts(); void control(); void sync();
};
