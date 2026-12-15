import {core} from './core.js';
import * as T from 'three';
import {box,beam,block,blocks,group,mesh,cyl,mat,light} from './kit.js';
import {pipe,roof,skylight,ribs,panel,railing} from './shell.js';
import {bays,floorBay,floors,rectangles,inside,perimeter,fins,finZ,well,secondWell,secondStair,voidBox,skin,slab,finishZone,stair,crown,roofGlass,liftBox,floorHeight} from './plan.js';
const entry=-.83;
const charcoal=mat('alloy',0x474b56,{roughness:.29}),champagne=mat('steel',0xb09073),joint=mat(0x272524);
const warm=mat(0xffdfaa,0xffffff,{emissive:0xffb664,emissiveIntensity:8.6});
const line=mat(0xffe4b1,0xffffff,{emissive:0xffd09c,emissiveIntensity:7.2});
const con=mat('concrete'),soffit=mat('concrete',0xe3ded9),top=mat('terrazzo',0xcac6bf);
function flat(m,y,x1,x2,z1,z2){
 if(x2<=x1||z2<=z1)return;
 const g=new T.PlaneGeometry(x2-x1,z2-z1);g.rotateX(-Math.PI/2);
 const uv=g.attributes.uv;
 for(let j=0;j<4;j++)uv.setXY(j,x1+(x2-x1)*uv.getX(j),-z2+(z2-z1)*uv.getY(j));
 mesh(m,g,(x1+x2)/2,y,(z1+z2)/2);
}
function edgeBox(m,flip,d,a,b,h,w,t){
 let q=(a+b)/2,L=b-a;
 return flip?box(m,d,h,q,t,w,L):box(m,q,h,d,L,w,t)
}
function section(i){
 const y=floors[i],rf=i===10,rect=rectangles(i),bay=floorBay(i);
 if(!i){
  // Continuous stone paving is a plaza object. The interior floor is flush at ±0.
  box('paving',0,-.119,0,240,.226,240).userData.plaza=true;
  box(soffit,0,-(slab+finishZone)/2,0,skin*2,slab-finishZone,skin*2);
  flat(top,0,-skin,skin,-skin,skin);
 }else{
  const holes=rf?[voidBox,well]:[voidBox,well,secondWell];
  const all=rect.concat(holes);
  const cut=k=>[...new Set(all.flatMap(r=>r.slice(k,k+2)))].sort((a,b)=>a-b);
  const X=cut(0),Z=cut(2);
  for(let a=1;a<X.length;a++)for(let b=1;b<Z.length;b++){
   const l=X[a-1],r=X[a],back=Z[b-1],f=Z[b],x=(l+r)*.5,z=(back+f)*.5;
   if(holes.some(q=>inside(x,z,q))||!rect.some(q=>inside(x,z,q)))continue;
   const outside=Math.max(Math.abs(x),Math.abs(z))>skin;
   box(soffit,x,y-(slab+finishZone)/2,z,r-l,slab-finishZone,f-back);
   // Return the deep top screen to the facade with a closed soffit.
   // The formwork grid and the slab edge on the storey below coincide.
   if(outside&&bay?.drop>2)box(soffit,x,y-bay.drop+.116,z,r-l,.094,f-back);
   flat(rf||outside?mat('terrazzo',0xaeb4bc):top,y,l,r,back,f);
  }
  for(const [flip,d,a,b,s] of perimeter(i)){
   const out=bay&&Math.abs(d)!==skin;
   const E=(m,off,h,w,t,margin=0)=>edgeBox(m,flip,d+off*s,a+margin,b-margin,y+h,w,t);
   if(out){
    const {wall:h,drop}=bay;
    E(con,-.102,(h-drop)*.5,h+drop,.212);
    // A top flashing and continuous drip edge protect the exposed faces.
    E(charcoal,-.106,h+.009,.018,.22);
    E(joint,-.108,-.01-drop,.02,.191);
    // Shadow gap at a cold joint, behind the protective flashing.
    if(h>0)E(joint,.004,h-.063,.009,.003,.012);
    if(b-a>.69){
     // Recess light under the slab, leaving a shadow joint just inside the fascia.
     const h=drop>2?-drop+.069:-slab;
     E(charcoal,-.396,h-.012,.024,.061,.225);
     E(warm,-.396,h-.028,.009,.026,.236);
     for(let j=0,n=Math.ceil((b-a)/2.62);j<n;j++){
      const m=a+(b-a)*(j+.5)/n,p=d-s*.453;
      light(flip?p:m,y+h-.165,flip?m:p,0xffb364,.88,4.32)
     }
    }
   }else{
    E(mat('steel',0x8996a1,{roughness:.25}),0,-.09,.18,.046);
    E(charcoal,.024,-.168,.018,.012);
   }
   if(rf||out&&bay.glass>0){
    let h=out?bay.wall:0,p=d-s*.088;
    const A=a+((rf||Math.abs(a)>skin)?.088:0),B=b-((rf||Math.abs(b)>skin)?.088:0);
    railing(...(flip?[p,A,p,B]:[A,p,B,p]),y+h,0,rf?1.20:bay.glass);
   }
  }
  if(rf)skylight();
  const [l,r,b,f]=voidBox;
  for(const [x,z,xx,zz] of [[l,b,r,b],[l,f,r,f],[l,b,l,f],[r,b,r,f]]){
   const L=Math.hypot(xx-x,zz-z);
   box('alloy',(x+xx)*.5,y-.078,(z+zz)*.5,xx-x||.046,.163,zz-z||.046);
   pipe(warm,[x,y-.155,z],[xx,y-.155,zz],.012,6);
   railing(x,z,xx,zz,y);
   if(x===l&&xx===l)light(x-.128,y-.32,.04,0xffbf7a,.43,3.18);
  }
 }
}
// Module centres stay vertically aligned except at openings. Split each
// fixed light field into equal panes, with no intermediate transoms.
function facade(i){
 const y=floors[i],doors=!i?{F:entry}:floorBay(i)?.doors||{};
 for(const [side,a] of [['F',0],['R',1],['B',2],['L',3]]){
  const door=doors[side]===undefined?null:doors[side]*((a===0||a===3)?1:-1);
  group(0,y,0,a*Math.PI/2,()=>{
   let cuts=[-skin];
   function span(b){
    const x=cuts.at(-1),n=Math.max(1,Math.round((b-x)/1.91));
    for(let k=1;k<=n;k++)cuts.push(x+(b-x)*k/n);
   }
   const z=skin,half=i?(side==='R'?.53:.633):.96;
   if(door!==null){span(door-half);cuts.push(door+half)}
   span(skin);
   for(let k=0;k<cuts.length-1;k++){
    const u=cuts[k],v=cuts[k+1],x=(u+v)/2,w=v-u;
    const high=i===0,h=floorHeight(i)-slab;
    for(const U of k===cuts.length-2?[u,v]:[u]){
     box(charcoal,U,h/2,z-.027,high?.048:.034,h,.096);
     box('alloy',U,h/2,z+.027,.021,h,.013);
    }
    if(door!==null&&Math.abs(x-door)<.01){
     const dh=i?2.38:2.72;
     box('alloy',x,.009,z,w,.018,.15);
     box(charcoal,x,dh,z,w,.092,.152);
     box('steel',x,dh-.018,z+.079,.212,.034,.047);
     panel(x,(h+dh+.045)*.5,z,w-.029,h-dh-.045);
     for(const s of [-1,1]){
      const L=x+s*(w*.75-.037);
      panel(L,(dh-.033)/2,z-.092,w*.5,dh-.058);
      box(charcoal,x+s*(w*.5-.044),(dh-.03)/2,z-.092,.031,dh-.04,.042);
      const r=x+s*(w*.5+.076);
      cyl(champagne,r,.92,z-.161,.014,.014,.641,10);
      for(const k of [.65,1.19])box(champagne,r,k,z-.131,.023,.026,.087)
     }
     continue;
    }
    panel(x,h/2,z,w-.023,h-.024);block(x,z,w,.081);
    for(const S of [-1,1]){
     const edge=x+S*(w/2-.018);
     box(joint,edge,h/2,z,.008,h-.024,.032);
     box('alloy',edge-S*.004,h/2,z+.016,.005,h-.024,.004);
    }
    box('alloy',x,.014,z,w,.028,.064);
    box(charcoal,x,h-.014,z,w,.028,.064);
   }
  });
 }
}
const columnAxes=[[-3.56,3.56],[3.37,3.59]];
function column(i){
 const y=floors[i],h=floorHeight(i)-slab;
 for(const [x,z] of columnAxes){
  box(con,x,y+h/2,z,.34,h,.34);
  for(const k of [.041,h-.033])box('alloy',x,y+k,z,.345,.066,.345);
  blocks.push([x,z,.35,.35,y]);
 }
}
function lighting(i){
 const y=floors[i],h=floors[i+1]-slab;
 if(!i){
  for(const [x,z] of columnAxes){
   const u=x-Math.sign(x)*.38;
   cyl(charcoal,u,.016,z,.094,.11,.032,16);
   cyl(warm,u,.034,z,.073,.073,.008,16);
   light(u,.166,z,0xffaf5b,1.46,4.15);
  }
  for(const x of [-2.36,1.77]){
   const z=2.78;
   cyl(charcoal,x,h-.056,z,.071,.071,.112,16);
   cyl(line,x,h-.115,z,.061,.061,.008,16);
   light(x,h-.31,z,0xffcf8b,1.94,5);
  }
  for(const x of [-1.79,.13]){
   box(charcoal,x,1.36,skin+.081,.075,2.72,.064);
   box(line,x,1.36,skin+.118,.019,2.64,.022);
   light(x,1.32,skin-.24,0xffc178,1.06,3.47);
   light(x,.24,skin+.21,0xffbd6b,.91,3.6);
  }
 }
 // Concealed ceiling channels stop short of the stair and the central well.
 const energy=[1.21,.98,1.08,.82,.97,.89,.82,.98,.85,.92][i];
 for(const [x,z,w] of [[-2.07,3.22,2.16],[1.34,3.22,3.89],[-.32,-1.62,1.82],[-1.43,i?2.147:1.71,2.18],[1.51,i?2.653:2.32,3.13]]){
  box(charcoal,x,h-.018,z,w,.036,.056);
  box(i%3?warm:line,x,h-.039,z,w-.023,.012,.026);
  light(x,h-.21,z,i%3?0xffbf77:0xffce8c,energy,5.05);
 }
 for(const s of [-1,1]){
  let l=s>0?(i?2.575:2.24):(i?2.16:1.68);
  const end=3.16;
  box('alloy',s*3.22,h-.027,(end+l)*.5,.058,.054,end-l);
  for(let z=l+.5;z<end;z+=1.57){
   cyl(charcoal,s*3.22,h-.078,z,.039,.052,.079,12);
   cyl(line,s*3.22,h-.12,z,.045,.044,.009,12);
   light(s*3.22,h-.22,z,0xffc47e,energy*.46,4.12);
  }
 }
}
function signage(){
 const c=document.createElement('canvas');c.width=1024;c.height=2048;
 const ctx=c.getContext('2d');
 for(let j=0;j<11;j++){
  const x=(j%2)*512,z=Math.floor(j/2)*320;
  ctx.fillStyle='#282a2c';ctx.fillRect(x,z,512,320);
  ctx.fillStyle='#dfc19e';ctx.font='300 158px Helvetica Neue';ctx.fillText((j===10?'RF':('0'+(j+1)).slice(-2)),x+42,z+191);
  ctx.fillStyle='#ebe2cd';ctx.font='500 29px Helvetica Neue';ctx.fillText(j===0?'L O B B Y':j===10?'R O O F':j===9?'L O U N G E':'S T U D I O',x+50,z+262);
  ctx.strokeStyle='#cfaa7c';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(x+388,z+208);ctx.lineTo(x+388,z+118);ctx.moveTo(x+345,z+157);ctx.lineTo(x+388,z+115);ctx.lineTo(x+431,z+157);ctx.stroke();
 }
 const m=new T.CanvasTexture(c);m.colorSpace=T.SRGBColorSpace;
 return (i,x,y,z,a=0)=>{
  const g=new T.PlaneGeometry(.408,.255),uv=g.attributes.uv;
  for(let j=0;j<4;j++)uv.setXY(j,(i%2+uv.getX(j))*.5,1-(Math.floor(i/2)+1-uv.getY(j))*320/2048);
  mesh(mat(m,0xffffff,{emissive:0xffddbc,emissiveIntensity:.26}),g,x,y,z,0,a);
 };
}
export function building(){
 const sign=signage();
 for(let i=0;i<=10;i++){
  section(i);core(i,sign);
  if(i<10){column(i);facade(i);lighting(i)}
 }
 ribs();roof();
 group(0,0,0,0,()=>{for(const z of [5.65,8.14,15.29,-8.14]){
  box('iron',0,.002,z,26,.004,.087);
  for(let k=-1;k<=1;k++)box('alloy',0,.005,z+.026*k,26,.003,.008);
  for(let j=-65;j<=65;j++)box('alloy',j*.2,.006,z,.008,.004,.087)
 }}).userData.plaza=true;
 if(/bake|test/.test(location.search))window.shellData={entry,bays,floors,skin,slab,finishZone,fins,finZ,well,secondWell,secondStair,voidBox,stair,liftBox,crown,roofGlass,edges:floors.map((_,i)=>perimeter(i))};
}
