import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const src=fs.readFileSync('dist/distribution.js','utf8');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const ticket='T'.repeat(128);
function setup(){
 const sent=[],calls=[],rebound=[],events=[],ids=['teacher','one','two','three'];
 const peers=new Map(ids.slice(1).map(id=>[id,{member:{id,generation:1},captions:{readyState:'open'},showMesh(){},showTracks(){}}]));
 class PC{
  connectionState='connected';iceGatheringState='complete';idx=0;
  addTransceiver(track){return {mid:String(this.idx++),sender:{track,async replaceTrack(t){this.track=t;}}};}
  async createOffer(){return {type:'offer',sdp:'local'};}
  async setLocalDescription(d){this.localDescription=d;}
  async setRemoteDescription(){}
  close(){this.connectionState='closed';}
 }
 const window={};let timer;
 vm.runInNewContext(src,{window,RTCPeerConnection:PC,setTimeout,clearTimeout,setInterval:cb=>timer=cb,clearInterval:()=>{}});
 const mic={kind:'audio'},tracks=[mic,null,null,null];
 const bridge=window.classSFU.create({id:'teacher',peers,tracks:()=>tracks,ice:()=>[],
  call:async b=>{calls.push(b);if(b.op==='publish')return {description:{},ticket};throw Error('connection');},
  send:(m,id)=>sent.push({m,id}),rebind:id=>rebound.push(id),note:code=>events.push(code)
 });
 return {bridge,tracks,peers,calls,rebound,sent,events,tick:()=>timer(),members:n=>bridge.syncMembers(ids.slice(0,n).map(id=>({id,status:'accepted',online:true})))};
}
test('gradual rollout uses one uplink and switches only the subscriber who confirmed the new path',async()=>{
 const s=setup();s.members(3);await tick();assert.equal(s.calls.length,0);
 s.members(4);await tick();assert.equal(s.calls.length,1);assert.equal(s.calls[0].active,1);
 const ready={ticket,op:'ready',active:1};
 s.bridge.receive('absent',ready);s.bridge.receive('one',{...ready,active:3});s.bridge.receive('one',{...ready,ticket:'a'.repeat(128)});
 assert.equal(s.rebound.length,0);
 s.bridge.receive('one',ready);assert.ok(s.bridge.usingRelay('one'));assert.ok(!s.bridge.usingRelay('two'));
 s.peers.get('one').captions.readyState='closed';s.tick();assert.ok(!s.bridge.usingRelay('one'));
 s.members(2);assert.equal(s.bridge.upstream(),undefined);s.bridge.close();
});
test('loss of relay, mute, and subscription failure all preserve direct audio',async()=>{
 const s=setup();s.members(4);await tick();
 s.bridge.receive('one',{op:'offer',ticket,active:1});await tick();assert.ok(s.events.includes('sfu_fallback'));
 assert.equal(s.bridge.receiving('one'),false);
 s.bridge.receive('two',{op:'ready',ticket,active:1});
 const upstream=s.bridge.upstream();
 s.tracks[0]=null;s.bridge.syncTracks();
 assert.equal(upstream.connectionState,'closed');assert.equal(s.bridge.usingRelay('two'),false);
 s.bridge.close();
});
