import {shadowGLSL} from './shadow.js';
import {floors,skin,finZ,fins,crown,well,secondWell} from './plan.js';
const glNumber=x=>x.toFixed(5);
// All shading before the display pass is scene-linear Rec.709.
export const common=`
uniform float dusk,probeBlend,morning,blue,lamps,beam,day,clockTime,torch,shafts,reflectOn,gi;
uniform vec3 solar,eye,forward;
uniform mat4 lightMatrix,mirrorMatrix;
uniform sampler2D noiseMap,skyMap,mirrorMap;
uniform highp sampler2DShadow sunMap;
const float pi=3.14159265;
const float groundHeight=${glNumber(floors[1])},storeyHeight=${glNumber(floors[2]-floors[1])};
const float skin=${glNumber(skin)},portal=${glNumber(finZ)},crownY=${glNumber(crown)};
const vec4 blades=vec4(${fins.map(glNumber).join(',')});
const vec4 stairBox=vec4(${well.map(glNumber).join(',')});
const vec4 stairB=vec4(${secondWell.map(glNumber).join(',')});
float floorLevel(float y){
 return clamp(1.+floor((y+.0001-groundHeight)/storeyHeight),0.,10.);
}
float datum(float level){
 return level<.5?0.:groundHeight+(level-1.)*storeyHeight;
}
vec3 unitOrUp(vec3 v){
 float d=dot(v,v);
 return d>1.e-13?v*inversesqrt(d):vec3(0.,1.,0.);
}
float sat(float a){return clamp(a,0.,1.);}
float luma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
float square(float a){return a*a;}
float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
vec3 sunColor(){
 vec3 tint=mix(vec3(1.,.627,.289),vec3(1.,.738,.49),morning);
 return mix(tint,vec3(1.,.884,.75),day)*mix(10.9,8.9,morning)*beam*(1.+day*.31);
}
float ignition(float seed,vec3 p){
 float indoor=1.-smoothstep(5.,6.2,max(abs(p.x),abs(p.z)));
 float threshold=seed*.47;
 return mix(.12+.65*indoor,1.,smoothstep(threshold,threshold+.47,lamps));
}
float visibility(vec3 P,vec3 N){
 if(beam<=0.)return 1.;
 vec3 p=(lightMatrix*vec4(P+N*.018,1.)).xyz*.5+.5;
 if(max(abs(p.x-.5),abs(p.y-.5))>.498)return 1.;
 p.z-=.000036;
 vec2 b=vec2(.000117,.000158);
 return 1.*.25*(texture(sunMap,p+vec3(b,0.))+texture(sunMap,p-vec3(b,0.))+texture(sunMap,p+vec3(b.x,-b.y,0.))+texture(sunMap,p+vec3(-b.x,b.y,0.)));
}
vec3 sky(vec3 dir){
 vec2 uv=vec2(atan(dir.z,-dir.x)/(2.*pi)+.505,clamp(asin(clamp(dir.y,-1.,1.))*(.415+.183*abs(dir.y))+.012,.029,.998));
 vec3 col=textureLod(skyMap,uv,0.).rgb;
 col=mix(col,max(col*1.67-vec3(.073,.22,.352),vec3(.035,.125,.26)),(1.-smoothstep(.04,.46,dir.y))*.35*blue);
 float theta=length(dir-solar),halo=exp(-3.*theta);
 float alt=smoothstep(.05,.72,dir.y);
 float glow=(1.-alt)*(1.-alt);
 vec3 sunTint=mix(vec3(1.,.60,.225),vec3(1.,.713,.492),morning);
 vec3 cloud=mix(col,col*mix(vec3(1.,.746,.485),vec3(.91,.843,.864),morning),.78*(1.-alt)*(1.-day));
 cloud*=mix(1.05,.47,smoothstep(.15,.73,dir.y));
 vec3 late=cloud*mix(vec3(1.13,.996,1.22),vec3(.78,.988,1.214),morning);
 vec3 cobalt=col*vec3(.292,.41,.84)+vec3(.026,.046,.157)+glow*vec3(.181,.073,.054)*(.31+halo);
 vec3 night=col*vec3(.021,.041,.094)+vec3(.005,.011,.027);
 vec3 skyLight=mix(late,night,smoothstep(.0,1.,dusk));
 skyLight=mix(skyLight,cobalt,.92*blue);
 skyLight*=1.-alt*.255*blue;
 skyLight+=sunTint*(.049*glow+.75*halo+3.*exp(-12.*theta)+62.*(1.-smoothstep(.010,.015,theta)))*beam;
 skyLight+=vec3(.57,.144,.055)*glow*halo*(blue+.43*morning);
 return skyLight;

}
vec3 aerial(vec3 c,vec3 world){
 vec3 diff=world-cameraPosition;
 float d=length(diff);
 float mu=max(dot(diff/d,solar),0.);
 float distanceHaze=smoothstep(38.,136.,d);
 float density=mix(exp(-max(0.,world.y-3.)*.05),.83,distanceHaze);
 float fog=1.-exp(-max(0.,d-2.8)*(.0029+.00058*mu+.002*distanceHaze)*mix(.32,1.,smoothstep(5.,32.,d))*density);
 vec3 haze=mix(vec3(.107,.15,.228),vec3(.285,.308,.385),morning);
 haze=mix(haze,vec3(.008,.015,.039),dusk);
 haze+=mix(vec3(1.,.52,.19),vec3(1.,.72,.55),morning)*(.053*mu+.116*pow(mu,9.))*(1.-dusk+.25*blue);
 fog*=1.+.29*morning+.075*blue;
 return mix(c,haze,clamp(fog,0.,.92));
}
vec3 mirrorSample(vec3 p,vec2 wave,float blur){
 vec4 q=mirrorMatrix*vec4(p,1.);
 vec2 uv=clamp(.5+.5*q.xy/q.w+wave,.002,.998);
 vec2 o=vec2(0.,.0017*blur);
 vec3 a=textureLod(mirrorMap,uv,blur).rgb;
 vec3 b=textureLod(mirrorMap,uv+o,blur+.28).rgb+textureLod(mirrorMap,uv-o,blur+.28).rgb;
 return .50*a+.25*b;
}
`;
export const vert=`
attribute vec4 tint,glow,flow;

uniform float clockTime;
varying vec3 wp,norm,em;
varying vec2 tex;
varying vec4 base;
varying float relief,seed;
void main(){
 tex=uv;
 wp=position;norm=normal;seed=flow.w/30000.;
 if(flow.x==2.){
  float sway=sin(clockTime*.94+wp.x*.37+wp.z*.35)+.35*sin(wp.x+clockTime*2.71);
  wp.xz+=vec2(.024,.015)*sway*(1.-fract(uv.y*2.));
 }
 base=vec4(tint.rgb*tint.rgb,tint.a);
 em=16.*glow.rgb*glow.rgb;relief=glow.a*2.;
 gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}`;
