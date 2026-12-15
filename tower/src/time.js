// The final quarter eases back into golden hour to avoid a hard wrap.
export const cycleSeconds=360,wrap=t=>t-Math.floor(t);
const mix=(a,b,t)=>a+(b-a)*t;
const ramp=(x,a,b)=>{const q=Math.min(1,Math.max(0,(x-a)/(b-a)));return q*q*(3-2*q)};
const clock=t=>t<.78?t:.78*(1-ramp(t,.78,1));
export function clockLabel(t){
 const m=Math.floor(17*60+12+clock(wrap(t))*254);
 return Math.floor(m/60)+':'+String(m%60).padStart(2,'0')
}
export function period(t){t=clock(wrap(t));return t<.27?'夕照':t<.49?'藍調':'夜晚'}
export function atmosphere(f){
 const t=clock(wrap(f)),from=t<.35?0:1,to=from+1;
 const blend=from?ramp(t,.35,.665):ramp(t,0,.35);
 const dark=ramp(t,.035,.648),lamps=ramp(t,.067,.372);
 const blue=ramp(t,.15,.35)*(1-ramp(t,.35,.664));
 const azimuth=-2.153-.16*ramp(t,.015,.4);
 const altitude=.205-.32*ramp(t,0,.371);
 return {from,to,blend,morning:0,day:0,blue,dark,lamps,beam:ramp(altitude,-.008,.138),azimuth,altitude}
}
export function sunDirection(v,s){
 const h=Math.cos(s.altitude);
 return v.set(h*Math.sin(s.azimuth),Math.sin(s.altitude),-h*Math.cos(s.azimuth));
}
