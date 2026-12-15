// Roof connections and facade hardware, in metres.
import * as T from 'three';
import {mat,mesh,cyl,box,ball,beam,block,light} from './kit.js';
const V=p=>new T.Vector3(...p),lerp=(a,b,t)=>V(a).lerp(V(b),t).toArray();
const up=new T.Vector3(0,1,0);
export function pipe(m,a,b,r,n=10,R=r){
 const d=V(b).sub(V(a));
 if(d.length()<.0001)return;
 const o=cyl(m,...lerp(a,b,.5),R,r,d.length(),n);
 o.quaternion.setFromUnitVectors(up,d.normalize());
 return o
}
const satin=mat('steel',0xe2e3ea),chrome=mat('steel',0xf1f6ff,{roughness:.13});
const dark=mat('alloy',0x484652), seal=mat(0x1d2228);
const bright=mat(0xffdfb2,0xffffff,{emissive:0xffb466,emissiveIntensity:8});
const pane=mat('glass',0xffffff,{side:T.DoubleSide});
export function panel(x,y,z,w,h,angle=0,flat=false){
 const g=new T.PlaneGeometry(w,h);
 return mesh(pane,g,x,y,z,flat?-Math.PI/2:0,angle)
}
export function railing(ax,az,bx,bz,y,lift=0,height=1.20){
 const dx=bx-ax,dz=bz-az,L=Math.hypot(dx,dz),n=Math.ceil(L/1.34);
 const pt=(s,h)=>[ax+dx*s,y+lift*s+h,az+dz*s];
 pipe(dark,pt(0,height-.01),pt(1,height-.01),.022,10);
 pipe(satin,pt(0,height),pt(1,height),.016,10);
 if(!lift){
  box(dark,ax+dx*.5,y+.051,az+dz*.5,Math.abs(dx)||.062,.102,Math.abs(dz)||.062);
 }
 for(let i=0;i<=n;i++){
  const [x,h,z]=pt(i/n,0);
  if(lift||i===0||i===n){
   cyl(satin,x,h+height*.5,z,.015,.017,height,9);
   cyl(chrome,x,h+.038,z,.045,.045,.075,12);
  }
  if(i<n){
   const a=(i+.005)/n,b=(i+.995)/n;
   const p=pt((i+.5)/n,height*.5+.035);
   const g=new T.BufferGeometry();
   const v=[pt(a,.094),pt(b,.094),pt(b,height-.026),pt(a,height-.026)];
   g.setAttribute('position',new T.Float32BufferAttribute(v.flat(),3));
   g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));
   g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();g.translate(...p.map(t=>-t));mesh(pane,g,...p);
  }
 }
}
export function skylight(){
 // The well opens through the roof. The accessible part of the roof deck
 // wraps around a walk-protected glass canopy over the full-height atrium.
 const [l,r,b,f]=voidBox;
 const cx=(l+r)/2,cz=(b+f)/2,u=(r-l)/2+.05,d=(f-b)/2+.05,rf=floors.at(-1);
 for(let i=-1;i<=1;i++){
  const x=cx+i*u,z=cz+i*d;
  for(const s of [-1,1]){
   box(satin,x,rf-0.175+.092*s,cz,.086,.016,2*d+.08);
   box(satin,cx,rf-0.175+.092*s,z,2*u+.08,.016,.086);
  }
  box(dark,x,rf-0.175,cz,.022,.18,2*d+.08);
  box(dark,cx,rf-0.175,z,2*u+.08,.18,.022);
  for(let j=-1;j<=1;j++){
   const q=cz+j*d;
   cyl(chrome,x,rf-0.067,q,.037,.049,.063,16);
   for(let a of [-1,1])for(let b of [-1,1]){
    if(i*a===1||j*b===1)continue;
    const X=x+.151*a,Z=q+.151*b;
    pipe(chrome,[x,rf-0.049,q],[X,rf-0.037,Z],.018,9,.012);
    cyl(dark,X,rf-0.028,Z,.041,.026,.022,12);
    cyl(chrome,X,rf-0.006,Z,.036,.036,.029,12);
    cyl(dark,X,rf+0.012,Z,.014,.014,.007,6);
   }
  }
 }
 for(let x of [-1,1])for(let z of [-1,1])panel(cx+x*u*.5,rf-0.008,cz+z*d*.5,u-.01,d-.01,0,true);
}
import {fins,finZ,floors,bays,crown,roofGlass,voidBox,skin} from './plan.js';
export function ribs(){
 for(const x of fins){
  for(const s of [-1,1]){
   const z=s*finZ;
   box('concrete',x,crown/2,z,.36,crown,.51);
   // Concealed amber graze on the inside arris of each portal.
   box(dark,x-.185,crown/2,z+.163*s,.022,crown-.11,.069);
   box(bright,x-.199,crown/2,z+.163*s,.009,crown-.18,.026);
   // Reveal the full-height columns at the cold joint with the terraces.
   for(const h of (s>0?[2,4,7]:[3,6,8])){
    const q=bays.find(b=>b.floor===h+1),[l,r,b,f]=q.ext;
    if(x<=l||x>=r)continue;
    for(const edge of [-1,1])
     box(seal,x+edge*.189,floors[h]+(q.wall-q.drop)*.5,s>0?f+.004:b-.004,.018,q.wall+q.drop,.01);
   }
   box('alloy',x,.048,z,.384,.096,.584);
   for(const i of [1,2,4,5,7,9,10]){
    const h=floors[i];
    const u=Math.min(skin-.14,x);
    beam('alloy',[u,h-.10,s*(skin-.03)],[x,h-.10,z-s*.221],.154,.18);
    box(satin,x,h-.103,z-s*.258,.235,.202,.026);
   }
   // Both recessed footlights land within the property, including bezel.
   for(const v of [-1,1]){
    const u=x+v*.348;
    cyl('alloy',u,.008,z,.094,.103,.016,18);
    cyl(bright,u,.022,z,.074,.074,.013,18);
    light(u,.198,z,0xffb260,v<0?1.37:.96,5.34);
   }
   light(x-.30,crown-.41,z-s*.36,0xffbc6c,.81,4.20);
   if(s>0){
    for(const i of [1,3,5,7,9]){
     const h=floors[i]-.49;
     light(x-.35,h,z-.239,0xffb35d,.76,4.31);
     cyl(chrome,x-.242,h+.15,z-.19,.067,.056,.103,10);
     cyl(bright,x-.242,h+.094,z-.19,.055,.055,.009,10);
    }
   }
  }
  box('concrete',x,crown-.205,0,.36,.41,finZ*2-.51);
  box('alloy',x,crown-.416,0,.15,.012,finZ*2-.51);
  for(const z of [-4.17,-3.60,3.60,4.17])cyl(bright,x,crown-.429,z,.033,.033,.02,9);
 }
}

