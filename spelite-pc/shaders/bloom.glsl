in vec2 uv; out vec4 o; layout(binding=10) uniform sampler2D s; uniform int mode; uniform vec2 px;
vec3 S(float x,float y){ return min(textureLod(s,uv+vec2(x,y)*px,0.).rgb,vec3(300.)); }
void main(){ if(mode==2){ vec3 c=S(0.,0.)*4.+(S(-1.,0.)+S(1.,0.)+S(0.,-1.)+S(0.,1.))*2.+S(-1.,-1.)+S(1.,-1.)+S(-1.,1.)+S(1.,1.); o=vec4(c/16.,1.); return; }
  if(mode==3){ float l=log2(max(dot(textureLod(s,uv,0.).rgb,vec3(.21,.72,.07)),1e-4)); vec2 d=uv-.5; o=vec4(clamp(l,-8.,5.),0.,0.,1.); return; }
  vec3 a=S(-1.,-1.)+S(1.,-1.)+S(-1.,1.)+S(1.,1.), b=S(-2.,-2.)+S(2.,-2.)+S(-2.,2.)+S(2.,2.), c=S(0.,-2.)+S(0.,2.)+S(-2.,0.)+S(2.,0.); vec3 r=S(0.,0.)*.125+a*.125+b*.03125+c*.0625; if(mode==0){ float k=max(r.r,max(r.g,r.b)); r*=1./(1.+k*.012); } o=vec4(r,1.); }
