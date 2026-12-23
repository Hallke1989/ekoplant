// Ģenerē bezšuvju PBR tekstūras (albedo+augstums, normāle+raupjums+aizēnojums)
in vec2 uv; layout(location=0) out vec4 A; layout(location=1) out vec4 Bo; uniform int layer;
float hp(vec2 p,float per){ p=mod(p,per); return h21(p+17.3); }
float vn(vec2 p,float per){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(hp(i,per),hp(i+vec2(1,0),per),f.x),mix(hp(i+vec2(0,1),per),hp(i+vec2(1,1),per),f.x),f.y); }
float fbm(vec2 p,float per,int o){ float v=0.,a=.5,s=0.; for(int i=0;i<o;i++){ v+=a*vn(p*per,per); s+=a; a*=.5; per*=2.; p+=0.; } return v/s; }
float rid(vec2 p,float per,int o){ float v=0.,a=.5,s=0.; for(int i=0;i<o;i++){ v+=a*(1.-abs(2.*vn(p*per,per)-1.)); s+=a; a*=.5; per*=2.; } return v/s; }
vec3 wor(vec2 p,float per){ p*=per; vec2 i=floor(p),f=fract(p); float a=9.,b=9.,id=0.; for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){ vec2 g=vec2(x,y), o=h22(mod(i+g,per)+3.7); float d=length(g+o-f); if(d<a){ b=a; a=d; id=h21(mod(i+g,per)+9.1); } else b=min(b,d); } return vec3(a,b,id); }
// atgriež: rgb albedo, a augstums; raupjums globālajā
float R0;
vec4 mat(vec2 p){ float h; vec3 c; R0=.9;
  if(layer==0){ // smalkas smiltis
    float g=vn(p*256.,256.), f=fbm(p,6.,6); vec3 w=wor(p,90.); float peb=smoothstep(.34,.1,w.x)*step(.93,w.z); h=.35+f*.35+g*.12+peb*.3; c=mix(vec3(.50,.30,.155),vec3(.72,.49,.29),f*.8+g*.25); c=mix(c,vec3(.33,.21,.14)*(.6+w.z*.8),peb); R0=.93-.1*g;
  } else if(layer==1){ // vēja viļņi
    float w=fbm(p,3.,4), w2=fbm(p+.37,5.,3); float ph=p.y*14.+w*1.9+sin(p.x*6.2832)*.12; float t=fract(ph); float r=t<.68?smoothstep(0.,1.,t/.68):1.-smoothstep(0.,1.,(t-.68)/.32); h=r*(.55+.45*w2)+vn(p*220.,220.)*.09; c=mix(vec3(.47,.275,.14),vec3(.74,.51,.30),h*.85+w*.15); R0=.92;
  } else if(layer==2){ // asfalts
    vec3 w=wor(p,110.), w2=wor(p+.31,55.); float st=smoothstep(.55,.12,w.x), sb=smoothstep(.5,.15,w2.x)*step(.4,w2.z); float f=fbm(p,5.,5); float cr=smoothstep(.955,.99,rid(p+fbm(p,8.,3)*.05,3.,4)); h=.3+st*.3+sb*.3+f*.15-cr*.5; float g=mix(.035,.13,st*w.z*.8+sb*w2.z*.7)+f*.035; c=vec3(g*1.03,g,g*.97); c=mix(c,vec3(.012),cr); R0=mix(.86,.62,st*.6+sb*.3);
  } else if(layer==3){ // klints
    float s=rid(p*vec2(1.,1.)+vec2(0.,fbm(p,4.,3)*.12),4.,6), f=fbm(p,5.,6); vec3 w=wor(p+fbm(p,8.,2)*.04,9.); float cr=smoothstep(.0,.07,w.y-w.x); h=f*.45+s*.4+cr*.18*(.5+w.z); h+=fbm(p,48.,3)*.1; c=vec3(.62)*(.62+.6*f)*mix(.55,1.,cr); c*=mix(vec3(1.05,.97,.9),vec3(.92,.97,1.04),w.z); R0=.88;
  } else if(layer==4){ // grants
    vec3 w=wor(p,34.), w2=wor(p+.21,80.); float a=smoothstep(.62,.0,w.x), b=smoothstep(.5,0.,w2.x); float f=fbm(p,6.,5); h=max(a*(.5+w.z*.5),b*.45)*.8+f*.2; c=mix(vec3(.40,.25,.145),mix(vec3(.45,.33,.25),vec3(.66,.47,.33),w.z),smoothstep(.15,.45,a)); c*=.55+.6*h; R0=.9;
  } else if(layer==5){ // betons
    float f=fbm(p,4.,7), g=fbm(p,64.,3); vec3 w=wor(p,42.); float hole=smoothstep(.16,.06,w.x)*step(.8,w.z); float cr=smoothstep(.965,.99,rid(p+f*.06,2.,4)); h=.6+f*.15+g*.1-hole*.5-cr*.4; c=vec3(.70,.68,.64)*(.62+.45*f+.12*g)*(1.-.6*hole)*(1.-.65*cr); float st=smoothstep(.5,.8,fbm(p*vec2(1.,1.)+.6,3.,5)); c*=mix(vec3(1.),vec3(.72,.62,.52),st*.55); R0=.82;
  } else if(layer==6){ // koks (šķiedra gar X)
    float wv=fbm(p,2.,3); vec2 q=vec2(p.x,p.y); float ring=vn(vec2(q.x*3.,q.y*46.+wv*7.),0.+48.*0.+3.*0.+144.); float fib=vn(vec2(q.x*8.,q.y*256.),256.); float gr=.5+.5*sin((q.y*17.+wv*2.4+vn(vec2(q.x*2.,q.y*9.)*1.,18.)*1.3)*6.2832); h=.5+gr*.2+fib*.25; c=mix(vec3(.30,.165,.075),vec3(.58,.375,.20),gr*.55+fib*.35+ring*.2); vec3 w=wor(p*vec2(1.,1.),5.); float kn=smoothstep(.2,.03,length(vec2(w.x,0.)))*step(.7,w.z); c=mix(c,vec3(.13,.06,.03),kn*.8); R0=.72+.15*fib;
  } else if(layer==7){ // nolietota krāsa: a= skrāpējumu maska
    float f=fbm(p,5.,6), s=0.; for(int i=0;i<3;i++){ float an=h11(float(i)+2.)*3.; vec2 q=mat2(1,float(i)-1.,-(float(i)-1.),1)*p; s=max(s,smoothstep(.93,1.,vn(vec2(q.x*6.,q.y*190.),570.))*vn(p*9.,9.)); } h=.5+f*.1-s*.3; c=vec3(.9+.14*(f-.5)); c*=1.-.25*s; float ch=smoothstep(.70,.76,fbm(p+.2,9.,6)); h-=ch*.25; c=mix(c,vec3(.32,.2,.13),ch); R0=mix(.42+f*.12,.85,max(ch,s*.4));
  } else if(layer==8){ // audums / plastmasa
    vec2 q=p*96.; float t=.5+.25*sin(q.x*6.2832)+.25*sin(q.y*6.2832); h=t; c=vec3(.75+.25*t); R0=.85;
  } else if(layer==10){ // zāle
    float f=fbm(p,5.,6), a=vn(vec2(p.x*60.+fbm(p,20.,2)*6.,p.y*240.),240.), b=vn(vec2(p.x*220.,p.y*70.+fbm(p+.3,20.,2)*6.),220.); vec3 w=wor(p,26.); h=.25+max(a,b)*.55+f*.2; c=mix(vec3(.045,.075,.018),vec3(.17,.25,.055),h*h*1.2); c=mix(c,vec3(.30,.28,.10),smoothstep(.55,.8,fbm(p+.7,7.,5))*.5); c*=.8+.4*w.z; R0=.88;
  } else if(layer==11){ // sniegs
    float f=fbm(p,4.,7), g=vn(p*256.,256.), d=fbm(p+.4,14.,4); h=f*.6+d*.3+g*.08; c=mix(vec3(.74,.80,.90),vec3(.93,.95,.98),sat(h*1.2)); R0=.72+.15*g;
  } else if(layer==12){ // bruģis
    vec2 q=p*vec2(8.,8.); float r=floor(q.y); q.x+=.5*mod(r,2.); vec2 i=floor(q),z=fract(q); i.x=mod(i.x,8.); float id=h21(i+3.1); vec2 e=min(z,1.-z); float j=smoothstep(.015,.05,min(e.x,e.y)); float f=fbm(p,6.,6); h=j*(.75+id*.1)+f*.12; c=vec3(.40,.39,.37)*(.7+.35*id+.3*f)*mix(.35,1.,j); R0=.8;
  } else if(layer==13){ // ķieģeļi
    vec2 q=p*vec2(8.,24.); float r=floor(q.y); q.x+=.5*mod(r,2.); vec2 i=floor(q),z=fract(q); i.x=mod(i.x,8.); float id=h21(i+7.7); vec2 e=min(z,1.-z)*vec2(3.,1.); float j=smoothstep(.06,.14,min(e.x,e.y)); float f=fbm(p,16.,5); h=j*.7+f*.25; c=mix(vec3(.55,.53,.49),vec3(.75)*(.65+.5*id+.3*f),j); R0=.88;
  } else if(layer==14){ // dakstiņi
    vec2 q=p*vec2(12.,10.); vec2 i=floor(q),z=fract(q); float id=h21(i+1.7); float w=.5+.5*cos((z.x-.5)*6.2832); h=w*.6+(1.-z.y)*.4; c=vec3(.8)*(.6+.35*id+.25*fbm(p,12.,5))*mix(.35,1.,smoothstep(.0,.12,z.y))*(.6+.4*w); R0=.72;
  } else if(layer==15){ // miza, kūdra, sakņu zeme
    float f=fbm(p,6.,6), a=vn(vec2(p.x*26.+fbm(p,8.,3)*3.,p.y*7.),182.), g=vn(p*140.,140.); h=a*.5+f*.35+g*.2; c=mix(vec3(.10,.065,.04),vec3(.34,.25,.17),h); R0=.94;
  } else { // sakaltis māls
    vec3 w=wor(p+fbm(p,10.,3)*.03,7.); float e=smoothstep(.02,.12,w.y-w.x); float f=fbm(p,8.,5); h=e*(.6+w.z*.15)+f*.2; c=mix(vec3(.2,.11,.06),mix(vec3(.55,.36,.22),vec3(.68,.47,.30),w.z)*(.7+.5*f),e); R0=.95;
  }
  return vec4(c,h); }
void main(){ float e=1./float(textureSize(matA,0).x); vec4 m=mat(uv); float r=R0; float hx=mat(uv+vec2(e,0)).a-mat(uv-vec2(e,0)).a, hy=mat(uv+vec2(0,e)).a-mat(uv-vec2(0,e)).a;
  float k=layer==1?.055/e*.25:layer==3?.10/e*.25:layer==7?.008/e*.25:layer==11?.05/e*.25:layer==10?.03/e*.25:.022/e*.25; vec3 n=normalize(vec3(-hx*k,-hy*k,1.)); A=vec4(sqrt(sat(m.rgb)),sat(m.a)); Bo=vec4(n.xy*.5+.5,r,sat(.45+m.a*.8)); }
