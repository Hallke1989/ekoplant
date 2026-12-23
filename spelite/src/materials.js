import * as T from 'three';
import { TX } from './noise.js';
export const SUN = new T.Vector3(-0.62, 0.5, 0.56).normalize();

// Migla, kas pret sauli kļūst zeltaina
T.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vFogW;\n#endif';
T.ShaderChunk.fog_vertex = '#ifdef USE_FOG\nvFogW = mvPosition.xyz * mat3(viewMatrix);\n#endif';
T.ShaderChunk.fog_pars_fragment = '#ifdef USE_FOG\nuniform vec3 fogColor; varying vec3 vFogW; uniform float fogNear; uniform float fogFar;\n#endif';
T.ShaderChunk.fog_fragment = `#ifdef USE_FOG
{ float d = length(vFogW); vec3 r = vFogW / d; float f = 1. - exp(-pow(max(d - fogNear, 0.) / fogFar, 1.15));
  float s = max(dot(r, vec3(${SUN.toArray().map((v) => v.toFixed(4)).join(',')})), 0.);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor + vec3(1.1,.62,.26) * (pow(s, 5.) * .55 + pow(s, 24.) * .5), f * .92); }
#endif`;

// Ievieto GLSL gabalus standarta materiālā
export function hook(mat, { uniforms = {}, vPars = '', vMain = '', fPars = '', color = '', rough = '', metal = '', normal = '', emissive = '', key }) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + vPars).replace('#include <project_vertex>', '#include <project_vertex>\n' + vMain);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + fPars)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + color).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + rough)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + metal).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + normal)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + emissive);
  };
  mat.customProgramCacheKey = () => key; return mat;
}
export const std = (o) => new T.MeshStandardMaterial({ roughness: 0.7, metalness: 0, ...o });
export const phys = (o) => new T.MeshPhysicalMaterial({ roughness: 0.4, metalness: 0, ...o });
const WORLD = { vPars: 'varying vec3 vWP; varying vec3 vWN;', vMain: 'vWP = (modelMatrix * vec4(transformed,1.)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);' };

// Klintis un akmeņi: detaļas no trim pusēm, lai nekas neizstiepjas
export const rockMat = hook(std({ vertexColors: true, roughness: 0.93 }), {
  key: 'rock', ...WORLD, uniforms: { tRock: { value: TX.rock } },
  fPars: `uniform sampler2D tRock; varying vec3 vWP; varying vec3 vWN; vec3 gN; float gH;
  void tri(float s, float k){ vec3 w = pow(abs(normalize(vWN)), vec3(4.)); w /= w.x+w.y+w.z; vec4 a = texture2D(tRock, vWP.zy*s), b = texture2D(tRock, vWP.xz*s), c = texture2D(tRock, vWP.xy*s);
    vec2 p=a.rg*2.-1., q=b.rg*2.-1., r=c.rg*2.-1.; gN += k*(vec3(0.,p.y,p.x)*w.x + vec3(q.x,0.,q.y)*w.y + vec3(r.x,r.y,0.)*w.z); gH += k*(a.b*w.x+b.b*w.y+c.b*w.z-.5); }`,
  color: 'gN = normalize(vWN); gH = 0.; tri(.021, .9); tri(.13, .75); diffuseColor.rgb *= clamp(1. + gH*.75, .35, 1.5);',
  normal: 'normal = normalize((viewMatrix * vec4(normalize(gN), 0.)).xyz);',
});

