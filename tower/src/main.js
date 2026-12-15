import {build} from './world.js';

const progress=n=>{
 document.querySelector('progress').value=n;
 document.querySelector('#percent').textContent=Math.round(n*100)+'%';
};
try{
 if(location.search.includes('bake'))await build(progress);
 else{
  const {preload}=await import('./render.js');
  const [bins,game]=await Promise.all([build(progress),import('./game.js'),preload()]);
  progress(.60);
  await game.start(bins,progress);
 }
}catch(e){window.failed=e.stack||e.message;console.error(window.failed);document.querySelector('#status').textContent='載入失敗，請使用支援 WebGL 2 的瀏覽器並重新整理。'}
