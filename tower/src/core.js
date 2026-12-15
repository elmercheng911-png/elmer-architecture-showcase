// Two straight flights share one 2.70 m run. Dimensions are in metres.
// The flight ends with a full tread flush with the landing, keeping the
// first riser, last tread and wall returns aligned on every level.
import * as T from 'three';
import {box,mesh,cyl,ball,blocks,mat,light} from './kit.js';
import {pipe,railing,panel} from './shell.js';
import {floors,well,liftBox,stair,slab,finishZone,secondWell,secondStair} from './plan.js';

const rc=mat('concrete'),face=mat('concrete',0xe2ded9);
const finish=mat('terrazzo',0xcecac3),dark=mat('alloy',0x4e5156);
const grip=mat('steel',0xdac6aa,{roughness:.25}),satin=mat('steel',0xbabdc2);
const glass=mat('glass',0xffffff,{side:T.DoubleSide});
const glow=mat(0xffdfaa,0xffffff,{emissive:0xffbd79,emissiveIntensity:6.8});
const hand=.92, inner=.032, wall=.06, tube=.018;

function wallBox(x,z,w,d,y,h){
 box(rc,x,y+h/2,z,w,h,d);
 blocks.push([x,z,w,d,y]);
}
function elevator(y,h,i,sign){
 const [l,r,b,f]=liftBox,x=(l+r)*.5;
 wallBox(x,(b+f)*.5,r-l,f-b,y,h);
 box(dark,x,y+1.108,f+.008,1.183,2.216,.024);
 for(const s of [-1,1]){
  box(satin,x+s*.26,y+1.056,f+.025,.516,2.107,.018);
  box('alloy',x+s*.569,y+1.093,f+.03,.066,2.186,.068);
  box('alloy',x+s*.104,y+.009,f+.063,.197,.018,.058);
 }
 box(satin,x,y+2.163,f+.032,1.201,.089,.073);
 box('alloy',x+.695,y+1.045,f+.018,.089,.233,.037);
 cyl(glow,x+.695,y+1.076,f+.043,.015,.015,.016,12,Math.PI/2);
 sign(i,x,y+2.405,f+.005);
}
function rail(a,b){
 pipe(grip,a,b,tube,14);
}
function joint(p){
 ball(grip,...p,tube,tube,tube,7);
}
function clip(x,y,z,d){
 // Wall saddle, post and standoff, kept within the handrail reveal.
 pipe('alloy',[x,y,z],[x,y-.075,z],.009);
 pipe('alloy',[x,y-.075,z],[x+d,y-.075,z],.009);
 cyl(satin,x+d*.96,y-.075,z,.031,.031,.009,12,0,0,Math.PI/2);
}
function stairSystem(bounds,stair,secondary=false){
const [left,right,back,front]=bounds,{x1,x2,center,start,end,width}=stair;
const W=right-left;
function waist(x,z,s,y,rise,run){
 // Shear a box in Y so the two ends remain vertical. Its soffit joins
 // the two adjacent slabs without a projecting beam or an exposed gap.
 const g=new T.BoxGeometry(width,slab-finishZone,run),v=g.attributes.position;
 for(let i=0;i<v.count;i++)v.setY(i,v.getY(i)-s*rise*v.getZ(i)/run);
 g.computeVertexNormals();
 const o=mesh(rc,g,x,y+rise*.5-(slab+finishZone)/2,z-s*run/2);
 o.userData.uv=[width,run];
}
function guard(x,y,z,s,dz,dy,n){
 // Laminated infill is side-fixed through standoffs to each flight.
 const count=Math.ceil(n/4);
 for(let p=0;p<count;p++){
  const j=Math.round(p*n/count),k=Math.round((p+1)*n/count);
  const point=(t,h)=>[x,y+(Math.min(t+1,n))*dy+h,z-s*t*dz];
  const a=j+.003/dz,b=k-.003/dz;
  const g=new T.BufferGeometry();
  const top=hand-.012;
  const points=[point(a,-.28),point(b,-.28),point(b,top),point(a,top)];
  if(k===n)points.push(point(n-1,top));
  g.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));
  const uv=[0,0,1,0,1,1,0,1];
  if(k===n)uv.push((n-1-a)/(b-a),1);
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(k===n?[0,1,2,0,2,4,0,4,3]:[0,1,2,0,2,3]);g.computeVertexNormals();
  const c=point((a+b)/2,.32);g.translate(...c.map(v=>-v));mesh(glass,g,...c);
  for(const q of [j+.35,k-.65]){
   const [,h,u]=point(q,-.143);
   cyl(satin,x,h,u,.031,.031,.034,12,0,0,Math.PI/2);
  }
 }
}
function flight(k,base,half,n){
 const s=k?-1:1,x=k?x2:x1,z=k?end:start;
 const run=start-end,dz=run/n,dy=half/n,top=base+half;
 waist(x,z,s,base,half,run);
 for(let j=0;j<n;j++){
  const Z=z-s*dz*(j+.5),Y=base+dy*(j+1);
  box(face,x,Y-(dy+.061)*.5,Z,width-.002,dy+.005,dz);
  box(finish,x,Y-.014,Z,width,.028,dz);
  // Flush riser. Slip-resistant strip is behind the leading arris.
  box(dark,x,Y+.0005,Z+s*(dz/2-.037),width-.068,.001,.022);
  if(!(j%2)){
   box(dark,x,Y-.053,Z+s*dz/2,width-.18,.022,.004);
   box(glow,x,Y-.051,Z+s*(dz/2+.002),width-.205,.009,.002);
  }
 }
 const side=(k?left:right)-s*wall,middle=center+s*inner;
 guard(middle,base,z,s,dz,dy,n);
 for(const u of [side,middle]){
  const a=[u,base+dy+hand,z],b=[u,top+hand,z-s*(run-dz)],c=[u,top+hand,z-s*run];
  rail(a,b);rail(b,c);joint(b);
  if(u===side){
   for(const t of [.35,n*.5,n-.63]){
    clip(u,base+hand+Math.min(t+1,n)*dy,z-s*t*dz,s*wall);
   }
   const p=k?c:a;
   rail(p,[u+s*wall,p[1],start]);joint(p);
  }
 }
}
function turnRails(y,rise,z,side){
 const a=[center+inner,y+hand+(side===1?rise:0),z];
 const b=[center-inner,y+hand+(side===-1?rise:0),z];
 // Both grips continue around the centre of the switchback.
 rail(a,b);joint(a);joint(b);
}
// All front/side screens use the same 90 mm steel section. In local
// coordinates U runs along the screen, P along its outward normal.
function enclosure(i,y,h){
 const door=i?stair.upperDoor:stair.door;
 const {at,width:w,side:doorSide}=door;
 const side=secondary?.06:0;
 const l=i&&doorSide==='L'?door.plane:left-side;
 const r=i&&doorSide==='R'?door.plane:right+side;
 const faceZ=door.face??start+(end-back)+.08, dh=2.24, H=h-slab;
 // Close the step in plan between the main RC wall and the extended return.
 if(l<left-.10)wallBox((l-.09+left)/2,start+.04,left-l+.09,.08,y,H);
 function screen(axis,plane,a,b){
  const alongX=axis==='F', dir=axis==='L'?-1:1;
  const active=axis===doorSide;
  const xyz=(u,v,p)=>alongX?[u,y+v,plane+p]:[plane+dir*p,y+v,u];
  function part(m,u,v,p,W,D,T){
   box(m,...xyz(u,v,p),alongX?W:T,D,alongX?T:W);
  }
  function pane(u,v,p,W,D){
   panel(...xyz(u,v,p),W,D,alongX?0:Math.PI/2);
  }
  function stop(u,p,W,T){
   const [x,_,z]=xyz(u,0,p);
   blocks.push([x,z,alongX?W:T,alongX?T:W,y]);
  }
  const lo=at-w/2,hi=at+w/2;
  for(const [x,z] of active?[[a,lo],[hi,b]]:[[a,b]]){
   const span=z-x,n=Math.ceil(span/1.43),du=span/n;
   stop((x+z)/2,.045,span,.09);
   part(rc,(x+z)/2,.066,.045,span,.132,.09);
   for(let j=0;j<n;j++){
    const u=x+(j+.5)*du;
    part(dark,u,.157,.045,du,.05,.088);
    part(dark,u,H-.026,.045,du,.052,.088);
    pane(u,(H+.13)/2,.045,du-.055,H-.23);
    for(const s of [-1,1]){
     part(dark,u+s*(du/2-.014),H*.5+.066,.045,.028,H-.132,.09);
     part(satin,u+s*(du/2-.024),H*.5+.066,.091,.008,H-.132,.003);
    }
   }
  }
  if(!active)return;
  // No sill in the opening. The two steel jamb returns carry
  // the pivots and the transom carries the closer and smoke seals.
  part(dark,at,dh+.041,.045,w,.082,.09);
  part(satin,at,dh+.012,.092,w,.012,.004);
  part(dark,at,H-.026,.045,w,.052,.09);
  pane(at,(H+dh+.03)/2,.045,w,H-dh-.134);
  // On the upper floors the two hands are mirrored. With the leaf held
  // open at 90 degrees its edge is offset from the pin by the same 39 mm
  // as the hinge from the clear jamb. Closing aligns it with the opening.
  const out=i===0?1:-1,edge=i===0?.09:0;
  const x=i?plane-dir*(.039+w/2):alongX?lo-w/2:plane+dir*(edge+out*w/2);
  const z=alongX?plane+edge+out*.034:hi+.039;
  const hingeX=i?plane:alongX?lo-.018:x+out*(w/2-.018);
  const latch=i?x-dir*(w/2-.108):alongX?x-w/2+.108:x-out*(w/2-.108);
  const leaf=(m,v,W,D,T)=>box(m,x,y+v,z,W,D,T);
  blocks.push([i?plane-dir*(w+.039)/2:x,alongX?plane+edge+out*.035:hi+.04,
               i?w+.039:w,alongX?.07:.08,y]);
  for(const s of [-1,1]){
   const u=x+s*(w/2-.04);
   box(dark,u,y+dh/2,z,.076,dh-.014,.044);
   box(satin,u,y+dh/2,z+.022,.008,dh-.026,.004);
  }
  leaf(dark,.093,w-.156,.172,.044);
  leaf(dark,dh-.064,w-.156,.114,.044);
  panel(x,y+dh/2+.027,z,w-.156,dh-.30);
  leaf(grip,.975,w-.139,.058,.049);
  leaf(satin,.975,w-.158,.027,.059);
  box(dark,latch,y+.975,z,.063,.123,.065);
  for(const v of [.22,1.13,dh-.24]){
   cyl(satin,hingeX,y+v,i?z:z+(alongX?-out:-1)*.016,.012,.012,.116,10);
   if(i)box(satin,hingeX-dir*.033,y+v,z,.066,.084,.017);
  }
  box(dark,hingeX+(x-hingeX)*.21,y+dh+.017,z,.148,.035,.036);
 }
 screen('F',faceZ,l-.09,r+.09);
 screen('L',l,start,faceZ);
 screen('R',r,start,faceZ);
}

