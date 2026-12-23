in vec2 uv; out vec4 o; layout(binding=10) uniform sampler2D dT;
#ifndef VSTEPS
#define VSTEPS 24
#endif
void main(){ float d=textureLod(dT,uv,0.).r; vec3 e=wpos(uv,max(d,.00002)), r=e-cam.xyz; float D=d<=0.?1e4:length(r); r=normalize(r); float M=min(D,170.); float mu=dot(r,sun.xyz); float ph=hg(mu,.74)*.75+hg(mu,.1)*.35; vec3 S=vec3(0.); float T=1., j=ign(gl_FragCoord.xy), tp=0.; vec3 am=textureLod(envIrr,vec3(0.,1.,0.),0.).rgb*.32; float base=sun.w>.5?.0042:.0026;
  for(int i=0;i<VSTEPS;i++){ float t1=M*pow(float(i+1)/float(VSTEPS),1.6),dt=t1-tp; vec3 p=cam.xyz+r*(tp+dt*j); tp=t1; float n=textureLod(noise3,p*vec3(.012,.03,.012)+vec3(cam.w*.008,0.,cam.w*.004),0.).r; float k=base*(exp(-max(p.y,0.)*.075)*(.35+1.5*n*n)+.18); vec3 L=sunCol.rgb*shadowFast(p)*ph+am; for(int q=0;q<nl.x;q++){ vec3 x=lpos[q].xyz-p; float r2=dot(x,x); if(r2>lpos[q].w*lpos[q].w) continue; float rl=sqrt(r2),at=sat(1.-r2/(lpos[q].w*lpos[q].w)); at=at*at/(r2+1.); if(ldir[q].w>-1.) at*=smoothstep(ldir[q].w,mix(ldir[q].w,1.,.45),dot(-x/rl,ldir[q].xyz)); L+=lcol[q].rgb*at*.085; } float a=exp(-k*dt); S+=T*(1.-a)*L; T*=a; }
  // gaisa perspektīva aiz raymarša robežas
  if(d>0.){ float f=1.-exp(-max(D-60.,0.)/misc.w); vec3 fc=sky(normalize(vec3(r.x,max(r.y,.02)+.02,r.z)),4.5).rgb; S=S+T*f*fc; T*=1.-f; } else { T=mix(T,1.,smoothstep(.0,.35,r.y)); }
  o=vec4(S,T); }
