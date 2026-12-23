#include "audio.h"
#include <algorithm>
#include <cmath>
#include <cstring>
#ifdef _WIN32
#define MA_NO_DSOUND
#endif
#define MA_NO_DECODING
#define MA_NO_ENCODING
#define MA_NO_GENERATION
#define MA_NO_RESOURCE_MANAGER
#define MA_NO_NODE_GRAPH
#define MA_NO_ENGINE
#define MINIAUDIO_IMPLEMENTATION
#include <miniaudio.h>
static const float SR = 48000, TAU = 6.2831853f;
struct Svf { float a = 0, b = 0; float lp = 0, bp = 0, hp = 0; void run(float x, float f, float q) { float g = std::tan(3.14159f * std::min(f, 20000.f) / SR), k = 1 / q; hp = (x - (g + k) * a - b) / (1 + g * (g + k)); bp = g * hp + a; a = g * hp + bp; lp = g * bp + b; b = g * bp + lp; } };
struct Audio::S { uint32_t rn = 22222; float rpm = 1000, gear = 0, cyc = 0, tur = 0, tph = 0, cut = 0, bov = 0, lastGas = 0, eg = 0, sk = 0, wd = 0, jt = 0, cr = 0, gr = 0, vol = 0, lim = 1, t = 0; Svf e1, e2, e3, s1, s2, w1, j1, c1, c2, g1, tb; std::vector<float> comb[4][2], ap[2][2]; int ci[4][2] = {}, ai[2][2] = {}; float cl[4][2] = {}; float n() { rn ^= rn << 13; rn ^= rn >> 17; rn ^= rn << 5; return (int32_t)rn / 2147483648.f; } };
static void cb(ma_device* d, void* o, const void*, ma_uint32 n) { ((Audio*)d->pUserData)->render((float*)o, (int)n); }
bool Audio::init(bool device) { s = new S; const int C[4] = {1687, 1931, 2053, 2251}, A[2] = {347, 113}; for (int k = 0; k < 4; k++) for (int c = 0; c < 2; c++) s->comb[k][c].assign(C[k] + c * 37, 0.f); for (int k = 0; k < 2; k++) for (int c = 0; c < 2; c++) s->ap[k][c].assign(A[k] + c * 11, 0.f); vs.reserve(128); if (!device) return true; auto* d = new ma_device; ma_device_config c = ma_device_config_init(ma_device_type_playback); c.playback.format = ma_format_f32; c.playback.channels = 2; c.sampleRate = 48000; c.dataCallback = cb; c.pUserData = this; c.periodSizeInMilliseconds = 10; if (ma_device_init(nullptr, &c, d) != MA_SUCCESS) { delete d; return false; } dev = d; ma_device_start(d); return true; }
void Audio::close() { if (dev) { ma_device_uninit((ma_device*)dev); delete (ma_device*)dev; dev = nullptr; } }
void Audio::add(V v) { std::lock_guard<std::mutex> l(mx); if (in.size() < 64) in.push_back(v); }
// kind: 0 sinuss ar slīdi, 1 troksnis caur LP, 2 troksnis caur BP, 3 metāla zvans, 4 zvaniņš
void Audio::crash(float k) { add({1, 0, .22f + k * .6f, 900 + k * 4200, 180, .3f + k * .9f, .8f, .25f + k * .4f, 0}); add({0, 0, .2f + k * .25f, 150, 42, .4f + k * .6f, 1, .1f, 0}); for (int i = 0; i < 2 + (int)(k * 5); i++) add({3, -.01f * i, .15f + k * .5f, 280.f + (i * 7919 % 1700), 0, .05f + k * .11f, 1, .3f, (i % 3 - 1) * .5f}); if (k > .3f) for (int i = 0; i < 9; i++) add({4, -.05f - i * .035f * (1 + i % 3), .09f, 3400.f + (i * 1733 % 4200), 0, .05f * k, 1, .3f, (i % 5 - 2) * .35f}); }
void Audio::knock(float k) { add({1, 0, .1f, 1100, 250, .35f * k, .9f, .15f, 0}); add({3, 0, .12f, 420, 0, .08f * k, 1, .2f, .2f}); add({0, 0, .09f, 230, 100, .3f * k, 1, .05f, 0}); }
void Audio::wood() { for (int i = 0; i < 4; i++) add({2, -.02f * i, .07f + i * .02f, 900.f + i * 420, 300, .5f - i * .08f, 2.2f, .2f, (i % 3 - 1) * .4f}); add({0, 0, .08f, 320, 140, .3f, 1, .1f, 0}); }
void Audio::boom(float k) { add({1, 0, 2.2f, 3200, 60, 1.7f * k, .7f, .6f, 0}); add({0, 0, 1.1f, 105, 24, 1.5f * k, 1, .2f, 0}); add({1, 0, .06f, 9000, 3000, 1.2f * k, .7f, .5f, 0}); add({1, -.18f, 2.8f, 420, 50, .8f * k, .7f, .8f, .3f}); }
void Audio::thud(float k) { add({0, 0, .26f, 92, 34, .5f + .6f * k, 1, .05f, 0}); add({1, 0, .3f, 600, 110, .35f + .4f * k, .8f, .2f, 0}); }
void Audio::notes(std::initializer_list<float> f, float v) { int i = 0; for (float x : f) { add({4, -.075f * i, .42f, x, 0, v, 1, .35f, 0}); add({4, -.075f * i, .3f, x * 2, 0, v * .35f, 1, .35f, 0}); i++; } }
void Audio::click() { add({4, 0, .05f, 1400, 0, .10f, 1, .05f, 0}); }
void Audio::render(float* out, int N) {
  S& q = *s; { std::lock_guard<std::mutex> l(mx); for (auto& v : in) if (vs.size() < 120) vs.push_back(v); in.clear(); }
  float sp = std::abs(speed.load()) * 1.f, ga = gas, sl = slip, rd = road, ai = air, bo = boost, en = engine, cw = crowd, vo = volume, sw = slow, mf = muffle; const float G[6] = {0, 9, 16.5f, 24, 32, 41}; 
  for (int i = 0; i < N; i++) { float dt = 1 / SR; q.t += dt; auto sm = [&](float& a, float b, float r) { a += (b - a) * (1 - std::exp(-r * dt)); };
    int g = (int)q.gear; if (!ai) { if (g < 4 && sp > G[g + 1] * 1.02f) { q.gear = (float)++g; q.cut = .11f; } else if (g > 0 && sp < G[g] * .82f) { q.gear = (float)--g; } } float r0 = (sp - G[g] * .55f) / (G[g + 1] - G[g] * .55f); float tr = 1100 + 5900 * std::clamp(r0, 0.f, 1.12f); if (ai) tr = 3000 + 4300 * ga; else if (sp < 5) tr = std::max(tr, 1100 + ga * 3200); q.cut = std::max(0.f, q.cut - dt); sm(q.rpm, tr, ai ? 5.f : 11.f); float load = q.cut > 0 ? .1f : ga;
    q.cyc += q.rpm / 120 * dt * sw; if (q.cyc >= 1) q.cyc -= 1; float e = 0; static const float AM[4] = {1, .82f, .94f, .76f}, OF[4] = {0, .243f, .5f, .757f}; float no = q.n(); for (int k = 0; k < 4; k++) { float p = q.cyc - OF[k]; p -= std::floor(p); float x = p * 4; float en2 = std::exp(-x * 3.1f); e += AM[k] * en2 * (std::sin(TAU * x * 1.35f) + .45f * std::sin(TAU * x * 2.9f + .6f) + no * (.10f + .32f * load)); } float rn = q.rpm / 7000; q.e1.run(e * (.55f + .9f * load), 240 + 520 * rn + 900 * load * rn, 1.6f); q.e2.run(e, 95 + 75 * rn, 2.4f); q.e3.run(e * (.2f + load), 1500 + 1700 * rn, 1.3f); float eo = std::tanh((q.e1.lp * 1.25f + q.e2.bp * .9f + q.e3.bp * .30f) * 1.5f) * .5f; if (q.cut > .07f) eo += no * std::exp(-(.11f - q.cut) * 60) * .20f; sm(q.eg, en * (.40f + .30f * load), 9);
    sm(q.tur, load * std::clamp(rn * 1.3f - .25f, 0.f, 1.f), 2.2f); q.tph += (2600 + 6800 * q.tur) * dt; q.tph -= std::floor(q.tph); if (q.lastGas > .5f && ga < .3f && q.tur > .4f) q.bov = q.tur; q.lastGas += (ga - q.lastGas) * dt * 25; q.bov *= 1 - dt * 7; q.tb.run(q.n(), 3300, 1.2f); eo = eo * q.eg + (std::sin(TAU * q.tph) * .010f * q.tur + q.tb.bp * q.bov * .16f) * en;
    sm(q.sk, sl * en, 14); float hw = 980 + 90 * std::sin(q.t * 31) + sp * 9; q.s1.run(q.n(), hw, 14); q.s2.run(q.n(), hw * 1.52f, 11); float sq = (q.s1.bp * .55f + q.s2.bp * .3f) * q.sk * rd; q.g1.run(q.n(), 420 + sp * 14, .8f); sm(q.gr, (1 - ai) * std::min(1.f, sp / 34) * en, 8); float roll = q.g1.lp * q.gr * (rd > .5f ? .10f : .34f) + q.g1.bp * q.sk * (1 - rd) * .5f;
    sm(q.wd, (ai ? .34f : std::min(.22f, sp * sp / 7200)) * en, 4); q.w1.run(q.n(), 380 + sp * 16 + 120 * std::sin(q.t * 1.7f), .8f); sm(q.jt, bo * en, 12); q.j1.run(q.n(), 520 + 60 * std::sin(q.t * 47), .9f); float jt = std::tanh((q.j1.bp + q.j1.lp * .7f) * 2.2f) * q.jt * .32f; sm(q.cr, cw, 1.5f); q.c1.run(q.n(), 900 + 160 * std::sin(q.t * .9f), 1.1f); q.c2.run(q.n(), 1900, 1.6f); float cro = (q.c1.bp * (.7f + .3f * std::sin(q.t * 2.3f)) + q.c2.bp * .25f) * q.cr;
    float L = eo + sq + roll + q.w1.lp * q.wd + jt + cro * .5f, R = eo * .97f + sq + roll + q.w1.lp * q.wd * .8f + jt * .95f + cro * .55f, sendL = eo * .06f + sq * .12f + jt * .1f + cro * .25f, sendR = sendL;
    for (auto& v : vs) { v.t += dt; if (v.t < 0) continue; float u = v.t / v.dur; if (u >= 1) continue; float x = 0, env = std::exp(-u * 5.5f) * (1 - u) * std::min(1.f, v.t * 900); if (v.kind == 0) { float f = v.f0 * std::pow(v.f1 / v.f0, u); v.ph += f * dt; x = std::sin(TAU * v.ph); } else if (v.kind < 3) { float f = v.f0 * std::pow(v.f1 / v.f0, u), g2 = std::tan(3.14159f * std::min(f, 18000.f) / SR), k = 1 / v.q, h = (q.n() - (g2 + k) * v.a - v.b) / (1 + g2 * (g2 + k)), bp = g2 * h + v.a; v.a = g2 * h + bp; float lp = g2 * bp + v.b; v.b = g2 * bp + lp; x = v.kind == 1 ? lp : bp; } else if (v.kind == 3) { v.ph += v.f0 * dt; x = std::sin(TAU * v.ph) + .7f * std::sin(TAU * v.ph * 2.76f) + .5f * std::sin(TAU * v.ph * 5.4f) + .3f * std::sin(TAU * v.ph * 8.9f); } else { v.ph += v.f0 * dt; x = std::sin(TAU * v.ph) + .25f * std::sin(TAU * v.ph * 3); } x *= env * v.vol; L += x * (1 - std::max(0.f, v.pan)); R += x * (1 + std::min(0.f, v.pan)); sendL += x * v.rev; sendR += x * v.rev; }
    float rv[2] = {0, 0}, sd[2] = {sendL * .25f, sendR * .25f}; for (int c = 0; c < 2; c++) { for (int k = 0; k < 4; k++) { auto& b = q.comb[k][c]; int& j = q.ci[k][c]; float y = b[j]; q.cl[k][c] = y * .62f + q.cl[k][c] * .38f; b[j] = sd[c] + q.cl[k][c] * .84f; if (++j >= (int)b.size()) j = 0; rv[c] += y; } for (int k = 0; k < 2; k++) { auto& b = q.ap[k][c]; int& j = q.ai[k][c]; float y = b[j], x = rv[c]; b[j] = x + y * .5f; rv[c] = y - x * .5f; if (++j >= (int)b.size()) j = 0; } }
    L += rv[0] * .55f; R += rv[1] * .55f; sm(q.vol, vo * (1 - mf * .7f), 12); L *= q.vol; R *= q.vol; float pk = std::max(std::abs(L), std::abs(R)); float want = pk > .85f ? .85f / pk : 1; if (want < q.lim) q.lim = want; else q.lim += (1 - q.lim) * dt * 5; out[i * 2] = std::tanh(L * q.lim * 1.05f); out[i * 2 + 1] = std::tanh(R * q.lim * 1.05f); }
  vs.erase(std::remove_if(vs.begin(), vs.end(), [](const V& v) { return v.t >= v.dur; }), vs.end());
}
