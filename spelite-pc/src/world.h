#pragma once
#include "geo.h"
vec4 tint(vec3 c); G sign(float w, float h, int layer, float emi = 0); G keep(G g, const mat4& m); G rockG(int seg, int ring, int seed); void setc(Vtx& v, vec3 c); void truss(G& out, vec3 o, float len, bool hz, float q = .45f); void ramps(Scene& s); void buildWorld2(Scene& s);
