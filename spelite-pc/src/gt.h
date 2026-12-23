#pragma once
#include "geo.h"
vec3 gtSurf(float u, float v); G gtPatch(float u0, float u1, float v0, float v1, int nu, int nv, float off = 0, bool skirt = false); G gtArch(float zw, float r, int n); G gtBlade(float u0, float u1, float v, float out, float th, float y, float in, int n); G gtTyre(bool lo); G gtRim(bool lo);
