import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function setup(){
  const elements=new Map(),listeners={},sent=[],gaps=[],track={stopped:false,stop(){this.stopped=true}};
  const stream={getTracks:()=>[track],getAudioTracks:()=>[track]};let ready=false,calls=0,failure;
  const element=id=>{if(!elements.has(id))elements.set(id,{attrs:{},setAttribute(k,v){this.attrs[k]=v},classList:{add(){},remove(){}}});return elements.get(id)};
  const localASR={engine:()=> 'device',setActive(active,allow){this.active=active;this.allow=allow}};
  const context={pausedTeacher:()=>false,pauseVersion:0,showMyPause(){},profile:{},crypto:webcrypto,window:{localASR,deviceASR:{ready:()=>ready},speechEngine:{abort(){},async start(){calls++;if(failure)throw failure}},meetingUI:{controlLabel(id,text){element(id).label=text}},addEventListener:(name,fn)=>listeners[name]=fn},navigator:{mediaDevices:{getUserMedia:async()=>stream}},document:{querySelector:()=>({})},state:{you:{status:'accepted',language:'pt'}},audioStream:null,finished:false,closing:false,$:element,updateTracks:async()=>sent.push(context.audioStream),postText:async text=>gaps.push(text),mediaError:error=>error.message,Error};
  Object.assign(context,{shareText:pt=>pt,toast:()=>{},setTimeout,clearTimeout,speechGrouper:{flush:async()=>{}},canReconnect:()=>true});
  context.window.speechEngine.stop=async()=>{};
  const source=fs.readFileSync('dist/room.js','utf8');vm.runInNewContext(source.slice(source.indexOf('async function startRecognition('),source.indexOf('const activeMic=')),context);
  return {context,element,localASR,stream,track,sent,gaps,listeners,setReady:()=>ready=true,setFailure:error=>failure=error,calls:()=>calls};
}
test('unprepared model does not block microphone capture or sending audio',async()=>{
  const s=setup();await s.context.startMic();await tick();assert.equal(s.context.audioStream,s.stream);assert.equal(s.track.stopped,false);assert.equal(s.sent[0],s.stream);assert.equal(s.element('mic').attrs['aria-pressed'],'true');assert.equal(s.calls(),0);assert.equal(s.localASR.allow,true);assert.match(s.element('mediaStatus').textContent,/Microfone ligado, sem transcrição/);assert.equal(s.gaps.length,1);
  s.setReady();await s.listeners['aula-recognition-ready']();assert.equal(s.calls(),1);assert.equal(s.context.audioStream,s.stream);assert.equal(s.track.stopped,false);
});
test('recognition startup failure leaves microphone connected',async()=>{
  const s=setup();s.setReady();s.setFailure(Error('recognizer failed'));await s.context.startMic();await tick();assert.equal(s.context.audioStream,s.stream);assert.equal(s.track.stopped,false);assert.equal(s.element('mic').attrs['aria-pressed'],'true');assert.equal(s.element('mediaStatus').textContent,'Microfone ligado, sem transcrição. Reconecte as legendas.');assert.doesNotMatch(s.element('mediaStatus').textContent,/recognizer failed/);
});
test('capture permission failure is reported and microphone stays off',async()=>{
  const s=setup();s.context.navigator.mediaDevices.getUserMedia=async()=>{throw Error('permission denied')};await assert.rejects(s.context.startMic(),/permission denied/);assert.equal(s.context.audioStream,null);assert.equal(s.calls(),0);assert.match(s.element('mediaStatus').textContent,/Não foi possível ligar o microfone/);
});

test('Soniox primes caption audio before waiting for microphone permission and exposes retry on startup failure',async()=>{
 const s=setup();let prepared=false;s.context.profile.speechProvider='soniox';s.localASR.engine=()=> 'server';s.context.window.sonioxASR={prepareCapture(){prepared=true},abort(){}};s.context.navigator.mediaDevices.getUserMedia=async()=>{assert.equal(prepared,true);return s.stream};s.setFailure(Error('captura pausada'));await s.context.startMic();await tick();assert.equal(s.context.audioStream,s.stream);assert.equal(s.element('retryCaptions').hidden,false);assert.equal(s.track.stopped,false);assert.equal(s.element('mediaStatus').textContent,'Microfone ligado, sem transcrição. Reconecte as legendas.');assert.doesNotMatch(s.element('mediaStatus').textContent,/captura pausada/);
});


