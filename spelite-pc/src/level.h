#pragma once
// Trašu plāni. Metri; +Z = "uz priekšu" no starta, Y uz augšu.
#include <cmath>
#include <vector>
#include <glm/glm.hpp>
#include <glm/gtc/quaternion.hpp>
using glm::vec2; using glm::vec3; using glm::vec4; using glm::mat3; using glm::mat4; using glm::quat;
constexpr float PI = 3.14159265f;
constexpr int NSTAR = 12, NREP = 3, NLEVEL = 4, MAXCAR = 6;
enum { L_DESERT, L_MISA, L_WINTER, L_CITY };
struct Ramp { float x, z, yaw, w, len, h; bool up; };
struct Table { float x = -34, z = 22, base = 13, top = 5.5f, h = 3; };
inline const Table TABLE;  // tikai tuksneša parkā
inline float rampY(const Ramp& r, float t) { return r.up ? r.h * std::pow(t, 1.6f) : r.h * std::pow(1 - t, 1.25f); }
enum PropType { CRATE, BARREL, BOOM, CONE, PIN, PCAR, BUS, BALL, HAY, SNOWMAN, NPROP };
struct PropDef { float mass; int pts; vec3 half; int shape; };  // shape 0 kaste, 1 cilindrs, 2 lode, 3 guļošs cilindrs (ass X)
inline const PropDef PDEF[NPROP] = {{28, 10, {.65f, .65f, .65f}, 0}, {22, 15, {.45f, .625f, .45f}, 1}, {22, 75, {.45f, .625f, .45f}, 1}, {4, 5, {.28f, .4f, .28f}, 0},
  {30, 25, {.42f, 1.5f, .42f}, 0}, {650, 100, {.92f, .62f, 2.1f}, 0}, {4000, 300, {1.25f, 1.4f, 4.6f}, 0}, {45, 50, {2.2f, 2.2f, 2.2f}, 2}, {90, 30, {.7f, .8f, .8f}, 3}, {30, 40, {.6f, 1.05f, .6f}, 0}};
struct Place { PropType type; float x, y, z, yaw; int tint; };
struct Solid { vec3 c, h; float yaw = 0; int kind = 0; };       // 0 kaste, 1 cilindrs (h.x rādiuss), 2 konuss (h.x rādiuss, h.y augstums, c = pamats)
struct Road { std::vector<vec2> p; float w; bool loop, marks; };
struct Build { int kind; vec3 c; vec3 s; float yaw; uint32_t col; int sign; };  // ēkas zīmēšanai
struct Tree { float x, z, s, rot; int kind; };                   // 0 egle, 1 bērzs, 2 priede
struct RouteP { vec2 p, d; float curv, s; };
struct Flat { float x, z, hx, hz; };
struct Level {
  int id = 0; float half = 125; std::vector<Ramp> ramps; std::vector<vec3> stars; std::vector<vec2> repairs; std::vector<Place> props; std::vector<Solid> solids; std::vector<Road> roads; std::vector<Build> builds; std::vector<Tree> trees; std::vector<Flat> flats;
  std::vector<RouteP> route; float routeLen = 0; vec3 start{0, -108, 0};  // x, z, leņķis
  std::vector<float> hgt; int hn = 0; float hs = 2, hmin = 0, hmax = 0;     // augstumu tīkls arēnas iekšpusē (tukšs = plakans)
  float ground(float x, float z) const; bool road(float x, float z, float pad = 0) const; float grip(float x, float z) const; bool water(float x, float z) const;
  RouteP at(float s) const; int nearest(vec2 p, int hint = -1, int span = 0) const;
};
constexpr float WATER_Y = -.75f;
inline float riverZ(float x) { return 18 + 13 * std::sin(x * .022f) + 5 * std::sin(x * .05f + 1); }
inline float riverD(float x, float z) { float e = .5f, k = (riverZ(x + e) - riverZ(x - e)); return std::abs(z - riverZ(x)) / std::sqrt(1 + k * k); }
inline float lakeD(float x, float z) { return std::hypot(x / 52, (z + 18) / 42); }  // <1 = ledus
extern const Level* LV;
void loadLevel(int id);
struct LevelInfo { const char* name; const char* desc; int unlock; const char* boss; const char* bossCar; int sky; int laps; };
extern const LevelInfo LINFO[NLEVEL];
