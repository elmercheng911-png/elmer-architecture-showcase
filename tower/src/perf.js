// First measure browser presentation cadence. Then measure batches with a
// single end-to-end GPU fence and no wait for the display's refresh interval.
export function benchmark({r,camera,render,canvas},cfg,views,compose){
 const gl=r.getContext(),byte=new Uint8Array(4);
 const finish=()=>gl.readPixels(1,1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,byte);
 return async()=>{
  const results=[];
  for(const quality of [3,0]){
   cfg.quality=quality;
   for(const spot of [0,1,4,5]){
    compose(views[spot]);
    const startX=camera.position.x,yaw=camera.rotation.y,base=cfg.dusk;
    function draw(i){
     cfg.dusk=Math.min(1,base+(i+18)/12900);
     camera.position.x=startX+Math.sin(i*.042)*.36;
     camera.rotation.y=yaw+.19*Math.sin(i*.035);
     render(cfg,i/60+23,true,i===-18)
    }
    const tick=()=>new Promise(requestAnimationFrame);
    const times=[];
    for(let i=-18;i<0;i++){await tick();draw(i)}
    finish();
    let start=performance.now(),t0=start;
    for(let i=0;i<120;i++){
     await tick();draw(i);
     const t=performance.now();times.push(t-t0);t0=t
    }
    finish();
    const fps=120000/(performance.now()-start);
    await tick();const batch=performance.now();
    for(let i=0;i<80;i++)draw(i+120);
    finish();
    const item={quality,spot:spot+1,FPS:+fps.toFixed(1),p95:+times.sort((a,b)=>a-b)[113].toFixed(2),batchMs:+((performance.now()-batch)/80).toFixed(2)};
    console.log(JSON.stringify(item));results.push(item)
   }
  }
  return results
 }
}
