import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import {webcrypto} from 'node:crypto';

function probe(){
 const window={},events=[],record={},track={},audio={srcObject:{},paused:false,volume:1};
 vm.runInNewContext(fs.readFileSync('dist/audio-health.js','utf8'),{window});
 let now=1000;
 function tick({tx=1,rx=1,energy=1,remote=true,active=true,lost=0,delay=4000}={}){
  now+=delay;
  const pair={out:{id:'a',packetsSent:tx},input:{id:'b',packetsReceived:rx,packetsLost:lost},
   source:{id:'c',totalAudioEnergy:energy,totalSamplesDuration:now/1000}};
  window.audioHealth.observe(record,pair,now,active?track:null,remote,audio,(code,data)=>events.push({code,...data}));
 }
 return {tick,audio,events,health:window.audioHealth,codes:()=>events.map(e=>e.code).filter(c=>c!=='audio_path')};
}
test('WebRTC monitoring isolates mic and ignores slides and camera',()=>{
 const {health}=probe(),report=new Map();
 for(const [id,mid,kind] of [['mic','0','audio'],['video','1','video'],['deck','3','audio']]){
  report.set(id,{id,mid,kind,type:'inbound-rtp'});
 }
 const data=health.snapshot({getTransceivers:()=>[{mid:'0',sender:{}}]},report);
 assert.equal(data.input.id,'mic');
});
test('silence, deliberate mute and background sampling gaps are not mic failures',()=>{
 const s=probe();
 for(let i=0;i<10;i++)s.tick({rx:i,energy:0});
 for(let i=0;i<10;i++)s.tick({active:false,remote:false});
 for(let i=0;i<6;i++)s.tick({delay:30000,energy:i});
 assert.deepEqual(s.codes(),[]);
});
test('send stall requires sound at the source and is cleared when packets move',()=>{
 const s=probe();
 for(let i=0;i<6;i++)s.tick({energy:i,rx:i});
 assert.deepEqual(s.codes(),['send_stall']);
 assert.equal(s.events.find(e=>e.code==='send_stall').elapsedMs,12000);
 s.tick({tx:10,rx:10,energy:7});
 assert.deepEqual(s.codes(),['send_stall','send_resumed']);
});
test('incoming failure, blocked playback and packet loss have distinct recoveries',()=>{
 const s=probe();
 for(let i=0;i<4;i++)s.tick();
 s.audio.paused=true;
 for(let i=1;i<=3;i++)s.tick({rx:i*20});
 s.audio.paused=false;
 for(let i=1;i<=3;i++)s.tick({rx:60+i*20,lost:i*10});
 s.tick({rx:240,lost:30});
 assert.deepEqual(s.codes(),['receive_stall','receive_resumed','playback_stall','playback_resumed','audio_loss','loss_cleared']);
});
test('device id and label stay local, reports use a sealed label and session alias',async()=>{
 let timer,now=10000;
 const sent=[],window={addEventListener(){}};
 vm.runInNewContext(fs.readFileSync('dist/diagnostics.js','utf8'),{window,Date:{now:()=>now},AbortSignal,crypto:webcrypto,atob,btoa,TextEncoder,
  clearInterval(){},setInterval(f){timer=f;return 1},fetch:async(_,o)=>{sent.push(JSON.parse(o.body));return {ok:true}}});
 const d=window.classDiagnostics;d.start('room','test');
 d.identify({label:'Private mic',getSettings:()=>({deviceId:'private-id'})});d.microphone(true);
 await new Promise(r=>setTimeout(r,150));d.fault('mic_ended');now+=15000;timer();
 const events=sent.flatMap(b=>b.events);
 assert.equal(events.find(e=>e.code==='mic_device').deviceBox.length,512);
 assert.equal(events.find(e=>e.code==='mic_device').mic,events.find(e=>e.code==='mic_ended').mic);
 assert.doesNotMatch(JSON.stringify(sent),/private/i);
});
test('diagnostic batches retry with the same id and measure audio without storing captions',async()=>{
 let timer,now=10000;
 const sent=[],window={addEventListener(){}};
 const flush=()=>new Promise(resolve=>setImmediate(resolve));
 vm.runInNewContext(fs.readFileSync('dist/diagnostics.js','utf8'),{
  window,Date:{now:()=>now},AbortSignal,crypto:webcrypto,clearInterval(){},setInterval(f){timer=f;return 1;},
  async fetch(_,request){sent.push(JSON.parse(request.body));return {ok:sent.length>1};}
 });
 const d=window.classDiagnostics;
 d.start('test','local');await flush();d.microphone(true);
 window.sonioxDiagnostics=()=>({sessions:1,capture:{inputSamples:144000,audioBytes:192000,originalTokens:0,receivedMessages:10},lastFailure:{message:'sensitive'}});
 now+=15000;timer();await flush();
 assert.equal(sent[0].batch,sent[1].batch);
 now+=15000;timer();await flush();
 const events=sent[2].events;
 assert.equal(events.find(e=>e.code==='audio').sentMs,6000);
 assert.ok(events.some(e=>e.code==='no_tokens'));
 assert.ok(!JSON.stringify(sent).includes('sensitive'));
 d.stop();await flush();assert.ok(sent.at(-1).events.some(e=>e.code==='leave'));
});
