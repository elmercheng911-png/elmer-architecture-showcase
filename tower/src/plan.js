// Metres from 1F FFL. +X right, +Z plaza. Levels are absolute datums.
export const floors=[0,3.6,6.6,9.6,12.6,15.6,18.6,21.6,24.6,27.6,30.6];
export const levelAt=h=>Math.max(0,Math.min(10,Math.round((h-.6)/3)));
export const floorHeight=i=>floors[i+1]-floors[i];
export const skin=3.84,edge=5,slab=.18,finishZone=.020,fins=[.38,1.62,2.86,4.10],finZ=4.69;
export const crown=33.20,roofGlass=crown-.027;
export const well=[.86,3.54,-3.58,.54],voidBox=[-1.32,-.32,-.88,.42],liftBox=[-.87,.72,-3.66,-2.04];
export const stairCount=i=>i===0?10:9;
export const stair={x1:2.88,x2:1.52,center:2.20,start:.54,end:-2.16,turn:-2.87,width:1.32,door:{side:'L',at:1.49,width:.94},
 upperDoor:{side:'L',at:1.83,width:.94,plane:.72,face:2.38},
 counts:floors.slice(1).map((_,i)=>stairCount(i))};
// Independent rear stair connects grade with 10F. RF is accessed via the main stair.
export const secondWell=[-3.55,-1.61,-3.58,.17];
export const secondStair={x1:-2.085,x2:-3.075,center:-2.58,start:.17,end:-2.53,turn:-3.055,width:.95,door:{side:'F',at:-2.09,width:.94},
 upperDoor:{side:'R',at:1.37,width:.94,plane:-1.55,face:1.92},
 counts:stair.counts.slice(0,9)};
// Terrace schedule. Offsets are measured from the recessed curtain wall.
// Front and rear blades meet the exposed concrete portals at the outer edge.
// The deep 10F return is over the left front of 9F, clear of its rear balcony.
export const bays=[
 {floor:3, ext:[-2.63,4.88,-.36,4.76],wall:1.28,drop:.65,glass:0,doors:{R:2.74}},
 {floor:4, ext:[-3.35,4.76,-4.81,3.60],wall:.68,drop:.32,glass:.52,doors:{R:2.74}},
 {floor:5, ext:[1.02,4.97,-3.31,4.76],wall:1.29,drop:.52,glass:0,doors:{R:2.74}},
 {floor:6, ext:[-4.97,.04,-2.85,4.96],wall:1.12,drop:.92,glass:.48,doors:{L:2.30,F:-2.04}},
 {floor:7, ext:[-3.66,4.82,-4.81,3.62],wall:1.38,drop:.56,glass:0,doors:{R:2.74}},
 {floor:8, ext:[-.43,4.97,-3.46,4.76],wall:1.79,drop:.66,glass:0,doors:{R:2.74}},
 {floor:9, ext:[-3.56,4.85,-4.81,3.63],wall:1.20,drop:.58,glass:0,doors:{R:2.74}},
 {floor:10,ext:[-4.97,-.61,-1.16,4.96],wall:0,drop:2.86,glass:1.20,doors:{L:2.30}}
];
export const floorBay=i=>bays.find(b=>b.floor===i+1);
export function rectangles(i){
 const r=[[-skin,skin,-skin,skin]],b=floorBay(i);
 if(b)r.push(b.ext);
 return r;
}
export function inside(x,z,[l,r,b,f]){return x>=l&&x<=r&&z>=b&&z<=f}
export function perimeter(i){
 const a=rectangles(i),edges=[];
 const coords=k=>[...new Set(a.flatMap(q=>q.slice(k,k+2)))].sort((x,y)=>x-y);
 const xs=coords(0),zs=coords(2);
 for(const [xys,depth,flip] of [[xs,zs,false],[zs,xs,true]]){
  for(const d of depth){
   const test=(m,o)=>a.some(q=>flip?inside(d+o,m,q):inside(m,d+o,q));
   let start=null;
   for(let j=0;j<xys.length;j++){
    let u=xys[j],v=xys[j+1],m=(u+v)*.5;
    const dir=v===undefined?0:+test(m,-.001)-(+test(m,.001));
    if(start&&start.dir!==dir){edges.push([flip,d,start.a,u,start.dir]);start=null}
    if(dir&&!start)start={a:u,dir};
   }
  }
 }
 return edges;
}
