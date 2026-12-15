// Content-defined chunks resynchronise after a mesh is added or removed.
// The key covers quantised world position and normal (1 mm and ~1°), not
// material UUIDs or array order elsewhere in the city.
function sections(geometry, visit){
  const p=geometry.attributes.position.array,n=geometry.attributes.normal.array;
  let first=0,key=2166136261;
  for(let i=0,k=0;i<p.length;i+=3,k++){
    const nx=(n[i]+32768)>>8,ny=(n[i+1]+32768)>>8,nz=(n[i+2]+32768)>>8;
    let h=Math.imul(Math.round(p[i]*1000),73856093)^Math.imul(Math.round(p[i+1]*1000),19349663)^Math.imul(Math.round(p[i+2]*1000),83492791);
    h=Math.imul(h^(nx|(ny<<8)|(nz<<16)),0x45d9f3b);
    h=Math.imul(h^(h>>>16),0x45d9f3b);
    key=Math.imul(key^h,16777619);
    if((h&127)===0||i+3===p.length||k-first>=8191){
      visit(first,k+1-first,key>>>0);
      first=k+1;key=2166136261;
    }
  }
}
const skip=b=>['glass','film'].includes(b.tex)||b.map?.name==='foliage';
export async function exportAO(bins){
  const metadata=[],payload=[];
  for(const b of bins){
    if(skip(b))continue;
    const chunks=[];
    sections(b.geo,(first,count,key)=>chunks.push([count,key]));
    const a=b.geo.attributes;
    metadata.push([b.nv,b.ni,chunks]);
    payload.push(a.position.array,a.normal.array,new Uint32Array(b.geo.index.array));
  }
  const body=new Blob([JSON.stringify(metadata)+'\n',...payload]);
  const resp=await fetch('/vertex',{method:'POST',body});
  if(!resp.ok)throw new Error('AO export error '+resp.status);
  console.log('Exported AO receivers',body.size);
}

export async function applyAO(bins,intensity=1){
  let bytes;
  try{
    const r=await fetch('./assets/vertex.bin.gz');
    if(!r.ok)return;
    bytes=await r.arrayBuffer();
    if(new Uint8Array(bytes)[0]===31)bytes=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  }catch(e){console.warn('Vertex AO was unavailable',e);return}
  const data=new DataView(bytes);
  if(data.byteLength<4||data.getUint32(0,true)!==0x314f4142)return;
  const lut=new Map(),raw=new Uint8Array(bytes);
  let matched=0,total=0;
  for(let pos=4;pos+6<=bytes.byteLength;){
    const key=data.getUint32(pos,true),size=data.getUint16(pos+4,true);
    if(pos+6+size>bytes.byteLength)return;
    lut.set(key*16384+size,pos+6);
    pos+=size+6;
  }
  for(const b of bins){
    if(skip(b))continue;
    total+=b.nv;
    const tint=b.geo.attributes.tint.array;
    sections(b.geo,(first,count,key)=>{
      const offset=lut.get(key*16384+count);
      if(offset===undefined||data.getUint16(offset-2,true)!==count)return;
      for(let j=0;j<count;j++){
        // Prebaked gain is already in the same square-root space as tint.
        const gain=1-intensity*(1-raw[offset+j]/255),k=4*(first+j);
        tint[k]=Math.round(tint[k]*gain);
        tint[k+1]=Math.round(tint[k+1]*gain);
        tint[k+2]=Math.round(tint[k+2]*gain);
      }
      matched+=count;
    });
  }
  console.log('Vertex AO',matched,'/',total);
}
