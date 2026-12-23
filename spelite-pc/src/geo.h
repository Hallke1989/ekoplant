#pragma once
// Procedurālās ģeometrijas rīki.
#include "level.h"
#include <algorithm>
#include <cstdint>
#include <cstdlib>
#include <functional>
#include <string>
#include <glm/gtc/matrix_transform.hpp>
struct Vtx { vec3 p, n; vec2 uv; vec3 o; uint8_t c[4], m[4]; float dmg, mat; };
struct Rng { uint32_t s; explicit Rng(uint32_t x = 1) : s(x * 747796405u + 2891336453u) {} float operator()() { s ^= s << 13; s ^= s >> 17; s ^= s << 5; return (s >> 8) / 16777216.f; } float r(float a, float b) { return a + (b - a) * (*this)(); } };
inline float smooth(float a, float b, float x) { float t = glm::clamp((x - a) / (b - a), 0.f, 1.f); return t * t * (3 - 2 * t); }
inline float hashf(float x, float y, float z) { float s = std::sin(x * 127.1f + y * 311.7f + z * 74.7f) * 43758.5453f; return s - std::floor(s); }
inline float hashi(int x, int y, int z) { uint32_t h = (uint32_t)x * 374761393u + (uint32_t)y * 668265263u + (uint32_t)z * 2147483647u; h = (h ^ (h >> 13)) * 1274126177u; h ^= h >> 16; return (h & 0xffffff) / 16777216.f; }
inline float noise3(float x, float y, float z) { int X = (int)std::floor(x), Y = (int)std::floor(y), Z = (int)std::floor(z); auto s = [](float t) { return t * t * (3 - 2 * t); }; float a = s(x - X), b = s(y - Y), c = s(z - Z), v = 0; for (int i = 0; i < 8; i++) { int p = i & 1, q = (i >> 1) & 1, r = i >> 2; v += hashi(X + p, Y + q, Z + r) * (p ? a : 1 - a) * (q ? b : 1 - b) * (r ? c : 1 - c); } return v; }
inline float fbm3(float x, float y, float z, int o) { float v = 0, a = .5f, s = 0; for (int i = 0; i < o; i++) { v += a * noise3(x, y, z); s += a; a *= .5f; x = x * 2 + 17; y = y * 2 + 5; z = z * 2 + 31; } return v / s; }
inline vec3 hex(uint32_t h) { auto f = [](float v) { v /= 255; return v < .04045f ? v / 12.92f : std::pow((v + .055f) / 1.055f, 2.4f); }; return {f((h >> 16) & 255), f((h >> 8) & 255), f(h & 255)}; }
struct Mat { vec3 c{1}; float rough = .6f, metal = 0, coat = 0, emi = 0; int id = 0; bool tint = false; };
inline mat4 T(vec3 p) { return glm::translate(mat4(1), p); }
inline mat4 T(float x, float y, float z) { return T(vec3(x, y, z)); }
inline mat4 RX(float a) { return glm::rotate(mat4(1), a, vec3(1, 0, 0)); }
inline mat4 RY(float a) { return glm::rotate(mat4(1), a, vec3(0, 1, 0)); }
inline mat4 RZ(float a) { return glm::rotate(mat4(1), a, vec3(0, 0, 1)); }
inline mat4 SC(vec3 s) { return glm::scale(mat4(1), s); }
inline mat4 SC(float s) { return SC(vec3(s)); }
struct G {
  std::vector<Vtx> v; std::vector<uint32_t> i;
  uint32_t put(vec3 p, vec3 n = {0, 1, 0}, vec2 uv = {0, 0}) { Vtx a{}; a.p = p; a.n = n; a.uv = uv; a.o = p; a.c[0] = a.c[1] = a.c[2] = 255; v.push_back(a); return (uint32_t)v.size() - 1; }
  void tri(uint32_t a, uint32_t b, uint32_t c) { i.push_back(a); i.push_back(b); i.push_back(c); }
  void quad(uint32_t a, uint32_t b, uint32_t c, uint32_t d) { tri(a, b, c); tri(a, c, d); }
  G& x(const mat4& m) { mat3 n = glm::transpose(glm::inverse(mat3(m))); for (auto& a : v) { a.p = vec3(m * vec4(a.p, 1)); a.n = glm::normalize(n * a.n); a.o = a.p; } return *this; }
  G& at(float X, float Y, float Z) { return x(T(X, Y, Z)); }
  G& paint(const Mat& m) { auto u = [](float f) { return (uint8_t)std::lround(glm::clamp(f, 0.f, 1.f) * 255); }; for (auto& a : v) { a.c[0] = u(m.c.r); a.c[1] = u(m.c.g); a.c[2] = u(m.c.b); a.c[3] = m.tint ? 255 : 0; a.m[0] = u(m.rough); a.m[1] = u(m.metal); a.m[2] = u(m.coat); a.m[3] = u(m.emi); a.mat = (float)m.id; } return *this; }
  G& add(const G& g) { uint32_t b = (uint32_t)v.size(); v.insert(v.end(), g.v.begin(), g.v.end()); for (auto k : g.i) i.push_back(k + b); return *this; }
  G& normals() { for (auto& a : v) a.n = vec3(0); for (size_t k = 0; k + 2 < i.size(); k += 3) { auto &a = v[i[k]], &b = v[i[k + 1]], &c = v[i[k + 2]]; vec3 n = glm::cross(b.p - a.p, c.p - a.p); a.n += n; b.n += n; c.n += n; } for (auto& a : v) { float l = glm::length(a.n); a.n = l > 1e-12f ? a.n / l : vec3(0, 1, 0); } return *this; }
  G& flat() { std::vector<Vtx> w; for (auto k : i) w.push_back(v[k]); v = std::move(w); for (size_t k = 0; k < v.size(); k++) i[k] = (uint32_t)k; return normals(); }
  G& wind() { for (size_t k = 0; k + 2 < i.size(); k += 3) { auto &a = v[i[k]], &b = v[i[k + 1]], &c = v[i[k + 2]]; if (glm::dot(glm::cross(b.p - a.p, c.p - a.p), a.n + b.n + c.n) < 0) std::swap(i[k + 1], i[k + 2]); } return *this; }
  void bounds(vec3& c, float& r) const { vec3 a(1e9f), b(-1e9f); for (auto& q : v) { a = glm::min(a, q.p); b = glm::max(b, q.p); } c = (a + b) * .5f; r = 0; for (auto& q : v) r = std::max(r, glm::distance(q.p, c)); }
};
inline G rbox(float w, float h, float l, float r = .03f, int s = 2) {  // noapaļota kaste
  G g; vec3 H(w / 2, h / 2, l / 2); r = std::min(r, std::min(H.x, std::min(H.y, H.z)) * .98f); if (r <= 0) s = 0; std::vector<vec2> t; if (s == 0) t = {{-1, 0}, {1, 0}}; else for (int e = -1; e < 2; e += 2) for (int k = 0; k <= s; k++) { float a = (float)k / s; t.push_back({(float)e, e < 0 ? a - 1 : a}); } int n = (int)t.size();
  for (int ax = 0; ax < 3; ax++) for (float sg : {-1.f, 1.f}) { int u = (ax + 1) % 3, q = (ax + 2) % 3; uint32_t b0 = (uint32_t)g.v.size(); for (int a = 0; a < n; a++) for (int b = 0; b < n; b++) { vec3 in, d(0); in[ax] = sg * (H[ax] - r); in[u] = t[a].x * (H[u] - r); in[q] = t[b].x * (H[q] - r); d[ax] = sg; if (s) { d[u] = std::tan(t[a].y * PI / 4); d[q] = std::tan(t[b].y * PI / 4); } d = glm::normalize(d); vec3 p = in + d * r; g.put(p, d, {p[u], p[q]}); }
    for (int a = 0; a + 1 < n; a++) for (int b = 0; b + 1 < n; b++) { uint32_t o = b0 + a * n + b; g.quad(o, o + n, o + n + 1, o + 1); } }
  return g; }
