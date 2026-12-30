import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

function setup(initiator=true){
 const buttons=[],logs=[],calls=[],timeouts=new Map();
 let now=0,serial=0,blocked=false;
 const window={classDiagnostics:{note:code=>logs.push(code)}};
 const pc={connectionState:'new',getStats:async()=>new Map()};
 const tile={append:b=>buttons.push(b),classList:{toggle(){}}};
 const audio={srcObject:{},paused:true,async play(){
  if(blocked)throw Object.assign(new Error(),{name:'NotAllowedError'});
  this.paused=false;
 }};
 const document={createElement:()=>({}),documentElement:{lang:'pt'}};
 vm.runInNewContext(fs.readFileSync('dist/call-recovery.js','utf8'),{window,document,Date:{now:()=>now},
  setTimeout(fn,ms){timeouts.set(++serial,{fn,when:now+ms});return serial},
  clearTimeout:id=>timeouts.delete(id)});
 const recovery=window.callRecovery.attach({pc,tile,audio,initiator,info:{},playCamera(){},valid:()=>true,announce(){},restart:async()=>calls.push(now)});
 return {buttons,logs,calls,recovery,audio,block:v=>blocked=v,change(value){pc.connectionState=value;pc.onconnectionstatechange?.()},
  async advance(ms){now+=ms;for(const [id,t] of [...timeouts])if(t.when<=now){timeouts.delete(id);t.fn()}await new Promise(r=>setImmediate(r))}};
}
test('connection loss starts bounded retries only on the offerer',async()=>{
 const a=setup(),b=setup(false);
 for(const s of [a,b]){s.change('failed');await s.advance(1100);await s.advance(12100);await s.advance(15000)}
 assert.equal(a.calls.length,2);assert.equal(b.calls.length,0);
 await b.buttons[0].onclick();assert.equal(b.calls.length,1);
 a.change('connected');assert.equal(a.buttons[0].hidden,true);
});
test('quick recovery or leaving clears pending ICE restart',async()=>{
 const s=setup();s.change('disconnected');s.change('connected');await s.advance(6000);
 s.change('failed');s.recovery.close();await s.advance(6000);assert.deepEqual(s.calls,[]);
});
test('browser audio refusal shows a real retry control until playback succeeds',async()=>{
 const s=setup();s.block(true);s.change('connected');await s.advance(0);
 assert.equal(s.buttons[1].hidden,false);assert.ok(s.logs.includes('audio_blocked'));
 s.block(false);s.buttons[1].onclick();await s.advance(0);
 assert.equal(s.audio.paused,false);assert.equal(s.buttons[1].hidden,true);
});
