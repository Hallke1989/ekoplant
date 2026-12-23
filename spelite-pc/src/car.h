#pragma once
#include "geo.h"
#include "sim.h"
enum Grp { P_BODY, P_HOOD, P_FRONT, P_REAR, P_SPOILER, P_HEAD, P_ENGINE, P_DRIVER, P_NGRP };
struct Piece { int mesh; vec3 ctr, off{0}; quat rot{1, 0, 0, 0}, base{1, 0, 0, 0}; int grp; int fl; bool steerW = false; };
struct Soft { G orig; std::vector<Vtx> cur; int mesh; int grp; };
struct Debris { int grp; vec3 p, v, w; quat q; mat4 pm; float t = 0; bool fresh = true; };
struct Look { vec3 paint{.55f, .004f, .003f}, stripeC{.8f, .76f, .67f}, rimC{.79f, .72f, .55f}; int stripe = 1, rim = 0, number = 7; };
vec3 carWarp(int type, vec3 o);  // rallija auto forma -> cita mašīna
class CarModel {
public:
  void build(Scene& s, int type = 0, bool lo = false, const CarModel* share = nullptr, bool police = false);
  void dent(Scene& s, vec3 at, vec3 dir, float amount);
  bool tear(vec3 at, vec3 vel, float force); void tearAll(vec3 vel); void repair(Scene& s);
  void tick(float dt); void draw(Scene& s, const CarState& c, const Xf& x, float dt, bool brake, bool hideDriver, bool ghost = false);
  bool empty() const { return soft.empty(); } Look look; int type = 0; bool lo = false, police = false; float dirt = 0; bool lights = true; bool off[P_NGRP] = {}; Xf cur;
private:
  std::vector<Piece> pieces; std::vector<Soft> soft; std::vector<Debris> debris; int tyre, rims[4], disc, cal; float spin[4] = {}; mat4 wpm[4], wsm[4], pmB{1}; bool raw = false, first = true; G kitG, lampG;
  void warpG(G& g) const; void piece(Scene& s, G g, int grp, int fl = F_SHADOW, quat base = quat(1, 0, 0, 0));
};
class PropModels {
public:
  void build(Scene& s, const Sim& sim); void draw(Scene& s, const Sim& sim, float a, bool reset); void dent(Scene& s, const Sim& sim, int prop, vec3 at, vec3 n, float amt); void repair(Scene& s);
private:
  struct D { Soft body, cab; }; std::vector<D> own; std::vector<int> idx; std::vector<mat4> pm, ppm; int crate, barrel, boom, cone, pin, ball, hay, snowman, carBits, carTyre, carRim, lampW, lampR, busBits, busGlass, busT, busR, plank, star, cross, ring; std::vector<int> busBody; std::vector<Soft> bus;
};
G wheelTyre(bool lo); G wheelRim(bool lo, int style = 0);
