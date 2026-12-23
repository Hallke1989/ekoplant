in vec2 uv; out vec4 o; uniform vec3 sunD; uniform float night, cover, city; uniform vec3 gcol;
const float Re=6371e3, Ra=6451e3; const vec3 bR=vec3(5.8e-6,13.5e-6,33.1e-6); const float bM=9e-6; const vec3 bO=vec3(.65e-6,1.88e-6,.085e-6);
float iS(vec3 p,vec3 d,float r){ float b=dot(p,d), c=dot(p,p)-r*r, h=b*b-c; return h<0.?-1.:-b+sqrt(h); }
vec3 od(vec3 p,vec3 d,int n){ float t=iS(p,d,Ra)/float(n); vec3 s=vec3(0.); for(int i=0;i<n;i++){ float h=max(length(p+d*t*(float(i)+.5))-Re,0.); s+=vec3(exp(-h/8e3),exp(-h/1.2e3),max(0.,1.-abs(h-25e3)/15e3))*t; } return s; }
vec3 tr(vec3 q){ return exp(-(bR*q.x+bM*1.1*q.y+bO*q.z)); }
float dens(vec3 p,float hf){ vec3 q=p*vec3(1.,1.6,1.)/9500.; vec4 n=textureLod(noise3,q,0.); float b=n.r*.62+n.g*.38; float g=smoothstep(0.,.12,hf)*smoothstep(1.,.35,hf); float c=sat((b*mix(1.,.8,hf)-(1.-cover))/cover*1.6)*g; if(c<=0.) return 0.; vec4 m=textureLod(noise3,q*5.3+.2,0.); c-=(m.g*.55+m.b*.3+textureLod(noise3,q*19.,0.).b*.15)*.42*(1.-c*.55); return max(c,0.); }
void main(){ vec3 d=skyDir(uv); bool below=d.y<0.; vec3 dd=normalize(vec3(d.x,max(d.y,.0015),d.z)); vec3 p0=vec3(0.,Re+350.,0.); float T=iS(p0,dd,Ra); const int N=28; float mu=dot(dd,sunD); vec3 acc=vec3(0.),mie=vec3(0.),ms=vec3(0.),s=vec3(0.); float tp=0.;
  for(int i=0;i<N;i++){ float t1=T*pow(float(i+1)/float(N),2.), dt=t1-tp; vec3 p=p0+dd*(tp+dt*.5); tp=t1; float h=max(length(p)-Re,0.); vec3 k=vec3(exp(-h/8e3),exp(-h/1.2e3),max(0.,1.-abs(h-25e3)/15e3))*dt; s+=k; vec3 a=tr(s+od(p,sunD,6)), v=tr(s); acc+=a*k.x; mie+=a*k.y; ms+=v*(k.x*bR+k.y*bM); }
  vec3 E=vec3(22.); vec3 c=E*(acc*bR*.0597*(1.+mu*mu)+mie*bM*(hg(mu,.78)*.75+hg(mu,.2)*.25)); c+=E*ms*tr(od(p0,sunD,8))*.055*vec3(.75,.9,1.15); float al=1.;
  vec3 sT=tr(od(p0,sunD,10));
  if(night>.5){ c=mix(vec3(.034,.045,.075),vec3(.006,.011,.028),smoothstep(0.,.55,dd.y)); c+=vec3(.07,.045,.025)*exp(-dd.y*9.)*(1.+city*2.2); vec2 g=vec2(atan(dd.z,dd.x)*420./PI,dd.y*330.); vec2 id=floor(g); float r=h21(id); float st=smoothstep(.42,0.,length(fract(g)-.5+(h22(id)-.5)*.4))*step(.989,r); float mw=exp(-pow(dot(dd,normalize(vec3(.5,.35,-.75)))*3.4,2.))*textureLod(noise3,dd*1.7,0.).r; c+=st*vec3(.8,.9,1.)*(.2+h11(r*91.)*1.4)*smoothstep(.02,.25,dd.y)+mw*vec3(.030,.030,.046); sT=vec3(.055,.065,.09)/22.*5.; }
  // mākoņi
  if(dd.y>.012){ vec3 pc=vec3(0.,Re+350.,0.); float t0=iS(pc,dd,Re+1700.), t1=iS(pc,dd,Re+3900.); int M=56; float dt=(t1-t0)/float(M), t=t0+dt*h21(gl_FragCoord.xy); float Tr=1.; vec3 L=vec3(0.); float ph=mix(hg(mu,.72),hg(mu,-.12),.45)+.25*hg(mu,.95); vec3 amb=night>.5?vec3(.02,.025,.045):vec3(.62,.72,.95)*.95;
    for(int i=0;i<M&&Tr>.02;i++){ vec3 p=pc+dd*t; float hf=(length(p)-Re-1700.)/2200.; float r=dens(p,hf); if(r>.003){ float l=0., ls=90.; vec3 q=p; for(int k=0;k<6;k++){ q+=sunD*ls; l+=dens(q,(length(q)-Re-1700.)/2200.)*ls; ls*=1.55; } float a=exp(-r*dt*.011); float be=exp(-l*.0075)*.8+exp(-l*.0016)*.32; vec3 S=E*sT*be*ph*2.6*(1.-exp(-r*9.)*.45)+amb*(.35+.65*hf)*.55; L+=Tr*(1.-a)*S; Tr*=a; } t+=dt; }
    float fd=exp(-t0/46000.); vec3 far=c; c=mix(c,L+c*Tr,fd); al=mix(1.,Tr,fd);
    float ci=smoothstep(.48,.85,textureLod(noise3,vec3(dd.xz/(dd.y+.18)*vec2(.09,.34),.3),0.).r)*.22*smoothstep(.05,.3,dd.y); c+=ci*Tr*(night>.5?vec3(.01):E*sT*.11); }
  if(below) c=mix(c,(night>.5?vec3(.012,.010,.010):E*sT*sunD.y*gcol/PI+vec3(.10,.11,.12)),smoothstep(0.,-.12,d.y));
  o=vec4(max(c,0.),al); }
