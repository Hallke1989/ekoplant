in vec2 uv; layout(location=0) out vec4 o; layout(binding=10) uniform sampler2D dT; layout(binding=11) uniform sampler2D g0; layout(binding=12) uniform sampler2D g1; layout(binding=13) uniform sampler2D g2; layout(binding=14) uniform sampler2D g4; layout(binding=15) uniform sampler2D aoT; layout(binding=16) uniform sampler2D hist;
#ifndef SSR
#define SSR 0
#endif
vec3 skyFull(vec3 d){ vec4 s=sky(d,0.); float c=dot(d,sun.xyz); if(sun.w<.5){ s.rgb+=sunCol.rgb*900.*smoothstep(.99996-.00003,.99996,c)*s.a*s.a; s.rgb+=sunCol.rgb*.5*pow(sat(c),900.)*s.a; } else { float mr=smoothstep(.99985,.99988,c); s.rgb+=vec3(.9,.95,1.1)*3.*mr*(.55+.6*textureLod(noise3,d*9.,0.).r)*s.a; if(d.y>.02){ vec2 g=vec2(atan(d.z,d.x)*133.69,d.y*330.); vec2 id=floor(g); float r=h21(id); vec2 q=(fract(g)-.5+(h22(id)-.5)*.6)*vec2(max(sqrt(1.-d.y*d.y),.05),1.); float b=h11(r*91.); s.rgb+=step(.955,r)*smoothstep(.10+.10*b*b,.0,length(q))*mix(vec3(1.,.85,.7),vec3(.75,.87,1.),h11(r*37.))*(.25+2.6*b*b*b)*smoothstep(.02,.25,d.y)*s.a; } } return s.rgb; }
float contact(vec3 p,vec3 n,float j,float vz){ vec3 q=p+n*.012*max(vz*.12,1.); float L=clamp(vz*.03,.12,.6); for(int i=0;i<10;i++){ vec3 r=q+sun.xyz*L*(float(i)+j)/10.; vec4 c=vp*vec4(r,1.); vec2 u=c.xy/c.w*.5+.5; if(any(greaterThan(abs(u-.5),vec2(.5)))) break; float d=textureLod(dT,u,0.).r; float zs=vz, zd=.1/max(d,1e-7), zr=.1/(c.z/c.w); if(zd<zr-.01&&zr-zd<.18+L*.3) return 0.; } return 1.; }
void main(){ float d=textureLod(dT,uv,0.).r; vec3 p=wpos(uv,max(d,1e-7)); vec3 V=normalize(cam.xyz-p); if(d<=0.){ vec3 a=wpos(uv,.5); o=vec4(skyFull(normalize(a-cam.xyz)),1.); return; }
  vec4 a0=textureLod(g0,uv,0.),a1=textureLod(g1,uv,0.),a2=textureLod(g2,uv,0.); Surf s; s.alb=a0.rgb*a0.rgb; s.N=octD(a1.xy); s.V=V; s.rough=max(a1.z,.03); s.metal=a1.w; s.coat=a2.x; s.trans=a2.y; bool probe=flags.x>.5; float ao=probe?1.:textureLod(aoT,uv,0.).r; ao=min(ao,1.)*mix(.6,1.,a0.a); float j=ign(gl_FragCoord.xy); float vz=.1/d;
  // specular anti-aliasing no normāļu izkliedes
  vec3 dn=fwidth(s.N); s.rough=min(1.,sqrt(s.rough*s.rough+min(dot(dn,dn)*.25,.08)));
  float sh; if(probe) sh=shadowFast(p+s.N*.15)*step(0.,dot(s.N,sun.xyz)); else { sh=shadow(p,s.trans>.3?normalize(s.N+sun.xyz*1.5):s.N,j); if(sh>.0&&vz<60.) sh*=contact(p,s.N,j,vz); }
  // mākoņu ēnas
  float cs=smoothstep(.40,.62,textureLod(noise3,vec3((p.xz+sun.xz/max(sun.y,.2)*1700.)/2600.+cam.w*.0016,.35),0.).r); sh*=mix(1.,.38,cs*step(sun.w,.5)*smoothstep(150.,700.,length(p.xz)));
  vec3 L=direct(s,sun.xyz,sunCol.rgb*sh)+locals(s,p); float nv=sat(dot(s.N,V)); vec3 f0=mix(vec3(a2.z*.08),s.alb,s.metal); vec2 ab=envAB(s.rough,nv); vec3 aoc=max(vec3(ao),((ao*(2.0404*s.alb-.3324)-(4.7951*s.alb-.6417))*ao+(2.7552*s.alb+.6903))*ao);
  vec3 irr=textureLod(envIrr,s.N,0.).rgb; if(s.trans>0.) irr=mix(irr,textureLod(envIrr,-s.N,0.).rgb,.3); vec3 df=irr*s.alb*(1.-s.metal)*aoc; vec3 R=reflect(-V,s.N); float so=sat(pow(nv+ao,exp2(-16.*s.rough-1.))-1.+ao);
  vec3 sp=textureLod(envSpec,R,s.rough*6.).rgb, spc=textureLod(envSpec,R,.4).rgb; float hz=sat(1.+1.4*R.y+.4); 
  #if SSR>0
  float need=max(s.coat*.6,(1.-smoothstep(.25,.5,s.rough))); if(!probe&&need>.02&&vz<220.){ vec3 rd=R; if(s.rough>.12&&s.coat<.5){ vec2 x=vec2(j,fract(j*7.31+.37)); vec3 t=normalize(cross(rd,vec3(.31,.7,.21))),b=cross(rd,t); rd=normalize(rd+(t*cos(x.x*6.28)+b*sin(x.x*6.28))*s.rough*s.rough*x.y*1.6); }
    float t=.06+vz*.004, st=.10+vz*.012; vec3 q; bool hit=false; float tl=t; for(int i=0;i<SSR;i++){ t+=st*(i==0?j+.2:1.); st*=1.13; q=p+s.N*.02+rd*t; vec4 c=vp*vec4(q,1.); if(c.w<.1) break; vec2 u=c.xy/c.w*.5+.5; if(any(greaterThan(abs(u-.5),vec2(.5)))) break; float zd=.1/max(textureLod(dT,u,0.).r,1e-7),zr=c.w; if(zd<zr-.01){ if(zr-zd<st*1.6+.25) hit=true; break; } tl=t; }
    if(hit){ for(int i=0;i<5;i++){ float m=(tl+t)*.5; q=p+s.N*.02+rd*m; vec4 c=vp*vec4(q,1.); float zd=.1/max(textureLod(dT,c.xy/c.w*.5+.5,0.).r,1e-7); if(zd<c.w) t=m; else tl=m; } vec4 c=prevVP*vec4(q,1.); vec2 u=c.xy/c.w*.5+.5; vec2 e=smoothstep(vec2(.5),vec2(.38),abs(u-.5)); float w=e.x*e.y; vec3 h=min(textureLod(hist,u,s.coat>.5?0.:s.rough*4.).rgb,vec3(40.)); sp=mix(sp,h,w*(1.-smoothstep(.25,.5,s.rough))); spc=mix(spc,h,w); } }
  #endif
  vec3 amb=df+sp*(f0*ab.x+ab.y*sat(a2.z*2.))*so; if(s.coat>0.){ float Fc=(.04+.96*F5(nv))*s.coat; amb=amb*(1.-Fc)+spc*Fc*mix(so,1.,.5); }
  vec3 c=L+amb+textureLod(g4,uv,0.).rgb; if(probe){ float D0=length(p-cam.xyz); c=mix(c,sky(normalize(p-cam.xyz+vec3(0.,D0*.03,0.)),5.).rgb,1.-exp(-D0/misc.w)); } o=vec4(max(c,0.),1.); }
