// Trokšņi un procedurālas tekstūras — visa grafika rodas telefonā, bez attēlu failiem.
import * as T from 'three';
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a + (b - a) * t;
export function rng(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

// Bezšuvju fbm laukums [0..1]
export function fbmField(size, period, oct, seed, ridged = false, sx = 1) {
  const out = new Float32Array(size * size), R = rng(seed * 7919 + 13); let amp = 1;
  for (let o = 0; o < oct; o++) {
    const py = period << o, px = Math.max(1, Math.round(py * sx)), g = new Float32Array(px * py); for (let i = 0; i < g.length; i++) g[i] = R();
    for (let y = 0; y < size; y++) {
      const fy = (y / size) * py, y0 = fy | 0, y1 = (y0 + 1) % py; let ty = fy - y0; ty = ty * ty * (3 - 2 * ty);
      for (let x = 0; x < size; x++) {
        const fx = (x / size) * px, x0 = fx | 0, x1 = (x0 + 1) % px; let tx = fx - x0; tx = tx * tx * (3 - 2 * tx);
        const a = g[y0 * px + x0], b = g[y0 * px + x1], c = g[y1 * px + x0], d = g[y1 * px + x1]; let v = a + (b - a) * tx; v += (c + (d - c) * tx - v) * ty;
        out[y * size + x] += amp * (ridged ? 1 - Math.abs(v * 2 - 1) : v);
      }
    }
    amp *= 0.5;
  }
  let lo = 1e9, hi = -1e9; for (const v of out) { if (v < lo) lo = v; if (v > hi) hi = v; }
  for (let i = 0; i < out.length; i++) out[i] = (out[i] - lo) / (hi - lo);
  return out;
}
function tex(data, size, srgb) {
  const t = new T.DataTexture(data, size, size, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; return t;
}
// RG = normāle, B = augstums, A = papildu troksnis
export function detail(h, size, k, aux) {
  const d = new Uint8Array(size * size * 4), at = (x, y) => h[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (at(x - 1, y) - at(x + 1, y)) * k, dy = (at(x, y - 1) - at(x, y + 1)) * k, l = 1 / Math.hypot(dx, dy, 1), i = (y * size + x) * 4;
    d[i] = (dx * l * 0.5 + 0.5) * 255; d[i + 1] = (dy * l * 0.5 + 0.5) * 255; d[i + 2] = at(x, y) * 255; d[i + 3] = aux ? aux[y * size + x] * 255 : 255;
  }
  return tex(d, size);
}
export function normalTex(h, size, k) {
  const t = detail(h, size, k), d = t.image.data; for (let i = 0; i < d.length; i += 4) { const x = d[i] / 127.5 - 1, y = d[i + 1] / 127.5 - 1; d[i + 2] = (Math.sqrt(Math.max(0, 1 - x * x - y * y)) * 0.5 + 0.5) * 255; } return t;
}
export const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };

const h3 = (x, y, z) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
export function noise3(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), s = (t) => t * t * (3 - 2 * t), a = s(x - X), b = s(y - Y), c = s(z - Z);
  const L = (k) => mix(mix(h3(X, Y, Z + k), h3(X + 1, Y, Z + k), a), mix(h3(X, Y + 1, Z + k), h3(X + 1, Y + 1, Z + k), a), b);
  return mix(L(0), L(1), c);
}
export const fbm3 = (x, y, z, o = 4) => { let v = 0, a = 0.5; for (let i = 0; i < o; i++) { v += a * noise3(x, y, z); x *= 2.03; y *= 2.03; z *= 2.03; a *= 0.5; } return v; };

// Kopīgās tekstūras
const S = 512;
const fine = fbmField(S, 32, 4, 3), big = fbmField(S, 4, 6, 5);
const ripples = new Float32Array(S * S);
for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x, w = big[i]; ripples[i] = 0.5 + 0.5 * Math.sin(((y + x * 0.0) / S * 22 + w * 2.4) * Math.PI * 2); ripples[i] = ripples[i] * 0.5 * (0.3 + w) + fine[i] * 0.4; }
const grit = fbmField(S, 128, 2, 9), crack = fbmField(S, 5, 5, 21, true);
const asphalt = grit.map((v, i) => v * 0.8 + fine[i] * 0.2 - (crack[i] > 0.93 ? (crack[i] - 0.93) * 9 : 0));
const strata = fbmField(S, 24, 4, 31, true), rockH = big.map((v, i) => v * 0.6 + strata[i] * 0.45 + fine[i] * 0.2);
export const TX = {
  sand: detail(ripples, S, 5, big), asphalt: detail(asphalt, S, 3.2, crack), rock: detail(rockH, S, 9, fine),
  noise: detail(big, S, 6, fine),
};
const grain = fbmField(256, 3, 5, 44, true, 9), knots = fbmField(256, 4, 3, 45);
export const woodH = grain.map((v, i) => v * 0.8 + knots[i] * 0.2);
export const woodN = normalTex(woodH, 256, 3);
