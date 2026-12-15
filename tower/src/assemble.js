import * as T from 'three';
import {stage,lights,blocks,finishes} from './kit.js';
// Pack by texture, cell and draw distance. All vertices are in world coordinates.
// This also gives Cycles and the shadow pass exactly the visible triangle soup.
export function batch(){
 const bins=new Map();
 stage.updateMatrixWorld(true);
 let count=0;
 stage.traverse(o=>{
  if(!o.isMesh)return;
  const m=o.material,a=m.userData,g=o.geometry,e=o.matrixWorld.elements;
  if(!g.attributes.normal)g.computeVertexNormals();
  const tex=a.tex||'user',name=(m.map?.uuid||tex);
  const detail=o.userData.box?Math.max(...o.userData.box):o.userData.uv?Math.max(o.userData.uv[0]*.32,o.userData.uv[1]):2;
  let id=name+'/'+Math.floor(e[12]/16)+'/'+Math.floor(e[14]/16)+'/'+(detail<.38?'s':'b');
  if(tex==='user' || tex==='solid')id=name+'/'+Math.floor(e[12]/25)+'/'+Math.floor(e[14]/23);
  if(tex==='film'||tex==='glass'){
   // Sort the curtain wall, balustrades and skylights separately for alpha compositing.
   const horizontal=Math.abs(e[9])>.99,skin=Math.abs(Math.max(Math.abs(e[12]),Math.abs(e[14]))-3.84)<.13;
   id=name+'/'+(horizontal?'roof':skin?'skin':'rail')+'/'+Math.floor(e[12]/4)+'/'+Math.floor(e[14]/4)+'/'+Math.floor(e[13]/4);
  }
  let bin=bins.get(id);
  if(!bin){bin={name:id,tex,map:m.map,side:m.side,objs:[],nv:0,ni:0};bins.set(id,bin)}
  if(m.side===2)bin.side=2;
  bin.objs.push(o);bin.nv+=g.attributes.position.count;bin.ni+=g.index?.count??g.attributes.position.count;count++;
 });
 const v=new T.Vector3(),norm=new T.Matrix3();
 let tri=0;
 for(const b of bins.values()){
  const {nv,ni}=b, geo=b.geo=new T.BufferGeometry();
  const pos=new Float32Array(nv*3),nor=new Int16Array(nv*3),uv=new Float32Array(nv*2),tint=new Uint8Array(nv*4),emit=new Uint8Array(nv*4);
  const motion=new Int16Array(nv*4);
  const ix=nv<65535?new Uint16Array(ni):new Uint32Array(ni);
  let j=0,k=0;
  for(const o of b.objs){
   const g=o.geometry,m=o.material,d=m.userData,a=g.attributes,c=m.color,em=m.emissive||new T.Color(0),energy=m.emissiveIntensity||0;
   norm.getNormalMatrix(o.matrixWorld);
   const isTex=d.tex==='user'||d.tex==='film'||d.tex==='glass'||!d.tex;
   let u0=isTex?0:(j*.14213)%1,v0=isTex?0:(j*.084387)%1;
   const concrete=d.tex==='concrete';
   const grain=d.tex==='wood'||d.tex==='plank',dim=o.userData.box;
   let su=o.userData.uv?.[0]||1,sv=o.userData.uv?.[1]||1;
   const threshold=energy?ignition(...o.matrixWorld.elements.slice(12,15)):0;
   const n=a.position.count;
   for(let i=0;i<(g.index?.count??n);i++)ix[k++]=j+(g.index?g.index.array[i]:i);
   const varC=isTex?1:.94+.06*Math.sin(j*.1437);
   for(let i=0;i<n;i++,j++){
    if(b.map?.name==='foliage')motion[j*4]=2;
    if(energy)motion[j*4+3]=Math.round(threshold*30000);
    v.fromBufferAttribute(a.position,i).applyMatrix4(o.matrixWorld).toArray(pos,j*3);
    v.fromBufferAttribute(a.normal,i).applyNormalMatrix(norm).multiplyScalar(32767).toArray(nor,j*3);
    if(dim&&!isTex){
     su=i<8?dim[2]:dim[0];sv=i>=8&&i<16?dim[2]:dim[1];
    }
    let u=(a.uv?.getX(i)??0)*(isTex?1:su),vv=(a.uv?.getY(i)??0)*(isTex?1:sv);
    if(!isTex&&grain&&Math.abs(su)<Math.abs(sv)){let q=u;u=vv;vv=-q}
    if(concrete){
     const x=pos[3*j],y=pos[3*j+1],z=pos[3*j+2];
     uv[j*2]=(Math.abs(nor[3*j])>25000?z:x)/3.6;
     uv[j*2+1]=Math.abs(nor[3*j+1])>25000?z/1.8:y/2;
    }else{uv[j*2]=u0+u/(d.s||1);uv[j*2+1]=v0+vv/(d.t||1)}
    for(let l=0;l<3;l++){
     const f=l===0?'r':l===1?'g':'b';
     tint[4*j+l]=Math.min(255,Math.sqrt(c[f]*varC*(a.color?a.color.getComponent(i,l):1))*255);
     emit[4*j+l]=Math.min(255,Math.sqrt(em[f]*energy/16)*255);
    }
    tint[4*j+3]=Math.round(m.roughness*255);emit[4*j+3]=(d.b||0)*128;
   }
  }
  geo.setAttribute('flow',new T.BufferAttribute(motion,4));
  geo.setAttribute('position',new T.BufferAttribute(pos,3));
  geo.setAttribute('normal',new T.BufferAttribute(nor,3,true));
  geo.setAttribute('uv',new T.BufferAttribute(uv,2));
  geo.setAttribute('tint',new T.BufferAttribute(tint,4,true));
  geo.setAttribute('glow',new T.BufferAttribute(emit,4,true));
  geo.setIndex(new T.BufferAttribute(ix,1));geo.computeBoundingSphere();
  tri+=ni/3;delete b.objs;
 }
 stage.clear();console.log('Built',count,'objects',tri,'triangles',bins.size,'batches',lights.length,'lights',blocks.length,'obstacles');
 return [...bins.values()]
}
export function ignition(x,y,z){
 const seed=Math.sin(x*7.377+y*15.4+z*9.284)*891.77;
 return seed-Math.floor(seed);
}
const reflectance={concrete:[.43,.425,.41],steel:[.61,.62,.64],solid:[.83,.83,.83],film:[.75,.80,.9],glass:[.91,.95,.96],plaza:[.19,.20,.22],wood:[.22,.16,.11],plank:[.24,.17,.11],hemp:[.75,.75,.75],brick:[.2,.19,.16],mud:[.12,.1,.08],tile:[.48,.46,.4],lime:[.58,.55,.48],user:[.32,.28,.2]};
export async function exportWorld(bins){
 const chunks=[],data=[];
 for(const {geo,tex,nv,ni,name,map} of bins){
  if(map?.name==='foliage'||map?.name==='cutout')continue;
  const a=geo.attributes,vs=new Float32Array(nv*6),indices=new Uint32Array(geo.index.array);
  let used=0;
  for(let i=0;i<nv;i++){
   for(let j=0;j<3;j++){
    vs[6*i+j]=a.position.array[i*3+j];
    vs[6*i+3+j]=(a.tint.array[i*4+j]/255)**2*(reflectance[tex]?.[j]||.21);
   }
  }
  for(let i=0;i<ni;i+=3){
   let id=indices[i];
   if(a.glow.array[4*id]>24)continue;
   indices[used++]=id;indices[used++]=indices[i+1];indices[used++]=indices[i+2];
  }
  if(!used)continue;
  chunks.push([tex,nv,used]);data.push(vs,indices.subarray(0,used))
 }
 const blob=new Blob([JSON.stringify({lights,chunks})+'\n',...data]);
 const resp=await fetch('/export',{method:'POST',body:blob});
 if(!resp.ok)throw Error(resp.statusText);
 console.log('Exported',blob.size);window.exported=true;
}

