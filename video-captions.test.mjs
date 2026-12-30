import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { createSonioxRelay } from './cloud/soniox-relay.mjs';

const script=readFileSync('dist/video-captions.js','utf8');
function fixture(teacher=true){
 const el=()=>Object.assign(new EventTarget(),{
  clientWidth:850,isConnected:true,style:{},dataset:{},children:[],
  append(...nodes){this.children.push(...nodes);},remove(){this.isConnected=false;},
  getBoundingClientRect(){return {width:850,height:450,top:0,left:0,right:850,bottom:450};}
 });
 const options=el(),panel=el(),screen=el(),window={},sent=[],jobs=[];
 const owner={id:'t',status:'accepted',role:'teacher',media:{shareKey:'share1'}};
 const other={id:'s',status:'accepted',role:'student'};
 const room={you:teacher?owner:other,studentLanguage:'pt',lesson:{captionsAudience:'all',captionsEnabled:true,captionsRevision:1}};
 const track=Object.assign(new EventTarget(),{readyState:'live',stop(){this.stopped=true;}});
 const stream=Object.assign(new EventTarget(),{getAudioTracks:()=>[track]});
 const document={documentElement:{lang:'pt-BR'},getElementById:id=>id==='screenViewport'?panel:screen,querySelector:()=>options,createElement:el};
 let movie;
 panel.querySelectorAll=()=>movie?[movie]:[];
 const task={room,owner,stream,enabled:true,deck:false,obtain:async()=>({}),send:async packet=>sent.push(packet)};
 window.videoVoice={listen(t,hooks){const job={t,hooks,stop(){this.stopped=true;},finish(){this.finished=true;}};jobs.push(job);return job;}};
 const timers=new Map();
 vm.runInNewContext(script,{window,document,performance,setTimeout:()=>1,clearTimeout(){},setInterval(f){const id=timers.size+1;timers.set(id,f);return id;},clearInterval:id=>timers.delete(id)});
 const api=window.videoCaptions,line=panel.children[0],toggle=options.children[0].children[0];
 const sync=()=>api.sync(task);
 return {task,owner,other,track,stream,room,screen,api,jobs,sent,toggle,sync,line,timers,
   deck(){task.deck=true;movie=Object.assign(el(),{currentTime:1,closest:()=>({dataset:{clip:'slide1'}}),captureStream:()=>Object.assign(stream,{getVideoTracks:()=>[],getTracks:()=>[track]})});return movie;}};
}
test('Teacher shares one independent track. Disabling video subtitles clears remote captions and preserves screen audio',()=>{
 const f=fixture();f.sync();f.sync();
 assert.equal(f.jobs.length,1);assert.equal(f.jobs[0].t,f.track);
 f.jobs[0].hooks.caption('你好','Olá',true);
 assert.equal(f.line.children[0].textContent,'Olá');assert.equal(f.line.children[1].textContent,'你好');
 assert.equal(f.api.canSend(f.sent[0]),true);
 f.toggle.checked=false;f.toggle.onchange();
 assert.equal(f.api.canSend(f.sent[0]),false);assert.equal(f.sent.at(-1).text,'');
 assert.equal(f.api.canSend(f.sent.at(-1)),true);
 assert.equal(f.jobs[0].stopped,true);assert.ok(!f.track.stopped);
 f.jobs[0].hooks.caption('迟到','Atrasada',true);assert.equal(f.sent.length,2);
 assert.ok(f.line.hidden);assert.equal(f.timers.size,0);
 f.toggle.checked=true;f.toggle.onchange();f.jobs[1].hooks.caption('你好','Olá',true);
 assert.equal(f.timers.size,1);f.api.destroy();assert.equal(f.timers.size,0);
});
test('Student displays only current presenter and revision and never transcribes received audio',()=>{
 const f=fixture(false);f.sync();assert.equal(f.jobs.length,0);
 const packet={kind:'videoCC',key:'share1',v:1,revision:1,clip:'',at:0,text:'你好',translation:'Olá'};
 for(const change of [{revision:0},{key:'old'},{text:'a'.repeat(701)},{at:NaN}])f.api.receive(f.owner,{...packet,...change});
 f.api.receive(f.other,packet);assert.ok(f.line.hidden);
 f.api.receive(f.owner,packet);assert.equal(f.line.hidden,false);
 f.room.lesson.captionsAudience='teacher';f.sync();f.api.receive(f.owner,packet);assert.ok(f.line.hidden);
 f.room.lesson.captionsAudience='all';f.room.lesson.captionsEnabled=false;f.sync();f.api.receive(f.owner,packet);assert.ok(f.line.hidden);
});
test('Teacher-only captions stay on teacher device, disabled policy stops jobs',()=>{
 const f=fixture();f.room.lesson.captionsAudience='teacher';f.sync();
 f.jobs[0].hooks.caption('你好','Olá',false);
 assert.equal(f.line.hidden,false);assert.equal(f.sent.length,0);
 f.room.lesson.captionsEnabled=false;f.sync();
 assert.ok(f.line.hidden&&f.jobs[0].stopped);assert.equal(f.sent.length,0);
});
test('Late track starts once, switching slides only stops the capture copy and drops late subtitles',()=>{
 const f=fixture();f.deck();f.stream.getAudioTracks=()=>[];f.sync();
 assert.equal(f.jobs.length,0);f.stream.getAudioTracks=()=>[f.track];
 f.stream.dispatchEvent(new Event('addtrack'));f.stream.dispatchEvent(new Event('addtrack'));assert.equal(f.jobs.length,1);
 f.jobs[0].hooks.caption('开始','Começar',true);assert.equal(f.sent[0].clip,'slide1');
 f.api.resetClip();assert.ok(f.track.stopped&&f.jobs[0].stopped&&f.line.hidden);
 f.jobs[0].hooks.caption('不','Não',true);assert.equal(f.sent.at(-1).text,'');
});
test('No connection for students presenting a screen or for a disabled service',()=>{
 const f=fixture();f.task.enabled=false;f.sync();f.task.enabled=true;f.task.owner={...f.other,media:{shareKey:'s'}};f.sync();
 assert.equal(f.jobs.length,0);
});
test('Caption stays above the lower letterbox and the source may become available after the share event',()=>{
 const f=fixture(false);
 const box=f.line;Object.assign(f.screen,{videoWidth:850,videoHeight:350});
 f.sync();
 f.api.receive(f.owner,{kind:'videoCC',key:'share1',v:1,revision:1,clip:'',at:0,text:'测试',translation:'Teste'});
 assert.equal(box.style.left,'425px');
 assert.equal(box.style.bottom,'67.5px');
 const teacher=fixture();teacher.task.stream=null;teacher.sync();
 assert.equal(teacher.jobs.length,0);
 teacher.task.stream=teacher.stream;teacher.sync();
 assert.equal(teacher.jobs.length,1);
});
test('Audio worklet opens only for sound, sends mono PCM, and drains final tokens on pause',async()=>{
 const next=()=>new Promise(resolve=>setImmediate(resolve));
 const node={connect(){},disconnect(){}};
 let input,ws,auth=0,now=50000,sampleRate=16000;
 const sent=[],captions=[];
 class AudioContext{
  sampleRate=sampleRate;
  audioWorklet={async addModule(){}};
  async resume(){}
  async close(){}
  createMediaStreamSource(){return node;}
  createGain(){return {...node,gain:{}};}
 }
 class WebSocket{
  constructor(){ws=this;this.readyState=1;this.bufferedAmount=0;}
  send(data){sent.push(data);}
  close(){this.closed=true;}
 }
 const window={asrUtils:{resample:s=>s},sonioxASR:{accumulator:fn=>({push:msg=>{if(msg.tokens)fn('你好',{translation:'Olá'});}})}};
 vm.runInNewContext(readFileSync('dist/video-voice.js','utf8'),{
  window,AudioContext,WebSocket,MediaStream:class {},Date:{now:()=>now},
  AudioWorkletNode:class {constructor(){input={};return {...node,port:input};}},
  setInterval:()=>1,setTimeout:()=>1,clearTimeout(){},clearInterval(){}
 });
 const controller=window.videoVoice.listen({},{
  valid:()=>true,status(){},caption:(...line)=>captions.push(line),
  async session(){auth++;return {config:{translation:{type:'one_way'}},url:'wss://example.invalid',apiKey:'fake'};}
 });
 await next();
 for(let i=0;i<10;i++){now+=100;input.onmessage({data:new Float32Array(1600)});}
 assert.equal(auth,0);
 input.onmessage({data:new Float32Array(1600).fill(.2)});await next();
 ws.onopen();assert.equal(auth,1);assert.equal(sent.at(-1).byteLength,3200);
 controller.finish();assert.equal(sent.at(-1),'');assert.equal(input.onmessage,null);
 ws.onmessage({data:JSON.stringify({tokens:[{}],finished:true})});
 assert.deepEqual(captions,[['你好','Olá',true]]);assert.ok(ws.closed);
});
test('Video session includes Mandarin, targets the classroom language and rejects students before issuing credentials',async()=>{
 let calls=0;
 const relay=createSonioxRelay({getKey:()=> 'fake',fetcher:async()=>{calls++;return {ok:true,json:async()=>({api_key:'fake'})};}});
 const teacher={role:'teacher',language:'en',id:'t'},room={id:'r',student_language:'pt',teacher_language:'en'};
 await assert.rejects(relay.session({...teacher,role:'student'},room,{video:true}),/Somente/);
 assert.equal(calls,0);
 const {config}=await relay.session(teacher,room,{video:true});
 assert.deepEqual(config.language_hints,['zh','en']);assert.deepEqual(config.translation,{type:'one_way',target_language:'pt'});
 assert.deepEqual((await relay.session(teacher,{...room,student_language:'zh'})).config.translation,{type:'two_way',language_a:'en',language_b:'zh'});
});
