struct Mt { vec3 alb,N,emi; float rough,metal,coat,trans,ao,spec; };
float aa(float d){ float w=fwidth(d)*.75+1e-5; return smoothstep(w,-w,d); }
float ln(float d,float w){ float f=fwidth(d); return smoothstep(w+f,w*.3,abs(d))*min(1.,w*2.5/(f+1e-5)); }
float bx(vec2 p,vec2 a,vec2 b){ vec2 c=(a+b)*.5,h=(b-a)*.5,d=abs(p-c)-h; return max(d.x,d.y); }
vec4 tA(vec2 u,float l){ vec4 t=texture(matA,vec3(u,l)); t.rgb*=t.rgb; return t; }
vec4 tB(vec2 u,float l){ vec4 t=texture(matB,vec3(u,l)); t.xy=t.xy*2.-1.; return t; }
float crackle(vec2 p){ vec2 i=floor(p),f=fract(p); float a=9.,b=9.; for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){ vec2 g=vec2(x,y); float d=length(g+h22(i+g)-f); if(d<a){ b=a; a=d; } else b=min(b,d); } return b-a; }
const vec2 ZW=vec2(1.32,-1.3);
float cabinGlass(vec3 o){ float ax=abs(o.x), h=clamp((o.y-.38)/.5,0.,1.); float a=.80-.21*pow(h,1.2), zf=.88-.64*h, zr=-1.55+.44*h, b=(zf-zr)*.5, zc=(zf+zr)*.5, u=ax/a, w=(o.z-zc)/b, ang=atan(abs(w),u), cor=abs(ang-.785); float gl=min(min(h-.10,.86-h),(cor-.075)*.9); return min(gl,mix(1.,abs(o.z+.36)-.045,step(ang,.785))); }
void carDiscard(vec3 o,int mt){ if(mt==1){ vec2 wf=vec2(o.z-ZW.x,o.y+.2),wr=vec2(o.z-ZW.y,o.y+.2); if(min(length(wf),length(wr))<.5&&abs(o.x)>.5) discard; if(v.p.z>.5&&abs(o.x)<.7&&o.z>-1.36&&o.z<.64&&o.y>.34) discard; } else if(v.p.z>.5&&cabinGlass(o)>0.) discard; }
// trīspusīga projekcija
void tri(vec3 p,vec3 n,float s,float l,float k,out vec4 a,out vec4 b,inout vec3 N){ vec3 w=pow(abs(n),vec3(5.)); w/=w.x+w.y+w.z; a=vec4(0.); b=vec4(0.); vec3 d=vec3(0.); if(w.x>.02){ a+=tA(p.zy*s,l)*w.x; vec4 t=tB(p.zy*s,l); b+=t*w.x; d+=vec3(0.,t.y,t.x)*w.x; } if(w.y>.02){ a+=tA(p.xz*s,l)*w.y; vec4 t=tB(p.xz*s,l); b+=t*w.y; d+=vec3(t.x,0.,t.y)*w.y; } if(w.z>.02){ a+=tA(p.xy*s,l)*w.z; vec4 t=tB(p.xy*s,l); b+=t*w.z; d+=vec3(t.x,t.y,0.)*w.z; } N=normalize(N+d*k); }
const vec4 RD[6]=vec4[6](vec4(-112,84.5,112,99.5),vec4(-112,-90.5,112,-77.5),vec4(63.5,-118,80.5,118),vec4(-76.5,-118,-63.5,118),vec4(-7.5,-120,7.5,118),vec4(-112,-19.5,112,-8.5));
float n2(vec2 p,float z){ return textureLod(noise3,vec3(p,z),0.).r; } float n2b(vec2 p,float z){ return textureLod(noise3,vec3(p,z),0.).g; }
#ifndef POM
#define POM 12
#endif
void ground(inout Mt m){ vec2 p=v.wp.xz; vec3 V=cam.xyz-v.wp; float dist=length(V); V/=dist; bool arena=max(abs(p.x),abs(p.y))<131.;
  float macro=n2(p*.0035,.1)*.6+n2(p*.017,.4)*.4, md=n2(p*.05,.7), fi=n2(p*.21,.2);
  float dmin=1e3,cnt=0.,pa=0.,yel=0.,trk=0.; if(arena){ for(int i=0;i<6;i++){ vec4 r=RD[i]; float d=bx(p,r.xy,r.zw); dmin=min(dmin,d); float in0=step(d,0.); cnt+=in0; bool vt=(r.w-r.y)>(r.z-r.x); float c=vt?p.x-(r.x+r.z)*.5:p.y-(r.y+r.w)*.5,a=vt?p.y:p.x,hw=(vt?r.z-r.x:r.w-r.y)*.5; pa=max(pa,in0*aa(abs(abs(c)-hw+.55)-.09)); float ds=in0*aa(abs(c)-.09)*aa(abs(mod(a,7.)-3.5)-1.7); pa=max(pa,ds); yel=max(yel,ds); trk=max(trk,in0*exp(-pow((abs(c)-1.)/.42,2.))); }
    float lot=bx(p,vec2(26,4),vec2(52,22)); dmin=min(dmin,lot); if(lot<0.){ cnt=1.; float q=abs(mod(p.x-28.3+1.7,3.4)-1.7); pa=max(pa,aa(q-.06)*aa(abs(p.y-10.)-3.2)*step(p.x,49.)); } if(cnt>1.5) pa=0.; }
  float blk=1.; if(arena&&bx(p,vec2(-6.9,-103.),vec2(6.9,-100.))<0.){ vec2 q=floor((p-vec2(-7.,-103.))); pa=1.; yel=0.; blk=mod(q.x+q.y,2.); }
  float edge=(md-.5)*.9+(fi-.5)*.5; float asp=smoothstep(.10,-.10,dmin+.32+edge*.5); float dr=smoothstep(.60,.78,macro*.35+md*.4+fi*.25)*smoothstep(-6.5,-.8,dmin); asp*=1.-dr*.7;
  float rip=smoothstep(.36,.62,n2(p*.009,.9)*.6+md*.4); vec2 u1=p*.105, u0=p*.33;
  float k=1./(1.+dist*.035); vec2 off=vec2(0.);
  #if POM>0
  if(dist<34.&&asp<.95){ float amp=.055*rip*(1.-asp)*smoothstep(34.,18.,dist); vec2 st=V.xz/max(V.y,.12)*amp/float(POM); float hh=1.,ph=0.; vec2 q=vec2(0.); vec2 dx=dFdx(u1),dy=dFdy(u1); for(int i=0;i<POM;i++){ float t=textureGrad(matA,vec3((p+q)*.105,1.),dx,dy).a; if(t>=hh) break; hh-=1./float(POM); q-=st; } off=q; }
  #endif
  p+=off; u1=p*.105; u0=p*.33;
  vec4 a0=tA(u0,0.),b0=tB(u0,0.),a1=tA(u1,1.),b1=tB(u1,1.),a2=tA(p*.19,2.),b2=tB(p*.19,2.),a4=tA(p*.27,4.),b4=tB(p*.27,4.); vec4 aL=tA(p*.031+.3,0.);
  float gra=smoothstep(.55,.72,n2b(p*.012,.5)*.55+fi*.35)*(1.-rip*.6); vec3 sand=mix(a0.rgb,a1.rgb,rip); vec2 sn=mix(b0.xy*.9,b1.xy*1.15+b0.xy*.4,rip); sand=mix(sand,a4.rgb,gra); sn=mix(sn,b4.xy*1.1,gra); sand*=mix(vec3(.80,.74,.70),vec3(1.16,1.10,1.02),macro)*(.82+.36*aL.a); float sr=mix(b0.z,b4.z,gra);
  float g=a2.r; vec3 as=a2.rgb*1.15*(.8+.5*md); as*=1.-.40*trk*(.4+fi); as=mix(as,sand*.55,.05+.13*fi*macro+dr*.3); float ar=b2.z; float wear=smoothstep(.22,.5,a2.a*.7+fi*.4); pa*=wear; vec3 pc=mix(vec3(.72,.70,.64),vec3(.82,.46,.035),yel); pc=mix(vec3(.02),pc,blk)*(.8+.3*a2.a); as=mix(as,pc,pa*.93); ar=mix(ar,.55,pa);
  // riepu sliedes smiltīs, gumija uz asfalta, sodrēji
  vec2 tu=p/260.+.5; float e=1./4096.; vec4 T=arena?textureLod(tracks,tu,0.):vec4(0.); vec2 tg=vec2(0.); if(arena&&dist<90.){ tg=vec2(textureLod(tracks,tu+vec2(e,0),0.).r-textureLod(tracks,tu-vec2(e,0),0.).r,textureLod(tracks,tu+vec2(0,e),0.).r-textureLod(tracks,tu-vec2(0,e),0.).r); }
  sand*=1.-.34*T.r; as=mix(as,vec3(.012),T.g*.82); ar=mix(ar,.55,T.g*.6); sand=mix(sand,vec3(.02,.017,.015),T.b*.85); as=mix(as,vec3(.01),T.b*.8);
  vec2 n=mix(sn,b2.xy*.7*(1.-pa*.5),asp)*mix(.35,1.,k); n+=tg*1.5*(1.-asp);
  m.alb=mix(sand,as,asp); m.rough=mix(sr,ar,asp); m.ao=mix(mix(b0.w,b1.w,rip),b2.w,asp);
  float wet=sunCol.w; if(wet>0.){ float pud=smoothstep(.44,.55,n2(v.wp.xz*.028,.33)*.7+md*.3-a2.a*.08)*asp; float w=wet*(asp*.75+.25); m.alb*=mix(1.,.5,w*(1.-pa*.5)); m.rough=mix(m.rough,mix(.24,.035,pud),w*asp); n*=1.-pud*wet*.97; m.spec=mix(.5,.7,pud); }
  vec3 N=normalize(v.n); m.N=normalize(N+vec3(n.x,0.,n.y)); float spk=step(.9965,h21(floor(p*210.)))*(1.-asp)*smoothstep(14.,3.,dist); m.rough=mix(m.rough,.2,spk*.8); m.alb=mix(m.alb,vec3(.9),spk*.35); }
