import * as T from 'three';

// Each row holds four complete point lights. Each face has a two-pixel
// overscan so the interpolation footprint stays inside the face at seams.
export async function loadShadow(){
  const r=await fetch('./assets/shadow.bin.gz');
  if(!r.ok)throw new Error('Lamp atlas unavailable: '+r.status);
  let bytes=await r.arrayBuffer();
  if(new Uint8Array(bytes)[0]===31){
    bytes=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  }
  // Prefix-sum the stored half-float bit differences, preserving every bit.
  const differential=new Uint8Array(bytes)[0]===83&&new Uint8Array(bytes)[1]===72;
  const values=new Uint16Array(bytes,differential?4:0),width=24*128;
  if(differential){
    for(let row=0;row<values.length;row+=width){
      let previous=0;
      for(let i=row;i<row+width;i++)values[i]=previous=(previous+values[i])&65535;
    }
  }
  const map=new T.DataTexture(values,width,values.length/width,T.RedFormat,T.HalfFloatType);
  map.magFilter=map.minFilter=T.NearestFilter;
  map.needsUpdate=true;
  return map;
}

export const shadowGLSL=`
uniform highp sampler2D shadowAtlas;
float lampShadow(int id,vec3 fromLamp,vec3 N,bool closeUp){
  float d=length(fromLamp);
  if(d<.15)return 1.;
  vec3 q=fromLamp+N*(.012+.011*d);
  vec3 a=abs(q);
  int face;
  vec2 uv;
  if(a.x>=a.y&&a.x>=a.z){
    face=q.x>0.?0:1;
    uv=q.zy/a.x;
  }else if(a.y>=a.z){
    face=q.y>0.?2:3;
    uv=q.xz/a.y;
  }else{
    face=q.z>0.?4:5;
    uv=q.xy/a.z;
  }
  int index=id*6+face;
  vec2 xy=uv*62.+63.5;
  float bias=.018+.016*d;
  // A separable quadratic B-spline removes blocky steps from the
  // shadow of individual rails. Stay within the two-pixel guard band.
  if(closeUp){
   vec2 local=xy-floor(xy+.5);
   vec2 lo=.5*(.5-local)*(.5-local),hi=.5*(.5+local)*(.5+local);
   vec2 mid=1.-lo-hi;
   ivec2 center=ivec2(index%24,index/24)*128+ivec2(xy+.5);
   float value=0.;
   for(int i=-1;i<=1;i++){
    ivec2 a=center+ivec2(0,i);
    vec3 row=vec3(texelFetch(shadowAtlas,a-ivec2(1,0),0).r,
                  texelFetch(shadowAtlas,a,0).r,
                  texelFetch(shadowAtlas,a+ivec2(1,0),0).r);
    vec3 hit=smoothstep(vec3(d-2.*bias),vec3(d-.25*bias),row);
    value+=(i<0?lo.y:i==0?mid.y:hi.y)*dot(hit,vec3(lo.x,mid.x,hi.x));
   }
   return .075+.925*value;
  }
  ivec2 base=ivec2(index%24,index/24)*128+ivec2(xy);
  vec4 depths=vec4(texelFetch(shadowAtlas,base,0).r,
                   texelFetch(shadowAtlas,base+ivec2(1,0),0).r,
                   texelFetch(shadowAtlas,base+ivec2(0,1),0).r,
                   texelFetch(shadowAtlas,base+ivec2(1,1),0).r);
  vec4 pass=smoothstep(vec4(d-2.*bias),vec4(d-.25*bias),depths);
  vec2 f=fract(xy);
  vec2 rows=mix(pass.xz,pass.yw,f.x);
  return .075+.925*mix(rows.x,rows.y,f.y);
}
`;
