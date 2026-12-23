in vec2 uv; out float o; layout(binding=10) uniform sampler2D l; layout(binding=11) uniform sampler2D pr; uniform float dtE, resetE, bias;
void main(){ float a=textureLod(l,vec2(.5),20.).r; float t=clamp(.155*bias/exp2(a),.035,9.); float p=texelFetch(pr,ivec2(0),0).r; o=resetE>.5||isnan(p)||p<=0.?t:p*pow(t/p,1.-exp(-dtE*(t<p?3.2:1.3))); }
