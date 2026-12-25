import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const source=fs.readFileSync('dist/room.js','utf8');
function harness(open,devices){const track={stops:0,stop(){this.stops++}},stream={getTracks:()=>[track]},calls=[],attrs={},labels=[];const context={Promise,Error,setTimeout:f=>setImmediate(f),state:{you:{status:'accepted'}},finished:false,closing:false,rawCameraStream:null,cameraStream:null,navigator:{mediaDevices:{getUserMedia:async constraints=>{calls.push(constraints);return open?open(stream):stream}}},window:{meetingDevices:devices?{configure(){},refresh(){},...devices}:undefined,backgroundBlur:{detach(){},attach:async(s,publish)=>publish(s)},beautyCamera:{detach(){},attach:async()=>{}},meetingUI:{controlLabel:(id,t)=>labels.push(t)}},$:()=>({setAttribute:(k,v)=>attrs[k]=v}),mediaError:e=>e.message,showCameraPreview:async()=>{},updateTracks:async()=>{}};vm.createContext(context);vm.runInContext(source.slice(source.indexOf('let cameraOperation='),source.indexOf("$('share').onclick")),context);return {context,track,stream,calls,attrs,labels}}
test('overlapping camera activation opens the physical device only once',async()=>{let resolve;const s=harness(()=>new Promise(r=>resolve=r));const a=s.context.toggleCamera(),b=s.context.toggleCamera();assert.equal(s.calls.length,1);resolve(s.stream);await Promise.all([a,b]);assert.equal(s.context.rawCameraStream,s.stream);assert.equal(s.attrs['aria-pressed'],'true');await s.context.toggleCamera();assert.equal(s.context.rawCameraStream,null);assert.ok(s.track.stops>0)});
test('transient busy camera retries once with simpler video constraints and never asks for microphone',async()=>{let count=0;const s=harness(stream=>{if(!count++)throw Object.assign(Error('busy'),{name:'NotReadableError'});return stream});await s.context.toggleCamera();assert.equal(s.calls.length,2);assert.equal(s.calls[1].video,true);assert.equal(s.calls[1].audio,false);assert.equal(s.attrs['aria-pressed'],'true')});
test('persistent busy device leaves camera off and enables a clean next attempt',async()=>{const s=harness(()=>{throw Object.assign(Error('busy'),{name:'NotReadableError'})});await assert.rejects(s.context.toggleCamera(),/outras abas/);assert.equal(s.context.rawCameraStream,null);assert.equal(s.attrs['aria-pressed'],'false');assert.equal(s.calls.length,2);s.context.navigator.mediaDevices.getUserMedia=async()=>s.stream;await s.context.toggleCamera();assert.equal(s.attrs['aria-pressed'],'true')});
test('room closure while permission is pending releases the late camera instead of publishing it',async()=>{let resolve;const s=harness(()=>new Promise(r=>resolve=r));const p=s.context.toggleCamera();s.context.finished=true;resolve(s.stream);await p;assert.equal(s.context.rawCameraStream,null);assert.equal(s.track.stops,1)});
test('permission refusal does not loop through hardware retries',async()=>{const s=harness(()=>{throw Object.assign(Error('denied'),{name:'NotAllowedError'})});await assert.rejects(s.context.toggleCamera(),/denied/);assert.equal(s.calls.length,1)});

test('chosen camera stays exact during a busy-device retry and does not fall back to a different camera',async()=>{
 let attempt=0;const device='selected-external-camera';
 const s=harness(stream=>{if(!attempt++)throw Object.assign(Error('busy'),{name:'NotReadableError'});return stream;},{videoConstraints:()=>({deviceId:{exact:device},width:{ideal:1920},height:{ideal:1080}}),fallbackVideo:()=>({deviceId:{exact:device}})});
 await s.context.toggleCamera();assert.equal(s.calls.length,2);
 assert.equal(s.calls[0].video.deviceId.exact,device);assert.equal(s.calls[0].video.width.ideal,1920);assert.equal(s.calls[0].video.height.ideal,1080);
 assert.equal(s.calls[1].video.deviceId.exact,device);assert.notEqual(s.calls[1].video,true);assert.equal(s.calls[1].audio,false);assert.equal(s.attrs['aria-pressed'],'true');
});

test('an unavailable selected camera reports the failure without opening the default camera',async()=>{
 const device='disconnected-virtual-camera';const s=harness(()=>{throw Object.assign(Error('selected camera missing'),{name:'NotFoundError'});},{videoConstraints:()=>({deviceId:{exact:device}}),fallbackVideo:()=>({deviceId:{exact:device}})});
 await assert.rejects(s.context.toggleCamera(),/selected camera missing/);
 assert.equal(s.calls.length,1);assert.equal(s.calls[0].video.deviceId.exact,device);assert.equal(s.context.rawCameraStream,null);assert.equal(s.attrs['aria-pressed'],'false');
});

test('student starts at Full HD, can switch to HD, and keeps a separate preference from the teacher',async()=>{
 const nodes=new Map();
 const element=()=>({setAttribute(){},after(){},append(){},querySelectorAll(){return []}});
 const get=id=>{if(!nodes.has(id))nodes.set(id,element());return nodes.get(id)};
 const document={createElement:element,getElementById:get,querySelector:()=>({append(){}}),body:element()};
 let saved=JSON.stringify({camera:'external',quality:'hd'});
 const load=()=>{
  const window={};
  vm.runInNewContext(fs.readFileSync('dist/meeting-devices.js','utf8'),{document,window,navigator:{},localStorage:{getItem:()=>saved,setItem:(_,data)=>saved=data}});
  return window.meetingDevices;
 };
 const devices=load();
 const sync=role=>devices.sync({you:{role,status:'accepted'}});
 sync('teacher');assert.equal(devices.videoConstraints().width.ideal,1280);
 sync('student');assert.equal(devices.preferDetail(),true);const c=devices.videoConstraints();
 assert.equal(c.width.ideal,1920);assert.equal(c.height.ideal,1080);assert.equal(c.deviceId.exact,'external');
 assert.equal(devices.fallbackVideo().deviceId.exact,'external');
 await get('cameraQuality').onchange({target:{value:'hd'}});
 assert.equal(devices.videoConstraints().width.ideal,1280);assert.equal(devices.preferDetail(),false);
 sync('teacher');await get('cameraQuality').onchange({target:{value:'fullhd'}});
 const reloaded=load();reloaded.sync({you:{role:'student',status:'accepted'}});
 assert.equal(reloaded.videoConstraints().width.ideal,1280);
 reloaded.sync({you:{role:'teacher',status:'accepted'}});
 assert.equal(reloaded.videoConstraints().width.ideal,1920);
});