export function roof(){
 // Steel I-beams between the portal heads. The point fixings sit on
 // top of these beams so the clear space beneath them stays walkable.
 const pitch=.969,cy=roofGlass-0.244;
 for(let j=-4;j<=4;j++){
  const z=j*pitch;
  for(let i=0;i<fins.length-1;i++){
   const x=(fins[i]+fins[i+1])/2;
   const span=fins[i+1]-fins[i]-.36;
   box(dark,x,cy,z,span,.136,.033);
   for(let s of [-1,1]){
    box(satin,x,cy+s*.067,z,span,.019,.087);
    box(dark,x+s*(span/2-.012),cy,z,.024,.194,.181);
    for(const t of [-1,1])pipe(chrome,[x+s*(span/2-.032),cy,z+t*.066],[x+s*(span/2-.020),cy,z+t*.066],.015,6);
   }
   cyl(chrome,x,roofGlass-0.135,z,.031,.052,.084,14);
   cyl(satin,x,roofGlass-0.102,z,.073,.06,.038,16);
   for(let a of [-1,1])for(let b of [-1,1]){
    if(j*b===4)continue;
    const X=x+.183*a,Z=z+.183*b;
    pipe(chrome,[x,roofGlass-0.102,z],[X,roofGlass-0.051,Z],.024,12,.014);
    cyl(dark,X,roofGlass-0.044,Z,.035,.029,.04,12);
    cyl(chrome,X,roofGlass-0.022,Z,.043,.037,.024,16);
    cyl(seal,X,roofGlass-0.008,Z,.04,.04,.007,16);
    cyl(chrome,X,roofGlass+0.007,Z,.031,.031,.021,16);
    cyl(dark,X,roofGlass+0.020,Z,.013,.013,.006,6);
   }
   // 22 mm laminated lights. Expose their polished green edges on
   // either side of a recessed weather seal at every transverse joint.
   const edge=mat('steel',0x62968b,{roughness:.17});
   box(seal,x,roofGlass,z,span,.014,.014);
   if(j<4){
    // The point supports are on the panel corners, not on the side bars.
    // A centre butt joint divides the two pairs of arms.
    const width=span/2-.017;
    for(const a of [-1,1]){
     const cx=x+a*span/4;
     panel(cx,roofGlass,z+pitch/2,width,pitch-.018,0,true);
     for(const b of [-1,1]){
      box(edge,cx+width*.5*b,roofGlass,z+pitch/2,.004,.022,pitch-.018);
      box(edge,cx,roofGlass,z+pitch/2+b*(pitch-.018)*.5,width,.022,.004);
     }
     // Continuous edge seat fixed to the RC return, with isolator
     // between the steel and laminate. The inner joint stays point-fixed.
     box(seal,x+a*(span/2-.005),roofGlass,z+pitch/2,.01,.017,pitch);
     box(dark,x+a*(span/2-.021),roofGlass-0.025,z+pitch/2,.045,.016,pitch);
     box(seal,x+a*(span/2-.022),roofGlass-0.014,z+pitch/2,.035,.007,pitch);
     for(const s of [-1,1]){
      box(satin,x+a*(span/2-.005),roofGlass-0.065,z+pitch/2+s*.32,.011,.072,.058);
      pipe(chrome,[x+a*(span/2-.022),roofGlass-0.073,z+pitch/2+s*.32],[x+a*(span/2-.005),roofGlass-0.073,z+pitch/2+s*.32],.011,6);
     }
    }
    box(seal,x,roofGlass,z+pitch/2,.014,.015,pitch);
   }
  }
 }
}
