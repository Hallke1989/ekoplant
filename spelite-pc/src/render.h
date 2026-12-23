#pragma once
#include "geo.h"
#include <glad/gl.h>
struct Light { vec3 p; float r; vec3 c; vec3 d{0, -1, 0}; float cone = -2; };
struct Part { vec4 a, b, c, d; };  // pozīcija+izmērs; leņķis, veids(0 dūmi,1 uguns,2 dzirkstele), vecums, sēkla; krāsa+alfa; ātrums+stiepums
struct TrackV { vec4 a, b; };
struct UiV { vec2 p, t; vec4 c, m; };
struct Quality { const char* name; float scale; int maxH, shadow, taps, pom, ssr, vsteps, tracks, probe; float grass; bool ao, vol, mblur; };
extern const Quality QUAL[4];
struct View { vec3 eye, at, up{0, 1, 0}; float fov = 60; vec2 shift{0}; float shutter = .5f, dof = 0, focus = 7, time = 0, dt = 1 / 60.f, hurt = 0, boost = 0, gray = 0; vec3 focusPt{0}; bool cut = false; };
class Renderer {
public:
  void init(Scene& s, int quality, bool testMode, const std::function<void(float)>& progress); void upload(Scene& s); void setLevel(const Level& L); void setNumber(int n); void setQuality(int q); void setSky(int mode);  // 0 diena, 1 saulriets, 2 nakts, 3 pēc lietus
  void clearTracks(); void frame(Scene& s, const View& v, int W, int H); void ui(int W, int H); bool gpuOK = true; std::string gpu, stats;
  std::vector<Light> lights; std::vector<Part> parts; std::vector<TrackV> tracks; std::vector<UiV> uiv; vec4 look{.8f, .76f, .67f, 1}; int q = 2, sky = 1; bool wetCity = false; bool night() const { return sky == 2; } bool wet() const { return sky >= 3 || wetCity; } bool rain() const { return sky == 4; } float renderScale = 1; int rw = 0, rh = 0; vec3 sunD;
  // teksts
  float text(float x, float y, float size, const std::string& s, vec4 col, int align = 0, float shadow = 0, bool bold = true, float track = 0); float textW(const std::string& s, float size, bool bold = true, float track = 0); void rect(float x, float y, float w, float h, vec4 c, float r = 0, int mode = 1); void gauge(float x, float y, float r, float v, float inner, float ticks, vec4 c);
private:
  struct Impl; Impl* d = nullptr;
};