test('a microphone permission arriving after room closure is released instead of published',async()=>{
 const s=setup();let finish;s.context.navigator.mediaDevices.getUserMedia=()=>new Promise(resolve=>finish=resolve);const pending=s.context.startMic();s.context.finished=true;finish(s.stream);await pending;assert.equal(s.track.stopped,true);assert.equal(s.context.audioStream,null);assert.equal(s.calls(),0);assert.equal(s.sent.length,0);
});
test('concurrent caption starts for one microphone coalesce and stale failures cannot abort a new stream',async()=>{
 const s=setup();s.setReady();s.context.audioStream=s.stream;let calls=0,finish;let aborts=0;s.context.window.speechEngine.abort=()=>aborts++;s.context.window.speechEngine.start=()=>{calls++;return new Promise(resolve=>finish=resolve);};const a=s.context.startRecognition(s.stream),b=s.context.startRecognition(s.stream);await new Promise(resolve=>setImmediate(resolve));assert.equal(calls,1);finish({});await Promise.all([a,b]);assert.equal(aborts,0);
 let rejectOld;s.context.window.speechEngine.start=()=>new Promise((resolve,reject)=>rejectOld=reject);const old=s.context.startRecognition(s.stream);await new Promise(resolve=>setImmediate(resolve));s.context.cancelRecognitionStart();const next={getTracks:()=>[]};s.context.audioStream=next;s.context.window.speechEngine.start=async()=>({});await s.context.startRecognition(next);rejectOld(Error('cancelled older request'));await old;assert.equal(aborts,0);
});
test('disabling caption services never blocks the microphone or requests a recognizer',async()=>{
 const s=setup();s.context.state.lesson={captionsEnabled:false};s.context.profile.speechProvider='soniox';let preparations=0;s.context.window.sonioxASR={prepareCapture(){preparations++;},abort(){}};await s.context.startMic();await tick();assert.equal(s.track.stopped,false);assert.equal(s.context.audioStream,s.stream);assert.equal(s.calls(),0);assert.equal(preparations,0);assert.match(s.element('mediaStatus').textContent,/desligadas pela professora/);
});

