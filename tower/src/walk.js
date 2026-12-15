import {cycleSeconds,wrap,period,clockLabel,atmosphere} from './time.js';


import {blocks} from './kit.js';
import {enableAudio,audioFrame} from './sound.js';
import {makePresenter} from './edr.js';
const el=id=>document.getElementById(id);
const {sin,cos,abs,hypot,atan2,min,max,round}=Math,clamp=(a,b,c)=>max(b,min(a,c));
import {levelAt,floors,skin} from './plan.js';
import {floor,canWalk,inStairs} from './navigation.js';
export function walk({camera,canvas,render},cfg,views,compose){
 let state='intro',prior='intro',last=performance.now(),elapsed=0,yaw=0,pitch=0,touch=0;
 let step=0,speed=0,eye=1.55,y=0,vx=0,vz=0,reset=true,down=null;
 let resumeRate=1,startFov=68;
 let toastTime=0,presenter=null;
 const valid=(x,z)=>canWalk(x,z,y);

 const keys=new Set(),p=camera.position,focus=()=>document.pointerLockElement===canvas;
 const areas=el('place'),opts=el('settings'),hud=el('hud'),panel=el('intro');
 const status=(msg,duration=2)=>{
  el('hint').textContent=msg;el('hint').hidden=false;toastTime=elapsed+duration;
 };
 function selectStart(i){
  compose(views[i]);startFov=cfg.fov;y=floor(p.x,p.z,p.y-1.55);eye=p.y-y;
  pitch=camera.rotation.x;yaw=camera.rotation.y;vx=vz=step=speed=0;reset=true;
 }
 function restart(i){
  toastTime=0;selectStart(i);
 }
 function updateHUD(){
  hud.hidden=state!=='play'||!cfg.hints;
  if(hud.hidden)return;
  const label=clockLabel(cfg.dusk),rate=cfg.rate===1?'':cfg.rate===0?'時光暫停':cfg.rate+'×';
  if(el('hour').textContent!==label)el('hour').textContent=label;
  if(el('rateBadge').textContent!==rate)el('rateBadge').textContent=rate;
  const i=levelAt(y),onFlight=abs(y-floors[i])>.04;
  const zone=onFlight?'樓梯':i===10?'RF':!i&&max(abs(p.x),abs(p.z))>skin?'廣場':(1+i)+'F';
  const level=zone+'　'+(i===0&&!onFlight?'±':'+')+(onFlight?y:floors[i]).toFixed(2)+' m';
  if(el('level').textContent!==level)el('level').textContent=level;
  el('hint').hidden=elapsed>toastTime;
 }
 const sliders=['exposure','sharp','dusk'],toggles=['lens','body','flash','bounced','shafts','reflections','sound','hints','hdrMode'];
 function sync(){
  for(const key of sliders){
   const n=el(key);n.value=cfg[key];
   n.nextElementSibling.textContent=key==='exposure'?(cfg[key]>0?'+':'')+cfg[key].toFixed(2)+' EV':key==='sharp'?Math.round(cfg[key]*100)+'%':period(cfg.dusk)+' '+clockLabel(cfg.dusk).slice(-5);
  }
  for(const key of toggles)el(key).checked=!!cfg[key];el('quality').value=cfg.quality;el('rate').value=cfg.rate;
 }
 function mode(next){
  keys.clear();down=null;
  if(next==='paused')prior=state;
  state=next;reset=true;
  opts.hidden=next!=='paused';panel.hidden=next!=='intro';hud.hidden=next!=='play'||!cfg.hints;
  if(next!=='play'){
   if(focus())document.exitPointerLock();
   enableAudio(false);
   if(next==='paused'){sync();el('resume').textContent=prior==='intro'?'返回起點':'繼續探索'}
  }else{
   document.activeElement?.blur();requestLock();enableAudio(cfg.sound);
  }
 }
 const requestLock=()=>{
  if(focus())return;
  try{canvas.requestPointerLock?.()?.catch(()=>{})}catch{}
 };
 function look(x,z){
  yaw-=x*.002;pitch=clamp(pitch-z*.002,-1.46,1.44);touch=2;
 }
 function full(){
  if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
  else document.documentElement.requestFullscreen?.().catch(()=>status('瀏覽器未允許全螢幕'))
 }
 el('explore').onclick=()=>mode('play');el('options').onclick=()=>mode('paused');
 el('close').onclick=el('resume').onclick=()=>mode(prior);
 areas.onchange=()=>restart(+areas.value);
 el('restart').onclick=()=>{restart(+areas.value);mode('intro')};
 el('save').onclick=()=>{
  cfg.edr=false;for(let i=0;i<12;i++)render(cfg,elapsed,false);
  const a=document.createElement('a');a.download='層光-'+Date.now()+'.jpg';a.href=canvas.toDataURL('image/jpeg',.97);a.click()
 };
 for(const k of [...sliders,...toggles,'quality','rate'])el(k).oninput=e=>{
  cfg[k]=toggles.includes(k)?e.target.checked:+e.target.value;
  if(k==='rate'&&cfg.rate)resumeRate=cfg.rate;
  if(k==='sound')enableAudio(false);
  reset=true;sync();
 };
 el('hdrMode').disabled=true;el('hdrStatus').textContent='SDR 顯示';
 makePresenter(canvas,el('edr')).then(fn=>{
  if(fn){presenter=fn;el('hdrMode').disabled=false;el('hdrStatus').textContent='延伸動態範圍'}
 });
 document.addEventListener('pointerlockchange',()=>{if(!focus()&&state==='play')mode('paused')});
 document.addEventListener('mousemove',e=>{
  if(state!=='play')return;
  if(focus())look(e.movementX,e.movementY);
  else if(down){look(e.clientX-down[0],e.clientY-down[1]);down=[e.clientX,e.clientY]}
 });
 canvas.onmousedown=e=>{if(state==='play'){down=[e.clientX,e.clientY];requestLock()}};
 window.onmouseup=()=>down=null;
 window.onblur=()=>{keys.clear();if(state==='play')mode('paused')};
 window.onkeyup=e=>keys.delete(e.code);
 window.onkeydown=e=>{
  const k=e.code;
  if(k==='Escape'&&!e.repeat){
   if(state==='play'||state==='intro')mode('paused');else if(state==='paused')mode(prior);
   return
  }
  if(k==='KeyF'&&e.shiftKey){e.preventDefault();if(!e.repeat)full();return}
  if(state!=='play')return;
  keys.add(k);
  if(e.repeat)return;
  if(k==='KeyT'){
   if(cfg.rate){resumeRate=cfg.rate;cfg.rate=0}else cfg.rate=resumeRate;
  }
  if(k==='BracketLeft'||k==='BracketRight'){
   cfg.dusk=wrap(cfg.dusk+(k==='BracketLeft'?-.018:.018));reset=true;
  }

  if(k==='KeyC')touch=14;
  if(k==='KeyF'){cfg.flash=!cfg.flash;reset=true}
  if(k==='KeyG'){cfg.bounced=!cfg.bounced;reset=true;status('反彈光已'+(cfg.bounced?'開啟':'關閉'))}
  if(k==='KeyH')cfg.hints=!cfg.hints;

 };
 const key=k=>Number(keys.has(k));
 function frame(now){
  const delta=(now-last)*.001,dt=clamp(delta,0,.056);last=now;
  let moving=false;
  if(state==='play'){
   // Preserve the composition on play. Widen on a gradual approach only.
   const fit=clamp((hypot(p.x,p.z)-9)/17,0,1);
   cfg.fov=startFov<60?68+(startFov-68)*fit*fit*(3-2*fit):startFov;
   elapsed+=dt;
   const scrub=key('BracketRight')-key('BracketLeft');
   cfg.dusk=wrap(cfg.dusk+dt*(scrub?scrub/7:cfg.rate/cycleSeconds));
   const dx=key('ArrowLeft')-key('ArrowRight'),dy=key('ArrowUp')-key('ArrowDown');
   yaw+=dx*dt*1.5;pitch=clamp(pitch+dy*dt*1.35,-1.46,1.44);
   const f=key('KeyW')-key('KeyS'),s=key('KeyD')-key('KeyA'),running=key('ShiftLeft')||key('ShiftRight'),crouch=key('KeyC');
   const stairs=inStairs(p.x,p.z-.26,y);
   const pace=(crouch?1.08:running?(stairs?2.78:4):(stairs?1.65:2.35))/max(1,hypot(f,s)),accel=1-Math.exp(-dt*22);
   vx+=((s*cos(yaw)-f*sin(yaw))*pace-vx)*accel;
   vz+=((-s*sin(yaw)-f*cos(yaw))*pace-vz)*accel;
   const px=p.x,pz=p.z,n=Math.ceil(dt*80)||1;
   for(let i=0;i<n;i++){
    let x=p.x+vx*dt/n,z=p.z+vz*dt/n;
    if(!valid(x,p.z))x=p.x;
    if(!valid(x,z))z=p.z;
    p.x=x;p.z=z;
   }
   const distance=hypot(p.x-px,p.z-pz);speed+=(min(1,distance/(dt*2+.0001))-speed)*accel;step+=distance*(running?3.69:4.77);
   y+=(floor(p.x,p.z,y)-y)*min(1,dt*22);
   eye+=((crouch?1.02:1.55)-eye)*min(1,dt*10);
   const bob=cfg.body?speed:0;
   p.y=y+eye+bob*.0042*sin(step);
   camera.rotation.set(pitch,yaw,0,'YXZ');
   moving=speed>.02&&abs(68-cfg.fov)>.02||distance>.0001||touch>0||!!(dx||dy)||abs(eye-(crouch?1.02:1.55))>.01;
   touch=max(0,touch-1);
   audioFrame(dt,p.x,y,p.z,distance>.002,running,atmosphere(cfg.dusk).dark);updateHUD()
  }else if(state==='intro')elapsed+=dt;
  cfg.edr=!!presenter&&cfg.hdrMode;
  render(cfg,elapsed,moving,reset);
  if(cfg.edr){
   try{presenter()}catch{presenter=null;cfg.hdrMode=cfg.edr=false;reset=true}
  }
  el('edr').hidden=!cfg.edr;
  reset=false;requestAnimationFrame(frame)
 }
 selectStart(0);mode('intro');requestAnimationFrame(frame);
 if(location.search.includes('test'))window.inspection=()=>({state,y,elapsed,cfg,yaw,pitch,pos:p.toArray(),valid:valid(p.x,p.z),blocks})
}
