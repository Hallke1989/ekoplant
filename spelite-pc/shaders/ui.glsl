#ifdef VS
layout(location=0) in vec2 p; layout(location=1) in vec2 t; layout(location=2) in vec4 c; layout(location=3) in vec4 m; uniform vec2 scr; out vec2 uv; out vec4 col; flat out vec4 md; void main(){ uv=t; col=c; md=m; gl_Position=vec4(p.x/scr.x*2.-1.,1.-p.y/scr.y*2.,0.,1.); }
#else
in vec2 uv; in vec4 col; flat in vec4 md; out vec4 o; layout(binding=10) uniform sampler2D fnt;
void main(){ if(md.x<.5){ float d=texture(fnt,uv).r; float w=max(fwidth(d)*.7,.004); float a=smoothstep(.5-w,.5+w,d); float s=md.y>0.?smoothstep(.5-md.y-.1,.5-md.y*.2,d)*.75:0.; float t=a+s*(1.-a); o=vec4(mix(vec3(.05,.045,.08),col.rgb,a/max(t,1e-3)),t*col.a); }
  else if(md.x<1.5){ vec2 h=md.zw*.5, q=abs(uv-h)-h+md.y; float d=length(max(q,0.))+min(max(q.x,q.y),0.)-md.y; o=vec4(col.rgb,col.a*smoothstep(.7,-.7,d)); }
  else if(md.x<2.5){ vec2 h=md.zw*.5, q=abs(uv-h)-h+md.y; float d=abs(length(max(q,0.))+min(max(q.x,q.y),0.)-md.y+1.2)-1.; o=vec4(col.rgb,col.a*smoothstep(.7,-.7,d)); }
  else if(md.x<3.5){ vec2 q=uv*2.-1.; float r=length(q),a=atan(q.x,-q.y)/3.14159; float t=(a*.5+.5); /* 0..1 apkārt no apakšas */ float f=(t-.13)/.74; float w=fwidth(r)*1.2; float ring=smoothstep(md.z-w,md.z,r)*smoothstep(1.,1.-w,r)*step(0.,f)*step(f,1.); float on=step(f,md.y); float tk=smoothstep(.012,.004,abs(fract(f*md.w+.5)-.5)/md.w*2.)*smoothstep(md.z-.16,md.z-.14,r)*smoothstep(md.z-.03,md.z-.05,r)*step(-.01,f)*step(f,1.01); vec3 c=mix(vec3(.35),mix(col.rgb,vec3(1.,.16,.05),smoothstep(.7,1.,f)),on); o=vec4(mix(c,vec3(1.),tk),max(ring*mix(.30,1.,on),tk*.7)*col.a); }
  else o=vec4(col.rgb,col.a*uv.x); }
#endif