inline G box(float w, float h, float l) { return rbox(w, h, l, 0, 0); }
inline G lathe(const std::vector<vec2>& p, int seg, float crease = .6f) {  // ap Y asi
  G g; int n = (int)p.size(); auto sn = [&](int k) { vec2 d = p[k + 1] - p[k]; float l = glm::length(d); return l > 1e-6f ? vec2(d.y, -d.x) / l : vec2(1, 0); };
  for (int k = 0; k + 1 < n; k++) { vec2 m = sn(k), a = m, b = m; if (k > 0 && glm::dot(sn(k - 1), m) > crease) a = glm::normalize(m + sn(k - 1)); if (k + 2 < n && glm::dot(sn(k + 1), m) > crease) b = glm::normalize(m + sn(k + 1)); uint32_t o = (uint32_t)g.v.size();
    for (int j = 0; j <= seg; j++) { float t = j * 2 * PI / seg, c = std::cos(t), s = std::sin(t); g.put({p[k].x * c, p[k].y, p[k].x * s}, {a.x * c, a.y, a.x * s}, {(float)j / seg, (p[k].y - p[0].y) / (p[n - 1].y - p[0].y + 1e-6f)}); g.put({p[k + 1].x * c, p[k + 1].y, p[k + 1].x * s}, {b.x * c, b.y, b.x * s}, {(float)j / seg, (p[k + 1].y - p[0].y) / (p[n - 1].y - p[0].y + 1e-6f)}); }
    for (int j = 0; j < seg; j++) { uint32_t q = o + j * 2; g.quad(q, q + 1, q + 3, q + 2); } }
  return g; }