function audioFixture(){
 const s=setup(),{context:c,element}=s,tracks=[],events=[],timers=new Map();
 c.profile={speechProvider:'soniox',remoteTranslation:true};
 c.window.sonioxASR={prepareCapture(){},abort(){}};
 c.window.classDiagnostics={
  identify(){},microphone:value=>events.push(value?'mic_on':'mic_off'),
  fault:code=>events.push(code),note:code=>events.push(code)
 };
 c.localASR=s.localASR;s.localASR.engine=()=> 'server';
 c.navigator.mediaDevices.getUserMedia=async()=>{
  const track=Object.assign(new EventTarget(),{enabled:true,readyState:'live',
   stop(){this.readyState='ended';},end(){this.stop();this.dispatchEvent(new Event('ended'));}});
  tracks.push(track);
  return {getTracks:()=>[track],getAudioTracks:()=>[track]};
 };
 c.setTimeout=(callback,ms)=>{timers.set(callback,ms);return callback;};
 c.clearTimeout=key=>timers.delete(key);
 const advance=async()=>{for(const key of [...timers.keys()]){timers.delete(key);void key();}await tick();};
 const click=async()=>{await element('mic').onclick();await tick();};
 return {...s,c,tracks,timers,advance,click,events};
}
test('rapid mute/unmute does not wait for captions, upload or signaling; leaving still drains the final speech',async()=>{
 const {c,click,tracks,element}=audioFixture();
 let complete,detach=false;
 c.window.speechEngine.stop=({detach:flag})=>{detach=flag;return new Promise(resolve=>complete=resolve);};
 c.updateTracks=()=>new Promise(()=>{});
 await click();await click();
 assert.equal(detach,true);assert.equal(c.audioStream,null);
 assert.equal(tracks[0].readyState,'ended');assert.equal(tracks[0].enabled,false);
 assert.equal(element('mic').attrs['aria-pressed'],'false');
 await click();assert.equal(tracks.length,2);assert.equal(tracks[1].readyState,'live');
 assert.equal(element('mic').attrs['aria-pressed'],'true');
 c.window.speechEngine.stop=async()=>{};
 await click();c.closing=true;
 let done=false;const leave=c.stopMic().then(()=>{done=true;});
 await tick();assert.equal(done,false);complete();await leave;assert.equal(done,true);
});
test('detached recognition can finalize speech without updating the new microphone controls',async()=>{
 const {c,click,element}=audioFixture(),callbacks=[],finals=[];
 c.liveCaptions={supplied(){},recentTranslation:()=>null};
 c.window.speechEngine.start=async(stream,hooks)=>callbacks.push(hooks);
 c.postText=async text=>finals.push(text);
 await click();await click();await click();
 callbacks[1].status('Live');
 callbacks[0].status('Stale');callbacks[0].reconnect(true);
 await callbacks[0].text('Olá',{turn:'turn',translation:'你好',target:'zh'});
 assert.equal(element('mediaStatus').textContent,'Live');
 assert.equal(element('retryCaptions').hidden,true);
 assert.deepEqual(finals,['Olá']);
 c.pauseVersion++;
 await callbacks[0].text('Private',{turn:'turn2'});
 assert.deepEqual(finals,['Olá']);
});
test('translation setup failure and offline signaling do not stop a working capture',async()=>{
 const {c,click,tracks,events,advance}=audioFixture();
 c.window.sonioxASR.prepareCapture=()=>{throw Error('ASR failed');};
 c.updateTracks=async()=>{throw Error('offline');};
 await click();await advance();
 assert.equal(c.audioStream.getAudioTracks()[0],tracks[0]);
 assert.equal(tracks[0].readyState,'live');
 assert.ok(events.includes('rtc_signal_error')&&events.includes('asr_error'));
 await click();await advance();assert.equal(c.audioStream,null);
});
test('late microphone permission cannot unmute after the person cancels',async()=>{
 const {c,click,tracks}=audioFixture();
 const open=c.navigator.mediaDevices.getUserMedia;
 let allow;c.navigator.mediaDevices.getUserMedia=()=>new Promise(resolve=>allow=resolve);
 const pending=click();await click();allow(await open());await pending;
 assert.equal(c.audioStream,null);assert.equal(tracks[0].readyState,'ended');
});
test('physical disconnection retries the selected device only while the user still wants audio',async()=>{
 const {c,click,tracks,events,advance,timers}=audioFixture();
 let device;
 c.window.meetingDevices={refresh(){},audioConstraints:()=>({deviceId:{exact:'external'}})};
 const open=c.navigator.mediaDevices.getUserMedia;
 c.navigator.mediaDevices.getUserMedia=async v=>{device=v.audio.deviceId.exact;return open(v);};
 await click();tracks[0].end();assert.equal(c.audioStream,null);device=undefined;
 await advance();assert.equal(device,'external');
 assert.equal(c.audioStream.getAudioTracks()[0],tracks[1]);
 assert.ok(events.includes('mic_ended')&&events.includes('mic_resumed'));
 tracks[1].end();await click();await advance();
 assert.equal(timers.size,0);assert.equal(tracks.length,2);assert.equal(c.audioStream,null);
});
test('disconnected device retry stops on permission refusal and late recovery cannot reopen a muted microphone',async()=>{
 const {c,click,advance,tracks,timers,events}=audioFixture();
 const open=c.navigator.mediaDevices.getUserMedia;
 await click();tracks[0].end();
 c.navigator.mediaDevices.getUserMedia=async()=>{throw Object.assign(Error('denied'),{name:'NotAllowedError'});};
 await advance();assert.equal(timers.size,0);assert.ok(events.includes('mic_permission'));
 c.navigator.mediaDevices.getUserMedia=open;await click();tracks[1].end();
 let allow;c.navigator.mediaDevices.getUserMedia=()=>new Promise(resolve=>allow=resolve);
 await advance();await click();allow(await open());await tick();
 assert.equal(tracks[2].readyState,'ended');assert.equal(c.audioStream,null);
});
test('mesh sender failure for one of three peers never blocks other peers or room status',async()=>{
 const {c,click,advance,events,tracks}=audioFixture();
 const peers=new Map(),seen=[],published=[];
 Object.assign(c,{cameraStream:null,rawCameraStream:null,screenStream:null,shareKey:'',syncLesson(){},peers,sfuBridge:null,
  api:async(name,payload)=>{if(name==='media')published.push(payload.microphone);},
  bindTracks:async p=>{seen.push(p.member.id);if(p.member.id==='broken')throw Error('disconnected');if(p.member.id==='slow')await new Promise(()=>{});}
 });
 for(const id of ['broken','good','slow'])peers.set(id,{member:{id},pc:{signalingState:'stable'},recovery:{request:async()=>events.push(id+'-recovery')}});
 const source=fs.readFileSync('dist/room.js','utf8');
 vm.runInContext(source.slice(source.indexOf('let mediaQueue='),source.indexOf('async function offer(')),c);
 await click();await advance();
 assert.deepEqual(published,[true]);assert.equal(tracks[0].readyState,'live');
 assert.ok(seen.includes('good')&&seen.includes('slow'));
 assert.ok(events.includes('broken-recovery'));assert.ok(!events.includes('good-recovery'));
 await click();assert.deepEqual(published,[true,false]);
});

