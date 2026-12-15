// Furniture and model displays. All dimensions in metres. The camera paths
// stay clear of the atrium and of the furniture footprints on each storey.
import * as T from 'three';
import {group,box,mesh,cyl,ball,beam,mat,block,light} from './kit.js';
import {planter} from './landscape.js';
import {floors,fins,finZ,crown,skin,bays} from './plan.js';
import {pipe} from './shell.js';

const {PI,sin,cos}=Math,S=[-1,1],tau=2*PI;
let seed=16342;
const random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
const vary=k=>k*(2*random()-1);
const black=mat(0x222326,0xffffff,{roughness:.32}),bronze=mat('steel',0xb38b56,{roughness:.24});
const white=mat('ceramic',0xeae6dd), oak=mat('wood',0xffefdb,{roughness:.45}),walnut=mat('darkwood',0xeacbb6,{roughness:.37});
const glow=(color,power)=>mat(color,0xffffff,{emissive:color,emissiveIntensity:power});
const shade=glow(0xffdeaa,3.7),bulb=glow(0xffeab9,11);
const inks=[0x794a37,0xc2824d,0xe8d6b6,0x536767,0x474643,0xe7e6dc];
const seat=[0xa16a44,0x8e8778,0x485452,0x51473d,0x61544d].map(c=>mat('cloth',c));
let ink;
// A single drawing atlas. Floor plans and the model catalogue are drawn at
// full resolution for close-up views beside the desks. No external images.
function graphics(){
 const cv=document.createElement('canvas');cv.width=2048;cv.height=1024;
 const c=cv.getContext('2d');
 for(let i=0;i<4;i++){
  c.save();c.translate(1024*(i%2),512*(i>>1));
  const pale=i%2,color=pale?'#303231':'#d5dfda',accent=pale?'#9c5935':'#bea379';
  const fill=(x,y,w,h,a=color)=>{c.fillStyle=a;c.fillRect(x,y,w,h)};
  const type=(s,x,y,h,a=color)=>{c.fillStyle=a;c.font='500 '+h+'px Helvetica,Arial';c.fillText(s,x,y)};
  fill(0,0,1024,512,pale?'#e5e0d4':'#202727');
  if(i<2){
   for(let k=0;k<38;k++)fill(47+k*24,36,1,440,color+'25');
   for(let k=0;k<19;k++)fill(47,36+k*24,913,1,color+'25');
   for(let k=0;k<2;k++){
    c.save();c.translate(75+k*365,84);
    const r=(x,z,w,d,g=3)=>{c.lineWidth=g;c.strokeStyle=color;c.strokeRect(x,z,w,d)};
    r(0,0,282,282);r(4,4,274,274,1);
    r(176,10,96,134);r(179,86,49,55);
    for(let j=0;j<11;j++)fill(232,34+j*9,37,1.5);
    if(k)r(87,107,58,63);
    for(const x of [8,264])for(const z of [8,138,264])fill(x,z,10,10);
    for(let j=0;j<4;j++)r(15+65*j,218,56,22,2);
    for(const h of [-16,297])fill(-18,h,320,1.75,accent);
    type(k?'05   /   +12.60':'01   /   ±0.00',0,351,21);
    c.restore();
   }
   fill(790,36,1,436);type('1 : 100',817,85,22,accent);
   for(let k=0;k<22;k++)fill(817,130+k*9,42+76*random(),2);
   type('A 01',809,445,57);
  }else{
   type(i===2?'S E C T I O N':'V O L U M E',56,96,40);
   type('01',51,445,128,accent);
   fill(56,136,405,2);
   for(let j=0;j<12;j++)fill(61,164+j*7,58+260*random(),2);
   for(let j=0;j<10;j++)fill(546+21*(j%3),61+40*j,364-16*(j%4),j%3?8:23);
   for(let j=0;j<4;j++)fill(703+42*j,33,9,439,accent);
  }
  c.restore();
 }
 ink=new T.CanvasTexture(cv);ink.colorSpace=T.SRGBColorSpace;ink.anisotropy=8;
}
function print(id,x,y,z,w,d,power=0,pitch=-PI/2){
 const g=new T.PlaneGeometry(w,d),u=g.attributes.uv;
 for(let i=0;i<4;i++)u.setXY(i,(id%2+.01+u.getX(i)*.98)*.5,((id<2?1:0)+.01+u.getY(i)*.98)*.5);
 mesh(mat(ink,0xffffff,{roughness:.48,emissive:0xdceaff,emissiveIntensity:power}),g,x,y,z,pitch);
}
// Rounded timber corners with rolled top and bottom edges, also used to loft
// a shallow, piped cushion. Provide physical UV scale and duplicate end caps.
function soft(m,x,y,z,w,h,d,corner=.03,r=.007){
 const pts=[],uv=[],idx=[],n=16;r=Math.min(r,h*.46,corner*.9);
 const ring=(level,inset)=>{
  for(let i=0;i<n;i++){
   const a=i>>2,b=(a+(i%4)/3)*PI/2;
   const X=(a===0||a===3?1:-1)*(w/2-corner)+(corner-inset)*cos(b);
   const Z=(a<2?1:-1)*(d/2-corner)+(corner-inset)*sin(b);
   pts.push(X,level-h*.5,Z);uv.push(X+.28*level,-Z+level);
  }
 };
 for(const [level,inset] of [[0,r],[r*.32,r*.18],[r,0],[h-r,0],[h-r*.32,r*.18],[h,r]])ring(level,inset);
 for(let j=0;j<5;j++)for(let i=0;i<n;i++){
  const a=j*n+i,b=j*n+(i+1)%n;idx.push(a,a+n,b,b,a+n,b+n);
 }
 for(let s=0;s<2;s++)for(let i=1;i<n-1;i++){
  const a=s*5*n;
  if(s)idx.push(a,a+i+1,a+i);else idx.push(a,a+i,a+i+1);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.setIndex(idx);g.computeVertexNormals();
 return mesh(m,g,x,y,z);
}
function lamp(x,y,z){
 // Bronze mushroom light with opal diffuser and radial spun-metal lip.
 cyl(black,x,y+.012,z,.104,.106,.024,18);
 cyl(bronze,x,y+.033,z,.036,.091,.023,18);
 cyl(bronze,x,y+.177,z,.011,.014,.279,10);
 cyl(shade,x,y+.307,z,.105,.095,.041,20);
 cyl(bronze,x,y+.344,z,.064,.139,.055,24);
 cyl(black,x,y+.38,z,.016,.066,.021,20);
 cyl(bulb,x,y+.284,z,.082,.078,.011,18);
 light(x,y+.216,z,0xffc486,.255,1.75);
}
function folio(x,y,z,n=2){
 group(x,y,z,vary(.13),()=>{
  for(let j=0;j<n;j++){
   const h=j*.032;
   group(0,h,0,vary(.1),()=>{
    const c=inks[Math.floor(random()*inks.length)];
    box(c,0,.016,0,.295,.032,.207);
    box(0xe4dbc8,.002,.016,0,.295,.026,.202);
    box(0x39352f,-.042,.016,.103,.089,.008,.003);
    if(j===n-1)print(random()>.48?2:3,0,.0325,0,.292,.205);
   });
  }
 });
}
function cup(x,y,z){
 cyl(0x775639,x,y+.002,z,.068,.068,.004,15);
 cyl(white,x,y+.048,z,.041,.036,.09,16);
 cyl(0x421d0d,x,y+.094,z,.037,.038,.003,16);
 mesh(white,new T.TorusGeometry(.025,.005,4,10),x+.041,y+.053,z);
}
function laptop(x,y,z,large=false){
 const silver=mat('steel',0xb7b8b8,{roughness:.42});
 const W=large?.525:.342,H=W*.592,a=large?-.096:-.242;
 const base=large?.13:.016;
 if(large){
  soft(silver,0+x,y+.007,z-.067,.223,.014,.162,.013);
  box(silver,x,y+.123,z-.112,.056,.234,.024);
  soft(black,x,y+.009,z+.162,.358,.018,.123,.01);
  ball(black,x+.256,y+.014,z+.15,.033,.023,.052,7);
 }else{
  soft(silver,x,y+.008,z,.345,.016,.24,.013);
  box(black,x,y+.017,z-.029,.305,.003,.11);
  box(0x747779,x,y+.016,z+.066,.121,.002,.077);
 }
 const k=z+(large?.16:-.028);
 for(let j=-6;j<=6;j++)for(let i=-2;i<=2;i++){
  if(i===2&&Math.abs(j)<2)continue;
  box(0x424547,x+j*.022,y+.021,k+i*.0215,.02,.004,.019);
 }
 box(0x424547,x,y+.021,k+.043,.064,.004,.019);
 const yy=y+base+H/2,zz=z-.084+sin(a)*H/2;
 box(silver,x,yy,zz,W+.007,H+.009,.011,a);
 box(black,x,yy,zz+.006,W+.004,H+.007,.004,a);
 print(0,x,yy+.011*-sin(a),zz+.01,W-.012,H-.015,.6,a);
}
function chair(x,z,yaw,tone,task=false){
 group(x,0,z,yaw,()=>{
  block(0,0,.492,.524);
  if(task){
   cyl(black,0,.169,0,.041,.042,.238,10);
   cyl('steel',0,.305,0,.024,.025,.16,10);
   cyl(black,0,.365,0,.109,.069,.049,12);
   for(let j=0;j<5;j++){
    const u=.252*cos(j*tau/5),v=.252*sin(j*tau/5);
    beam(black,[0,.105,0],[u,.062,v],.033,.029);
    cyl(black,u,.028,v,.028,.028,.042,7,PI/2,j*tau/5);
   }
  }else{
   for(const u of S)for(const v of S){
    beam(walnut,[u*.19,.018,v*.179],[u*.144,.389,v*.13],.034,.036);
    cyl(bronze,u*.19,.014,v*.179,.02,.019,.028,6);
   }
  }
  soft(walnut,0,.395,0,.469,.032,.458,.107,.008);
  soft(tone,0,.441,0,.457,.072,.446,.101,.032);
  for(const s of S)beam(task?black:walnut,[.155*s,.36,-.136],[.179*s,.716,-.234],.029,.028);
  const curved=new T.CylinderGeometry(.304,.284,.235,14,1,true,PI-.929,1.858);
  const o=mesh(mat(task?'cloth':'wood',task?0x534f4a:0xc8b29e,{side:T.DoubleSide}),curved,0,.728,.035,.116);
  o.userData.uv=[.557,.23];
  soft(tone,0,.714,-.198,.4,.192,.074,.036,.022).rotation.x=-.139;
 });
}
function table(w,d,finish){
 block(0,0,w,d);
 soft(finish,0,.737,0,w,.046,d,.045,.008);
 box(black,0,.678,0,w-.18,.057,.129);
 for(const s of S){
  const x=s*(w/2-.162);
  box(black,x,.681,0,.051,.068,d-.122);
  for(const t of S){
   const z=t*(d/2-.128);
   beam(walnut,[x+s*.07,.031,z+t*.057],[x,.699,z],.068,.051);
   box(bronze,x+s*.069,.024,z+t*.057,.066,.048,.057);
  }
 }
}
function desk(x,z,yaw,detail=false){
 group(x,0,z,yaw,()=>{
  table(1.93,.79,oak);
  chair(-.109,.62,PI-.147,seat[2],true);
  group(-.118,.76,.024,detail?-.448:vary(.23),()=>laptop(0,0,0,!detail));
  folio(.688,.76,-.155,detail?3:2);
  cup(.259,.76,.177);
  lamp(-.738,.76,-.168);
  group(-.545,.76,.167,.156,()=>{
   box(0xf9f5ee,0,.002,0,.324,.004,.219);
   print(1,0,.0041,0,.313,.2);
   pipe(black,[.098,.008,.043],[.126,.008,-.115],.004,5);
  });
  cyl(black,.692,.821,.14,.048,.049,.122);
  for(let j=0;j<5;j++)pipe(j%2?bronze:walnut,[.69,.847,.141],[.69+vary(.041),.934+vary(.03),.14+vary(.043)],.004,6);
 });
}
function meeting(x,z,count){
 group(x,0,z,0,()=>{
  const w=count*.825;
  table(w,.76,walnut);
  soft(black,0,.761,0,w*.53,.005,.082,.016);
  for(let i=0;i<3;i++)box(bronze,(i-1)*w*.148,.765,0,.203,.004,.051);
  for(let j=0;j<count;j++)for(const s of [1]){
   const u=(j+.5-count*.5)*.825;
   chair(u+vary(.03),s*(.621+vary(.009)),(s>0?PI:0)+vary(.034),seat[1]);
   group(u,.76,s*.242,s>0?0:PI,()=>{
    if(j===1&&s>0)laptop(.039,0,0);
    else if(j%2||s<0)folio(.032,0,0,1);
    else print(1,.031,.001,0,.379,.216);
    if((s<0||j)&&j!==1)cup(-.237,0,.032);
   });
  }
 });
}
function sofa(x,z,yaw){
 group(x,0,z,yaw,()=>{
  block(0,0,1.697,.738);
  const fabric=mat('cloth',0xd3c4ac);
  for(const s of S)for(const t of S)cyl(black,s*.693,.093,t*.278,.023,.017,.186,8);
  soft(walnut,0,.193,0,1.673,.104,.741,.077,.023);
  for(const s of S){
   soft(fabric,.379*s,.332,.056,.749,.175,.651,.086,.044);
   soft(fabric,.379*s,.552,-.255,.749,.559,.171,.081,.035).rotation.x=-.143;
   soft(walnut,.795*s,.389,0,.084,.314,.718,.039,.022);
   soft(fabric,.795*s,.557,0,.106,.072,.726,.051,.025);
  }
  const pillow=soft(seat[0],.547,.582,-.082,.389,.351,.167,.08,.067);
  pillow.rotation.set(-.247,-.299,-.086);
 });
}
function teaTable(x,z){
 group(x,0,z,0,()=>{
  block(0,0,.847,.847);
  cyl(bronze,0,.023,0,.26,.265,.046,28);
  cyl(walnut,0,.184,0,.11,.20,.333,26);
  cyl(black,0,.331,0,.319,.12,.049,32);
  cyl(white,0,.372,0,.421,.404,.04,40);
  cyl(bronze,0,.355,0,.41,.408,.007,40);
  folio(.142,.392,.046);
  cup(-.15,.392,-.084);lamp(-.102,.392,.177);
 });
}
function reception(){
 group(1.792,0,3.215,0,g=>{
  g.scale.x=.845;
  block(0,0,2.14,.783);
  box(walnut,0,.432,0,1.979,.864,.64);
  box(bronze,0,.102,.31,1.959,.184,.017);
  box(shade,0,.155,.328,1.953,.025,.015);
  for(let i=-20;i<=20;i++)box(oak,i*.05,.506,.329,.035,.681,.045);
  soft(white,0,.876,0,2.126,.073,.741,.068,.013);
  box(bronze,0,.833,.351,2.008,.009,.031);
  group(.266,.913,0,PI-.083,()=>laptop(0,0,0,true));
  lamp(-.818,.913,.092);folio(-.428,.913,.122);
  // Standing reception keeps the rear aisle accessible.
 });
 planter(.419,0,3.168,.49);
}
function exhibit(x,z,yaw,study=0){
 group(x,0,z,yaw,()=>{
  block(0,0,1.286,.754);
  box(black,0,.065,0,1.107,.13,.604);
  box(shade,0,.119,0,1.116,.019,.611);
  soft(white,0,.447,0,1.242,.647,.713,.024,.005);
  soft(bronze,0,.771,0,1.25,.012,.722,.024,.004);
  soft(walnut,0,.797,0,1.276,.043,.751,.024,.005);
  box(oak,0,.846,0,1.21,.055,.68);
  if(!study){
   // Exhibit model built from the same schedule at 1:42.
   const card=mat('paper',0xf8f6ea);
   group(-.174,.873,0,-.388,()=>{
    box(walnut,0,.012,0,.397,.024,.397);
    const m=1/42;
    for(const y of floors)box(card,0,.026+y*m,0,2*skin*m,.005,2*skin*m);
    box(oak,.047,.387,-.034,.065,.727,.096);
    for(const s of S)for(const t of S)box(bronze,.083*s,.389,.083*t,.007,.728,.007);
    for(const x of fins){
     for(const s of S)box(oak,x*m,.026+crown*m/2,s*finZ*m,.008,crown*m,.012);
     box(oak,x*m,.026+crown*m,0,.008,.009,finZ*2*m);
    }
    for(const {floor,ext:[l,r,b,f],wall,drop} of bays){
     box(card,(l+r)*.5*m,.026+(floors[floor-1]+(wall-drop)/2)*m,(b+f)*.5*m,(r-l)*m,(wall+drop)*m,(f-b)*m);
    }
   });
   print(1,.333,.874,.052,.408,.238);
  }else{
   for(let j=0;j<5;j++){
    const m=[oak,walnut,bronze,'concrete','steel'][(j+study)%5],x=(j-2)*.205;
    box(m,x,.893,.134,.183,.04,.226);
    box(m,x,1.046,-.126,.183,.364,.045,-.118);
    box(black,x,.906,-.142,.161,.069,.082);
   }
  }
 });
}
function consoleTable(n){
 group(1.61,0,3.44,PI,()=>{
  block(0,0,1.64,.412);
  soft(walnut,0,.477,0,1.64,.56,.401,.024);
  for(const s of S){
   box(black,s*.619,.122,0,.052,.245,.292);
   box(oak,s*.408,.46,.205,.79,.47,.019);
   box(bronze,s*.082,.542,.219,.087,.012,.041);
  }
  lamp(n%2?.53:-.52,.757,-.02);folio(n%2?-.34:.29,.758,.04,3);
 });
}
export function interior(){
 seed=16342;graphics();
 reception();exhibit(-2.431,3.026,.29);
 for(let n=2;n<=9;n++){
  group(0,floors[n-1],0,0,()=>{
   if([2,5,8].includes(n)){
    desk(-1.812,3.342,PI,n===5);
    planter(-3.091,0,3.149,.531);
   }else if(n===3||n===7)meeting(-1.479,2.833,2);
   else if(n===9||n===4)exhibit(-2.082,2.965,.247,n%2);
   if(n===6){
    planter(-3.04,0,3.092,.58,'fern');
    planter(-.471,0,3.31,.727);
    desk(2.325,2.901,0);
   }else if(n===2)exhibit(2.114,3.282,.03,1);
   else consoleTable(n);
   if(n===3||n===7||n===4||n===9)planter(-3.097,0,3.147,.49,n===3?'fern':'tree');
  });
 }
 group(0,floors[9],0,0,()=>{
  meeting(1.705,2.873,3);
  sofa(-.314,2.898,-PI/2);teaTable(-1.852,3.239);
  planter(-2.944,0,3.285,.48);
  planter(3.222,0,2.783,.719,"fern");
 });
}
