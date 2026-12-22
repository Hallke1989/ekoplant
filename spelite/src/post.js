// Pēcapstrāde: spīdums, saules stari, ātruma izplūdums, krāsu korekcija.
import * as T from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
export function buildPost(renderer, scene, camera, { samples, rays }) {
  const c = new EffectComposer(renderer, new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples }));
  c.addPass(new RenderPass(scene, camera)); const bloom = new UnrealBloomPass(new T.Vector2(4, 4), 0.32, 0.55, 1.15); c.addPass(bloom);
  const f = new ShaderPass(new T.ShaderMaterial({
    defines: { RAYS: rays ? 14 : 0 }, uniforms: { tDiffuse: { value: null }, sun: { value: new T.Vector3() }, blur: { value: 0 }, t: { value: 0 } },
    vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 u; uniform sampler2D tDiffuse; uniform vec3 sun; uniform float blur,t; float h(vec2 p){ return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5); }
      void main(){ vec2 d=u-.5; float r=dot(d,d); vec3 c = texture2D(tDiffuse,u).rgb; float j=h(gl_FragCoord.xy+t);
      if(blur>.01){ float m=smoothstep(.05,.5,r)*blur*.075; for(int i=1;i<7;i++) c += texture2D(tDiffuse,u-d*m*(float(i)+j-.5)/6.).rgb; c/=7.; }
      #if RAYS > 0
      if(sun.z>0.){ vec2 s=(sun.xy-u)/float(RAYS)*.85; vec2 p=u+s*j; float w=1.; vec3 a=vec3(0.); for(int i=0;i<RAYS;i++){ vec3 q=texture2D(tDiffuse,clamp(p,.002,.998)).rgb; a+=min(max(q-1.7,0.),vec3(3.))*w; w*=.93; p+=s; } c += a/float(RAYS)*vec3(1.,.72,.42)*.6*sun.z; }
      #endif
      float l=dot(c,vec3(.21,.72,.07)); c=mix(vec3(l),c,1.10); c*=1.-r*.62; c+= (j-.5)*.006;
      gl_FragColor=vec4(max(c,0.),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` })); f.material.toneMapped = true; c.addPass(f);
  return { c, u: f.uniforms || f.material.uniforms, dispose() { c.renderTarget1.dispose(); c.renderTarget2.dispose(); bloom.dispose(); f.material.dispose(); } };
}
