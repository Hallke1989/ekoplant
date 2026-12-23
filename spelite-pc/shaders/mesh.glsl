#ifdef VS
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aUV; layout(location=3) in vec3 aO; layout(location=4) in vec4 aC; layout(location=5) in vec4 aM; layout(location=6) in vec2 aX; layout(location=7) in uint aI;
struct Inst { mat4 m, pm; vec4 col, p; }; layout(std430, binding=1) readonly buffer IB { Inst I[]; };
out V { vec3 wp, n, o, op; vec2 uv; vec4 c, m; vec4 p; vec3 pc, cc; flat int mat; float dmg; } v; uniform int pass; uniform int casc;
vec3 anim(vec3 p,mat4 M,int mt,float t,vec4 ip){ vec3 w0=M[3].xyz;
  if(mt==11){ float k=p.y*p.y; vec3 q=(M*vec4(p,1.)).xyz; float g=sin(t*1.7+w0.x*.21+w0.z*.17)*.5+.5; q.x+=k*(sin(t*4.+w0.x*1.3+w0.z)*.07+.16*g); q.z+=k*sin(t*3.1+w0.z*1.7)*.05; return q; }
  if(mt==12){ float x=p.x; p.z+=sin(x*3.2-t*7.5)*.17*min(1.,x)+sin(x*7.-t*11.+p.y*3.)*.03*x; p.y-=x*x*.045+.03*sin(t*3.+x*2.)*x; }
  if(mt==13){ float s=ip.w*6.28; float j=abs(sin(t*(3.4+ip.w*2.)+s)); p.y+=j*.16*step(.45,ip.x)*(.3+ip.y); p.x+=sin(t*2.+s)*.03*p.y; if(p.y>1.02) p.x+=sin(t*7.+s)*.12*(p.y-1.02)*step(.45,ip.x); }
  if(mt==27||mt==30){ vec3 q=(M*vec4(p,1.)).xyz; float k=clamp(p.y*.12,0.,1.2); k*=k; q.x+=k*(sin(t*1.1+w0.x*.3+w0.z*.2)*.10+sin(t*2.7+p.x*2.+w0.z)*.03); q.z+=k*sin(t*.9+w0.x*.2)*.06; return q; }
  return (M*vec4(p,1.)).xyz; }
void main(){ Inst i=I[aI]; int mt=int(aX.y+.5); vec3 w=anim(aP,i.m,mt,cam.w,i.p); v.wp=w; v.n=normalize(transpose(inverse(mat3(i.m)))*aN); v.o=aO; v.op=aP; v.uv=aUV; v.c=aC; if(i.col.a>.5&&aC.a>.5) v.c.rgb=i.col.rgb; v.c.a=i.col.a; v.m=aM; v.p=i.p; v.mat=mt; v.dmg=aX.x;
  if(pass==1){ gl_Position=csm[casc]*vec4(w,1.)*vec4(2.,2.,1.,1.)-vec4(1.,1.,0.,0.); gl_Position.z=max(gl_Position.z,.0001); return; }
  vec3 pw=anim(aP,i.pm,mt,cam.w-misc.y,i.p); vec4 a=vpNoJ*vec4(w,1.), b=prevVP*vec4(pw,1.); v.cc=a.xyw; v.pc=b.xyw; gl_Position=vp*vec4(w,1.); }
#else
in V { vec3 wp, n, o, op; vec2 uv; vec4 c, m; vec4 p; vec3 pc, cc; flat int mat; float dmg; } v;
#include "material.glsl"
#ifdef SHADOW
void main(){ if(v.mat==1||v.mat==2) carDiscard(v.o,v.mat); else if(v.mat==34||v.mat==35) gtDiscard(v.mat); else if(v.mat==27||v.mat==30) leafDiscard(); }
#elif defined(GLASS)
layout(location=0) out vec4 o; layout(binding=10) uniform sampler2D depthT;
void main(){ vec3 q=v.o; if(v.mat==34?gtGlass(v.uv)<0.:cabinGlass(q)<.0) discard; vec3 N=normalize(v.n), V=normalize(cam.xyz-v.wp); if(dot(N,V)<0.) N=-N; float crk=smoothstep(.04,.3,v.dmg); vec2 cu=q.xy*3.+q.z*2.3; float w=crackle(cu*2.2); float cm=crk*smoothstep(.035,.0,w); vec2 jit=(h22(floor(cu*3.))-.5)*crk*.25; N=normalize(N+vec3(jit.x,jit.y,jit.x));
  float nv=sat(dot(N,V)), F=.04+.96*F5(nv); vec3 R=reflect(-V,N); vec3 r=textureLod(envSpec,R,.3).rgb*F; float sh=shadowFast(v.wp+N*.05); vec3 H=normalize(V+sun.xyz); r+=sunCol.rgb*sh*min(D(sat(dot(N,H)),.004)*.04,40.)*sat(dot(N,sun.xyz)); float al=(v.mat==34?mix(.80,.58,nv):mix(.42,.22,nv))+cm*.6+crk*.15; vec3 tint=vec3(.010,.016,.018); r+=cm*textureLod(envIrr,N,0.).rgb*.7; float du=v.p.x*smoothstep(.75,.35,q.y)*.6; r=mix(r,textureLod(envIrr,N,0.).rgb*vec3(.4,.26,.15),du); al=max(al,du); o=vec4(r+tint*al,al); }
#else
layout(location=0) out vec4 G0; layout(location=1) out vec4 G1; layout(location=2) out vec4 G2; layout(location=3) out vec2 G3; layout(location=4) out vec3 G4;
void main(){ if(v.c.a>1.5&&ign(gl_FragCoord.xy)>.45) discard; Mt m; shade(m); if(v.c.a>1.5){ m.alb=mix(m.alb,vec3(.3,.6,1.),.6); m.emi+=vec3(.05,.16,.4)*pow(1.-sat(dot(m.N,normalize(cam.xyz-v.wp))),2.)*6.; } G0=vec4(sqrt(sat(m.alb)),m.ao); G1=vec4(octE(m.N),m.rough,m.metal); G2=vec4(m.coat,m.trans,m.spec,1.); G4=m.emi; vec2 a=v.cc.xy/v.cc.z, b=v.pc.xy/v.pc.z; G3=(a-b)*.5; }
#endif
#endif
