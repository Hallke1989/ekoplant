#define PI 3.14159265
layout(std140, binding=0) uniform Frame {
  mat4 view, vp, invVP, vpNoJ, prevVP; mat4 csm[4];
  vec4 cam;      // xyz, laiks
  vec4 sun;      // virziens, nakts 0/1
  vec4 sunCol;   // apgaismojums, slapjums
  vec4 res;      // w,h,1/w,1/h
  vec4 csmTexel; // teksela izmērs metros
  vec4 misc;     // kadrs, dt, -, attālums miglai
  vec4 flags;    // probe, -, -, -
  ivec4 nl;
  vec4 lpos[24], lcol[24], ldir[24];
  vec4 look;     // svītru krāsa, stils
  vec4 gmap;     // kartes puse, trase
};
layout(binding=0) uniform sampler2DArrayShadow shMap; layout(binding=1) uniform sampler2DArray shRaw;
layout(binding=2) uniform sampler2DArray matA; layout(binding=3) uniform sampler2DArray matB; layout(binding=4) uniform sampler2DArray signs;
layout(binding=5) uniform sampler2D tracks; layout(binding=6) uniform sampler2D skyTex; layout(binding=7) uniform samplerCube envSpec; layout(binding=8) uniform samplerCube envIrr; layout(binding=9) uniform sampler3D noise3; layout(binding=17) uniform sampler2D roadMap;
float sat(float x){ return clamp(x,0.,1.); } vec3 sat(vec3 x){ return clamp(x,0.,1.); }
float h11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h22(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float ign(vec2 p){ p+=5.588238*mod(misc.x,64.); return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
vec2 octE(vec3 n){ n/=abs(n.x)+abs(n.y)+abs(n.z); vec2 e=n.z>=0.?n.xy:(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.); return e*.5+.5; }
vec3 octD(vec2 e){ e=e*2.-1.; vec3 n=vec3(e,1.-abs(e.x)-abs(e.y)); float t=max(-n.z,0.); n.x+=n.x>=0.?-t:t; n.y+=n.y>=0.?-t:t; return normalize(n); }
vec2 skyUV(vec3 d){ float e=asin(clamp(d.y,-1.,1.))/(PI*.5); return vec2(atan(d.z,d.x)/(2.*PI)+.5,.5+.5*sign(e)*sqrt(abs(e))); }
vec3 skyDir(vec2 uv){ float a=(uv.x-.5)*2.*PI, v=uv.y*2.-1., e=sign(v)*v*v*PI*.5; return vec3(cos(a)*cos(e),sin(e),sin(a)*cos(e)); }
vec4 sky(vec3 d,float lod){ vec2 u=skyUV(d); u.y=clamp(u.y,.004,.996); return textureLod(skyTex,u,lod); }
vec3 wpos(vec2 uv,float z){ vec4 p=invVP*vec4(uv*2.-1.,z,1.); return p.xyz/p.w; }
float hg(float c,float g){ float g2=g*g; return (1.-g2)/(4.*PI*pow(1.+g2-2.*g*c,1.5)); }
vec2 vogel(int i,int n,float a){ float r=sqrt((float(i)+.5)/float(n)), t=float(i)*2.39996+a*6.28318; return r*vec2(cos(t),sin(t)); }
int cascade(vec3 p,out vec3 q){ for(int i=0;i<4;i++){ q=(csm[i]*vec4(p,1.)).xyz; if(all(lessThan(abs(q.xy-.5),vec2(.485)))&&q.z<1.) return i; } return 4; }
float shadowFast(vec3 p){ vec3 q; int c=cascade(p,q); return c>3?1.:texture(shMap,vec4(q.xy,float(c),q.z-.0006)); }
#ifndef SH_TAPS
#define SH_TAPS 16
#endif
float shadow(vec3 p,vec3 n,float a){
  float nl0=dot(n,sun.xyz); if(nl0<=0.) return 0.; vec3 q; int c=cascade(p,q); if(c>3) return 1.; float tx=csmTexel[c]; q=(csm[c]*vec4(p+n*tx*(1.2+2.2*(1.-nl0)),1.)).xyz;
  float ws=1./(tx*float(textureSize(shRaw,0).x)); float rad=.045;
  if(c<3){ float bl=0.,k=0.; float sr=.55*ws; for(int i=0;i<8;i++){ float z=textureLod(shRaw,vec3(q.xy+vogel(i,8,a)*sr,float(c)),0.).r; if(z<q.z-.0002){ bl+=z; k++; } } if(k<.5) return 1.; rad=clamp((q.z-bl/k)*600.*.018,.02,.6); }
  float r=max(rad*ws,1.1/float(textureSize(shRaw,0).x)), s=0.; for(int i=0;i<SH_TAPS;i++) s+=texture(shMap,vec4(q.xy+vogel(i,SH_TAPS,a)*r,float(c),q.z-.00015)); return s/float(SH_TAPS);
}
float D(float nh,float a){ float a2=a*a, d=nh*nh*(a2-1.)+1.; return a2/(PI*d*d+1e-7); }
float Vis(float nv,float nl,float a){ float k=a*.5; return .25/((nv*(1.-k)+k)*(nl*(1.-k)+k)+1e-5); }
float F5(float x){ x=1.-x; float y=x*x; return y*y*x; }
vec2 envAB(float r,float nv){ vec4 c=r*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04); float a=min(c.x*c.x,exp2(-9.28*nv))*c.x+c.y; return vec2(-1.04,1.04)*a+c.zw; }
struct Surf { vec3 alb,N,V; float rough,metal,coat,trans,ao; };
vec3 direct(Surf s,vec3 L,vec3 E){ float nl0=dot(s.N,L), nl=sat(nl0), nv=abs(dot(s.N,s.V))+1e-4; vec3 H=normalize(L+s.V); float nh=sat(dot(s.N,H)), vh=sat(dot(s.V,H)), a=max(s.rough*s.rough,.003);
  vec3 f0=mix(vec3(.04),s.alb,s.metal), F=f0+(1.-f0)*F5(vh); vec3 sp=F*D(nh,a)*Vis(nv,nl,a); vec3 df=s.alb*(1.-s.metal)/PI*(1.-F);
  vec3 o=(df+sp)*nl; if(s.coat>0.){ float Fc=(.04+.96*F5(vh))*s.coat; o=o*(1.-Fc)+Fc*D(nh,.0035)*Vis(nv,nl,.02)*nl; }
  if(s.trans>0.) o+=s.alb/PI*s.trans*(sat(-nl0)*.75+.25*pow(sat(dot(-s.V,L)),4.));
  return o*E; }
vec3 locals(Surf s,vec3 p){ vec3 o=vec3(0.); for(int i=0;i<nl.x;i++){ vec3 d=lpos[i].xyz-p; float r2=dot(d,d), R=lpos[i].w; if(r2>R*R) continue; float r=sqrt(r2); vec3 L=d/r; float at=sat(1.-pow(r2/(R*R),2.)); at=at*at/(r2+.25); if(ldir[i].w>-1.) at*=smoothstep(ldir[i].w,mix(ldir[i].w,1.,.45),dot(-L,ldir[i].xyz)); if(at>1e-6) o+=direct(s,L,lcol[i].rgb*at); } return o; }