return function storey(i,sign){
 const y=floors[i];
 if(i>stair.counts.length)return;
 if(i===floors.length-1){
  for(const x of [left-.054,right+.054])railing(x,back-.054,x,start+.054,y);
  railing(left-.054,back-.054,right+.054,back-.054,y);
  railing(center,start+.054,right+.054,start+.054,y);
  rail([center-inner,y+hand,start],[center,y+hand,start+.054]);
  return;
 }
 const h=floors[i+1]-y;
 for(const x of [left-.07,right+.07])wallBox(x,(back+front)/2,.14,front-back,y,h);
 wallBox(center,back-.07,right-left+.28,.14,y,h);
 enclosure(i,y,h);
 const Z=start+.289,H=y+h-slab,L=W*.75;
 box(dark,center,H-.014,Z,L,.028,.071);
 box(glow,center,H-.03,Z,L-.04,.008,.032);
 light(center,H-.219,Z,0xffce90,secondary?.67:.98,4.04);
 if(i===stair.counts.length){
  railing(center,start+.054,right,start+.054,y);
  rail([center-inner,y+hand,start],[center,y+hand,start+.054]);
  return;
 }
 const half=h/2,Y=y+half,n=stair.counts[i],rise=half/n;
 if(!i){
  // Close the unused underside of the return flight at grade.
  wallBox(x2,front-.059,width+.04,.118,0,2.42);
  const door=width*.79;
  box(dark,x2,1.073,front+.004,door,2.146,.022);
  box(satin,x2,1.064,front+.02,door-.041,2.104,.016);
  box(grip,x2+door*.366,.939,front+.049,.034,.271,.042);
  box(rc,x2,2.906,front-.059,width+.04,1.008,.118);
 }
 box(rc,center,Y-(slab+finishZone)/2,(back+end)/2,right-left,slab-finishZone,end-back);
 box(finish,center,Y-finishZone/2,(back+end)/2,right-left,finishZone,end-back);
 sign(i+1,center,Y+1.384,back+.005);
 for(const k of [0,1])flight(k,y+k*half,half,n);
 turnRails(Y,rise,end,-1);
 if(i)turnRails(y,rise,start,1);
 else rail([center+inner,hand+rise,start],[center-.02,hand+rise,start]);
 const rear=back+wall,lo=left+wall,hi=right-wall;
 const a=[hi,Y+hand,rear],b=[lo,Y+hand+rise,rear];
 rail([hi,Y+hand,end],a);joint(a);
 rail(a,[center+.42,Y+hand,rear]);
 rail([center+.42,Y+hand,rear],[center-.42,Y+hand+rise,rear]);
 rail([center-.42,Y+hand+rise,rear],b);
 rail(b,[lo,Y+hand+rise,end]);joint(b);
 for(const s of [-1,1]){
  const X=center+s*W*.40,Z=back+.008,V=Y+hand+(s<0?rise:0);
  pipe('alloy',[X,V,rear],[X,V-.074,rear],.01);
  pipe('alloy',[X,V-.074,rear],[X,V-.074,back],.01);
  box(dark,X,Y+.294,Z,.146,.107,.02);
  box(glow,X,Y+.277,Z+.011,.097,.031,.006);
  light(X,Y+.352,Z+.179,0xffc183,.394,2.75);
  const u=(s>0?right:left)-s*.006,j=Math.floor(n*.48);
  const z=(s>0?start:end)-s*(j+.5)*(start-end)/n;
  const h=(s>0?y:Y)+(j+1)*rise+.272;
  box(dark,u,h,z,.014,.101,.184);
  box(glow,u-s*.008,h-.018,z,.006,.033,.138);
  light(u-s*.196,h+.043,z,0xffb568,.236,2.74);
 }
 // A recessed linear fixture under each half landing lights the turn
 // below. The first landing is over the closed stair soffit at grade.
 if(i){
  box(dark,center,Y-slab-.011,stair.turn,W*.72,.022,.062);
  box(glow,center,Y-slab-.024,stair.turn,W*.72-.036,.006,.025);
  light(center,Y-slab-.222,stair.turn,0xffc381,.71,3.89);
 }
};
}
const primary=stairSystem(well,stair);
const alternate=stairSystem(secondWell,secondStair,true);
export function core(i,sign){
 if(i<floors.length-1)elevator(floors[i],floors[i+1]-floors[i],i,sign);
 primary(i,sign);
 alternate(i,sign);
}
