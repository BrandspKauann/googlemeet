import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('./dist/region-check.js',import.meta.url),'utf8');
const settle=()=>new Promise(r=>setImmediate(r));
function fixture(mode='normal'){
 let time=0;
 const requests=[],events=[],storage=new Map(),timers=new Map();
 const window={classDiagnostics:{note:(code,fields)=>events.push({code,...fields})}};
 const sessionStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
 async function fetch(url,options){
  const u=new URL(url);requests.push({url:u,options});
  if(mode==='blocked'){
   if(u.hostname.includes('ap-east-1'))return {ok:true,text:async()=>'Not an AWS response'};
   if(!u.hostname.includes('sa-east-1'))throw Error('unreachable');
  }
  if(mode==='hang')return new Promise((_,reject)=>options.signal.addEventListener('abort',()=>reject(Error('timeout'))));
  return {ok:true,text:async()=>{time++;return 'healthy: '+u.hostname+'\n';}};
 }
 vm.runInNewContext(source,{
  window,sessionStorage,AbortController,fetch,Date:{now:()=>time},performance:{now:()=>time},
  setTimeout(fn,ms){timers.set(fn,ms);return fn;},clearTimeout(fn){timers.delete(fn);}
 });
 async function advance(ms=5500){
  time+=ms;
  for(const [fn,wait] of [...timers])if(wait<=ms){timers.delete(fn);fn();}
  await settle();
 }
 return {api:window.regionCheck,requests,events,advance,storage};
}
test('two anonymous public HTTPS requests per region, no credentials, cookies, room data or duplicate start',async()=>{
 const f=fixture();
 f.api.start({country:'BR'});f.api.start({country:'BR'});
 assert.equal(f.requests.length,0);
 await f.advance();
 assert.equal(f.requests.length,10);
 const hosts=new Set();
 for(const {url,options} of f.requests){
  hosts.add(url.hostname);
  assert.match(url.href,/^https:\/\/dynamodb\.(ap-east-1|ap-northeast-1|ap-southeast-1|sa-east-1|us-east-1)\.amazonaws\.com\/$/);
  assert.equal(options.credentials,'omit');assert.equal(options.referrerPolicy,'no-referrer');
  assert.equal(options.redirect,'error');assert.equal(options.cache,'no-store');
  assert.equal(options.body,undefined);assert.equal(options.headers,undefined);
 }
 assert.equal(hosts.size,5);
 assert.equal(f.events.length,1);assert.equal(f.events[0].code,'rtc_regions');
 assert.equal(f.events[0].probeSuccessMask,31);assert.equal(f.events[0].probeRounds,2);
 assert.ok(Object.values(f.api.snapshot()).every(Number.isInteger));
});
test('cache is scoped by tab, age and exit country and cannot inject telemetry',async()=>{
 const f=fixture();f.api.start({country:'BR'});await f.advance();
 const [key]=f.storage.keys(),data=JSON.parse(f.storage.get(key));
 data.peer='injected';f.storage.set(key,JSON.stringify(data));
 f.api.stop();f.api.start({country:'BR'});await f.advance();assert.equal(f.requests.length,10);
 assert.equal(f.api.snapshot().peer,undefined);
 f.api.start({country:'SG'});await f.advance();assert.equal(f.requests.length,20);
 f.api.stop();await f.advance(900001);f.api.start({country:'SG'});await f.advance();assert.equal(f.requests.length,30);
});
test('failed, intercepted and timed out requests do not become fake fast routes',async()=>{
 const f=fixture('blocked');
 f.api.start();await f.advance();assert.equal(f.api.snapshot().probeBest,4);
 assert.equal(f.api.snapshot().probeSuccessMask,8);assert.equal(f.api.snapshot().probeHkMs,undefined);
 const stalled=fixture('hang');stalled.api.start();
 await stalled.advance();await stalled.advance(3200);await stalled.advance(3200);
 assert.equal(stalled.api.snapshot().probeBest,0);assert.equal(stalled.storage.size,0);
});
test('leaving during join or a pending round prevents reports crossing rooms',async()=>{
 const f=fixture('hang');
 f.api.start();f.api.stop();await f.advance();assert.equal(f.requests.length,0);
 f.api.start();await f.advance();f.api.stop();await settle();assert.equal(f.events.length,0);
 assert.equal(f.requests.length,5);assert.ok(f.requests.every(r=>r.options.signal.aborted));
});
