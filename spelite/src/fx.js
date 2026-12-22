// Mīkstas daļiņas (dūmi, putekļi, uguns), dzirksteles un riepu pēdas.
import * as T from 'three';
import { fbmField, smooth } from './noise.js';
import { SUN } from './materials.js';
const rnd = (a, b) => a + Math.random() * (b - a), C = new T.Color();

function puffTex() { // RG = apgaismojuma normāle, A = blīvums; 2x2 varianti
  const S = 256, H = 128, d = new Uint8Array(S * S * 4);
  for (let v = 0; v < 4; v++) { const f = fbmField(H, 4, 5, 60 + v), at = (x, y) => { const a = x / H * 2 - 1, b = y / H * 2 - 1, r = Math.hypot(a, b), n = f[((y + H) % H) * H + ((x + H) % H)]; return smooth(0.98, 0.15, r + (n - 0.5) * 0.75) * smooth(1, 0.86, r); };
    for (let y = 0; y < H; y++) for (let x = 0; x < H; x++) { const i = ((y + (v >> 1) * H) * S + x + (v & 1) * H) * 4, a = at(x, y), nx = (at(x - 3, y) - at(x + 3, y)) * 1.1 + (x / H * 2 - 1) * 0.55, ny = (at(x, y - 3) - at(x, y + 3)) * 1.1 + (y / H * 2 - 1) * 0.55; d[i] = Math.max(0, Math.min(255, nx * 127 + 128)); d[i + 1] = Math.max(0, Math.min(255, ny * 127 + 128)); d[i + 2] = f[y * H + x] * 255; d[i + 3] = a * 255; } }
  const t = new T.DataTexture(d, S, S); t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
function quadPool(n, vs, fs, uniforms, blending) {
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = 0;
  const A = {}; for (const k of ['a', 'b', 'c']) { A[k] = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4); A[k].setUsage(T.DynamicDrawUsage); g.setAttribute(k, A[k]); }
  const m = new T.Mesh(g, new T.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms, transparent: true, depthWrite: false, ...blending })); m.frustumCulled = false; m.renderOrder = 5; return [m, A, g];
}
export function buildFx(scene) {
  const N = 420, [pm, pa, pg] = quadPool(N, `attribute vec4 a,b,c; varying vec2 u; varying vec2 q; varying vec4 k; varying float e; varying float dd;
    void main(){ float cs=cos(b.x), sn=sin(b.x); q = position.xy; vec2 r = mat2(cs,sn,-sn,cs)*q; vec4 v = viewMatrix*vec4(a.xyz,1.); v.xy += r*a.w; dd=-v.z; gl_Position = projectionMatrix*v; float f=b.w; u = (q*.5+.5)*.5+vec2(mod(f,2.),floor(f/2.))*.5; q=vec2(cs,sn); k=c; e=b.y; }`,
    `uniform sampler2D t; uniform vec3 s; varying vec2 u; varying vec2 q; varying vec4 k; varying float e; varying float dd; void main(){ vec4 x = texture2D(t,u); float al = x.a*k.a*smoothstep(1.2,6.,dd); if(al<.004) discard;
      vec2 n = x.rg*2.-1.; n = mat2(q.x,q.y,-q.y,q.x)*n; vec3 N = normalize(vec3(n, .75)); vec3 L = normalize((viewMatrix*vec4(s,0.)).xyz); float l = dot(N,L)*.5+.5; vec3 lit = k.rgb*(mix(vec3(.34,.36,.46), vec3(2.0,1.55,1.05), l*l) + vec3(1.,.6,.25)*pow(max(-L.z,0.),4.)*(1.-x.a)*.9);
      vec3 fire = k.rgb*(.4+2.2*x.a*x.a)*(.45+x.b*1.1); gl_FragColor = vec4(mix(lit,fire,e)*al, al*(1.-e*.35)); ${END} }`,
    { t: { value: puffTex() }, s: { value: SUN } }, { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor });
  const K = 260, [sm, sa, sg] = quadPool(K, `attribute vec4 a,b,c; varying vec2 q; varying vec4 k; void main(){ q=position.xy; k=c; vec4 v=viewMatrix*vec4(a.xyz,1.); vec3 d=mat3(viewMatrix)*b.xyz; float l=length(d.xy); vec2 x = l>.01?d.xy/l:vec2(1.,0.); vec2 y=vec2(-x.y,x.x); v.xy += x*q.x*(a.w+l*b.w)+y*q.y*a.w; gl_Position=projectionMatrix*v; }`,
    `varying vec2 q; varying vec4 k; void main(){ float f = max(0.,1.-dot(q,q)); gl_FragColor = vec4(k.rgb*k.a*f*f, 0.); ${END} }`, {}, { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor });
  scene.add(pm, sm);
  const P = Array.from({ length: N }, () => ({ life: 0 })), S = Array.from({ length: K }, () => ({ life: 0 })); let pi = 0, si = 0;
  const fx = {
    // o: {size, grow, life, color, alpha, fire, g, drag}
    puff(x, y, z, vx, vy, vz, o) { const q = P[pi]; pi = (pi + 1) % N; C.set(o.color); Object.assign(q, { x, y, z, vx, vy, vz, size: 0.5, grow: 2, alpha: 0.5, fire: 0, g: 0, drag: 1.2, delay: 0 }, o, { max: o.life, r: C.r, gg: C.g, bb: C.b, rot: rnd(0, 6), spin: rnd(-0.8, 0.8), fr: (Math.random() * 4) | 0 }); },
    streak(x, y, z, vx, vy, vz, o) { const q = S[si]; si = (si + 1) % K; C.set(o.color); Object.assign(q, { x, y, z, vx, vy, vz, size: 0.03, len: 0.022, g: 14, hdr: 6 }, o, { max: o.life, r: C.r, gg: C.g, bb: C.b }); },
    spark(p, n, sp, cols = ['#ffb13b', '#ff7a1c', '#fff0c0'], hdr = 7) { for (let i = 0; i < n; i++) fx.streak(p.x, p.y, p.z, rnd(-sp, sp), rnd(0.5, sp), rnd(-sp, sp), { size: rnd(0.016, 0.04), life: rnd(0.3, 0.9), color: cols[i % cols.length], hdr }); },
    explosion(p, k) {
      const r = (s) => rnd(-s, s);
      for (let i = 0; i < 20 * k; i++) fx.puff(p.x + r(0.9), p.y + rnd(0, 1.3), p.z + r(0.9), r(6), rnd(1, 7), r(6), { size: rnd(0.7, 1.4) * k, grow: 1.7, life: rnd(0.35, 0.85), color: i % 3 ? '#ff7a1a' : '#ffc04a', alpha: 1, fire: 1, drag: 3 });
      for (let i = 0; i < 26 * k; i++) fx.puff(p.x + r(1), p.y + rnd(0.3, 1.8), p.z + r(1), r(4.5), rnd(1.5, 6), r(4.5), { size: rnd(0.8, 1.6) * k, grow: 2.2, life: rnd(1.4, 3), color: i % 2 ? '#2a2523' : '#463d38', alpha: 0.75, g: -1, drag: 1.8, delay: 0.08 });
      for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; fx.puff(p.x, 0.4, p.z, Math.cos(a) * 13, 0.4, Math.sin(a) * 13, { size: 0.7, grow: 3, life: 0.9, color: '#c79a6c', alpha: 0.4, drag: 3.2 }); }
      fx.spark(p, 60, 15); fx.light.position.set(p.x, p.y + 1.5, p.z); fx.light.color.set('#ff8a30'); fx.flash = 1;
    },
    light: new T.PointLight('#ff8a30', 0, 42, 1.6), flash: 0,
    tick(dt) {
      let n = 0; for (const q of P) { if (q.life <= 0) continue; if (q.delay > 0) { q.delay -= dt; continue; } q.life -= dt; if (q.life <= 0) continue; const f = Math.exp(-q.drag * dt); q.vx *= f; q.vz *= f; q.vy = q.vy * f - q.g * dt; q.x += q.vx * dt; q.y = Math.max(0.1, q.y + q.vy * dt); q.z += q.vz * dt; q.rot += q.spin * dt; const t = 1 - q.life / q.max, s = q.size * (1 + q.grow * (1 - (1 - t) * (1 - t))), al = q.alpha * Math.min(1, t * 9) * Math.pow(1 - t, 1.3), hot = q.fire ? 1.9 * (1 - t * 0.6) : 1, i = n++ * 4; pa.a.array.set([q.x, q.y, q.z, s], i); pa.b.array.set([q.rot, q.fire, 0, q.fr], i); pa.c.array.set([q.r * hot, q.gg * hot * (q.fire ? 1 - t * 0.5 : 1), q.bb * hot * (q.fire ? 1 - t * 0.8 : 1), al], i); }
      pg.instanceCount = n; for (const k in pa) pa[k].needsUpdate = true;
      n = 0; for (const q of S) { if (q.life <= 0) continue; q.life -= dt; q.vy -= q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.y < 0.04) { q.y = 0.04; q.vy *= -0.45; q.vx *= 0.7; q.vz *= 0.7; } const i = n++ * 4; sa.a.array.set([q.x, q.y, q.z, q.size], i); sa.b.array.set([q.vx, q.vy, q.vz, q.len], i); sa.c.array.set([q.r * q.hdr, q.gg * q.hdr, q.bb * q.hdr, Math.max(0, q.life / q.max)], i); }
      sg.instanceCount = n; for (const k in sa) sa[k].needsUpdate = true;
      fx.flash = Math.max(0, fx.flash - dt * 2.4); fx.light.intensity = fx.flash * fx.flash * 420;
    },
  };
  scene.add(fx.light); return fx;
}
export function buildSkids(scene) {
  const N = 900, pos = new Float32Array(N * 12), al = new Float32Array(N * 16), uv = new Float32Array(N * 8), idx = []; for (let i = 0; i < N; i++) { const a = i * 4; idx.push(a, a + 1, a + 2, a, a + 2, a + 3); uv.set([0, 0, 1, 0, 1, 1, 0, 1], i * 8); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('k', new T.BufferAttribute(al, 4)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: T.DoubleSide, vertexShader: 'attribute vec4 k; varying vec2 u; varying float a; void main(){ u=uv; a=k.x; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; varying float a; void main(){ float x=abs(u.x-.5)*2.; float t = smoothstep(1.,.75,x)*(.62+.38*smoothstep(.2,.3,abs(fract(x*2.2)-.5))); gl_FragColor=vec4(.012,.011,.012,a*t); }' })); m.frustumCulled = false; m.renderOrder = 2; scene.add(m);
  let i = 0; const last = [null, null, null, null], W = 0.13;
  return {
    clear() { pos.fill(0); g.attributes.position.needsUpdate = true; last.fill(null); },
    mark(w, p, on, a = 0.6) {
      if (!on) { last[w] = null; return; }
      const l = last[w]; if (!l) { last[w] = { x: p.x, y: p.y, z: p.z, a: 0 }; return; }
      const dx = p.x - l.x, dz = p.z - l.z, d = Math.hypot(dx, dz); if (d < 0.3) return; const nx = (-dz / d) * W, nz = (dx / d) * W, e = 0.028, c = { x: p.x, y: p.y, z: p.z, a, nx, nz };
      if (d < 4) { const lx = l.nx ?? nx, lz = l.nz ?? nz; pos.set([l.x - lx, l.y + e, l.z - lz, l.x + lx, l.y + e, l.z + lz, p.x + nx, p.y + e, p.z + nz, p.x - nx, p.y + e, p.z - nz], i * 12); for (let q = 0; q < 4; q++) al[i * 16 + q * 4] = q < 2 ? l.a : a; i = (i + 1) % N; g.attributes.position.needsUpdate = g.attributes.k.needsUpdate = true; }
      last[w] = c;
    },
  };
}