void rock(inout Mt m){ vec3 n=normalize(v.n),N=n; vec4 a,b,c,d; tri(v.wp,n,.028,3.,1.15,a,b,N); tri(v.wp,n,.19,3.,.9,c,d,N); vec3 t=v.c.rgb*(a.rgb*1.35)*(.55+c.rgb*.95); float top=smoothstep(.55,.85,n.y+(a.a-.5)*.3); vec4 s=tA(v.wp.xz*.12,0.); t=mix(t,s.rgb*vec3(1.05,.95,.9),top*.75); float cav=smoothstep(.15,.6,a.a)*.6+.4; m.alb=t*cav; m.N=N; m.rough=.9; m.ao=cav; }
void carPaint(inout Mt m,bool cabin){ vec3 o=v.o; carDiscard(o,cabin?2:1); vec3 n=normalize(v.n); if(!gl_FrontFacing) n=-n; float ax=abs(o.x); bool pl=v.p.z>.5; vec3 base=v.c.rgb; float met=.55,rg=.34,cc=1.; float blk=0.,gap=0.; vec3 cream=vec3(.80,.76,.67);
  if(!cabin){ float sd=smoothstep(.70,.80,ax); float dw=min(length(vec2(o.z-ZW.x,o.y+.2)),length(vec2(o.z-ZW.y,o.y+.2))); if(pl){ float st=aa(abs(ax-.25)-.13)*step(-.02,o.y); base=mix(base,cream,st); met*=1.-st*.8; float fl=aa(abs(o.y+.01-.10*(o.z+.3))-.018)*sd*step(o.z,.6); base=mix(base,cream,fl); }
    blk=max(aa(o.y+.12),aa(dw-.532)*step(.5,ax)); float dy=step(-.1,o.y); gap=max(gap,sd*dy*max(ln(o.z-.66+.12*max(0.,.1-o.y),.006),ln(o.z+.52,.006))); gap=max(gap,sd*ln(o.y+.095,.005)*step(o.z,.66)*step(-.52,o.z)); gap=max(gap,step(.2,o.y)*(1.-sd)*max(ln(o.z+1.42,.006)*step(ax,.7),ln(ax-.7,.006)*step(o.z,-1.42)*step(-2.,o.z))); gap=max(gap,sd*ln(length(vec2(o.z+.98,o.y-.33))-.06,.004));
    float hz=step(ax,.66)*step(.80,o.z)*step(o.z,1.96)*step(.12,o.y); blk=max(blk,hz*(1.-v.p.y)); if(pl) blk=max(blk,step(ax,.74)*step(-1.42,o.z)*step(o.z,.72)*step(.36,o.y));
    if(pl&&sd>.5){ vec2 u=vec2(-o.z*sign(o.x)+.07,o.y-.13)/.42+.5; if(all(greaterThan(u,vec2(0.)))&&all(lessThan(u,vec2(1.)))){ vec4 t=texture(signs,vec3(u.x*.25,1.-u.y,15.)); base=mix(base,t.rgb*t.rgb,t.a); met*=1.-t.a; } }
  } else { if(pl){ float h=(o.y-.38)/.5; float st=aa(abs(ax-.25)-.13)*step(.8,h); base=mix(base,cream,st); met*=1.-st*.8; } float gl=cabinGlass(o); float rb=aa(-(gl+.022)); float gg=pl?0.:aa(-gl); blk=max(blk,rb*(1.-gg)); if(gg>0.){ base=mix(base,vec3(.012,.018,.02),gg); met*=1.-gg; rg=mix(rg,.05,gg); float crk=gg*smoothstep(.04,.3,v.dmg); float w=crackle((o.xy*3.+o.z*2.3)*2.2); base=mix(base,vec3(.6,.66,.68),crk*(.12+smoothstep(.04,0.,w)*.8)); rg=mix(rg,.45,crk*.7); } }
  base=mix(base,vec3(.012),max(blk,gap)); rg=mix(rg,.5,blk); met*=1.-blk; cc*=1.-max(blk,gap);
  if(!gl_FrontFacing){ m.spec=0.; base=vec3(.018)*(.8+.4*tA(o.xz*3.,8.).g); blk=0.; met=0.; cc=0.; rg=.95; }
  vec3 fk=vec3(h21(floor(o.zy*900.)),h21(floor(o.xz*900.)+7.),h21(floor(o.xy*900.)+3.))-.5; float fd=smoothstep(5.,1.,length(cam.xyz-v.wp)); vec3 N=normalize(n+fk*.10*fd*met);
  float sc=n2(o.zy*1.7+o.x,.2)*.55+n2b(o.xz*4.+o.y,.6)*.5; float dm=smoothstep(.22,.7,v.dmg*1.5+(sc-.5)*1.3)*step(.02,v.dmg); vec4 mt=tA(o.zy*1.4+o.x,7.); base=mix(base,mix(vec3(.035),vec3(.50,.49,.48)*mt.g,step(.52,sc)),dm*.88); rg=mix(rg,mix(.7,.32,step(.52,sc)),dm); met=mix(met,step(.52,sc),dm); cc*=1.-dm; float ru=dm*smoothstep(.62,.75,sc)*.5; base=mix(base,vec3(.25,.10,.04),ru);
  float du=sat(v.p.x*smoothstep(.55,-.2,o.y+(sc-.5)*.7)*1.1+v.p.x*sat(n.y)*.25*sc); vec4 sn=tA(o.zy*.9,0.); base=mix(base,sn.rgb*.85,du*.85); rg=mix(rg,.95,du); met*=1.-du; cc*=1.-du*.95;
  m.alb=base; m.N=N; m.rough=rg; m.metal=met; m.coat=cc; }
