struct P { vec4 a,b,c,d; }; layout(std430, binding=2) readonly buffer PB { P Q[]; };
#ifdef VS
out vec2 q; out vec2 rs; flat out vec4 k; flat out vec4 e; out float dd; flat out vec3 lit, am; flat out vec3 ctr;
void main(){ P p=Q[gl_InstanceID]; vec2 c=vec2(gl_VertexID==1||gl_VertexID==2||gl_VertexID==4?1.:-1.,gl_VertexID==2||gl_VertexID==4||gl_VertexID==5?1.:-1.); q=c; k=p.c; e=vec4(p.b.x,p.b.y,p.b.z,p.b.w); vec4 v=view*vec4(p.a.xyz,1.); ctr=p.a.xyz;
  if(e.y>1.5){ vec3 d=mat3(view)*p.d.xyz; float l=length(d.xy); vec2 x=l>.01?d.xy/l:vec2(1.,0.),y=vec2(-x.y,x.x); v.xy+=x*c.x*(p.a.w+l*p.d.w)+y*c.y*p.a.w; rs=vec2(1.,0.); } else { float s=sin(e.x),o=cos(e.x); rs=vec2(o,s); v.xy+=c*p.a.w; }
  dd=-v.z; mat4 iv=inverse(view); gl_Position=vp*(iv*v); float sh=shadowFast(p.a.xyz); lit=sunCol.rgb*sh; am=textureLod(envIrr,vec3(0.,.7,0.),0.).rgb; for(int i=0;i<nl.x;i++){ vec3 x=lpos[i].xyz-p.a.xyz; float r2=dot(x,x),R=lpos[i].w; if(r2<R*R){ float at=pow(sat(1.-r2/(R*R)),2.)/(r2+1.5); if(ldir[i].w>-1.) at*=smoothstep(ldir[i].w,mix(ldir[i].w,1.,.45),dot(-x/sqrt(r2),ldir[i].xyz)); am+=lcol[i].rgb*at*.3; } } }
#else
in vec2 q; in vec2 rs; flat in vec4 k; flat in vec4 e; in float dd; flat in vec3 lit, am; flat in vec3 ctr; out vec4 o; layout(binding=10) uniform sampler2D dT;
void main(){ float z=.1/max(texelFetch(dT,ivec2(gl_FragCoord.xy),0).r,1e-7); float r=length(q);
  if(e.y>1.5){ float f=max(0.,1.-dot(q,q)); f*=step(dd,z); o=vec4(k.rgb*k.a*f*f,0.); return; }
  if(r>1.) discard; vec2 u=mat2(rs.x,rs.y,-rs.y,rs.x)*q; vec3 sp=vec3(u*.17,e.z*.13)+e.w*.73; float n=textureLod(noise3,sp,0.).r*.6+textureLod(noise3,sp*2.6,0.).r*.3+textureLod(noise3,sp*7.,0.).g*.14; float th=smoothstep(1.,.25,r+(n-.52)*1.35)*smoothstep(1.,.8,r); float soft=sat((z-dd)/(.25+k.a*.6))*smoothstep(.5,3.5,dd); float a=th*k.a*soft; if(a<.003) discard;
  if(e.y>.5){ float he=sat(th*1.25-e.z*.9+(n-.5)*.8); vec3 f=mix(vec3(1.,.10,.012),vec3(1.,.42,.07),he)*mix(1.,6.,he*he); f=mix(f,vec3(1.,.8,.45)*9.,smoothstep(.75,1.,he)); float so=smoothstep(.45,.1,he); if(k.b>k.r*1.5){ f=mix(vec3(.10,.30,1.),vec3(.65,.85,1.),he*he)*mix(1.5,5.,he); so=0.; o=vec4(f*a,a*.15); return; } vec3 sm=(lit*.05+am*.3)*vec3(.10,.09,.085); o=vec4((k.rgb*f*(1.-so)+sm*so)*a,a*mix(.5,1.,so)); return; }
  vec3 V=normalize(cam.xyz-ctr); vec3 N=vec3(q,sqrt(max(0.,1.-r*r))); float e0=.03; float dn=n-(textureLod(noise3,sp+vec3(rs.x,rs.y,0.)*e0,0.).r); mat3 iv=transpose(mat3(view)); N=normalize(iv*(N+vec3((n-.5)*1.6,(n-.5)*1.1,0.))); float l=dot(N,sun.xyz)*.5+.5; float mu=dot(-V,sun.xyz); float fw=hg(mu,.55)*2.2*(1.-th*.75); vec3 c=k.rgb*(lit/PI*(l*l*.95+fw)+am*(.55+.45*N.y)*1.0); o=vec4(c*a,a); }
#endif
