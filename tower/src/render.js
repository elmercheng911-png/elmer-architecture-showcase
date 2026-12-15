import {atmosphere,sunDirection} from './time.js';
import {ignition} from './assemble.js';
import {air} from './air.js';
import {loadShadow} from './shadow.js';
import * as T from 'three';
import {lights,finishes} from './kit.js';
import {floors,skin,well,secondWell,stair,crown,roofGlass,slab} from './plan.js';
import * as S from './shaders.js';
const rf=floors.at(-1);
const storey=y=>Math.max(0,floors.findLastIndex(f=>f<=y+.0001));
const V=()=>new T.Vector3(),M=()=>new T.Matrix4();
const U=value=>({value});
const depth=(w,h)=>new T.DepthTexture(w,h,T.UnsignedIntType);
function target(w,h,hasDepth=false,mipmap=false){
 return new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,depthBuffer:hasDepth,generateMipmaps:mipmap,minFilter:mipmap?T.LinearMipMapLinearFilter:T.LinearFilter})
}
const maps={};
let pending;
export function preload(){
 // Overlap the big compressed fields, shadow data and image decode with layout.
 if(!pending)pending=Promise.all([loadShadow(),volumes(),new T.TextureLoader().loadAsync('./assets/contact.webp'),resources()]);
 return pending;
}
async function resources(){
 const loader=new T.TextureLoader();
 const textures=['sky','noise'];
 for(const [tex] of Object.values(finishes))textures.push(tex,tex+'-n');
 const names=[...new Set(textures)];
 await Promise.all(names.map(async n=>{
  const t=maps[n]=await loader.loadAsync('./assets/maps/'+n+'.webp');
  t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=n.endsWith('-n')?2:4;
  if(!n.endsWith('-n')&&!['waves','noise'].includes(n))t.colorSpace=T.SRGBColorSpace;
 }));
}
async function volumes(){
 const data=await fetch('./assets/volume.bin.gz').then(r=>r.arrayBuffer());
 const stream=new Blob([data]).stream();
 const raw=new Uint8Array(data)[0]===31?await new Response(stream.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():data;
 const nx=96,nz=96,ny=144,side=nx*nz*ny;
 if(raw.byteLength!==3*side*2*3)throw Error('Invalid irradiance field');
 for(let i=0;i<3;i++){
  // Pack the two hemispheres side by side. A stack of 288 vertical
  // slices would exceed WebGL 2's minimum 3D texture limit of 256.
  const a=new Uint8Array(raw,side*6*i,side*6),rgba=new Uint8Array(side*8);
  for(let h=0;h<2;h++)for(let row=0;row<ny*nz;row++){
   let k=(h*side+row*nx)*3,t=(row*2+h)*nx*4;
   for(let j=0;j<nx;j++){
    rgba[t++]=a[k++];rgba[t++]=a[k++];rgba[t++]=a[k++];rgba[t++]=255;
   }
  }
  const t=maps['volume'+i]=new T.Data3DTexture(rgba,2*nx,nz,ny);
  t.format=T.RGBAFormat;t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true;
 }
}
function makeGrid(){
 // Three height cells per storey distinguish floor washes, table lamps
 // and ceiling fixtures. Insert each lamp only into cells within reach.
 const rows=96*floors.length*3;
 const data=new Float32Array(lights.length*8),grid=new Float32Array(rows*96*8).fill(-1);
 const weight=new Float32Array(grid.length);
 lights.forEach(([x,y,z,r,g,b,p,d],i)=>{
  data.set([x,y,z,d*d],4*i);data.set([r*p*2.65,g*p*2.7,b*p*2.86,ignition(x,y,z)],4*(lights.length+i));
  if(!p)return;
  const own=storey(y);
  const lo=t=>Math.max(0,Math.floor(2*(t-d-.4)+48));
  const hi=t=>Math.min(95,Math.floor(2*(t+d+.4)+48));
  for(let f=0;f<floors.length;f++){
   const floor=floors[f],height=(floors[f+1]??(rf+3))-floor;
   if(y+d<floor||y-d>floor+height)continue;
   for(let q=0;q<3;q++){
    const dy=floor+(q+.5)*height/3-y,layer=3*f+q;
    for(let j=lo(z);j<=hi(z);j++)for(let k=lo(x);k<=hi(x);k++){
     const d2=((k-47.5)*.5-x)**2+((j-47.5)*.5-z)**2+dy*dy;
     if(d2>(d+.8)**2)continue;
     const intensity=p/(d2+.43)*Math.max(0,1-d2/(d+.8)**2)**2*(f===own?1:.16);
     const start=((96*layer+j)*96+k)*8;
     let at=start+7;
     if(weight[at]>=intensity)continue;
     while(at>start&&weight[at-1]<intensity){
      weight[at]=weight[at-1];grid[at]=grid[at-1];at--;
     }
     weight[at]=intensity;grid[at]=i;
    }
   }
  }
 });
 const a=new T.DataTexture(data,lights.length,2,T.RGBAFormat,T.FloatType);
 const b=new T.DataTexture(grid,192,rows,T.RGBAFormat,T.FloatType);
 a.needsUpdate=b.needsUpdate=true;return {lightGrid:U(b),lightData:U(a)}
}
export async function create(bins,progress){
 const canvas=document.querySelector('#view'),r=new T.WebGLRenderer({canvas,powerPreference:'high-performance',antialias:false,alpha:false});
 const gl=r.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
 console.log(ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER));
 const [atlas,,contact]=await preload();
 progress(.73);await new Promise(requestAnimationFrame);
 maps.contact=contact;
 const camera=new T.PerspectiveCamera(66,16/9,.055,230),world=new T.Scene(),mirrorCam=camera.clone();
 const output=target(4,4,true),mirror=target(4,4,true,true),wall=target(4,4,true,true),sideWall=target(4,4,true,true),ceiling=target(4,4,true,true);
 let accum=target(4,4,false,true),history=target(4,4,false,true);
 output.depthTexture=depth(4,4);
 const sun=new T.OrthographicCamera(-53,53,31,-31,.1,220);
 const solar=new T.Vector3(-.82,.205,.54).normalize();
 // Aim the depth map at the middle of the tower, preserving the low
 // plaza in the frame even when the afternoon sun is at maximum elevation.
 const sunCentre=new T.Vector3(0,crown*.44,0);
 function orientSun(){
  sun.position.copy(solar).multiplyScalar(107).add(sunCentre);
  sun.lookAt(sunCentre);sun.updateMatrixWorld(true);
 }
 orientSun();
 const shadow=new T.WebGLRenderTarget(6144,4096,{depthTexture:depth(6144,4096)});
 shadow.depthTexture.minFilter=shadow.depthTexture.magFilter=T.LinearFilter;shadow.depthTexture.compareFunction=T.LessEqualCompare;
 const torchCam=new T.PerspectiveCamera(70,1,.05,29);
 const torchMap=new T.WebGLRenderTarget(1024,1024,{depthTexture:depth(1024,1024)});
 torchMap.depthTexture.minFilter=torchMap.depthTexture.magFilter=T.LinearFilter;
 torchMap.depthTexture.compareFunction=T.LessEqualCompare;
 const u={
  torchMap:U(torchMap.depthTexture),torchMatrix:U(M()),env:U(null),
  probeCentre:U(V()),boxMin:U(V()),boxMax:U(V()),probeGain:U(V().setScalar(1)),
  ...makeGrid(),shadowAtlas:U(atlas),clockTime:U(0),solar:U(solar),dusk:U(0),eye:U(camera.position),forward:U(V()),
  lightMatrix:U(M().multiplyMatrices(sun.projectionMatrix,sun.matrixWorldInverse)),sunMap:U(shadow.depthTexture),
  ceilingMap:U(null),ceilingMatrix:U(M()),ceilingY:U(-100),clipAbove:U(500),contactMap:U(maps.contact),noiseMap:U(maps.noise),skyMap:U(maps.sky),planeY:U(0),clipSide:U(new T.Vector2()),wallPlane:U(new T.Vector2()),sideMap:U(null),sideMatrix:U(M()),wallActive:U(0),sideActive:U(0),wallMatrix:U(M()),wallMap:U(null),
  fieldA:U(maps.volume0),fieldB:U(maps.volume1),probeBlend:U(0),
  morning:U(0),blue:U(0),lamps:U(0),day:U(0),beam:U(1),
  torch:U(0),gi:U(1),reflectOn:U(1),clipY:U(-100),mirrorMap:U(null),mirrorMatrix:U(M()),
  viewProj:U(M()),inverseVP:U(M()),prevVP:U(M()),pixel:U(new T.Vector2()),phase:U(0),moving:U(0),history:U(0),shafts:U(1),
  solarUV:U(new T.Vector2()),lens:U(1),brightness:U(1),sharpness:U(.3),aspect:U(16/9),hdrScale:U(1),highQuality:U(1),
  rawImage:U(output.texture),depth:U(output.depthTexture),previous:U(null),hdr:U(null)
 };
 const packs=[],regular=new T.MeshBasicMaterial({colorWrite:false,side:T.DoubleSide});

 function lightClock(f){
  const s=atmosphere(f);
  u.dusk.value=s.dark;
  for(const name of ['morning','blue','lamps','day','beam'])u[name].value=s[name];
  u.fieldA.value=maps['volume'+s.from];u.fieldB.value=maps['volume'+s.to];
  u.probeBlend.value=s.blend;
  sunDirection(solar,s);
  return s;
 }
 for(const b of bins){
  const leaf=b.map?.name==='foliage',cutout=b.map?.name==='cutout';
  const film=b.tex==='film',glass=b.tex==='glass',transparent=film||glass;
  const m=new T.ShaderMaterial({vertexShader:S.vert,fragmentShader:S.frag,
   side:transparent||leaf?T.DoubleSide:b.side,transparent,depthWrite:!transparent,forceSinglePass:true,
   defines:film?{FILM:1}:glass?{GLAZING:1}:{},
   uniforms:{...u,cut:U(leaf?.31:cutout?.42:0),
   metal:U(+(b.tex==='steel')),concrete:U(+(b.tex==='concrete')),graphics:U(+(b.tex==='user')),
   albedo:U(b.map||maps[b.tex]||maps.lime),hasMap:U(b.tex==='solid'?0:1),
   nr:U(maps[b.tex+'-n']||maps['lime-n']),street:U(b.tex==='plaza'?1:b.tex==='tile'?2:0)}});
  const obj=new T.Mesh(b.geo,leaf||cutout?new T.MeshBasicMaterial({map:b.map,alphaTest:.41,side:T.DoubleSide,colorWrite:false}):regular);
  world.add(obj);packs.push({obj,m,film,glass,name:b.name,depth:obj.material,small:b.name.endsWith('/s')});
 }
 progress(.87);await new Promise(requestAnimationFrame); r.setRenderTarget(torchMap);r.clear();
 function bakeDepth(cam,rt,thin=false){
  for(const p of packs){p.obj.material=p.depth;p.obj.visible=!p.glass&&p.film===thin}
  r.setRenderTarget(rt);r.render(world,cam);
  for(const p of packs){p.obj.material=p.m;p.obj.visible=true}
 }
 bakeDepth(sun,shadow);
 const sky=new T.Mesh(new T.SphereGeometry(153,36,20),new T.ShaderMaterial({uniforms:u,side:T.BackSide,depthWrite:false,
  vertexShader:'varying vec3 dir; void main(){dir=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);gl_Position.z=gl_Position.w;}',
  fragmentShader:S.common+'varying vec3 dir;void main(){gl_FragColor=vec4(sky(normalize(dir)),1.);}'}));
 sky.frustumCulled=false;sky.renderOrder=99;world.add(sky);
 const probes=[],generator=new T.PMREMGenerator(r);
 // Re-use the same radiance shader for the probe captures, with reflection
 // sampling off to avoid feeding the generated specular back into itself.
 u.reflectOn.value=0;
 const locations=[
  [-6,1.55,9,.245],[-6,1.55,9,.64],[0,1.55,2,.185],
  [-1.93,floors[4]+1.49,1.68,.135],[-1.08,floors[9]+1.48,2.28,.155],
  [-4.42,floors[5]+1.43,3.92,.236],[2.63,rf+1.35,2.31,.238],
  [stair.center,floors[2]+1.49,stair.start+.39,.31]
 ];
 for(const [x,y,z,d] of locations){
  const state=lightClock(d);
  if(state.beam>0){
   orientSun();sky.visible=false;bakeDepth(sun,shadow);sky.visible=true;
   u.lightMatrix.value.multiplyMatrices(sun.projectionMatrix,sun.matrixWorldInverse);
  }
  probes.push(generator.fromScene(world,0,.1,230,{size:128,position:new T.Vector3(x,y,z)}));
 }
 generator.dispose();
 const dust=air(world,u);
 let sunStep=-1;
 function refreshDepth(cam,rt){
  sky.visible=dust.visible=false;
  bakeDepth(cam,rt);
  sky.visible=dust.visible=true;
 }
 function reflectPlane(cam,target,level,view,upper=false){
  mirrorCam.copy(cam);mirrorCam.position.y=level*2-cam.position.y;
  const v=V().copy(u.forward.value);v.y*=-1;
  mirrorCam.up.set(0,-1,0).applyQuaternion(new T.Quaternion().setFromAxisAngle(v,-cam.rotation.z));
  mirrorCam.lookAt(v.add(mirrorCam.position));mirrorCam.updateMatrixWorld();
  const matrix=upper?view.ceilingMatrix:view.mirrorMatrix;
  const texture=upper?view.ceilingMap:view.mirrorMap;
  matrix.value.multiplyMatrices(mirrorCam.projectionMatrix,mirrorCam.matrixWorldInverse);
  if(upper){
   u.clipAbove.value=level-.012;
   for(const p of packs)if(p.glass)p.obj.visible=false;
  }else u.clipY.value=level+.024;
  dust.visible=false;texture.value=null;
  r.setRenderTarget(target);r.render(world,mirrorCam);
  if(upper){
   for(const p of packs)if(p.glass)p.obj.visible=true;
   u.clipAbove.value=500;u.ceilingY.value=level;
  }
  dust.visible=true;u.clipY.value=-100;texture.value=target.texture;
 }

 // Use the exact mirror camera for the entrance facade as well. Omit
 // panes from the offscreen pass so they never sample their own texture.
 function reflectFacade(cam,side){
  const dim=side?'x':'z',uAxis=side?'x':'y';
  const matrix=side?u.sideMatrix:u.wallMatrix,texture=side?u.sideMap:u.wallMap;
  const target=side?sideWall:wall,d=u.wallPlane.value[uAxis];
  mirrorCam.copy(cam);mirrorCam.position[dim]=d*2-cam.position[dim];
  const v=V().copy(u.forward.value);v[dim]*=-1;
  mirrorCam.up.set(0,1,0).applyQuaternion(cam.quaternion);mirrorCam.up[dim]*=-1;
  mirrorCam.lookAt(v.add(mirrorCam.position));mirrorCam.updateMatrixWorld();
  matrix.value.multiplyMatrices(mirrorCam.projectionMatrix,mirrorCam.matrixWorldInverse);
  u.clipSide.value[uAxis]=cam.position[dim]>d?1:-1;
  texture.value=null;dust.visible=false;
  for(const p of packs)if(p.glass)p.obj.visible=false;
  r.setRenderTarget(target);r.render(world,mirrorCam);
  for(const p of packs)if(p.glass)p.obj.visible=true;
  dust.visible=true;u.clipSide.value[uAxis]=0;
  texture.value=target.texture;
  (side?u.sideActive:u.wallActive).value=1;
 }
 const ortho=new T.OrthographicCamera(-1,1,1,-1,0,1);
 function pass(source){
  const o=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:u,vertexShader:S.screenVert,fragmentShader:source,depthWrite:false,depthTest:false}));
  o.frustumCulled=false;return o
 }
 const temporal=pass(S.temporal),film=pass(S.display);
 const vp=M(),sunUV=V();
 let frame=0,historyLen=0,previousSize='';
 function resize(q){
  const ratio=[.52,.66,.82,1,1.32][q],w=Math.round(innerWidth*ratio),h=Math.round(innerHeight*ratio);
  const key=[innerWidth,innerHeight,q].join('/');
  if(previousSize===key)return;
  previousSize=key;
  r.setSize(innerWidth,innerHeight,false);
  for(const a of [output,accum,history])a.setSize(w,h);
  const reflRes=q<2?.42:q===4?.84:.65;mirror.setSize(Math.ceil(w*reflRes),Math.ceil(h*reflRes));

  wall.setSize(Math.ceil(w*(q===4?.625:.43)),Math.ceil(h*(q===4?.625:.43)));
  sideWall.setSize(wall.width,wall.height);ceiling.setSize(wall.width,wall.height);
  u.pixel.value.set(1/w,1/h);u.aspect.value=camera.aspect=innerWidth/innerHeight;
  historyLen=0
 }
 const samples=[[.5,1/3],[.25,2/3],[.75,1/9],[.125,4/9],[.625,7/9],[.375,2/9],[.875,5/9],[.0625,8/9],[.5625,1/27],[.3125,10/27],[.8125,19/27],[.1875,4/27],[.6875,13/27],[.4375,22/27],[.938,7/27],[.03125,16/27]];
 function render(cfg,t,moving=false,reset=false){
  resize(cfg.quality);
  if(reset)historyLen=0;
  const {dusk,quality:q}=cfg;
  // Exterior lens rise. Tilt the sensor back towards vertical while
  // preserving the requested central sight line via an off-axis frustum.
  const pitch=camera.rotation.x,heading=camera.quaternion.clone();
  const rise=cfg.lens?T.MathUtils.smoothstep(Math.hypot(camera.position.x,camera.position.z),14,26)
    *(1-T.MathUtils.smoothstep(Math.abs(pitch),.50,.98)):0;
  const lift=pitch*.87*rise;
  camera.rotation.x=pitch-lift;
  camera.fov=(cfg.fov||66)+Math.abs(lift)*15.4;
  camera.updateProjectionMatrix();
  camera.projectionMatrix.elements[9]=Math.tan(lift)*camera.projectionMatrix.elements[5];
  camera.updateMatrixWorld(true);
  camera.getWorldDirection(u.forward.value);
  u.clockTime.value=t;
  const skyState=lightClock(dusk);
  u.lens.value=+cfg.lens;u.torch.value=+cfg.flash;u.gi.value=+cfg.bounced;u.reflectOn.value=+cfg.reflections;
  u.brightness.value=1.74*Math.pow(2,cfg.exposure)*(1+.175*skyState.dark-.23*skyState.day);
  u.sharpness.value=cfg.sharp;u.shafts.value=+cfg.shafts;u.highQuality.value=+(q>0);
  u.phase.value=frame*.618034%1;u.moving.value=+moving;u.history.value=historyLen/(1+historyLen);
  u.hdrScale.value=cfg.edr?3.5:1;
  const pos=camera.position;
  const level=storey(pos.y),deck=floors[level];
  const inside=Math.abs(pos.x)<skin+.02&&Math.abs(pos.z)<skin+.02;
  const inCore=level<10&&[well,secondWell].some(([l,r,b,f])=>pos.x>l&&pos.x<r&&pos.z>b&&pos.z<f+.46);
  const zone=level===10?6:!inside?(level>0?5:skyState.dark>.6?1:0):inCore?7:level===9?4:level>0?3:2;
  u.env.value=probes[zone].texture;
  // Project an indoor specular ray to the room boundary before looking
  // into the local radiance cube. Remap the office capture to each deck.
  const [px,py,pz]=locations[zone];
  u.probeCentre.value.set(px,zone===3?py-floors[4]+deck:py,pz);
  if(zone>=2&&zone<=4){
   u.boxMin.value.set(-skin,deck,-skin);
   u.boxMax.value.set(skin,floors[level+1]-slab,skin);
  }else{u.boxMin.value.setScalar(1);u.boxMax.value.setScalar(-1)}
  const fade=zone===1||zone===7?0:skyState.dark*skyState.dark;
  u.probeGain.value.set(1-.41*fade,1-.54*fade,1-.62*fade);
  const step=skyState.beam>0?Math.round(skyState.altitude*475)+2000*Math.round(skyState.azimuth*305):-2;
  if(step!==sunStep){
   sunStep=step;
   orientSun();
   u.lightMatrix.value.multiplyMatrices(sun.projectionMatrix,sun.matrixWorldInverse);
   refreshDepth(sun,shadow);
  }
  sunUV.copy(solar).multiplyScalar(60).add(pos).project(camera);
  u.solarUV.value.set(sunUV.z<1?sunUV.x*.5+.5:-5,.5+sunUV.y*.5);
  for(const p of packs){
   const sphere=p.obj.geometry.boundingSphere;
   p.obj.visible=(!p.small||pos.distanceTo(sphere.center)<(q<2?19:36)+sphere.radius)
  }
  if(cfg.flash){
   torchCam.position.copy(pos).add(new T.Vector3(.088,-.094,.015).applyQuaternion(camera.quaternion));
   torchCam.quaternion.copy(heading);torchCam.updateMatrixWorld();
   u.torchMatrix.value.multiplyMatrices(torchCam.projectionMatrix,torchCam.matrixWorldInverse);
   refreshDepth(torchCam,torchMap)
  }
  u.planeY.value=deck;
  u.ceilingY.value=-100;u.wallActive.value=u.sideActive.value=0;
  // Trace the reflected views on this frame's subpixel grid as well.
  const sample=samples[frame%16];
  camera.projectionMatrix.elements[8]+=(sample[0]-.5)*u.pixel.value.x*2;
  camera.projectionMatrix.elements[9]+=(sample[1]-.5)*u.pixel.value.y*2;
  if(cfg.reflections){
   reflectPlane(camera,mirror,u.planeY.value,u);
   if(q>=2&&level>=9&&u.forward.value.y>-.55){
    const glazingY=level===10?roofGlass:rf-.008;
    reflectPlane(camera,ceiling,glazingY,u,true);
   }
   if(q>=2&&level<10){
    const v=u.forward.value;
    const plane=(p,d)=>Math.abs(p)>skin?Math.sign(p)*skin:d<0?-skin:skin;
    u.wallPlane.value.set(plane(pos.x,v.x),plane(pos.z,v.z));
    if((u.wallPlane.value.y-pos.z)*v.z>-.32)reflectFacade(camera,false);
    if((u.wallPlane.value.x-pos.x)*v.x>-.32&&(q>=3||Math.abs(v.x)>.55))reflectFacade(camera,true);
   }
  }
  u.forward.value.set(0,0,-1).applyQuaternion(heading);
  vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  u.inverseVP.value.copy(vp).invert();u.viewProj.value.copy(vp);
  r.setRenderTarget(output);r.render(world,camera);
  u.previous.value=history.texture;
  r.setRenderTarget(accum);r.render(temporal,ortho);
  u.hdr.value=accum.texture;
  r.setRenderTarget(null);r.render(film,ortho);
  u.prevVP.value.copy(vp);camera.quaternion.copy(heading);
  [accum,history]=[history,accum];historyLen=Math.min(moving?3:13,historyLen+1);frame++;
 }
 progress(.96);await new Promise(requestAnimationFrame);
 return {r,camera,render,canvas,u,world}
}