test('SFU migration ignores silent mesh directions independently and rechecks asynchronous samples',async()=>{
 const track={},faults=[],summaries=[];
 let now=10000,inspect,send=true,receive=true,reads=0;
 const member={id:'participant',media:{microphone:true}};
 const pc={connectionState:'connected',getTransceivers:()=>[{mid:'0',sender:{track:{id:'source'}}}],
  async getStats(){
   reads++;
   return new Map([
    ['source',{id:'source',kind:'audio',type:'media-source',trackIdentifier:'source',totalAudioEnergy:reads,totalSamplesDuration:reads*4}],
    ['send',{id:'send',mid:'0',type:'outbound-rtp',kind:'audio',packetsSent:0}],
    ['rx',{id:'rx',mid:'0',type:'inbound-rtp',kind:'audio',packetsReceived:0,packetsLost:0}]
   ]);
  }};
 const peers=new Map([[member.id,{member,pc,audio:{}}]]);
 const window={classDiagnostics:{note:(code,fields)=>summaries.push(fields),fault:code=>faults.push(code)}};
 vm.runInNewContext(fs.readFileSync('dist/audio-health.js','utf8'),{window,Date:{now:()=>now},
  setInterval:fn=>{inspect=fn;return 1;},clearInterval(){}});
 const monitor=window.audioHealth.monitor({peers,microphone:()=>track,active:()=>true,alert(){},
  usingSfu:id=>send&&id===member.id,receivingSfu:id=>receive&&id===member.id});
 monitor.start();
 const run=async()=>{for(let i=0;i<6;i++){now+=4000;inspect();await tick();}};
 await run();assert.equal(reads,0);assert.deepEqual(faults,[]);
 send=false;await run();assert.deepEqual(faults,['send_stall']);assert.equal(summaries[0].rx,undefined);
 send=true;receive=false;await run();assert.deepEqual(faults,['send_stall','receive_stall']);
 const count=summaries.length;
 now+=32000;inspect();receive=true;await tick();assert.equal(summaries.length,count);
 await run();assert.equal(faults.length,2);monitor.stop();
});
