import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('./dist/rtc-quality.js',import.meta.url),'utf8');
const settle=()=>new Promise(r=>setImmediate(r));

function fixture({size=1,share=false}={}){
 let now=0,clock;
 const events=[],alerts=[],peers=new Map(),changes=[];
 const record=(code,fields)=>events.push({code,...fields});
 const window={classDiagnostics:{note:record,fault:record}};
 vm.runInNewContext(source,{window,Date:{now:()=>now},document:{documentElement:{lang:'pt-BR'}},
  setInterval(fn,ms){assert.equal(ms,3000);clock=fn;return 1;},clearInterval(){clock=null;}});
 const raw={readyState:'live',getSettings:()=>({width:1920,height:1080}),
  getConstraints:()=>({width:{ideal:1920},height:{ideal:1080},deviceId:{exact:'local-only'}}),
  async applyConstraints(v){changes.push(v);}};
 function add(i){
  const member={id:'abcde'+i+'private',media:{microphone:true}};
  const trans=['audio','video','video','audio'].map((kind,index)=>{
   const sender={params:{encodings:[{priority:'low',networkPriority:'low'}],degradationPreference:'maintain-framerate'},
    track:index<2||share?{kind,readyState:'live',getSettings:()=>({height:1080})}:null,
    getParameters(){return structuredClone(this.params);},async setParameters(value){this.params=value;}};
   return {mid:String(index),sender};
  });
  const link={loss:0,rtt:.08,cpu:false,available:3000000,count:0,lost:0,restarts:0,pair:'direct'};
  const pc={connectionState:'connected',signalingState:'stable',localDescription:{type:'offer'},
   getTransceivers:()=>trans,async getStats(){
    const count=++link.count;link.lost+=link.loss;
    const rows=[
     {type:'transport',selectedCandidatePairId:link.pair,id:'transport',bytesReceived:count*123456},
     {type:'candidate-pair',id:link.pair,currentRoundTripTime:link.rtt,availableOutgoingBitrate:link.available,localCandidateId:'a',remoteCandidateId:'b'},
     {type:'local-candidate',id:'a',candidateType:link.pair==='direct'?'host':'relay',address:'secret.invalid'},
     {type:'remote-candidate',id:'b',candidateType:'srflx'},
     {type:'inbound-rtp',kind:'audio',mid:'0',id:'audio',packetsReceived:count*100-link.lost,packetsLost:link.lost,bytesReceived:count*15000,jitter:.011},
     {type:'outbound-rtp',kind:'video',mid:'1',id:'camera',frameHeight:1080,bytesSent:count*300000,framesEncoded:count*90,qualityLimitationReason:link.cpu?'cpu':'none'},
     {type:'inbound-rtp',kind:'video',mid:'1',id:'remote',framesDecoded:count*72,framesDropped:count*2,packetsReceived:count*99,packetsLost:count,jitter:.017},
     {type:'remote-inbound-rtp',kind:'audio',mid:'0',id:'remoteAudio',fractionLost:.023,timestamp:now},
    ];
    if(share)rows.push({type:'outbound-rtp',kind:'video',mid:'2',id:'share',bytesSent:count*150000,framesPerSecond:25,frameHeight:720});
    return new Map(rows.map(row=>[row.id,row]));
   }};
  const peer={pc,member,trans,link,recovery:{request(){link.restarts++;}}};peers.set(member.id,peer);return peer;
 }
 const clients=Array.from({length:size},(_,i)=>add(i));
 const start=opts=>window.rtcQuality.start({peers,rawCamera:()=>({getVideoTracks:()=>[raw]}),notify:t=>alerts.push(t),...opts});
 async function tick(n=1){for(let i=0;i<n;i++){now+=3000;clock?.();await settle();}}
 return {peers,clients,alerts,events,raw,changes,start,tick,stop:window.rtcQuality.stop};
}
const encoding=(peer,i)=>peer.trans[i].sender.params.encodings[0];
test('per-peer summaries contain only aggregates, including separate camera and display metrics',async()=>{
 const f=fixture({share:true});f.start();await settle();f.start();await f.tick(10);
 const snapshots=f.events.filter(e=>e.code==='rtc_quality');assert.equal(snapshots.length,2);
 const last=snapshots.at(-1);
 assert.equal(last.peer,'abcde0');assert.equal(last.roomSize,2);
 assert.equal(last.rttMs,80);assert.equal(last.audioJitterMs,11);assert.equal(last.videoJitterMs,17);
 assert.equal(last.audioSendLossPermille,23);assert.equal(last.videoLossPermille,10);
 assert.equal(last.cameraFps,30);assert.equal(last.screenFps,25);assert.equal(last.receivedFps,24);
 assert.equal(last.droppedFrames,2);assert.equal(last.cameraKbps,800);assert.equal(last.screenKbps,400);
 assert.equal(last.availableKbps,3000);assert.equal(last.relay,0);
 assert.doesNotMatch(JSON.stringify(f.events),/secret|invalid|private|local-only|candidate|transport/);
});
test('group budgets protect audio and respect screen motion and upper caps; 1:1 restores defaults',async()=>{
 const f=fixture({size:3,share:true});const [a,b,c]=f.clients;
 b.trans[1].sender.params.encodings[0].maxBitrate=190000;
 f.start();await settle();
 assert.equal(encoding(a,0).priority,'high');assert.equal(encoding(a,3).networkPriority,'high');
 assert.equal(encoding(a,0).maxBitrate,undefined);
 assert.ok(encoding(a,1).maxBitrate<500000);assert.equal(encoding(a,1).scaleResolutionDownBy,3);
 assert.equal(encoding(b,1).maxBitrate,190000);
 assert.equal(encoding(a,2).maxBitrate,1300000);assert.equal(a.trans[2].sender.params.degradationPreference,'maintain-framerate');
 f.peers.delete(b.member.id);f.peers.delete(c.member.id);await f.tick();
 assert.equal(encoding(a,1).maxBitrate,undefined);assert.equal(encoding(a,1).scaleResolutionDownBy,undefined);assert.equal(encoding(a,2).maxBitrate,undefined);
});
test('Chrome bandwidth limitation flag alone with good network metrics is not a degradation',async()=>{
 const f=fixture({size:3});const [a]=f.clients;
 const get=a.pc.getStats;a.pc.getStats=async()=>{const rows=await get();rows.get('camera').qualityLimitationReason='bandwidth';return rows;};
 f.start();await settle();await f.tick(3);assert.equal(f.alerts.length,0);
 assert.equal(encoding(a,1).maxBitrate,750000);
});
test('low upload adapts only the affected route, then waits for stable samples before restoring quality',async()=>{
 const f=fixture({size:2,share:true});const [a,b]=f.clients;
 f.start();await settle();a.link.available=230000;
 await f.tick();assert.equal(f.alerts.length,0);
 await f.tick();assert.equal(f.alerts.length,1);assert.equal(encoding(a,2).maxBitrate,160000);
 assert.ok(encoding(b,2).maxBitrate>1000000);
 a.link.available=3000000;await f.tick(7);assert.equal(encoding(a,2).maxBitrate,160000);
 await f.tick(9);assert.ok(encoding(a,2).maxBitrate>1000000);
 assert.equal(f.events.filter(e=>e.code==='rtc_recovered').length,1);
 assert.equal(a.link.restarts,0);
});
test('CPU pressure reduces camera work without changing device selection, then restores it',async()=>{
 const f=fixture();const [peer]=f.clients;peer.link.cpu=true;
 f.start();await settle();await f.tick(4);
 assert.equal(f.changes[0].deviceId.exact,'local-only');assert.equal(f.changes[0].height.ideal,540);
 assert.ok(f.events.some(e=>e.code==='rtc_cpu'));assert.ok(!f.events.some(e=>e.code==='rtc_degraded'));
 peer.link.cpu=false;await f.tick(20);assert.equal(f.changes.at(-1).height.ideal,1080);
 assert.ok(f.events.some(e=>e.code==='rtc_cpu_recovered'));
});
test('sustained severe audio loss allows a single offerer ICE retry and detects an actual route change',async()=>{
 const f=fixture({size:2});const [a,b]=f.clients;b.pc.localDescription.type='answer';
 a.link.loss=b.link.loss=30;
 f.start();await settle();await f.tick(6);assert.equal(a.link.restarts,0);
 await f.tick(3);assert.equal(a.link.restarts,1);assert.equal(b.link.restarts,0);
 a.link.pair='relay';await f.tick(4);
 assert.equal(a.link.restarts,1);assert.ok(f.events.some(e=>e.code==='rtc_route_change'&&e.relay===1));
});
test('unsupported stats, a rejected preference or stopping while polling do not alter the call',async()=>{
 const f=fixture({size:3});const [a,b,c]=f.clients;
 a.pc.getStats=undefined;b.trans[1].sender.setParameters=async()=>{throw Error('unsupported');};
 let finish;
 const stats=c.pc.getStats;c.pc.getStats=()=>new Promise(r=>{finish=r;});
 f.start();await settle();f.stop();finish(await stats());await settle();await f.tick();
 assert.equal(encoding(c,1).maxBitrate,undefined);
 assert.ok(!f.events.some(e=>e.peer==='abcde0'||e.peer==='abcde2'));
});
test('relay inbound bytes are counted once per connection on interval, route change and exit',async()=>{
 const f=fixture({size:2});const [a,b]=f.clients;
 a.link.pair=b.link.pair='relay';b.sfu=true;
 f.start();await settle();await f.tick(12);
 a.link.pair='direct';await f.tick(2);a.link.pair='relay';await f.tick(4);
 f.stop();f.stop();
 assert.deepEqual(f.events.filter(e=>e.code==='rtc_usage').map(e=>[e.intervalMs,e.rxBytes]),[
  [30000,10*123456],[6000,2*123456],[9000,3*123456]
 ]);
});
test('SFU uplink uses one media upload and does not count as P2P relay traffic',async()=>{
 const f=fixture({size:3});const [sfu]=fixture().clients;
 sfu.link.pair='relay';
 f.start({usingSfu:()=>true,receivingSfu:()=>true,sfuConnection:()=>sfu.pc});
 await settle();await f.tick(12);
 assert.equal(encoding(sfu,0).priority,'high');assert.equal(encoding(sfu,1).maxBitrate,undefined);
 const summaries=f.events.filter(e=>e.code==='rtc_quality');
 assert.equal(summaries.length,2);
 assert.ok(summaries.every(e=>e.sfuPath===1&&!e.peer&&e.roomSize===4));
 assert.ok(!f.events.some(e=>e.code==='rtc_usage'));
});
test('mixed SFU directions exclude old received stats and count a single fallback sender',async()=>{
 const f=fixture({size:3});const [a,b]=f.clients;const [sfu]=fixture().clients;
 a.link.loss=50;
 f.start({usingSfu:id=>id!==a.member.id,receivingSfu:()=>true,sfuConnection:()=>sfu.pc});
 await settle();await f.tick(10);
 assert.equal(encoding(a,1).maxBitrate,1125000);
 assert.equal(encoding(b,1).maxBitrate,undefined);
 assert.equal(encoding(sfu,1).maxBitrate,1125000);
 assert.equal(f.alerts.length,0);
});