// Zeme: smiltis + asfalts ar analītiski zīmētām līnijām (asas jebkurā attālumā)
const ROADS = [[-112, 84.5, 112, 99.5], [-112, -90.5, 112, -77.5], [63.5, -118, 80.5, 118], [-76.5, -118, -63.5, 118], [-7.5, -120, 7.5, 118], [-112, -19.5, 112, -8.5]];
export const onRoad = (x, z, m = 1) => ROADS.some((r) => x > r[0] - m && x < r[2] + m && z > r[1] - m && z < r[3] + m) || (x > 25 && x < 53 && z > 3 && z < 23);
export const groundMat = hook(std({ color: '#ffffff', roughness: 1 }), {
  key: 'ground', ...WORLD, uniforms: { tSand: { value: TX.sand }, tAsp: { value: TX.asphalt }, tN: { value: TX.noise }, R: { value: ROADS.map((r) => new T.Vector4(...r)) } },
  fPars: `uniform sampler2D tSand, tAsp, tN; uniform vec4 R[6]; varying vec3 vWP; varying vec3 vWN; float gAsp; float gPaint; vec3 gN; float gWet;
  float aa(float d){ float w = fwidth(d)*.75+1e-4; return smoothstep(w,-w,d); }
  float bx(vec2 p, vec2 a, vec2 b){ vec2 c=(a+b)*.5, h=(b-a)*.5, d=abs(p-c)-h; return max(d.x,d.y); }`,
  color: `{ vec2 p = vWP.xz; float dist = length(vWP - cameraPosition);
    vec4 n0 = texture2D(tN, p*.0061), n1 = texture2D(tN, p*.037+.3), n2 = texture2D(tN, p*.21); float macro = n0.b*.6+n1.b*.4;
    float edge = (n1.b-.5)*1.1 + (n2.b-.5)*.55; float cnt = 0., dmin = 1e3; gPaint = 0.; float yel = 0.; float track = 0.;
    for(int i=0;i<6;i++){ vec4 r=R[i]; float d = bx(p,r.xy,r.zw); dmin=min(dmin,d); float ins = step(d,0.); cnt += ins;
      bool v = (r.w-r.y) > (r.z-r.x); float c = v ? p.x-(r.x+r.z)*.5 : p.y-(r.y+r.w)*.5; float a = v ? p.y : p.x; float hw = (v ? r.z-r.x : r.w-r.y)*.5;
      gPaint = max(gPaint, ins*aa(abs(abs(c)-hw+.55)-.09)); float ds = ins*aa(abs(c)-.09)*aa(abs(mod(a,7.)-3.5)-1.7); gPaint = max(gPaint, ds); yel = max(yel, ds);
      track = max(track, ins*(exp(-pow((abs(c)-1.)/.42,2.)))); }
    float lot = bx(p, vec2(26.,4.), vec2(52.,22.)); dmin=min(dmin,lot);
    if(lot<0.){ cnt=1.; gPaint = max(gPaint, aa(abs(mod(p.x-28.3,3.4)-1.7+1.7*0.)-0.0-1.62)*0.); float q = abs(mod(p.x-28.3+1.7,3.4)-1.7); gPaint = max(gPaint, aa(q-.06)*aa(abs(p.y-10.)-3.2)*step(p.x,49.)); }
    if(cnt>1.5) gPaint=0.; 
    float chk = bx(p, vec2(-6.9,-103.), vec2(6.9,-100.)); if(chk<0.){ vec2 q=floor((p-vec2(-7.,-103.))/.9999); gPaint = 1.; yel = 0.; gWet = mod(q.x+q.y,2.); } else gWet = 1.;
    gAsp = smoothstep(.12,-.12, dmin+.3+edge*.5);
    float drift = smoothstep(.70,.92, n0.b*.4+n1.b*.38+n2.b*.3); gAsp *= 1.-drift*.6*smoothstep(-6.,-1.,dmin);
    vec4 s1 = texture2D(tSand, p*.115), s2 = texture2D(tSand, p.yx*.47), as = texture2D(tAsp, p*.36), as2 = texture2D(tAsp, p*.07);
    vec3 sand = mix(vec3(.60,.335,.155), vec3(.83,.55,.30), macro*.75+s1.b*.35); sand *= .82+.36*s2.b; sand = mix(sand, vec3(.46,.235,.12), smoothstep(.62,.9,n1.a)*.35);
    vec3 asp = mix(vec3(.055,.053,.058), vec3(.13,.122,.118), as.b*.7+n1.b*.45); asp *= 1.-.4*smoothstep(.9,.99,as2.a); asp *= 1.-.42*track*(.5+n1.b); asp = mix(asp, sand*.55, .04+.16*n2.b*n0.b);
    float wear = smoothstep(.30,.52, as.b*.55+n2.b*.55); gPaint *= wear;
    vec3 pc = mix(vec3(.80,.77,.70), vec3(.93,.56,.06), yel); pc = mix(vec3(.02), pc, gWet); asp = mix(asp, pc, gPaint*.92);
    diffuseColor.rgb = mix(sand, asp, gAsp);
    vec2 g1=s1.rg*2.-1., g2=s2.yx*2.-1., g3=as.rg*2.-1.; float fd = 1./(1.+dist*.02); vec2 g = mix(g1*.85+g2*.5, g3*.55*(1.-gPaint*.6), gAsp)*mix(.45,1.,fd);
    gN = normalize(vWN + vec3(g.x,0.,g.y)); }`,
  rough: 'roughnessFactor = mix(.96, mix(.74,.5,gPaint), gAsp);',
  normal: 'normal = normalize((viewMatrix * vec4(gN,0.)).xyz);',
});

