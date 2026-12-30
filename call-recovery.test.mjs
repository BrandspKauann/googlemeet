import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

test('the sidebar and both language versions load as browser scripts',()=>{
 for(const file of ['essential-room','room','call-recovery','interface-language','history','diagnostics','audio-health']){
  new vm.Script(fs.readFileSync('dist/'+file+'.js','utf8'),{filename:file+'.js'});
 }
});

function setup(initiator=true){
 const buttons=[],logs=[],calls=[],timeouts=new Map();
 let now=0,serial=0,blocked=false;
 const window={classDiagnostics:{note:code=>logs.push(code),fault:(code,fields)=>logs.push({code,...fields})}};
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
 return {buttons,logs,calls,recovery,audio,pc,block:v=>blocked=v,change(value){pc.connectionState=value;pc.onconnectionstatechange?.()},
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
test('failed ICE route records aggregate evidence without addresses',async()=>{
 const s=setup();s.pc.iceConnectionState='failed';
 s.pc.getStats=async()=>new Map([[1,{type:'local-candidate',candidateType:'relay',address:'private'}],[2,{type:'remote-candidate',candidateType:'host'}],[3,{type:'candidate-pair',state:'failed'}]]);
 s.change('failed');await s.advance(0);
 const failure=s.logs.find(log=>log.code==='rtc_path_failed');
 assert.equal(failure.iceFailed,1);assert.equal(failure.localRelay,1);assert.equal(failure.remoteRelay,0);
 assert.equal(failure.failedPairs,1);assert.ok(!JSON.stringify(failure).includes('private'));
});
test('manual reconnect works on either side of a connected call and throttles repeated clicks',async()=>{
 for(const initiator of [true,false]){
  const s=setup(initiator);s.change('connected');
  assert.equal(await s.recovery.request(),true);
  assert.equal(await s.recovery.request(),false);
  await s.advance(4500);
  assert.equal(await s.recovery.request(),true);
  await s.advance(13000);
  assert.deepEqual(s.calls,[0,4500]);
  assert.equal(s.buttons[0].hidden,true);
 }
});
function room({mic=true,role='teacher',status='accepted'}={}){
 const nodes={},events=[];
 const context={
  $:id=>nodes[id]??={setAttribute(){}},state:{you:{role,status}},finished:false,closing:false,
  wakeRoom:()=>events.push('sync'),window:{},audioStream:mic?{getAudioTracks:()=>[]}:null,
  peers:new Map([['peer',{recovery:{play:()=>events.push('play'),request:async()=>{events.push('restart');return true}},playScreenAudio(){}}]]),
  stopMic:async()=>{events.push('stop');context.audioStream=null},
  startMic:async()=>{events.push('start');context.audioStream={getAudioTracks:()=>[]}}
 };
 const code=fs.readFileSync('dist/room.js','utf8');
 vm.runInNewContext(code.slice(code.indexOf('let micOperation;'),code.indexOf("$('mic').onclick=")),context);
 return {context,events,nodes,click:nodes.reconnectRoom.onclick};
}
test('settings recovery preserves intentional mute and refreshes an active microphone for both roles',async()=>{
 for(const role of ['teacher','student']){
  const muted=room({mic:false,role});await muted.click();
  assert.deepEqual(muted.events,['sync','play','restart']);
  const active=room({role});await Promise.all([active.click(),active.click()]);
  assert.deepEqual(active.events,['sync','play','restart','stop','start']);
  assert.equal(active.nodes.reconnectRoom.disabled,false);
  assert.match(active.nodes.reconnectStatus.textContent,/solicitada/);
 }
});
test('admission, closing and denied permission cannot unexpectedly start capture',async()=>{
 const pending=room({role:'student',status:'pending'});await pending.click();assert.deepEqual(pending.events,[]);
 const leaving=room();leaving.context.stopMic=async()=>{leaving.context.closing=true};
 await leaving.click();assert.ok(!leaving.events.includes('start'));
 const denied=room();denied.context.startMic=async()=>{throw Error('denied')};
 await denied.click();assert.match(denied.nodes.reconnectStatus.textContent,/permissão/);
 assert.equal(denied.nodes.mic.disabled,false);
});
test('browser audio refusal shows a real retry control until playback succeeds',async()=>{
 const s=setup();s.block(true);s.change('connected');await s.advance(0);
 assert.equal(s.buttons[1].hidden,false);assert.ok(s.logs.includes('audio_blocked'));
 s.block(false);s.buttons[1].onclick();await s.advance(0);
 assert.equal(s.audio.paused,false);assert.equal(s.buttons[1].hidden,true);
});
