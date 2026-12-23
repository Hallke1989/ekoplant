#ifdef VS
layout(location=0) in vec4 a; layout(location=1) in vec4 b; out vec2 u; out vec4 c; void main(){ u=a.zw; c=b; gl_Position=vec4(a.xy/gmap.x,0.,1.); }
#else
in vec2 u; in vec4 c; out vec4 o; void main(){ float x=abs(u.x); if(c.a>.5){ float r=length(u); float n=textureLod(noise3,vec3(u*.4,.2),0.).r; float k=smoothstep(1.,.2,r+(n-.5)*.9); o=vec4(k*.5*c.r,0.,k*c.b,0.); return; } float t=smoothstep(1.,.7,x); float tr=.65+.35*step(.35,fract(u.y*5.+x*1.4)); o=vec4(c.r*t*tr,c.g*t*(.75+.25*step(.12,abs(fract(u.x*2.5)-.5))),0.,0.); }
#endif