// Automašīnas krāsojums: svītras, spraugas, numurs, putekļi un skrāpējumi zīmēti šeiderī
export const ZW = [1.32, -1.3];
const CAR_V = { vPars: 'attribute vec3 aOrig; attribute float aDmg; varying vec3 vO; varying float vDm;', vMain: 'vO = aOrig; vDm = aDmg;' };
const CAR_F = `varying vec3 vO; varying float vDm; uniform sampler2D tN; uniform float uDirt; float gMet, gRgh, gCC;
 float aa(float d){ float w = fwidth(d)*.75+1e-5; return smoothstep(w,-w,d); }
 float ln(float d,float w){ float f=fwidth(d); return smoothstep(w+f,w*.3,abs(d))*min(1.,w*2.5/(f+1e-5)); }`;
const CAR_END = `float sc = texture2D(tN, vO.zy*1.7+vO.x).b*.6+texture2D(tN, vO.xz*6.).b*.5; float dm = smoothstep(.25,.75, vDm*1.5+(sc-.5)*1.1)*step(.02,vDm);
 diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.05),vec3(.42,.41,.40),step(.55,sc)), dm*.8); gRgh = mix(gRgh,.5,dm); gMet = mix(gMet,.75,dm); gCC *= 1.-dm;
 float du = uDirt*smoothstep(.55,-.2,vO.y+(sc-.5)*.7); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.55,.34,.19), du*.8); gRgh = mix(gRgh,.95,du); gMet*=1.-du; gCC*=1.-du;`;
