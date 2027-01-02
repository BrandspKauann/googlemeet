// HTTPS probes are approximate and independent from the selected media path.
// No application API wrapper, referrer, credentials, body or user parameters.
(() => {
 'use strict';
 const regions=[
  ['Hk','ap-east-1'],['Jp','ap-northeast-1'],['Sg','ap-southeast-1'],
  ['Br','sa-east-1'],['Us','us-east-1']
 ];
 const maxTime=3200,ttl=15*60*1000,slot='aula:regional:v1';
 const countryCode=value=>typeof value==='string'&&/^[A-Z]{2}$/.test(value)?value:'';
 function estimate(samples){
  const fields={probeBest:0,probeSuccessMask:0,probeRounds:2};
  let best=Infinity;
  regions.forEach(([code],i)=>{
   const valid=samples[i]?.filter(n=>Number.isInteger(n)&&n>=1&&n<=maxTime)||[];
   if(!valid.length)return;
   const ms=Math.min(...valid);
   fields['probe'+code+'Ms']=ms;
   fields.probeSuccessMask|=1<<i;
   // Prefer a reproducible response; one response is better than no result.
   const score=ms+(valid.length<2?maxTime:0);
   if(score<best){best=score;fields.probeBest=i+1;}
  });
  return fields;
 }
 async function probe(region,signal){
  if(signal.aborted)return null;
  const host='dynamodb.'+region+'.amazonaws.com',controller=new AbortController();
  const abort=()=>controller.abort();
  const timer=setTimeout(abort,maxTime);
  signal.addEventListener('abort',abort,{once:true});
  try{
   const before=performance.now();
   const response=await fetch('https://'+host+'/',{
    method:'GET',mode:'cors',redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',
    cache:'no-store',priority:'low',signal:controller.signal
   });
   if(!response.ok||response.redirected||Number(response.headers?.get('content-length'))>256)return null;
   const text=(await response.text()).trim();
   const elapsed=Math.max(1,Math.round(performance.now()-before));
   if(controller.signal.aborted||elapsed>maxTime||text!=='healthy: '+host)return null;
   return elapsed;
  }catch{return null;}
  finally{clearTimeout(timer);signal.removeEventListener('abort',abort);}
 }
 async function measure(signal){
  const values=regions.map(()=>[]);
  for(let round=0;round<2&&!signal.aborted;round++){
   await Promise.all(regions.map(async([,name],i)=>values[i].push(await probe(name,signal))));
  }
  return values;
 }
 let active;
 function read(country){
  try{
   const cache=JSON.parse(sessionStorage.getItem(slot));
   const age=Date.now()-cache.at;
   if(cache.country!==country||!(age>=0&&age<ttl)||cache.samples?.length!==regions.length||
      !cache.samples.every(e=>Array.isArray(e)&&e.length===2))return;
   const summary=estimate(cache.samples);
   if(summary.probeBest&&summary.probeSuccessMask===cache.mask)return summary;
  }catch{}
 }
 async function check(run){
  let result=read(run.country);
  if(!result){
   const samples=await measure(run.controller.signal);
   if(active!==run||run.controller.signal.aborted)return;
   result=estimate(samples);
   if(result.probeBest){
    try{sessionStorage.setItem(slot,JSON.stringify({at:Date.now(),country:run.country,samples,mask:result.probeSuccessMask}));}catch{}
   }
  }
  if(active===run){
   run.summary=result;
   window.classDiagnostics?.note('rtc_regions',{...result});
  }
 }
 function start({country}={}){
  country=countryCode(country);
  if(active?.country===country||typeof fetch!=='function'||typeof AbortController!=='function')return;
  stop();
  const run=active={country,controller:new AbortController()};
  // Let the user join first. These requests must never gate media or signaling.
  run.timer=setTimeout(()=>{if(run===active)void check(run).catch(()=>{});},5500);
 }
 function stop(){
  if(!active)return;
  clearTimeout(active.timer);
  active.controller.abort();active=null;
 }
 window.regionCheck={start,stop,snapshot:()=>active?.summary?{...active.summary}:null};
})();
