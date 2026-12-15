import * as T from 'three';
import {levelAt,floors} from './plan.js';
export const stage=new T.Group(), lights=[], blocks=[];
let node=stage, seed=7331;
export const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
const cache=new Map(), cube=new T.BoxGeometry(), up=new T.Vector3(0,1,0);
// WebP normal texture B channel stores linear perceptual roughness.
// map, horizontal and vertical coverage in metres, multiplier, roughness, relief
export const finishes={
 wood:['wood',2.2,.72,0xf8d7b9,.72,.72],darkwood:['wood',2.2,.72,0x9e8371,.61,.68],
 redwood:['wood',2,.8,0xff7f59,.49,.4],plank:['plank',2.35,1.65,0xfce1c8,.74,.75],
 stone:['stone',2.3,1.84,0xdcd6c7,.8,.82],
 paving:['plaza',6,6,0xfafdff,.49,.86],terrazzo:['tile',4,4,0xffffff,.32,.54],
 steel:['steel',1.1,.6,0xd5dce5,.25,.34],alloy:['steel',1,.6,0x707780,.21,.43],
 concrete:['concrete',3.60,1.80,0xffffff,.64,.86],glass:['glass',2,2,0xd0ecfa,.08,.01],
 lime:['lime',2,2,0xffffff,.84,.4], plaster:['lime',2,2,0xede4d4,.94,.75],
 cloth:['hemp',1.1,1.1,0xfff7dd,.9,.41],bamboo:['wood',1.6,.33,0xffec91,.57,.29],
 straw:['wood',.78,.33,0xffdc8d,.76,1.4],rope:['hemp',.25,.25,0xb49261,.93,.93],
 paper:['hemp',1.3,1.3,0xffedbe,.82,.22],ceramic:['lime',.53,.53,0xfffdf3,.24,.22],
 iron:['steel',.55,.55,0x463e3a,.36,.43],gold:['steel',.55,.55,0xe8ac66,.26,.3],
 bark:['wood',1.35,.42,0x80715b,.82,1.1]
};
export function mat(k,col=0xffffff,opts={}){
 if(k?.isMaterial)return k;
 const key=(k?.uuid||k)+'/'+col+JSON.stringify(opts);
 if(cache.has(key))return cache.get(key);
 const [tex,s,t,c,r,b]=finishes[k]||[k?.isTexture?'user':'solid',1,1,typeof k==='number'?k:0xffffff,.72,0];
 const m=new T.MeshStandardMaterial({color:new T.Color(c).multiply(new T.Color(col)),map:k?.isTexture?k:null,roughness:r,...opts});
 Object.assign(m.userData,{tex,s,t,b,key:k?.isTexture?'custom':k});
 cache.set(key,m);return m
}
export function group(x,y,z,yaw,build){
 const g=new T.Group(),parent=node;parent.add(g);g.position.set(x,y,z);g.rotation.y=yaw;node=g;
 try{build?.(g)}finally{node=parent}return g;
}
export function mesh(m,g,x=0,y=0,z=0,rx=0,ry=0,rz=0){
 const o=new T.Mesh(g,mat(m));o.position.set(x,y,z);o.rotation.set(rx,ry,rz);node.add(o);return o;
}
export function box(m,x,y,z,w,h,d,...rot){
 const o=mesh(m,cube,x,y,z,...rot);o.scale.set(w,h,d);o.userData.box=[w,h,d];return o;
}
export function beam(m,a,b,w,d=w){
 const v=new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a)),o=box(m,(a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5,w,v.length(),d);
 o.quaternion.setFromUnitVectors(up,v.normalize());return o
}
const geos=new Map();
export function cyl(m,x,y,z,r,R,h,n=10,...rot){
 const radius=Math.max(r,R,.00001),key=[n,r/radius,R/radius].join('/');
 if(!geos.has(key))geos.set(key,new T.CylinderGeometry(r/radius,R/radius,1,n));
 const o=mesh(m,geos.get(key),x,y,z,...rot);o.scale.set(radius,h,radius);o.userData.uv=[2*Math.PI*radius,h];return o;
}
export function ball(m,x,y,z,w,h,d,n=10,...rot){
 if(!geos.has(n))geos.set(n,new T.SphereGeometry(1,n,Math.ceil(n*.62)));
 const o=mesh(m,geos.get(n),x,y,z,...rot);o.scale.set(w,h,d);o.userData.uv=[2*Math.PI*w,Math.PI*h];return o;
}
export function block(x,z,w,d){
 const p=node.localToWorld(new T.Vector3(x,0,z)),e=node.matrixWorld.elements;
 blocks.push([p.x,p.z,Math.abs(e[0]*w)+Math.abs(e[8]*d),Math.abs(e[2]*w)+Math.abs(e[10]*d),floors[levelAt(p.y)]]);
}
export function light(x,y,z,c=0xff9a3e,power=1,range=5){
 const p=node.localToWorld(new T.Vector3(x,y,z));lights.push([...p.toArray(),...new T.Color(c).toArray(),power,range]);
}