void shade(out Mt m){ m.emi=vec3(0.); m.metal=v.m.y; m.rough=v.m.x; m.coat=v.m.z; m.trans=0.; m.ao=1.; m.spec=.5; m.alb=v.c.rgb; vec3 n=normalize(v.n); if(!gl_FrontFacing&&v.mat!=3) n=-n; m.N=n; int t=v.mat; vec4 a,b;
  if(t==0){ m.emi=v.c.rgb*v.m.w*v.m.w*90.; if(v.p.z>.5&&v.m.x>.6&&v.o.y>.12&&v.o.y<.84&&abs(v.o.x)<.76&&v.o.z>-1.4&&v.o.z<.8) m.spec=.0; float s=n2(v.op.xy*3.+v.op.z*2.,.4); m.rough=clamp(m.rough*(.85+.3*s),.03,1.); if(v.p.x>0.&&v.p.z>.5){ float du=v.p.x*smoothstep(.6,-.4,v.o.y)*.8; m.alb=mix(m.alb,vec3(.42,.27,.15),du*s*1.4); m.rough=mix(m.rough,.95,du); m.coat*=1.-du; m.metal*=1.-du*.7; } }
  else if(t==1||t==2) carPaint(m,t==2); else if(t==3) ground(m); else if(t==4) rock(m);
  else if(t==5){ // koks: UV gar šķiedru
    a=tA(v.uv,6.); b=tB(v.uv,6.); m.alb=a.rgb*v.c.rgb*1.45; vec3 T=normalize(dFdx(v.wp)*dFdy(v.uv.y)-dFdy(v.wp)*dFdx(v.uv.y)+1e-6), B=normalize(cross(n,T)); m.N=normalize(n+(T*b.x+B*b.y)*.7); m.rough=b.z; m.ao=b.w; }
  else if(t==6){ tri(v.op,normalize(v.o),.33,5.,.8,a,b,m.N); m.alb=v.c.rgb*(.35+a.rgb*1.05); float ch=smoothstep(.62,.7,n2(v.wp.xz*.7+v.wp.y*.9,.3)*.5+a.a*.5); m.alb=mix(m.alb,a.rgb*.75,ch*.8); float dt=smoothstep(.55,.0,v.op.y)*.6; m.alb=mix(m.alb,vec3(.40,.26,.15),dt*a.a); m.rough=mix(.55,.9,ch); m.ao=b.w; }
  else if(t==7||t==8){ vec2 u=v.uv; a=tA(u*.5,7.); b=tB(u*.5,7.); vec4 w=tA(u.yx*.45,6.); vec3 c; if(t==7){ float x=v.o.x; float cv=fract(u.y/2.9+abs(x)*.55); c=mix(vec3(.80,.75,.66),vec3(.60,.035,.02),aa(abs(cv-.5)-.25)); } else c=vec3(.030,.135,.19); float wr=smoothstep(.45,.75,n2(v.wp.xz*.22+v.wp.y*.2,.5)*.5+a.a*.3+(t==7?.22*exp(-pow((abs(v.o.x)*v.o.z-1.)/.5,2.)):0.)); c*=a.rgb*1.1; c=mix(c,w.rgb*.9,sat((1.-a.g*1.2)+wr*.55)); vec2 g=abs(fract(u/vec2(2.4,1.2)+.5)-.5)*vec2(2.4,1.2); float sm=max(aa(g.x-.008),aa(g.y-.008)); c*=1.-.85*sm; vec2 sr=abs(fract(u/.4+.5)-.5)*.4; float bo=aa(length(vec2(min(g.x,g.y)-.07,abs(fract((g.x<g.y?u.y:u.x)/.4)-.5)*.4))-.016); c=mix(c,vec3(.32),bo); m.alb=c; m.metal=bo; m.rough=mix(b.z*1.1,.35,bo); m.coat=.0; m.N=normalize(n+vec3(b.x,0.,b.y)*.25); }
  else if(t==9){ vec4 s=texture(signs,vec3(v.uv.x,1.-v.uv.y,v.o.x)); m.alb=s.rgb*s.rgb*.9; m.rough=.45; m.emi=s.rgb*s.rgb*v.m.w*v.m.w*90.*(sun.w>.5?1.:.12); }
  else if(t==10){ m.alb=v.c.rgb; m.rough=.9; float du=v.p.x*.7+.1; m.alb=mix(m.alb,vec3(.36,.23,.13),du*sat(n2(v.op.xy*2.+v.op.z,.2)*1.5-.3)); }
  else if(t==11){ m.alb=v.c.rgb*mix(.45,1.1,sat(v.op.y*1.8)); m.trans=.65; m.rough=.75; m.N=normalize(n+vec3(0.,.9,0.)); m.ao=mix(.4,1.,sat(v.op.y*2.5)); }
  else if(t==12||t==18){ a=tA(v.op.xy*2.,8.); m.alb=v.c.rgb*(.7+.35*a.g); m.trans=.5; m.rough=.8; }
  else if(t==13){ m.alb=v.c.rgb; m.rough=.85; }
  else if(t==14){ vec2 q=fract(v.uv*vec2(14.,4.))-.5; float l=smoothstep(.5,.1,length(q)); m.alb=vec3(.25,.005,.004); m.rough=.15; m.coat=1.; m.emi=vec3(1.,.022,.008)*(l*.85+.15)*mix(1.2,26.,v.p.w); }
  else if(t==15){ float s=floor(v.uv.x*6.); vec3 c[3]=vec3[3](vec3(.55,.02,.012),vec3(.72,.34,.02),vec3(.02,.20,.36)); m.alb=mod(s,2.)>.5?vec3(.82,.78,.70):c[int(s/2.)%3]; if(abs(v.uv.y-.5)>.44) m.alb=vec3(.82,.78,.70); float se=max(ln(fract(v.uv.x*6.+.5)-.5,.012),0.); m.alb*=1.-.7*se; m.rough=.28; m.coat=.6; float d=n2(v.op.xy*.8+v.op.z,.3); m.alb=mix(m.alb,vec3(.42,.28,.17),smoothstep(.5,.8,d)*.5); m.rough=mix(m.rough,.8,smoothstep(.5,.8,d)*.6); m.trans=.12; }
  else if(t==16){ float r=v.uv.x; m.alb=v.c.rgb*(.8+.4*n2(v.wp.xz*2.+v.wp.y,.3)); m.rough=.6; m.trans=.15; m.ao=mix(.45,1.,r); }
  else if(t==17){ a=tA(v.uv*vec2(2.,1.),7.); b=tB(v.uv*vec2(2.,1.),7.); vec3 c=v.c.rgb; float y=v.uv.y; float hz=step(.5,v.m.w*4.); if(hz>.5){ if(abs(y-.5)<.15) c=mix(vec3(.012),vec3(.80,.47,.015),aa(abs(fract(v.uv.x*7.+y*1.7)-.5)-.25)); } else if(abs(y-.5)<.12){ vec4 s=texture(signs,vec3(fract(v.uv.x*2.)*.25+.25,1.-((y-.38)/.24*.5+.25),15.)); c=mix(vec3(.72,.69,.6),s.rgb*s.rgb,s.a); } float ru=smoothstep(.52,.68,n2(v.uv*vec2(1.6,.8)+v.p.w*3.,.4)*.5+(1.-a.g)*.6+.15*smoothstep(.12,.0,min(y,1.-y))); c*=a.rgb; c=mix(c,vec3(.17,.065,.025)*(.5+a.a),ru); m.alb=c; m.rough=mix(.38,.9,ru); m.metal=mix(.25,.3,ru); m.coat=(1.-ru)*.5; }
  else if(t==21){ // autobusa sāns: josla, durvju spraugas, bojājumi
    vec3 q=v.o; float sd=step(1.1,abs(q.x)); vec3 c=v.c.rgb; float sw=q.y+.55-.16*sin(q.z*.7); c=mix(c,vec3(.86,.83,.76),aa(abs(sw)-.13)*sd); c=mix(c,vec3(.86,.83,.76),aa(-(q.y-1.02))); float gp=sd*max(ln(fract(q.z/1.4+.5)-.5,.004)*step(q.y,.1),ln(q.y+.62,.004)); float sc=n2(q.zy*1.1+q.x,.2)*.55+n2b(q.xz*3.+q.y,.6)*.5; float dm=smoothstep(.22,.7,v.dmg*1.5+(sc-.5)*1.3)*step(.02,v.dmg); c=mix(c,mix(vec3(.035),vec3(.45),step(.52,sc)),dm*.88); float du=smoothstep(.2,-1.,q.y+(sc-.5))*.55; c=mix(c,vec3(.42,.27,.15),du*.7); m.alb=mix(c,vec3(.01),gp); m.rough=mix(mix(.3,.45,dm),.9,du); m.metal=mix(.1,step(.52,sc),dm); m.coat=(1.-dm)*(1.-du); }
  else if(t==19){ m.rough=.06; m.coat=1.; }
  else if(t==20){ m.alb=vec3(.9); m.rough=.1; float L=v.p.w>1.5?(sun.w>.5?.8:.02):v.p.z>.5?max(v.p.y,0.):0.; m.emi=vec3(1.,.90,.72)*L*45.*v.m.w; }
}
