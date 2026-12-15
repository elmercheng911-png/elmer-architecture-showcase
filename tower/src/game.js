import {walk} from './walk.js';
import {benchmark} from './perf.js';
import {create} from './render.js';
export const views=[
 [-16.72,1.55,30.64,.10,17.25,0,.268,0,55.3],
 [-.83,1.55,3.45,1.15,1.87,1.55,.228,0,80],
 [1.75,8.15,1.56,2.25,7.52,-1.77,.264,0,78],
 [-.39,14.15,2.12,-3.72,13.47,3.75,.159,0,69],
 [-4.44,17.15,4.48,-2.34,17.13,3.04,.269,0,81],
 [.068,29.15,1.80,-2.74,28.31,4.69,.181,0,65.5],
 [.226,29.15,.21,-.82,30.68,-.11,.265,0,78],
 [2.99,32.15,1.06,2.27,33.11,2.11,.064,0,80],
 [-17.82,1.55,28.48,.10,17.09,0,.69,0,57.7]
];
export const defaults={hints:true,sound:true,hdrMode:false,quality:3,lens:true,flash:false,bounced:true,reflections:true,shafts:true,exposure:0,sharp:.64,body:true,dusk:0,rate:1};
export async function start(bins,progress){
 const {r,camera,canvas,render}=await create(bins,progress);
 let cfg={...defaults};camera.rotation.order='YXZ';
 function compose(v){
  let [x,y,z,a,b,c,d,l,f]=v;
  camera.position.set(x,y,z);camera.lookAt(a,b,c);cfg.dusk=d;cfg.flash=!!l;cfg.fov=f;
 }
 const tick=()=>new Promise(requestAnimationFrame);
 if(location.search.includes('studio')){
 window.studio={r,camera,canvas,render,cfg,compose};
 window.benchmark=benchmark({r,camera,render,canvas},cfg,views,compose);
 window.capture=async (n,q=3,frames=9,custom={})=>{
  compose(custom.view||views[n-1]);Object.assign(cfg,{quality:q},custom);
  for(let i=0;i<frames;i++){render(cfg,custom.time??0,false,!i);if(i!==frames-1)await tick()}
  return canvas.toDataURL('image/jpeg',.975)
 };
 }
 compose(views[0]);render(cfg,0,false,true);progress(1);
 if(!location.search.includes('studio'))walk({camera,canvas,render},cfg,views,compose);
 document.querySelector('#loading').hidden=true;window.ready=true
}
