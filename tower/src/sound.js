// All sounds are generated locally. Short stereo beds repeat at unrelated
// lengths. Footfalls, tableware and distant insects are individual events.
const TAU=Math.PI*2, hz=24000, sin=Math.sin, exp=Math.exp;
const rand=(a,b)=>a+(b-a)*Math.random(), pick=a=>a[Math.random()*a.length|0];
const sat=x=>Math.max(0,Math.min(1,x));
let ctx, master, active=false, suspendTimer;
let foot=0, side=1, pots=2.1, insect=2.7;
const beds={}, buffers={};

function sound(seconds, fill, loop=false) {
  const n=Math.ceil(seconds*hz);
  const b=ctx.createBuffer(loop?2:1,n,hz);
  for(let ch=0;ch<b.numberOfChannels;ch++) {
    const a=b.getChannelData(ch);
    fill(a,ch);
    // Fade a few milliseconds at loop boundaries and normalise with headroom.
    let peak=1e-6,sum=0;
    const ramp=loop?264:24;
    for(let i=0;i<n;i++) {
      a[i]*=Math.min(1,i/ramp,(n-1-i)/ramp);
      peak=Math.max(peak,Math.abs(a[i]));
      sum+=a[i]*a[i];
    }
    const scale=loop?Math.min(.132/Math.sqrt(sum/n),.82/peak):.88/peak;
    for(let i=0;i<n;i++)a[i]*=scale;
  }
  return b;
}
function play(buf,level,pan=0,rate=1,after=0,loop=false) {
  const source=ctx.createBufferSource(),gain=ctx.createGain();
  gain.gain.value=level;
  source.buffer=buf;
  source.playbackRate.value=rate;
  source.loop=loop;
  source.connect(gain);
  if (pan && ctx.createStereoPanner) {
    const panner=ctx.createStereoPanner();
    panner.pan.value=pan;
    gain.connect(panner).connect(master);
  } else gain.connect(master);
  source.start(ctx.currentTime+after);
  return gain;
}
function bed(name,length,make) {
  beds[name]=play(sound(length,make,true),0,0,1,0,true);
}
function gain(name,value) {
  const node=beds[name];
  if(node && Math.abs((node.lastLevel||0)-value)>.001) {
    node.gain.setTargetAtTime(value,ctx.currentTime,.38);
    node.lastLevel=value;
  }
}
function resonance(a,start,frequency,amp,decay,rise=.002,drift=0) {
  let phase=0,level=amp;
  const damp=exp(-1/(hz*decay));
  const k=Math.floor(start*hz),end=Math.min(a.length,k+decay*hz*6);
  for(let i=k;i<end;i++) {
    const t=(i-k)/hz;
    phase+=TAU*frequency/hz*(1+drift*t/decay);
    a[i]+=level*sat(t/rise)*sin(phase);
    level*=damp;
  }
}
// Band-limited bursts for ripples, fabric and heel scuffs.
function grain(a,start,amp,attack,decay,cut,base) {
  const k=Math.floor(start*hz),end=Math.min(a.length,k+hz*(attack+decay*6));
  const lo=1-exp(-TAU*base/hz), hi=1-exp(-TAU*cut/hz);
  let low=0,high=0,level=amp;
  const damp=exp(-1/(hz*decay));
  for(let i=k;i<end;i++) {
    const t=(i-k)/hz;
    high+=hi*(rand(-1,1)-high);
    low+=lo*(high-low);
    a[i]+=level*(high-low)*Math.min(t/attack,1);
    if(t>=attack)level*=damp;
  }
}
function wind(a,ch) {
  let high=0,low=0;
  for(let i=0;i<a.length;i++) {
    high+=.052*(rand(-1,1)-high);
    low+=.014*(high-low);
    const t=i/hz;
    a[i]=(high-low)*(.78+.21*sin(t*1.38+.14*ch)+.12*sin(.64*t));
  }
}
function tread(wood) {
  return sound(.42,a=>{
    const f=wood?rand(113,178):rand(75,117);
    for(const [t,g] of [[.014,1],[rand(.073,.093),.58]]) {
      resonance(a,t,f,g,wood?.054:.032,.003,-.024);
      resonance(a,t,2.17*f,.26*g,.028);
      grain(a,t,g,.004,.026,wood?1570:965,132);
      grain(a,t,.42*g,.009,.034,2900,960);
      if(wood)resonance(a,t,4.7*f,.096*g,.032);
    }
    grain(a,.026,.19,.019,.062,wood?1680:3100,530);
    if(!wood)for(let i=0;i<14;i++)
      grain(a,rand(.087,.16),rand(.027,.24),.002,.009,3350,630);
  });
}
function struck(f,duration,bright) {
  return sound(duration,a=>{
    const decay=duration*.205;
    grain(a,.001,.49,.002,.014,2190,740);
    for(const [ratio,amp,len] of [[1,1,1],[1.013,.19,.65],[2.7,.36,.5],[4.14,.17,.36],[5.7,.09,.19]])
      resonance(a,.002,f*ratio,amp*(ratio>2?bright:1),decay*len,.003);
  });
}
function setup() {
  master=ctx.createGain();
  master.gain.value=0;
  master.connect(ctx.destination);
  buffers.wood=Array.from({length:4},()=>tread(true));
  buffers.stone=Array.from({length:4},()=>tread(false));

  buffers.pot=struck(712,.77,.72);
  buffers.bell=struck(474,1.92,.83);
  buffers.knock=struck(228,.95,.4);
  buffers.insect=sound(.82,a=>{
    for(let i=0;i<8;i++){
      const t=i*.064+.004;
      resonance(a,t,3640+rand(-37,48),1,.017,.013,-.009);
      grain(a,t,.3,.009,.013,5300,3000);
    }
  });
  bed('air',8.47,wind);


}
export function enableAudio(on) {
  const Audio=window.AudioContext||window.webkitAudioContext;
  if(!Audio || (!ctx&&!on))return;
  clearTimeout(suspendTimer);
  if(!ctx) {
    ctx=new Audio();
    setup();
    document.addEventListener('visibilitychange',()=>{
      if(active) {
        if(document.hidden)ctx.suspend().catch(()=>{});
        else ctx.resume().catch(()=>{});
      }
    });
  }
  active=!!on;
  if(on)ctx.resume().catch(()=>{});
  master.gain.setTargetAtTime(on?.79:0,ctx.currentTime,on?.21:.042);
  if(!on)suspendTimer=setTimeout(()=>{if(!active)ctx.suspend().catch(()=>{})},320);
}
export function audioFrame(dt,x,y,z,moving,running,dusk=0) {
  if(!active||!ctx||ctx.state!=='running')return;
  const az=Math.abs(z);
  const indoor=sat((5-az)/1.6)*sat((5-Math.abs(x))/1.6);
  const night=sat(dusk),shops=.22+.78*indoor;
  gain('air',.055-.039*indoor+.004*night);

  if(moving) {
    foot-=dt;
    if(foot<=0) {
      const wood=y>1;
      play(pick(wood?buffers.wood:buffers.stone),rand(.158,.217)*(running?1.21:1),side*.108,rand(.9,1.09));
      foot=(running?.296:.437)*rand(.94,1.06);
      side=-side;
    }
  } else foot=Math.max(0,foot-dt*1.4);
  if((insect-=dt)<=0) {
    const pan=rand(-.86,.86);
    const volume=.007*night*(1-.75*indoor);
    play(buffers.insect,volume,pan,rand(.83,1.07));
    play(buffers.insect,volume*.67,pan,rand(.85,1.08),.66);
    insect=rand(2.7,7.3);
  }
}