inline G cyl(float rt, float rb, float h, int seg, bool open = false) { std::vector<vec2> p; if (!open) p.push_back({0, -h / 2}); p.push_back({rb, -h / 2}); p.push_back({rt, h / 2}); if (!open) p.push_back({0, h / 2}); return lathe(p, seg); }
inline G sphere(float r, int seg, int ring) { std::vector<vec2> p; for (int k = 0; k <= ring; k++) { float a = PI * k / ring - PI / 2; p.push_back({std::max(0.f, r * std::cos(a)), r * std::sin(a)}); } G g = lathe(p, seg, -1); for (auto& a : g.v) a.n = a.p / r; return g; }
inline G torus(float R, float r, int a, int b) { G g; for (int i = 0; i <= b; i++) for (int j = 0; j <= a; j++) { float u = i * 2 * PI / b, w = j * 2 * PI / a; vec3 c(std::cos(u), std::sin(u), 0), n = c * std::cos(w) + vec3(0, 0, std::sin(w)); g.put(c * R + n * r, n, {(float)i / b, (float)j / a}); } for (int i = 0; i < b; i++) for (int j = 0; j < a; j++) { uint32_t o = i * (a + 1) + j; g.quad(o, o + a + 1, o + a + 2, o + 1); } return g; }
inline G plane(float w, float h, int nx = 1, int ny = 1) { G g; for (int y = 0; y <= ny; y++) for (int x = 0; x <= nx; x++) { vec2 u((float)x / nx, (float)y / ny); g.put({(u.x - .5f) * w, (u.y - .5f) * h, 0}, {0, 0, 1}, u); } for (int y = 0; y < ny; y++) for (int x = 0; x < nx; x++) { uint32_t o = y * (nx + 1) + x; g.quad(o, o + 1, o + nx + 2, o + nx + 1); } return g; }
inline mat4 alignY(vec3 a, vec3 b) { vec3 d = glm::normalize(b - a), t = std::abs(d.y) < .99f ? vec3(0, 1, 0) : vec3(1, 0, 0), x = glm::normalize(glm::cross(t, d)), z = glm::cross(x, d); mat4 m(vec4(x, 0), vec4(d, 0), vec4(z, 0), vec4((a + b) * .5f, 1)); return m; }
inline G rod(vec3 a, vec3 b, float r, int seg = 8) { return cyl(r, r, glm::distance(a, b), seg, seg < 7).x(alignY(a, b)); }
inline G tube(const std::vector<vec3>& c, float r, int seg = 8, int sub = 6) { // gluda caurule caur punktiem
  G g; int n = (int)c.size(); std::vector<vec3> p; for (int k = 0; k + 1 < n; k++) { vec3 a = c[std::max(0, k - 1)], b = c[k], d = c[k + 1], e = c[std::min(n - 1, k + 2)]; for (int j = 0; j < sub; j++) { float t = (float)j / sub; p.push_back(.5f * (2.f * b + (d - a) * t + (2.f * a - 5.f * b + 4.f * d - e) * t * t + (3.f * b - a - 3.f * d + e) * t * t * t)); } } p.push_back(c.back()); vec3 X(0);
  for (size_t k = 0; k < p.size(); k++) { vec3 t = glm::normalize(p[std::min(k + 1, p.size() - 1)] - p[k ? k - 1 : 0]); if (k == 0) X = glm::normalize(glm::cross(t, std::abs(t.y) < .9f ? vec3(0, 1, 0) : vec3(1, 0, 0))); X = glm::normalize(X - t * glm::dot(X, t)); vec3 Y = glm::cross(t, X); for (int j = 0; j <= seg; j++) { float a = j * 2 * PI / seg; vec3 nn = X * std::cos(a) + Y * std::sin(a); g.put(p[k] + nn * r, nn, {(float)k / (p.size() - 1), (float)j / seg}); } }
  for (size_t k = 0; k + 1 < p.size(); k++) for (int j = 0; j < seg; j++) { uint32_t o = (uint32_t)(k * (seg + 1) + j); g.quad(o, o + 1, o + seg + 2, o + seg + 1); } return g; }
