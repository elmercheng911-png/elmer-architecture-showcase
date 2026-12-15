// Rain garden, plaza lamps and layered city edge. Positions are local metres.
// Use independent random streams so furnishing changes preserve exterior AO.
import * as T from 'three';
import {box,cyl,mesh,group,mat,light,block} from './kit.js';

const {sin,cos,PI,max,min}=Math, tau=2*PI, V=T.Vector3;
let seed=72953;
function rnd(){return (seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296}
const jitter=n=>n*(rnd()*2-1);
const pick=list=>list[Math.floor(rnd()*list.length)];
const polar=(r,a,h)=>new V(r*sin(a),h,r*cos(a));
const tone=(hex,k=1)=>new T.Color(hex).multiplyScalar(k);
const emit=(h,v)=>mat(h,0xffffff,{emissive:h,emissiveIntensity:v});
const jet=mat(0x2a2c31,0xffffff,{roughness:.38});
const alloy=mat(0x8b8e8c,0xffffff,{roughness:.23});
const gold=mat(0xad8556,0xffffff,{roughness:.22});
const baseStone=mat('plaster',0x87888a,{roughness:.67});
const sandStone=mat('plaster',0xc7c5ba,{roughness:.56});
const lampCore=emit(0xffdfaa,14), lampStrip=emit(0xffd393,4.25);
const blade=mat(0xffffff,0xffffff,{side:T.DoubleSide,roughness:.72});

// Supply one geometry per tree, clump or flower bed to the standard batcher.
class Patch {
 p=[]; c=[]; t=[]; ix=[];
 vertex(v,color,u=0,w=0){
  this.p.push(v.x,v.y,v.z);this.c.push(color.r,color.g,color.b);this.t.push(u,w);
  return this.p.length/3-1
 }
 quad(a,b,c,d){this.ix.push(a,b,c,c,d,a)}
 draw(material){
  if(!this.ix.length)return;
  const g=new T.BufferGeometry();
  for(const [key,v,n] of [['position',this.p,3],['uv',this.t,2],['color',this.c,3]])
   g.setAttribute(key,new T.Float32BufferAttribute(v,n));
  g.setIndex(this.ix);g.computeVertexNormals();
  mesh(material,g)
 }
}

// Three kinds of small-leaved branch, one sparse shoot and two large-leaved
// sprays for the pots. Leave a gutter on every side for the mip chain.
let spray;
function canopyMap(){
 if(spray)return spray;
 const save=seed;seed=5793733;
 const canvas=document.createElement('canvas');canvas.width=1536;canvas.height=1024;
 const ctx=canvas.getContext('2d');
 ctx.lineCap='round';
 for(let k=0;k<6;k++){
  ctx.save();ctx.translate((k%3)*512,Math.floor(k/3)*512);
  ctx.beginPath();ctx.rect(9,9,494,494);ctx.clip();
  const sprouts=[];
  function grow(x,y,a,len,w,n){
   const l=len/n;
   for(let i=0;i<n;i++){
    a+=jitter(.18)-.00064*(x-256);
    let X=x+l*sin(a),Y=y-l*cos(a);
    if(X<45||X>467||Y<42)break;
    ctx.lineWidth=.9+w*(1-i/n);ctx.strokeStyle='#57472a';
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.stroke();
    x=X;y=Y;
    if(w>4)grow(x,y,a+(i%2?-1:1)*(.93+jitter(.31)),(140+rnd()*68)*(1-.51*i/n),2.7,7);
    else {
     if(w>0&&i%2===1)grow(x,y,a+jitter(1.36),37+rnd()*62,0,4);
     if(rnd()<(k===3?.36:.106))continue;
     const tilt=a+(i%2?-1:1)*(.78+jitter(.56));
     const L=[32,38,33,29,52,62][k]*(1+jitter(.37));
     sprouts.push([x,y,tilt,L,L*[.27,.19,.34,.25,.273,.19][k]*(1+jitter(.39))]);
    }
   }
  }
  grow(252,483,jitter(.03),374,6,11);
  for(let i=0;i<(k===3?1:3);i++)grow(254,471,(i%2?-1:1)*(.46+jitter(.38)),237,3.8,9);
  for(const [x,y,a,L,w] of sprouts){
   const hue=72+jitter(14),lum=35+rnd()*31+10*(1-y/512);
   ctx.save();ctx.translate(x,y);ctx.rotate(a);
   let center=jitter(.4)*w;
   for(const dir of [1,-1]){
    const grad=ctx.createLinearGradient(0,0,w*dir,-L*.2);
    grad.addColorStop(0,'hsl('+hue+' 35% '+(lum+3*dir)+'%)');
    grad.addColorStop(1,'hsl('+(hue+4)+' 45% '+(lum+8*dir)+'%)');
    ctx.fillStyle=grad;
    ctx.beginPath();ctx.moveTo(0,0);
    ctx.bezierCurveTo(w*dir,-.11*L,w*1.25*dir+center,-.58*L,center,-L);
    ctx.quadraticCurveTo(center*.8,-.54*L,0,0);ctx.fill();
   }
   ctx.lineWidth=.95;ctx.strokeStyle='#e9fda854';
   ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(center*.8,-L*.54,center,-L);ctx.stroke();
   ctx.restore()
  }
  ctx.restore();
 }
 const map=new T.CanvasTexture(canvas);map.name='foliage';map.colorSpace=T.SRGBColorSpace;
 map.anisotropy=2;
 spray=mat(map,0xffffff,{side:T.DoubleSide,alphaTest:.29,roughness:.87});
 seed=save;return spray
}

// A continuous tapered trunk and forked woody branches. Consecutive rings
// share the same tangent basis, even where the stem changes direction.
function branch(b,points,start,end,sides,tint=0x99896e){
 const span=points.length-1;
 let U=new V(1,0,0),s=0;
 for(let i=0;i<=span;i++){
  const p=points[i],axis=points[min(span,i+1)].clone().sub(points[max(0,i-1)]).normalize();
  if(i)s+=p.distanceTo(points[i-1]);
  if(Math.abs(U.dot(axis))>.98)U.set(0,0,1);
  const W=U.clone().cross(axis).normalize();
  U=axis.clone().cross(W);
  const r=(start+(end-start)*i/span)*(i===0?1.3:1);
  for(let j=0;j<=sides;j++){
   const a=tau*j/sides,wrinkle=1+.082*cos(a*5)+.031*sin(a*3+i);
   const v=p.clone().addScaledVector(U,cos(a)*r*wrinkle).addScaledVector(W,sin(a)*r*wrinkle);
   const col=tone(tint,(.86+jitter(.067))*(i===0?.65:1));
   const n=b.vertex(v,col,s,tau*start*j/sides);
   if(i&&j)b.quad(n-sides-2,n-1,n,n-sides-1);
  }
 }
}

function frond(b,p,a,e,size,col,sheet,detail){
 const axis=polar(cos(e),a,sin(e)),side=polar(1,a+PI/2,0);
 side.applyAxisAngle(axis,jitter(1.12));
 const bend=side.clone().cross(axis).normalize();
 const gain=.71+rnd()*.45;
 let base;
 for(let i=0;i<=(detail?2:1);i++){
  const t=detail?i/2:i,pt=p.clone().addScaledVector(axis,size*(t-.083));
  pt.addScaledVector(bend,.37*size*t*(1-t));
  const clr=col.clone().multiplyScalar(gain*(.58+.42*t));
  for(let j=0;j<2;j++){
   const u=(sheet%3+.012+j*.976)/3,v=.006+(1-Math.floor(sheet/3))*.5+t*.488;
   const id=b.vertex(pt.clone().addScaledVector(side,(j-.5)*size*1.03),clr,u,v);
   if(i&&j)b.quad(base,base+1,id,id-1);
   if(!i&&!j)base=id
  }
  if(i)base+=2;
 }
}

// Vary the height of the first fork, crown profile and lean independently.
// Low laterals carry smaller shoots clustered at their outer knuckles. Their
// inner leaves are shaded by the crown while exposed tips pick up more sky.
function tree(h,far=false,inside=false){
 const wood=new Patch(),leaves=new Patch();
 const trunk=[],phase=rnd()*tau,thin=inside?.014:.016+jitter(.003);
 const habit=inside?1:pick([0,1,1,2,2,3]); // upright, rounded, spreading, weeping
 const width=[.65,.91,1.14,.93][habit]+jitter(.124);
 const color=pick(inside?[0x86ab62,0x9ab65a,0x7bb16d,0xc6c86f]:
  [0x91a674,0x97ad80,0x80a186,0xb2bc83,0xb9af78,0x7e997c,0xccae68,0xb4a476]);
 const forks=far?5:inside?5:10;
 const leader=inside?.198:(far?.185:.231)+jitter(.067),lean=polar(h*(.081+jitter(.066)),phase,0);
 const crown=[.87,.818,.769,.82][habit];
 for(let i=0;i<=forks+1;i++){
  const t=i/(forks+1);
  const p=polar(i?h*(.023+.034*t):0,phase+t*4.7,h*(i?leader+(crown-leader)*t:-.008));
  trunk.push(p.addScaledVector(lean,t*t));
 }
 trunk.splice(1,0,trunk[1].clone().multiplyScalar(.194));
 branch(wood,trunk,h*thin,h*.0024,far?5:inside?7:11);
 const lobes=2+Math.floor(rnd()*3);
 for(let i=0;i<forks+1;i++){
  const upper=i/forks,angle=phase+i*2.4+jitter(.39);
  const side=cos(lobes*(angle-phase)+.87);
  const Y=h*(leader+.232+(crown-leader-.232)*upper+jitter(inside?.038:.073)+.035*side);
  const start=trunk[i+2],r=h*width*(.071+.152*(1-upper*upper)+jitter(.037)+.041*side);
  const arm=polar(r,angle,Y).addScaledVector(lean,.42+.58*upper);
  const points=[start,
   start.clone().lerp(arm,.28).add(polar(h*.029,angle+jitter(1.2),-h*.011)),
   start.clone().lerp(arm,.57).add(polar(h*.037,angle+jitter(.9),h*.018)),
   arm.clone().lerp(start,.15).add(polar(h*.025,angle+jitter(.65),-h*.012)),arm];
  branch(wood,points,h*(.0081-.0056*upper),.0023*h,far?4:6);
  const n=far?3:inside?3:5;
  for(let j=0;j<n;j++){
   const off=angle+2.47*j+jitter(.54);
   const height=(.055+jitter(inside?.043:.082))*h;
   const fork=points[!far&&j>1?2+j%2:4];
   const tip=fork.clone().add(polar(width*h*(.116+jitter(.046)),off,height));
   if(!far&&!inside)tip.y=Math.max(tip.y,2.48);
   if(!far)branch(wood,[fork,fork.clone().lerp(tip,.53).add(polar(.024*h,off+.9,.016*h)),tip],.0033*h,.001*h,4);
   else{
    // A tapered twig still joins the sprays when seen from the garden edge.
    const before=seed;
    branch(wood,[fork,tip],.0024*h,.0008*h,3);
    seed=before;
   }
   const outer=Math.min(1,Math.hypot(tip.x,tip.z)/(.31*h*width));
   const gain=.48+.37*outer+.45*upper+jitter(.137);
   const count=far?5:inside?4:7;
   for(let t=0;t<count;t++){
    const a=off+2.399*t+jitter(.7);
    let tilt=(habit===3?-.075:.37)+.2*upper+jitter(.89);
    if(!inside&&!far&&tip.y<3.25)tilt=Math.max(tilt,.18);
    const sz=h*(far?.224:inside?.179:.151)*(1+jitter(.32));
    const tint=tone(color,(1+jitter(.23))*gain);
    if(t===0&&!inside)tint.lerp(tone(0xddc788),.22);
    const sheet=inside?4+Math.floor(rnd()*2):t===1?3:Math.floor(rnd()*3);
    frond(leaves,tip,a,tilt,sz,tint,sheet,!far);
   }
  }
 }
 wood.draw(mat('wood',0xe0d9cd));leaves.draw(canopyMap());
}

// Folded lanceolate leaves. Three ribs per transverse section create a
// specular crease that stays visible in the low evening sun.
function tuft(b,p,rise,spread,count,segments=4){
 for(let i=0;i<count;i++){
  const a=2.4*i+jitter(.29),low=rnd(),h=rise*(1-.54*low+jitter(.14));
  const l=spread*(.28+.7*low+jitter(.11)),w=.094*rise*(.63+rnd());
  const base=tone(pick([0x6f923f,0x3b6030,0x689344,0x64882a,0x517d3b,0x86a932]));
  for(let j=0;j<=segments;j++){
   const t=j/segments,off=a+jitter(.022)+.2*t;
   const mid=p.clone().add(polar(l*t**1.12,off,h*(1.54*t-.57*t*t-low*.47*t**5)));
   const width=w*(.04+sin(PI*t)**.8);
   for(let k=-1;k<2;k++){
    const v=mid.clone().add(polar(k*width,off+PI/2,k===0?-.27*width:k*width*.17));
    const c=base.clone().multiplyScalar((.21+t*.79)*(k===1?.76:1));
    const id=b.vertex(v,c);
    if(j&&k>-1)b.quad(id-4,id-1,id,id-3)
   }
  }
 }
}

export function planter(x,y,z,scale=1,type='tree'){
 const previous=seed;
 group(x,y,z,0,g=>{
  const wp=g.getWorldPosition(new V());
  seed=Math.floor(481321+wp.x*17344+wp.z*244333+wp.y*432138)>>>0;
  g.scale.setScalar(scale);block(0,0,.71,.71);
  const pot=mat('ceramic',pick([0xc5c0af,0x786c5e,0xb2aba0,0xa29e95,0x5d5d5b]));
  const profile=[[0,0],[.25,0],[.25,.046],[.284,.062],[.292,.12],[.353,.442],[.361,.537],[.36,.576],[.354,.589],[.329,.589],[.326,.55],[.31,.479]];
  mesh(pot,new T.LatheGeometry(profile.map(a=>new T.Vector2(...a)),20));
  cyl(0x362b20,0,.517,0,.333,.308,.052,16);
  cyl(gold,0,.066,0,.289,.288,.015,20);
  const green=new Patch();
  if(type==='fern'){
   for(let i=0;i<4;i++)tuft(green,polar(i?.146:0,i*2.1,.54),i?.49:.672,i?.362:.433,10,4);
  }else{
   group(0,.54,0,rnd()*tau,()=>tree(1.97,false,true));
   for(let i=0;i<10;i++)tuft(green,polar(.196,i*.628,.54),.184,.161,7,3);
  }
  green.draw(blade)
 });
 seed=previous;
}

function leaf(b,x,z){
 const a=rnd()*tau,L=.027+.061*rnd()**1.58;
 const c=tone(pick([0x654124,0xa67721,0x75772a,0xa84719,0x45372a,0x553a1c,0xd3a63a]));
 const o=new V(x,.004+rnd()*.005,z);
 const center=b.vertex(o,c.clone().multiplyScalar(.64));
 for(let i=0;i<=10;i++){
  const k=i%10,f=k*PI/5;
  const v=polar(L*cos(f),a,L*(k===0?.19:k===5?.076:.092+.062*sin(k*2.6)));
  v.add(polar(.43*L*sin(f)*(1-.38*cos(f)),a+PI/2,0));v.add(o);
  const id=b.vertex(v,c.clone().multiplyScalar(.81+jitter(.163)));
  if(i)b.ix.push(center,id-1,id)
 }
}

// Recessed opal sleeve between a dark turned head and a brushed metal foot.
function bollard(x,z){
 group(x,0,z,0,()=>{
  block(0,0,.197,.197);
  cyl(jet,0,.013,0,.108,.117,.026,16);
  cyl(alloy,0,.032,0,.094,.101,.013,16);
  cyl(jet,0,.115,0,.08,.084,.161,16);
  cyl(gold,0,.186,0,.085,.086,.014,16);
  cyl(lampCore,0,.351,0,.072,.072,.314,16);
  cyl(lampStrip,0,.198,0,.073,.075,.012,16);
  cyl(gold,0,.502,0,.083,.081,.012,16);
  cyl(jet,0,.525,0,.083,.091,.043,16);
  cyl(alloy,0,.547,0,.067,.083,.006,16);
  for(let j=0;j<4;j++){
   const p=polar(.076,.7854+j*PI/2,0);
   box(jet,p.x,.351,p.z,.008,.314,.007,0,.7854,0);
   cyl(alloy,p.x*1.273,.03,p.z*1.273,.006,.006,.009,6)
  }
  light(0,.351,0,0xffb358,1.08,4.37);
 })
}

// Four varied leaf sprays per side and a lighter crown. The canopy is
// composed of smaller clumps, so the perimeter is not a single silhouette.
function shrub(b,x,y,z,h,r,far=false){
 const color=pick([0x87ae62,0x95b55e,0x678a41,0x869958,0x7caa57,0x9abc5a]);
 const phase=rnd()*tau;
 for(let i=0;i<(far?8:19);i++){
  const angle=phase+i*2.399;
  const t=i/(far?8:19),ecc=.83-.61*t;
  const p=polar(r*ecc,angle,h*(.12+.52*t+jitter(.063)));
  p.add(new V(x,y,z));
  const col=tone(color,(.45+.74*t)*(1+jitter(.12)));
  frond(b,p,angle+jitter(.47),.13+1.24*t+jitter(.31),(.71+jitter(.22))*h,col,pick([0,1,2,3]),!far);
 }
}

// Tree offsets also locate the recessed uplights. Keep these independent of leaf count.
function bed(x,z,angle,w,d,h,offset=0,spot=false){
 group(x,0,z,angle,()=>{
  block(0,0,w,d);
  box(baseStone,0,.054,0,w-.084,.108,d-.084);
  box(sandStone,0,.116,0,w,.053,d);
  box(0x2c241b,0,.148,0,w-.15,.03,d-.15);
  for(let s of [-1,1]){
   box(baseStone,s*(w-.074)/2,.161,0,.074,.072,d);
   box(baseStone,0,.161,s*(d-.074)/2,w-.148,.072,.074)
  }
  const bush=new Patch(),grass=new Patch(),detritus=new Patch();
  const rows=Math.max(2,Math.round(d/.55)),cols=Math.ceil(w/.54);
  for(let i=0;i<cols;i++){
   const xx=(i+.5)*w/cols-w*.5;
   for(let j=0;j<rows;j++){
    const zz=(j+.5)*d/rows-d*.5;
    const height=.37+.12*cos(.74*i)+.076*jitter(1)+.058*j;
    shrub(bush,xx+jitter(.054),.158,zz+jitter(.063),height,.31);
    if(j===0||j===rows-1){
     const p=new V(xx+jitter(.22),.165,Math.sign(zz)*(d*.5-.111));
     tuft(grass,p,.237+.121*rnd(),.291,9,3)
    }
   }
  }
  bush.draw(canopyMap());grass.draw(blade);
  if(h){
   group(offset,.148,0,rnd()*tau,()=>tree(h));
   if(spot){
    const dx=offset+.315;
    cyl(jet,dx,.317,.38,.086,.074,.187,12,-.48,0,.33);
    cyl(lampCore,dx-.028,.398,.342,.078,.078,.012,12,-.48,0,.33);
    light(dx-.054,.629,.241,0xffc16f,1.42,5.28)
   }
  }
  // A little windfall collects beside the curb.
  for(let i=0;i<51;i++){
   const X=jitter(w*.686),Z=jitter(d*.885);
   if(Math.abs(X)<w*.5&&Math.abs(Z)<d*.5)continue;
   leaf(detritus,X,Z)
  }
  detritus.draw(blade);
 })
}

function forecourt(){
 const side=PI/2;
 // The southwest and northeast diagonals remain open for views of the fins.
 for(const args of [
  [-7.74,7.52,0,2.72,1.15,0],[8.08,7.52,0,3.16,1.15,0],
  [-7.65,-7.62,0,2.43,1.15,0],[7.65,-7.62,0,2.43,1.15,0],
  [-13.64,-2.63,side,5.04,1.79,7.34,-0.04031993751525879,true],
  [-16.8,6.66,side,5.89,2.23,8.61,0.2815488398179412,true],
  [-19.41,16.67,side,6.16,2.11,9.35,-0.4897326581835747,true],
  [-20.24,25.93,side,5.18,1.92,7.22,-0.3386],
  [-23.39,-3.5,side,6.78,2.66,8.55,0.3260],
  [-22.77,-14.85,side,6.1,2.3,10.78,0.1074],
  [-11.46,-15.69,0,5.83,2.1,9.51,-0.8884308114506305,true],
  [-1.07,-14.83,0,5.19,1.84,6.14,0.6905458672061563,true],
  [9.63,-15.18,0,5.36,1.9,8.47,-0.3582652270257473,true],
  [16.38,-7.85,-side,5.67,2.08,6.86,0.5039],
  [14.57,1.22,-side,5.64,1.98,7.54,0.28130572912395,true],
  [12.92,9.65,-side,4.87,1.83,7.04,0.05546710763126612,true],
  [9.48,17.12,PI,5.44,1.89,9.45,0.6491747720003128,true],
  [-.34,21.71,PI,5.62,2.24,8.91,0.8534032667368651,true],
  [9.63,26.63,PI,5.24,1.96,7.84,-0.0994],
  [19.58,20.69,PI,6.14,2.49,10.44,0.6152],
  [22.62,10.81,-side,6.06,2.23,8.82,0.8702],
  [25.17,-.64,-side,6.37,2.28,11.24,0.4892],
  [22.6,-16.83,-side,5.24,2.28,7.93,0.1595],
  [19.34,-24.82,0,5.74,2.05,9.32,-0.1698],
  [6.63,-23.91,0,6.38,2.07,8.39,0.4916],
  [-5.16,-25.4,0,5.53,2.23,9.88,-0.2716],
  [-16.64,-23.93,0,5.47,2.29,8.86,0.5447]
 ])bed(...args);
 for(const [x,z] of [
  [-5.88,7.52],[5.88,7.52],[-9.59,7.52],[10.13,7.52],
  [-5.96,-7.62],[5.96,-7.62],[-9.39,-7.62],[9.39,-7.62],
  [-12.35,.46],[-12.35,-5.79],[-15.2,3.26],[-15.2,10.07],
  [-17.80,13.13],[-17.80,20.21],[-18.79,23.24],[-18.79,28.62],
  [11.58,6.64],[11.58,12.66],[13.13,-2.06],[13.13,4.5],
  [6.32,15.76],[12.64,15.76],[-3.65,20.13],[2.97,20.13],
  [-14.89,-14.19],[-8.03,-14.19],[-4.16,-13.49],[2.02,-13.49],
  [6.49,-13.78],[12.77,-13.78],[14.81,-4.48],[14.81,-11.22]
 ])bollard(x,z);
 const fallen=new Patch();
 for(let i=0;i<557;i++){
  const x=jitter(29),z=jitter(29);
  if(Math.abs(x)<8&&Math.abs(z)<8)continue;
  leaf(fallen,x,z)
 }
 fallen.draw(blade);
}

// A square planted boundary, a local street and a second tree line.
// The two shorter strips butt against the longer ones to avoid coplanar faces.
function grove(direction){
 const side=direction%2;
 // Preserve a low planting corridor to the west for the late afternoon light.
 const height=(x,h)=>direction===1&&x< -13&&x> -47?min(h,9.1+.64*sin(x*.63)):h;
 const z=-33.58,w=side?62.36:71.96;
 const ground=mat('plaster',0x384027);
 box(ground,0,.094,z,w,.188,4.77);
 box(baseStone,0,.112,z+2.29,w,.224,.191);
 box(baseStone,0,.112,z-2.29,w,.224,.191);
 const crown=new Patch(),grass=new Patch();
 for(let x=-w/2+.38;x<w/2;x+=.574){
  shrub(crown,x,.192,z+1.67+jitter(.144),.68+jitter(.17),.396,true);
  shrub(crown,x,.192,z+jitter(.41),1.23+jitter(.43),.83,true);
  tuft(grass,new V(x,.19,z+2.02),.54+jitter(.198),.42,6,2);
 }
 grass.draw(blade);crown.draw(canopyMap());
 const phase=tau*rnd();
 for(let x=-w/2+2.15;x<w/2-1.;x+=4.52+jitter(1.96)){
  const h=8.88+1.67*cos(phase+x*.175)+jitter(2.46);
  group(x,.19,z+jitter(1.4),rnd()*tau,()=>tree(height(x,h),true))
 }
 for(let x=-w/2+3.18;x<w/2-1.;x+=5.7){
  box(jet,x,.343,z+2.176,.12,.68,.12);
  box(lampStrip,x,.676,z+2.176,.112,.19,.112);
  box(jet,x,.796,z+2.176,.137,.051,.137)
 }
 const laneWidth=side?72:87.6;
 box(0x393c3e,0,.039,-39.91,laneWidth,.078,7.82);
 for(let x=-34;x<35;x+=4.85){
  box(0xb9b8af,x,.082,-39.91,2.56,.008,.116)
 }
 const back=side?87.64:111.62;
 box(ground,0,.096,-49.82,back,.192,11.94);
 for(let x=-back/2+1.47;x<back/2-1;x+=3.97+jitter(2.21)){
  const h=8.5+2.6*sin(phase-x*.23)+jitter(2.91);
  group(x,.19,-46.4+jitter(1.84),rnd()*tau,()=>tree(height(x,h),true))
 }
 for(let x=-back/2+3.1;x<back/2-1;x+=5.62+jitter(2.65)){
  const h=11.72+2.9*cos(phase+x*.124)+jitter(2.42);
  group(x,.19,-53.1+jitter(2.36),rnd()*tau,()=>tree(height(x,h),true))
 }
}
// Recessive skyline in several depths. Modelled window bands with custom
// occupancy per bay, roof plant and a scattering of warm room lights.
function skyline(){
 const bayGeo=new T.PlaneGeometry();
 const wall=[0x5d666e,0x474856,0x393d47,0x38414a,0x787a7b,0x4a545d,0x676568];
 const glazing=[0x182638,0x28303e,0x2c3640,0x1e2a31,0x313b47];
 const glazingLit=[emit(0xffdaa8,.63),emit(0xffbf86,.15),emit(0xffd7a5,.41),emit(0xcddaf4,.25)];
 function tower(x,z,w,h,d){
  const sideColor=pick(wall),facing=pick(wall);
  box(sideColor,x,h*.5,z,w,h,d);
  box(pick(wall),x,h+.744,z,w*.56,1.52,d*.593);
  box(sideColor,x+w*.23,h+.537,z-1.74,w*.29,1.34,d*.53);
  box(facing,x,h,z,w+.36,.36,d+.36);
  if(rnd()<.46){
   box(0x343940,x,h+1.86,z,.077,3.82,.077);
   box(emit(0xf9572f,1.7),x,h+3.81,z,.115,.138,.112)
  }
  for(let a of [0,x<0?PI/2:-PI/2]){
   const b=a===0?w:d,offset=a===0?d:w;
   const colCount=Math.round(b/(1.69+rnd()*.83));
   const rows=Math.floor((h-.62)/3.03);
   const gap=.24+rnd()*.62;
   const stripes=rnd();
   group(x+sin(a)*(offset*.5+.07),0,z+cos(a)*(offset*.5+.07),a,()=>{
    if(stripes<.43){
     for(let i=1;i<colCount;i++){
      box(facing,b*(i/colCount-.5),h*.5,0,.147,h,.248);
     }
    }else{
     for(let i=0;i<rows;i++){
      box(facing,0,h-3.06-i*3.06,0,b+.27,.165,.401);
     }
    }
    box(0x1e262b,0,1.09,.01,b-.71,2.18,.138);
    // Short shopfront lights separated by unlit bays break up the horizon.
    for(let v=-b*.46;v<b*.32;v+=4.75){
     if(sin(x+v+z)>.38)continue;
     const len=Math.min(3.46,b*.46-v);
     box(emit(0xffd5a6,.42),v+len*.5,2.24,.083,len,.103,.171);
    }
   });
   for(let i=0;i<rows;i++){
    const y=h-1.971-i*3.06;
    const occupied=.054+rnd()*.37;
    for(let j=0;j<colCount;j++){
     const width=b/colCount;
     const u=(j+.5-colCount*.5)*width;
     const px=x+u*cos(a)+(offset*.5+.029)*sin(a);
     const pz=z-u*sin(a)+(offset*.5+.029)*cos(a);
     const m=rnd()<occupied?pick(glazingLit):pick(glazing);
     const opening=width-gap;
     // Different blind drops keep occupied windows from reading as squares.
     const fraction=m.isMaterial ? .64+.36*cos(u*17.2+x*8.1+y*5.) : 1;
     const size=1.89*fraction;
     mesh(m,bayGeo,px,y+(size-1.89)*.5,pz,0,a,0).scale.set(opening,size,1);
     if(m.isMaterial&&fraction<.944){
      mesh(0x473f3b,bayGeo,px,y+size*.5,pz,0,a,0).scale.set(opening,1.89-size,1);
     }
    }
   }
  }
 }
 // Use three depths with staggered rooflines. Lower the western blocks
 // to let the setting sun rake across the plaza, the upper halls and glass.
 for(let k=0;k<4;k++)group(0,0,0,k*PI/2,()=>{
  for(let j=0;j<3;j++){
   const r=[66.5,89.2,119.1][j],edge=r-(k%2?11.7:1.9);
   for(let x=-edge;x<edge-7;){
    const w=9+rnd()*11,z=-r+jitter(3.5),u=x+w/2;
    const west=(k===1&&Math.abs(u+.66*r)<.48*r)||(k===2&&u>.65*r);
    let h=5.85+Math.pow(rnd(),1.19)*[11.46,24.62,43.8][j];
    if(west)h=Math.min(h,r*[.117,.168,.215][j]+rnd()*[3,6,10][j]);
    tower(u,z,w,h,8.8+rnd()*6.37);
    x+=w+1.77+rnd()*[5.7,5.17,9.5][j];
   }
  }
 })
}
export function landscape(){
 seed=600718;
 forecourt();
 seed=43313;
 for(let i=0;i<4;i++)group(0,0,0,i*PI/2,()=>grove(i));
 // A continuous city surface under the far roofs closes glimpses between blocks.
 box(0x32383a,0,-.315,0,350,.47,350);
 seed=312479;
 skyline();
}