export const frag=common+shadowGLSL+`
varying vec3 wp,norm,em;
varying vec2 tex;
varying vec4 base;
varying float relief,seed;
#define ENVMAP_TYPE_CUBE_UV
#define CUBEUV_MAX_MIP 7.0
#define CUBEUV_TEXEL_WIDTH 0.002604166667
#define CUBEUV_TEXEL_HEIGHT 0.001953125
#include <cube_uv_reflection_fragment>
uniform sampler2D env;
uniform vec3 probeCentre,boxMin,boxMax,probeGain;
uniform highp sampler2DShadow torchMap;
uniform mat4 torchMatrix;
uniform sampler2D contactMap,albedo,nr,lightGrid,lightData;
uniform float planeY,metal,graphics,concrete,highQuality;
uniform vec2 clipSide,wallPlane;
#ifdef GLAZING
 uniform sampler2D wallMap,sideMap,ceilingMap;
 uniform mat4 ceilingMatrix;
 uniform float ceilingY;
 uniform mat4 wallMatrix,sideMatrix;
 uniform float wallActive,sideActive;
#endif
uniform highp sampler3D fieldA,fieldB;
uniform float cut,clipY,clipAbove,hasMap,street;
#ifdef GLAZING
// Two displaced samples give a weak second image from the inner lite.
// Use a small, pane-local bow and a reduced shift for distant speculars.
vec3 doubleImage(sampler2D source,mat4 projection,vec3 point,vec3 tangent,vec2 bow,vec3 fallback){
 vec4 a=projection*vec4(point,1.);
 vec4 b=projection*vec4(point+tangent*.032,1.);
 vec2 uv=.5+.5*a.xy/a.w+bow;
 vec2 uv2=.5+.5*b.xy/b.w+bow*.72;
 float fade=1.-smoothstep(.464,.50,max(abs(uv.x-.5),abs(uv.y-.5)));
 vec3 primary=textureLod(source,uv,.17).rgb;
 vec3 secondary=textureLod(source,uv2,.83).rgb;
 return mix(fallback,mix(primary,secondary,.21),fade);
}
// Sparse beads in world metres. The dark side and opposite glint of
// each cap fade together once the drop is smaller than a screen pixel.
vec3 drops(vec2 uv,float freq,float coverage){
 vec2 q=uv*freq,g=floor(q);
 float seed=hash(g+11.71);
 vec2 st=fract(q)-.18-.64*vec2(hash(g+12.1),hash(g.yx+.147));
 st.y*=.84+.31*hash(g-.541);
 float size=.041+.093*pow(hash(g*1.17),3.);
 float d=length(st)/size;
 float px=max(length(fwidth(q))*.48/size,.03);
 float weight=(1.-smoothstep(.48,1.95,px))*step(1.-coverage,seed);
 float cap=(1.-smoothstep(.79-px,1.0+px,d))*weight;
 float glint=1.-smoothstep(.04,.61+px,length(st/size-vec2(.26,-.43)));
 return vec3(cap,glint*cap,cap*smoothstep(.38,.98,d));
}
#endif
vec3 bump(vec3 N,vec2 delta){
 vec3 dp1=dFdx(wp),dp2=dFdy(wp);vec2 d1=dFdx(tex),d2=dFdy(tex);
 vec3 u=cross(dp2,N),v=cross(N,dp1);
 vec3 t=u*d1.x+v*d2.x,b=u*d1.y+v*d2.y;
 return unitOrUp(N+(t*delta.x+b*delta.y)*inversesqrt(max(1.e-16,max(dot(t,t),dot(b,b)))));
}
vec3 probe(highp sampler3D field,vec3 P,float y){
 // Match bake/cycles.py's receiver centres, including the offset from
 // the first X/Z cell centre and the +0.1875 m first vertical sample.
 // Clamp each half independently so bright sky cannot bleed across X.
 vec3 size=vec3(textureSize(field,0));
 vec3 coord=vec3(clamp(P.x*4.+size.x*.25,.5,size.x*.5-.5),P.z*4.+size.y*.5,P.y*4.-.25)/size;
 vec3 a=texture(field,coord).rgb,b=texture(field,coord+vec3(.5,0.,0.)).rgb;
 return mix(b*b,a*a,y*.5+.5);
}
vec3 localReflection(vec3 R){
 if(any(lessThan(wp,boxMin))||any(greaterThan(wp,boxMax)))return R;
 vec3 limit=mix(boxMin,boxMax,step(vec3(0.),R));
 vec3 dz=abs(limit-wp)/max(abs(R),vec3(1.e-6));
 float t=min(dz.x,min(dz.y,dz.z));
 return unitOrUp(wp+t*R-probeCentre);
}
float spec(vec3 N, vec3 V, vec3 L, float rough){
 vec3 h=unitOrUp(L+V);
 float hn=sat(dot(N,h)),vh=sat(dot(V,h)),nv=sat(dot(N,V)),nl=sat(dot(N,L));
 float a=max(.007,pow(rough,4.));
 float f=.034+.966*pow(1.-vh,5.);
 return min(14.,a*f*.25/(square(hn*hn*(a-1.)+1.)*mix(nv,1.,rough*.41)*mix(nl,1.,rough*.41)));
}
void main(){
 if(wp.y<clipY||wp.y>clipAbove||dot(clipSide,wp.xz-wallPlane)<-.004)discard;
 vec4 a=texture(albedo,tex);
 if(a.a<cut)discard;
 vec3 N=unitOrUp(norm)*(gl_FrontFacing?1.:-1.);
 vec3 P=wp+N*.153,V=normalize(cameraPosition-wp);
 vec3 macro=texture(noiseMap,(wp.xz+wp.y*vec2(.135,.731))*.104).rgb;
 vec3 micro=texture(noiseMap,(wp.xz+wp.y*vec2(.14,.98))*.72).rgb;
 vec3 surf=texture(nr,tex).rgb;
 vec3 al=base.rgb*mix(vec3(1.),a.rgb,hasMap);
 float rough=clamp(base.w+(surf.z-.62)*.43*min(1.,relief),.15,.99);
 vec2 delta=(surf.xy*2.-1.)*relief;
 float wet=0.;
 bool plaza=street>.5&&street<1.5;
 float nearest=floorLevel(wp.y+.5*storeyHeight);
 float track=datum(nearest);
 float above=abs(wp.y-track);
 if(plaza){
  // Rain fills depressions in the stone. Smooth water damps the grain
  // while retaining long-wavelength slope and some of the recessed grout.
  wet=smoothstep(.365,.611,macro.r*.32+macro.g*.41+micro.r*.22+micro.b*.05+.21*(.4-al.r));
  wet=.24+.76*smoothstep(.045,.87,wet);
  // The standing film breaks into shallower patches on high stones.
  al*=1.-wet*.42;delta*=.233-.216*wet;
  delta+=(micro.yz-.5)*.008+(macro.xy-.5)*.005;
  rough=mix(.58,.092,wet);
 }else if(street>1.5&&N.y>.85){
  rough=clamp(rough-.041+micro.r*.052,.14,.44);delta*=.55;
 }
 vec3 n=bump(N,delta);
 al*=clamp(1.+(macro.g-.5)*.19+(micro.b-.5)*.14+(micro.r-.5)*.11,.65,1.25);
 vec3 daylight=2.53*mix(probe(fieldA,P,n.y),probe(fieldB,P,n.y),probeBlend);
 float sun=visibility(wp,N);

  // Preserve a cool sheen on the extruded aluminium, with the specular
  // strip reflected from the sky over the edge of each cylindrical tube.
  vec3 envR=reflect(-V,n);
  float steelMask=smoothstep(.083,.37,al.r)*metal;
  vec3 skyStripe=vec3(.52,.67,.97)*(.18+pow(sat(.5+.5*envR.y),4.3))*(1.-dusk*.54);
  vec3 shopStrip=vec3(1.,.65,.39)*pow(max(0.,1.-abs(envR.y+.27)),27.)*(.49+.65*lamps);
 float nl=max(dot(n,solar),0.);
 float openSky=smoothstep(skin-.12,5.14,max(abs(wp.z),abs(wp.x)));
 float indirect=mix(.58+.50*lamps,1.185,openSky);
 vec3 diffuse=daylight*mix(.115,indirect,gi)+vec3(.006,.008,.012);
 vec3 specular=vec3(0.);
 vec3 direct=sunColor()*sun*nl;
 direct*=1.-.36*concrete*openSky*beam;
 specular+=spec(n,V,solar,rough)*direct;
 diffuse+=direct;
 // A broad sky lobe for vertical concrete. The irradiance grid stores Y
 // hemispheres, so an outward normal also needs a horizontal sky term.
 float reach=max(abs(wp.x),abs(wp.z));
 float outside=smoothstep(skin-.10,skin+.41,reach);
 float edgeLight=outside*sat(.48+.52*dot(N.xz,wp.xz/max(1.,length(wp.xz))));
 vec3 cool=mix(vec3(.376,.478,.70),vec3(.018,.028,.066),dusk*dusk);
 diffuse+=cool*(edgeLight*(1.-.8*abs(N.y))*mix(.19,1.,concrete)+.068);
 if(concrete>.5&&abs(N.y)<.15){
  // Grazing skylight and the rain-darkened lower band at exposed RC faces.
  vec2 wall=vec2(abs(N.x)>.7?wp.z:wp.x,wp.y);
  vec3 runoff=texture(noiseMap,wall*vec2(.305,.024)).rgb;
  float patina=smoothstep(.42,.81,.58*runoff.g+.42*runoff.r);
  al*=1.-outside*(.163*patina+.12*exp(-wp.y*3.));
  diffuse+=cool*edgeLight*(.12+.43*sat(-N.x));
  // Directional afterglow from the clear western horizon.
  diffuse+=vec3(.67,.685,.715)*edgeLight*sat(-N.x)*blue*smoothstep(4.4,9.2,wp.y);
 }
 if(concrete>.5&&abs(abs(wp.z)-portal)<.257&&any(lessThan(abs(wp.x-blades),vec4(.181)))){
  float along=abs(abs(wp.z)-(portal+.163));
  float uplight=1.83*exp(-wp.y*.87)+.27*exp(-abs(crownY-.21-wp.y));
  float glow=exp(-along*12.)*max(0.,-N.x);
  diffuse+=vec3(1.,.389,.099)*(uplight+glow*1.42)*(.58+.54*lamps);
 }

 if(cut>0.){
  float crown=smoothstep(1.8,9.,wp.y);
  diffuse+=sunColor()*sun*.156+vec3(.044,.057,.059);
  diffuse+=vec3(.085,.122,.19)*crown*(1.-dusk);
 }
 ivec2 cell=ivec2(clamp(floor(wp.xz*2.+vec2(48)),vec2(0.),vec2(95.)));
 float level=floorLevel(wp.y);
 float height=level<.5?groundHeight:storeyHeight;
 float band=clamp(floor(3.*(wp.y-datum(level))/height),0.,2.);
 cell.y+=96*int(level*3.+band);
 cell.x*=2;
 vec4 ids=texelFetch(lightGrid,cell,0);
 for(int i=0;i<8;i++){
  if(i==4){
   if(highQuality<.5)break;
   ids=texelFetch(lightGrid,cell+ivec2(1,0),0);
  }
  int id=int(ids[i%4]);
  if(id<0)break;
  vec4 p=texelFetch(lightData,ivec2(id,0),0),e=texelFetch(lightData,ivec2(id,1),0);
  vec3 L=p.xyz-wp;float d2=dot(L,L);
  L*=inversesqrt(d2+.00001);
  float facing=max(0.,dot(n,L));
  float s=square(sat(1.-d2/p.w))*facing/(.28+d2);
  if(s>.00001)s*=lampShadow(id,wp-p.xyz,N,highQuality>.5&&distance(wp,eye)<7.5&&clipY< -2.&&clipAbove>100.&&length(clipSide)<.01);
  vec3 energy=e.rgb*s*ignition(e.a,p.xyz)*(.59+.82*lamps);
  energy*=mix(vec3(1.),vec3(1.27,1.105,.946),1.-smoothstep(skin,5.24,max(abs(p.x),abs(p.z))));
  diffuse+=energy;
  specular+=energy*spec(n,V,L,rough);
 }
 if(torch>.1){
  vec3 t=eye-wp;float d=length(t);
  vec3 l=t/d;float beam=dot(-l,forward);
  vec4 shadowUV=torchMatrix*vec4(wp+N*.013,1.);
  vec3 f=shadowUV.xyz/shadowUV.w*.5+.5;
  f.z-=.00007;
  vec3 o=vec3(.0015,.0015,0.);
  float vis=.25*(texture(torchMap,f+o)+texture(torchMap,f-o)+texture(torchMap,f+vec3(o.x,-o.y,0.))+texture(torchMap,f+vec3(-o.x,o.y,0.)));
  vec3 power=mix(.095,1.,vis)*vec3(.59,.78,1.)*sat(dot(n,l))*(21.*smoothstep(.93,.998,beam)+8.*smoothstep(.80,1.,beam))/(d*d+1.);
  diffuse+=power;specular+=power*spec(n,V,l,rough);
 }
 if(reflectOn>.5&&rough<.86&&cut<.1){
  vec3 refl=reflect(-V,n);
  vec3 radiance=textureCubeUV(env,localReflection(refl),rough).rgb*probeGain;
  float fresnel=.031+.62*pow(1.-sat(dot(n,V)),5.);
  float weight=square(1.-rough)*1.68;
  float room=1.-step(5.03,reach);
  specular+=radiance*(fresnel+metal*.173)*weight*mix(1.-.42*dusk,1.,room)*mix(.49,1.,sat(3.5*daylight.b+.8*room));
 }
 #ifdef GLAZING
  vec3 dir=reflect(-V,n);
  vec3 radiance=reflectOn>.5?textureCubeUV(env,localReflection(dir),.115).rgb*probeGain:vec3(.033);
  float f=pow(1.-sat(dot(V,n)),5.);
  vec2 st=tex*2.;
  vec2 border=min(st,1.-st);
  float rimDist=min(border.x,border.y);
  vec3 tangent=V-dot(V,N)*N;
  vec2 bow=(st-.5)*max(0.,rimDist)*.009+(macro.gb-.5)*.0014+(micro.rg-.5)*.00058;
  float curtain=1.-step(.031,abs(reach-skin));
  float exterior=step(0.,dot(norm,V));

  float glassRail=step(skin+.046,reach);
  float west=sat(-N.x)*exterior;
  float opacity=.067+.06*curtain+.04*curtain*exterior+.70*f;
  opacity+=.043*glassRail+.083*west*blue;
  vec3 col;
  if(abs(N.y)>.94){

   if(abs(wp.y-ceilingY)<.012&&reflectOn>.5){
    radiance=doubleImage(ceilingMap,ceilingMatrix,wp,tangent,bow,radiance);
   }
   vec3 skyFill=sky(unitOrUp(vec3(dir.x,abs(dir.y),dir.z)));
   vec3 dust=texture(noiseMap,wp.xz*vec2(.61,.78)).rgb;
   vec3 bead=drops(wp.xz,27.3,.43)+drops(wp.xz+1.814,56.7,.27);
   float edge=1.-smoothstep(.003,.021,rimDist);
   float rim=1.-smoothstep(.001,.005,rimDist);
   float film=.55*dust.g+.25*dust.b+.20*macro.r;
   float stain=smoothstep(.54,.76,film);
   float mineral=smoothstep(.69,.94,dust.b)*(.34+stain);
   opacity=clamp(.34+.45*f+.21*edge+.1*stain+.38*bead.r,.25,.96);
   // Cooler transmission through the laminate, polished edge, and the
   // reflected top flanges, caps and sky seen past the slab perimeter.
   col=radiance*vec3(.51,.759,.92)*(.69+.33*f);
   col+=skyFill*vec3(.065,.139,.196)+vec3(.009,.047,.062)*(1.-.77*dusk);
   col+=vec3(.24,.30,.34)*(.13*stain+mineral)*(1.-.85*dusk);
   col=mix(col,vec3(.026,.162,.155)*(.98-.83*dusk),edge*.83);
   col+=vec3(1.,.892,.67)*(.91*bead.g+.13*bead.b)*(.28+.84*beam);
   col=mix(col,vec3(.014,.038,.049),rim*.79);
  }else{
   if(reflectOn>.5){
    if(abs(wp.z-wallPlane.y)<.023&&abs(N.z)>.99&&wallActive>.5){
     radiance=doubleImage(wallMap,wallMatrix,wp,tangent,bow,radiance);
    }else if(abs(wp.x-wallPlane.x)<.023&&abs(N.x)>.99&&sideActive>.5){
     radiance=doubleImage(sideMap,sideMatrix,wp,tangent,bow,radiance);
    }
    // At grazing angles the outdoor light saturates the front coating.
    // Keep the inner face clear, especially when looking through corners.
    if(exterior>.5&&dir.y>.0)
     radiance+=sky(dir)*smoothstep(0.,.32,dir.y)*(.16+.079*curtain+.55*glassRail+.30*west*blue);
   }
   float rim=1.-smoothstep(.001,.008,rimDist);
   opacity=min(.93,opacity+rim*.106);
   col=radiance*vec3(.719,.887,1.034)+specular*.07;
   col+=glassRail*vec3(.036,.088,.134)*(1.-.86*dusk);
   col=mix(col,vec3(.018,.083,.091),.47*rim);
   col+=sunColor()*pow(sat(dot(dir,solar)),760.)*sun*1.4;
  }
  gl_FragColor=vec4(aerial(col,wp),opacity);
 #else
 specular+=steelMask*(skyStripe+shopStrip)*(.74+.84*square(1.-abs(dot(n,V))));
 float contact=1.;
 if(above<.35&&reach<32.&&(track<1.||reach<5.05)){
  float nTile=nearest-1.;
  vec2 pos=track<1.?vec2(2048.+wp.x*32.,1024.+wp.z*32.):vec2(mod(nTile,4.)*1024.+512.+wp.x*96.,2560.+floor(nTile*.25)*1024.+wp.z*96.);
  vec2 coords=vec2(pos.x/4096.,1.-pos.y/5120.);
  if(track==0.&&max(abs(wp.x),abs(wp.z))>31.)coords=vec2(.01,.99);
  float density=texture(contactMap,coords).r;
  if(wp.x>stairBox.x&&wp.x<stairBox.y&&wp.z>stairBox.z&&wp.z<stairBox.w)density=1.;
  if(wp.x>stairB.x&&wp.x<stairB.y&&wp.z>stairB.z&&wp.z<stairB.w)density=1.;
  // Floor visibility does not apply to the faces of projecting concrete.
  float floorWeight=mix(.41,1.,smoothstep(.05,.85,N.y));
  floorWeight*=1.-smoothstep(skin-.08,skin+.03,reach)*(1.-smoothstep(.04,.76,N.y));
  contact=mix(1.,pow(density,1.68),(1.-smoothstep(.024,.205,above))*floorWeight);
 }
 vec3 rgb=(al*diffuse*(1.-.44*metal)+specular)*contact;
 rgb+=em*mix(vec3(1.),a.rgb,graphics)*ignition(seed,wp)*(.79+.16*dusk);
 if(street>.5&&reflectOn>.5&&clipY< -2.&&above<.04&&abs(track-planeY)<.01&&N.y>.8){
  float fresnel=.104+.782*pow(1.-sat(dot(n,V)),4.);
  vec3 reflected=mirrorSample(wp,clamp(delta*vec2(.089,.154),-.036,.036),plaza?.55+(1.-wet)*3.86:1.85+rough*4.);
  rgb=mix(rgb,reflected,(plaza?min(1.,wet*1.25):.41)*fresnel);
 }
 // Exposed metal spandrel caps pick up a broad reflected sky stripe.
 if(metal>.5&&abs(N.y)<.05&&abs(reach-skin-.02)<.045&&above<.203){
  vec3 band=sky(unitOrUp(vec3(envR.x,max(.12,envR.y),envR.z)));
  rgb+=band*((.19+.47*steelMask)*vec3(.76,.87,.96)+sat(-N.x)*vec3(.49,.4,.35)*(1.-dusk));
 }
 float sheen=plaza?wet*.44:(N.y>.84?max(0.,.6-rough):0.);
 gl_FragColor=vec4(aerial(rgb,wp),1.-sheen);
 #endif
 // A non-finite specular value in one texel otherwise pollutes the
 // reflection mip chain, and can remain in temporal history indefinitely.
 if(any(isnan(gl_FragColor))||any(isinf(gl_FragColor)))gl_FragColor=vec4(base.rgb*.12,1.);
 gl_FragColor.rgb=clamp(gl_FragColor.rgb,0.,160.);
}`;
export const screenVert=`
varying vec2 v;
void main(){gl_Position=vec4(position.xy,0.,1.);v=position.xy*.5+.5;}`;
export const temporal=common+`
varying vec2 v;
uniform vec2 pixel;
uniform sampler2D depth,rawImage,previous;
uniform mat4 inverseVP,prevVP,viewProj;
uniform float history,moving,phase,highQuality;
vec3 worldAt(vec2 q){
 vec4 p=inverseVP*vec4(q*2.-1.,texture(depth,q).r*2.-1.,1.);
 return p.xyz/p.w;
}
float ao(vec3 p,float d,float random,vec3 n){
 vec2 q=vec2(cos(random*6.283),sin(random*6.283));
 float obscurance=0.;float radius=min(95.,165./d);
 for(int i=0;i<10;i++){
  q=mat2(-.7374,.6755,-.6755,-.7374)*q;
  vec3 s=worldAt(v+q*pixel*(2.+radius*square((float(i)+.5)*.10)))-p;
  float r=length(s);
  obscurance+=max(0.,(dot(n,s)-.002)/max(.0001,r)-.085)*max(0.,1.-r*1.6);
 }
 return exp(-obscurance*.38);
}
void main(){
 vec3 p=worldAt(v),diff=p-eye;
 float d=length(diff),noise=fract(hash(gl_FragCoord.xy)+phase);
 vec3 dir=diff/d;
 vec4 lit=texture(rawImage,v);
 vec3 c=lit.rgb;
 vec3 surface=unitOrUp(cross(dFdx(p),dFdy(p)));
 // March only from glossy horizontal surfaces. Preserve the planar and
 // filtered environment contributions where screen data is missing.
 if(reflectOn>.5&&highQuality>.5&&lit.a<.92&&d<17.&&dir.y<0.){
  vec3 R=reflect(dir,surface);
  R.xz+=.036*(texture(noiseMap,p.xz*.92).yz-.5);
  float gain=(1.-lit.a)*(.11+.35*pow(1.-abs(dir.y),3.));
  for(int i=0;i<18;i++){
   float stride=.09*pow(1.337,float(i)+noise);
   vec4 q=viewProj*vec4(p+R*stride,1.);
   vec2 st=q.xy/q.w*.5+.5;
   if(q.w<0.||abs(st.x-.5)>.49||abs(st.y-.5)>.49)break;
   float delta=dot(p+R*stride-worldAt(st),forward);
   if(delta>.01&&delta<.14+.24*stride){
    float fade=1.-smoothstep(.39,.49,max(abs(st.x-.5),abs(st.y-.5)));
    vec3 hit=texture(rawImage,st).rgb;
    c+=min(hit,vec3(4.))*gain*fade;
    break;
   }
  }
 }
 if(d<39.&&highQuality>.5)c*=ao(p,d,noise,surface);
 float visibilitySum=0.;
 if(shafts>.5 && beam>.005){
  float len=min(d,38.);
  vec3 start=(lightMatrix*vec4(eye,1.)).xyz*.5+.5;
  vec3 ray=mat3(lightMatrix)*dir*(.5*len/20.);
  for(int i=0;i<20;i++){
   float f=float(i)+noise;
   visibilitySum+=texture(sunMap,start+ray*f)*exp(-.042*f*len/20.);
  }
  float mu=max(0.,dot(dir,solar));
  c+=vec3(1.,.622,.262)*(.055+pow(mu,7.)*2.13)*(visibilitySum*.05)*len*.0121*beam;
 }
 if(torch>.5)c+=vec3(.019,.029,.038)*smoothstep(.93,1.,dot(dir,forward))*min(1.,d*.25);
 vec4 h=prevVP*vec4(p,1.);vec2 oldUV=h.xy/h.w*.5+.5;
 if(moving<.1)oldUV=v;
 vec4 prev=texture(previous,oldUV);
 float blend=history;
 if(any(isnan(prev))||any(isinf(prev))||blend<.00001){prev=vec4(c,d);blend=0.;}
 if(h.w<0.||abs(oldUV.x-.5)>.5||abs(oldUV.y-.5)>.5)blend=0.;
 // Reject trails on both sides of a walking silhouette, including
 // disocclusions when the first-person camera itself is stationary.
 if(moving>.1||lit.a>1.5||abs(prev.a-d)>.08){
  vec3 a=texture(rawImage,v+vec2(pixel.x,0)).rgb,b=texture(rawImage,v-vec2(pixel.x,0)).rgb;
  vec3 u=texture(rawImage,v+vec2(0,pixel.y)).rgb,l=texture(rawImage,v-vec2(0,pixel.y)).rgb;
  prev.rgb=clamp(prev.rgb,min(c,min(min(a,b),min(u,l)))*.8,max(c,max(max(a,b),max(u,l)))*1.2+.014);
  blend=min(.76,blend)*exp(-abs(prev.a-d)/max(.12,d*.08));
 }
 if(lit.a>1.5)blend=min(.48,blend);
 gl_FragColor=vec4(mix(c,prev.rgb,blend),d);
}
`;
export const display=common+`
#include <tonemapping_pars_fragment>
varying vec2 v;
uniform sampler2D hdr;
uniform vec2 pixel,solarUV;
uniform float lens,sharpness,brightness,phase,hdrScale,aspect;
vec3 tap(vec2 p,float level){return textureLod(hdr,p,level).rgb;}
void main(){
 vec2 st=v-.5;
 float r2=dot(st,st);
 // Keep the full rectangular frame. Both chromatic offsets stay inside
 // the sensor at the farthest corner without a painted black mask.
 vec2 q=.5+st*(1.+lens*(.074*r2-.041));
 vec2 shift=st*(.0018*lens*r2);
 vec3 col=vec3(tap(q+shift,0.).r,tap(q,0.).g,tap(q-shift,0.).b);
 vec3 box=tap(q+vec2(pixel.x,0),0.)+tap(q-vec2(pixel.x,0),0.)+tap(q+vec2(0,pixel.y),0.)+tap(q-vec2(0,pixel.y),0.);
 col=max(col*.45,col+(col-.25*box)*sharpness);
 vec3 heat=vec3(0.);
 for(int i=2;i<8;i++){
  float l=float(i);vec2 o=exp2(l)*pixel*.69;
  vec3 b=.25*(tap(q+o,l)+tap(q-o,l)+tap(q+vec2(o.x,-o.y),l)+tap(q+vec2(-o.x,o.y),l));
  heat+=max(b-.362,vec3(0.))*.063;
 }
 vec2 diff=(q-solarUV)*vec2(aspect,1.);
 float ds=length(diff);
 if(beam>0.&&solarUV.x>0.&&solarUV.y>0.&&solarUV.x<1.&&solarUV.y<1.&&lens>.1){
  float strength=smoothstep(1.32,19.,luma(tap(solarUV,2.)));
  float rays=pow(abs(cos(5.*atan(diff.y,diff.x))),215.)*1.4+.22;
  col+=vec3(1.,.73,.31)*strength*rays*beam*exp(-ds*12.5)*2.46;
 }
 // Veiling glare from dust on the front element, strongest toward the light.
 vec2 filmUV=vec2(v.x*aspect,v.y);
 vec3 dust=texture(noiseMap,filmUV*1.48).rgb;
 float dirt=smoothstep(.73,.96,dust.b)*dust.r+.22*dust.g;
 col+=heat*(1.015+lens*(dirt-.12)*.84);
 col+=lens*vec3(.13,.095,.052)*beam*exp(-5.*ds)*dirt;
 col*=brightness/square(1.+lens*.365*r2);
 vec3 film=AgXToneMapping(col);
 film=mix(vec3(luma(film)),film,1.169);
 film=pow(max(film,vec3(0.)),vec3(1.33));
 if(hdrScale>1.)film+=max(col-1.,vec3(0.))/(col+5.)*2.5;
 vec3 outC=pow(film/hdrScale,vec3(.454545));
 outC=clamp(outC*1.105-.041,0.,1.);
 vec3 cp=fract(vec3(gl_FragCoord.xyx+phase)*.1031);
 cp+=dot(cp,cp.yzx+33.33);
 outC+=lens*(fract((cp.x+cp.y)*cp.z)-.5)*.016;
 gl_FragColor=vec4(outC,1.);
}`;