inline G loft(int nu, int nv, const std::function<vec3(float, float)>& f) { G g; for (int i = 0; i <= nu; i++) for (int j = 0; j < nv; j++) g.put(f((float)i / nu, (float)j / nv), {}, {(float)i / nu, (float)j / nv}); for (int i = 0; i < nu; i++) for (int j = 0; j < nv; j++) { uint32_t a = i * nv + j, b = i * nv + (j + 1) % nv; g.tri(a, b, a + nv); g.tri(b, b + nv, a + nv); } return g.normals(); }
// GPU puses attēlojums
struct Inst { mat4 m, pm; vec4 col{0}, p{0}; };
enum { F_SHADOW = 1, F_GLASS = 2, F_NOPROBE = 4, F_SHNEAR = 8, F_GRASS = 16, F_NOMAIN = 32, F_LOD = 64 };
struct Range { uint32_t first, count; int base; uint32_t nv; vec3 c; float r; };
struct Item { int mesh; uint32_t inst, n; vec3 c; float r; int fl; float maxD, minD = 0; };
struct Lamp { vec3 p, c; float r; vec3 dir{0}; float cone = -2; };
struct Scene {
  std::vector<Lamp> lamps;
  std::vector<Vtx> V; std::vector<uint32_t> I; std::vector<Range> R; std::vector<Inst> stat, dyn; std::vector<Item> si, di; std::vector<int> dirty; std::vector<std::string> signText;
  int mesh(G g) { for (auto& a : g.v) if (a.mat == 6) a.o = a.n; g.wind(); Range r; r.first = (uint32_t)I.size(); r.count = (uint32_t)g.i.size(); r.base = (int)V.size(); r.nv = (uint32_t)g.v.size(); g.bounds(r.c, r.r); V.insert(V.end(), g.v.begin(), g.v.end()); I.insert(I.end(), g.i.begin(), g.i.end()); R.push_back(r); return (int)R.size() - 1; }
  static void sph(const Range& r, const mat4& m, vec3& c, float& rr) { c = vec3(m * vec4(r.c, 1)); rr = r.r * std::max(glm::length(vec3(m[0])), std::max(glm::length(vec3(m[1])), glm::length(vec3(m[2])))); }
  void place(int me, const mat4& m, vec4 col = vec4(0), vec4 p = vec4(0), int fl = F_SHADOW, float maxD = 1e9f) { Item it{me, (uint32_t)stat.size(), 1, {}, 0, fl, maxD}; sph(R[me], m, it.c, it.r); stat.push_back({m, m, col, p}); si.push_back(it); }
  void group(int me, const std::vector<Inst>& l, int fl, float maxD = 1e9f, float minD = 0) { if (l.empty()) return; Item it{me, (uint32_t)stat.size(), (uint32_t)l.size(), {}, 0, fl, maxD, minD}; vec3 a(1e9f), b(-1e9f); float mr = 0; for (auto& q : l) { vec3 c; float r; sph(R[me], q.m, c, r); a = glm::min(a, c); b = glm::max(b, c); mr = std::max(mr, r); } it.c = (a + b) * .5f; it.r = glm::length(b - a) * .5f + mr; stat.insert(stat.end(), l.begin(), l.end()); si.push_back(it); }
  void draw(int me, const mat4& m, const mat4& pm, vec4 col = vec4(0), vec4 p = vec4(0), int fl = F_SHADOW) { Item it{me, (uint32_t)(stat.size() + dyn.size()), 1, {}, 0, fl, 1e9f}; sph(R[me], m, it.c, it.r); dyn.push_back({m, pm, col, p}); di.push_back(it); }
};
void buildWorld(Scene& s);
extern const char* const SLOGANS[6];