const ccPatch = (m) => { const f = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { f(s, r); s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat *= gCC;').replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb = min(gl_FragColor.rgb, vec3(2.4));'); }; return m; };
export function paintMat({ player, dirt, hood, decal, color = '#ffffff' }) {
  return ccPatch(hook(phys({ color, roughness: 0.32, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.07, envMapIntensity: 1.7, side: T.DoubleSide }), {
    key: 'paint' + (player ? 1 : 0), ...CAR_V, uniforms: { tN: { value: TX.noise }, uDirt: dirt, uHood: hood || { value: 1 }, tDecal: { value: decal || null } },
    fPars: CAR_F + '\nuniform float uHood; uniform sampler2D tDecal;',
    color: `{ vec3 o=vO; float ax=abs(o.x); gMet=.35; gRgh=.32; gCC=1.; float sd = smoothstep(.70,.80,ax);
      vec2 wf=vec2(o.z-${ZW[0].toFixed(2)},o.y+.2), wr=vec2(o.z+${(-ZW[1]).toFixed(2)},o.y+.2); float dw=min(length(wf),length(wr)); if(dw<.5&&ax>.5) discard;
      float top = smoothstep(.02,.12,o.y)*(1.-sd);
      ${player ? 'float st = aa(abs(ax-.25)-.13)*step(-.02,o.y); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86,.83,.76), st);' : ''}
      float blk = max(aa(o.y+.12), aa(dw-.532)*step(.5,ax));
      float gap = 0.; float dy = step(-.1,o.y);
      gap = max(gap, sd*dy*max(ln(o.z-.66+.12*max(0.,.1-o.y),.007), ln(o.z+.52,.007))); gap = max(gap, sd*ln(o.y+.095,.006)*step(o.z,.66)*step(-.52,o.z));
      gap = max(gap, step(.2,o.y)*(1.-sd)*max(ln(o.z+1.42,.007)*step(ax,.7), ln(ax-.7,.007)*step(o.z,-1.42)*step(-2.0,o.z)));
      gap = max(gap, sd*ln(length(vec2(o.z+.98,o.y-.33))-.06,.005));
      float hz = step(ax,.66)*step(.80,o.z)*step(o.z,1.96)*step(.12,o.y); blk = max(blk, hz*(1.-uHood));
      ${player ? 'vec2 dq=vec2(-o.z*sign(o.x)+.07, o.y-.13)/.42+.5; if(sd>.5&&dq.x>0.&&dq.x<1.&&dq.y>0.&&dq.y<1.){ vec4 dc=texture2D(tDecal,dq); diffuseColor.rgb=mix(diffuseColor.rgb,dc.rgb,dc.a); gMet*=1.-dc.a; }' : ''}
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.018), max(blk,gap)); gRgh = mix(gRgh,.55,blk); gMet*=1.-blk; gCC*=1.-max(blk,gap);
      ${CAR_END} }`,
    rough: 'roughnessFactor = gRgh;', metal: 'metalnessFactor = gMet;',
  }));
}
export function cabinMat({ player, dirt, color = '#ffffff' }) {
  return ccPatch(hook(phys({ color, roughness: 0.3, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.07, envMapIntensity: 1.7, side: T.DoubleSide }), {
    key: 'cabin' + (player ? 1 : 0), ...CAR_V, uniforms: { tN: { value: TX.noise }, uDirt: dirt }, fPars: CAR_F,
    color: `{ vec3 o=vO; float ax=abs(o.x); gMet=.35; gRgh=.32; gCC=1.; float h=clamp((o.y-.38)/.5,0.,1.);
      ${player ? 'float st = aa(abs(ax-.25)-.13)*step(.8,h); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86,.83,.76), st);' : ''}
      float a=.80-.21*pow(h,1.2), zf=.88-.64*h, zr=-1.55+.44*h, b=(zf-zr)*.5, zc=(zf+zr)*.5; float u=ax/a, w=(o.z-zc)/b;
      float ang = atan(abs(w),u); float cor = abs(ang-.785); float gl = min(min(h-.10,.86-h), (cor-.075)*.9); 
      float sideW = step(ang,.785); gl = min(gl, mix(1.,(abs(o.z+.36)-.045)*1.0,sideW));
      float g = aa(-gl), rb = aa(-(gl+.022))*(1.-g);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.012), rb); gCC*=1.-rb; gRgh=mix(gRgh,.6,rb); gMet*=1.-rb;
      vec3 tint = mix(vec3(.012,.02,.026), vec3(.03,.05,.06), smoothstep(.2,.8,h)); diffuseColor.rgb = mix(diffuseColor.rgb, tint, g); gRgh=mix(gRgh,.04,g); gMet*=1.-g;
      float crk = g*smoothstep(.05,.35,vDm); if(crk>0.){ float q=texture2D(tN,o.xy*3.+o.z*2.).b; float l=smoothstep(.03,.0,abs(fract(q*7.)-.5)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.6,.68,.7),crk*(l*.8+.18)); gRgh=mix(gRgh,.5,crk*.6); }
      else { ${CAR_END} } }`,
    rough: 'roughnessFactor = gRgh;', metal: 'metalnessFactor = gMet;',
  }));
}