// Audit before batching. Include luminous faces, transparent panes, fixtures,
// plants and furniture. Landscape and the forecourt are separate site works.
export async function exportAudit(offset,after){
 stage.updateMatrixWorld(true);
 const groups=new Map(),v=new T.Vector3();
 stage.children.forEach((root,k)=>{
  if((k>=offset&&k<after)||root.userData.plaza)return;
  root.traverse(o=>{
   if(!o.isMesh)return;
   const m=o.material,tex=(m.emissive?.getHex()?'glow-':'')+(m.userData.tex||'user');
   if(!groups.has(tex))groups.set(tex,{verts:[],ids:[]});
   const {verts,ids}=groups.get(tex),g=o.geometry,a=g.attributes.position,n=verts.length/6;
   for(let i=0;i<a.count;i++){
    v.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld);verts.push(v.x,v.y,v.z,0,0,0);
   }
   for(let i=0;i<(g.index?.count??a.count);i++)ids.push(n+(g.index?g.index.array[i]:i));
  });
 });
 const chunks=[],data=[];
 for(const [name,{verts,ids}] of groups){
  chunks.push([name,verts.length/6,ids.length]);data.push(new Float32Array(verts),new Uint32Array(ids));
 }
 const resp=await fetch('/audit',{method:'POST',body:new Blob([JSON.stringify({chunks})+'\n',...data])});
 if(!resp.ok)throw Error(resp.statusText);
}
