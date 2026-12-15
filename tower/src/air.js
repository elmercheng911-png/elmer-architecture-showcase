import * as T from 'three';
import {crown} from './plan.js';
// Pollen and dust are world-space motes. Their visibility follows the
// sun's depth map and the handheld beam, including the covered gallery.
export function air(world,u){
 let seed=39133765;
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const a=new Float32Array(Math.ceil((crown+1)*1314)*3);
 for(let i=0;i<a.length;i+=3){
  a[i]=(rand()-.5)*61;a[i+1]=rand()*(crown+1)-.4;a[i+2]=(rand()-.5)*51;
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(a,3));
 const m=new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
 vertexShader:`
 uniform float clockTime;
 varying vec3 center;
 varying float key;
 void main(){
  key=fract(position.x*57.321+position.z*36.24);
  float t=clockTime*.29+position.y*1.2;
  center=position+vec3(.63*sin(t+2.*key),.25*cos(t*1.73+position.x),.54*cos(t+key));
  gl_Position=projectionMatrix*viewMatrix*vec4(center,1.);
  gl_PointSize=clamp((6.+key*key*21.)/max(.1,gl_Position.w),1.,9.);
 }`,fragmentShader:`
 varying vec3 center;
 varying float key;
 uniform float dusk,torch,clockTime;
 uniform vec3 eye,forward;
 uniform mat4 lightMatrix;
 uniform highp sampler2DShadow sunMap;
 void main(){
  vec3 ray=center-eye;
  float d=length(ray);if(d>16.)discard;
  float spot=1.-smoothstep(.06,.48,length(gl_PointCoord-.5));
  float light=texture(sunMap,(lightMatrix*vec4(center,1.)).xyz*.5+.5);
  vec3 col=vec3(.92,.66,.31)*light*(1.-dusk)+vec3(.66,.83,1.)*torch*1.7*smoothstep(.9,.988,dot(ray/d,forward));
  gl_FragColor=vec4(col,spot*smoothstep(.05,1.5,d)*(1.-smoothstep(4.,16.,d))*key*key*.52);
 }`});
 const o=new T.Points(g,m);
 world.add(o);return o
}
