#pragma once
// Parka plāns. Metri; +Z = "uz priekšu" no starta, Y uz augšu.
#include <cmath>
#include <vector>
#include <glm/glm.hpp>
#include <glm/gtc/quaternion.hpp>
using glm::vec2; using glm::vec3; using glm::vec4; using glm::mat3; using glm::mat4; using glm::quat;
constexpr float HALF = 125.f, PI = 3.14159265f;
struct Ramp { float x, z, yaw, w, len, h; bool up; };
inline const Ramp RAMPS[] = {
  {0, -62, 0, 11, 14, 2.8f, true},        {0, -19, 0, 13, 14, 2.4f, false},      // pāri mašīnām
  {72, 48, PI, 13, 30, 8.5f, true},       {72, -25, PI, 17, 30, 6.5f, false},    // mega tramplīns
  {-70, -70, 0, 9, 10, 1.7f, true},                                              // ķegļi
  {34, 92, -PI / 2, 11, 15, 3.6f, true},  {-10, 92, -PI / 2, 13, 15, 3, false},  // pāri autobusiem
  {-70, 40, 0, 9, 7, 1.1f, true},         {-70, 47, 0, 9, 7, 1.1f, false},
  {-70, 62, 0, 9, 8, 1.6f, true},         {-70, 70, 0, 9, 8, 1.6f, false},
  {34, -84, PI / 2, 9, 10, 2, true},
};
struct Table { float x = -34, z = 22, base = 13, top = 5.5f, h = 3; };
inline const Table TABLE;
inline float rampY(const Ramp& r, float t) { return r.up ? r.h * std::pow(t, 1.6f) : r.h * std::pow(1 - t, 1.25f); }
inline const vec3 STARS[] = {{0, 6.2f, -36}, {0, 1.6f, 12}, {72, 14.5f, 2}, {72, 1.6f, -80}, {-70, 3.6f, -52}, {-70, 1.6f, 100},
  {-34, 5, 22}, {4, 7.5f, 92}, {-105, 1.6f, -100}, {105, 1.6f, 105}, {50, 4.6f, -84}, {-70, 4, 74}};
inline const vec2 REPAIRS[] = {{24, -14}, {-104, 100}, {-30, -80}};
constexpr int NSTAR = 12, NREP = 3;
enum PropType { CRATE, BARREL, BOOM, CONE, PIN, PCAR, BUS, BALL, NPROP };
struct PropDef { float mass; int pts; vec3 half; int shape; };  // shape 0 kaste, 1 cilindrs, 2 lode
inline const PropDef PDEF[NPROP] = {{28, 10, {.65f, .65f, .65f}, 0}, {22, 15, {.45f, .625f, .45f}, 1}, {22, 75, {.45f, .625f, .45f}, 1}, {4, 5, {.28f, .4f, .28f}, 0},
  {30, 25, {.42f, 1.5f, .42f}, 0}, {650, 100, {.92f, .62f, 2.1f}, 0}, {4000, 300, {1.25f, 1.4f, 4.6f}, 0}, {45, 50, {2.2f, 2.2f, 2.2f}, 2}};
struct Place { PropType type; float x, y, z, yaw; int tint; };
inline std::vector<Place> placeProps() {
  std::vector<Place> o;
  auto add = [&](PropType t, float x, float z, float y = 0, float yaw = 0, int tint = 0) { o.push_back({t, x, y, z, yaw, tint}); };
  for (int i = 0; i < 5; i++) add(PCAR, 0, -44.5f + i * 3.6f, 0, PI / 2 + (i % 2 ? .05f : -.04f), i);
  for (int i = 0; i < 4; i++) add(BUS, 72, 10 - i * 5.f, 0, PI / 2, i);
  for (int i = 0; i < 3; i++) add(BUS, 13 - i * 5.f, 92, 0, 0, i + 1);
  auto pyr = [&](float cx, float cz, int n, bool ax) { for (int r = 0; r < n; r++) for (int i = 0; i < n - r; i++) { float d = (i - (n - r - 1) / 2.f) * 1.36f; add(CRATE, cx + (ax ? d : 0), cz + (ax ? 0 : d), r * 1.3f); } };
  pyr(0, 34, 6, true); pyr(-105, 0, 5, false); pyr(38, 55, 5, true);
  for (int r = 0; r < 4; r++) for (int i = 0; i <= r; i++) add(PIN, -70 + (i - r / 2.f) * 2.1f, -36 + r * 1.9f);
  for (vec2 p : {vec2(1.4f, 36.2f), vec2(-2.6f, 36.2f), vec2(38, 57), vec2(-103, 1.5f), vec2(-42, 76), vec2(-39.5f, 77.5f), vec2(34, -42)}) add(BOOM, p.x, p.y);
  for (int i = 0; i < 9; i++) add(BARREL, -44 + (i % 3) * 1.6f, 78 + (i / 3) * 1.6f);
  for (int i = 0; i < 6; i++) add(BARREL, 34 + (i % 3) * 1.3f, -39 + (i / 3) * 1.4f);
  for (int i = 0; i < 6; i++) add(PCAR, 30 + i * 3.4f, 10, 0, .06f * (i % 3 - 1), i + 2);
  add(PCAR, 31.7f, 17, 0, 1.2f, 1); add(PCAR, 41, 18, 0, 2, 4);
  for (int i = 0; i < 6; i++) { add(CONE, -6.5f, -98 + i * 6.f); add(CONE, 6.5f, -98 + i * 6.f); }
  for (int i = 0; i < 5; i++) { add(CONE, 64.5f, 98 - i * 9.f); add(CONE, 79.5f, 98 - i * 9.f); }
  add(BALL, -20, -25, 0, 0, 0); add(BALL, 22, 30, 0, 0, 1); add(BALL, -95, 55, 0, 0, 2);
  return o;
}
