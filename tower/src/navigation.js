import {blocks} from './kit.js';
import {rectangles,inside,stair,voidBox,well,secondWell,secondStair,fins,finZ,floors,levelAt,floorHeight} from './plan.js';
const {abs,min}=Math,R=.184;
const plates=floors.map((_,i)=>rectangles(i));
const radius=(x,z,[a,b,c,d],r)=>x>a-r&&x<b+r&&z>c-r&&z<d+r;
const cores=[[well,stair],[secondWell,secondStair]];
const hasRamp=(x,z,w)=>x>=w[0]&&x<=w[1]&&z>=w[2]&&z<w[3];
export const inStairs=(x,z,y=0)=>cores.some(([w,s])=>hasRamp(x,z,w)&&levelAt(y)<=s.counts.length);
export function floor(x,z,previous=0){
 const i=levelAt(previous);
 for(const [w,s] of cores){
  if(!hasRamp(x,z,w)||i>s.counts.length)continue;
  const k=min(1,(s.start-z)/(s.start-s.end)),t=(x>=s.center?k:2-k)*.5;
  // Pick a ramp using its actual vertical distance to the last position.
  // Never infer a fictitious flight below 1F or above a terminal landing.
  const below=i?floors[i-1]+floorHeight(i-1)*t:-Infinity;
  const above=i<s.counts.length?floors[i]+floorHeight(i)*t:Infinity;
  return abs(below-previous)<abs(above-previous)?below:above;
 }
 return floors[i];
}
export function canWalk(x,z,previous){
 if(abs(x)>31||abs(z)>31)return false;
 const h=floor(x,z,previous);
 if(abs(h-previous)>.36||!Number.isFinite(h))return false;
 const i=levelAt(h);
 for(const [w,s] of cores){
  if(i>s.counts.length||!radius(x,z,w,R+.10))continue;
  if(z<s.start){
   if(!hasRamp(x,z,w)||x<w[0]+R+.078||x>w[1]-R-.078||z<w[2]+R+.078)return false;
   if(z>s.end-R&&abs(x-s.center)<R+.05)return false;
   return true;
  }
  if(z<s.start+R+.10&&(abs(x-s.center)<R+.05||x<w[0]+R+.04||x>w[1]-R-.04||
    i===0&&x<s.center||i===s.counts.length&&x>s.center))return false;
 }
 if(i){
  if(radius(x,z,voidBox,.22))return false;
  const extent=plates[i];
  for(const s of [-1,1])for(const v of [-1,1]){
   const t=i===10?.30:.40;
   if(!extent.some(p=>inside(x+s*t,z+v*t,p)))return false;
  }
 }
 for(const u of fins)if(abs(x-u)<.387&&abs(abs(z)-finZ)<.455)return false;
 for(const [a,b,w,d,y] of blocks){
  if(y===h&&abs(x-a)<w*.5+R&&abs(z-b)<d*.5+R)return false;
 }
 return true;
}
