// node scripts/smoke-fanout.mjs --preflight  (local only, no provider)
// node scripts/smoke-fanout.mjs --live       (one real publication and 19 subscriptions)
// Only the Node process receives provider credentials. No HTTP server, webcam,
// microphone, saved session, database, speech service or classroom is used.
import {randomBytes} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {sfuPolicy,sfuRequest} from '../cloud/sfu.mjs';

const require=createRequire(import.meta.url);
const live=process.argv[2]==='--live';
const cleanEnv=Object.fromEntries(Object.entries(process.env).filter(([k])=>
 /^(PATH|PATHEXT|SYSTEMROOT|WINDIR|HOME|USERPROFILE|TEMP|TMP|LOCALAPPDATA|APPDATA|PROGRAMFILES|PROGRAMFILES\(X86\)|PROGRAMDATA|LANG|DISPLAY|XDG_RUNTIME_DIR)$/i.test(k)));
function chrome(){
 for(const name of ['playwright','playwright-core']){
  try{return require(name).chromium;}catch{}
 }
 // The Python distribution installs the same Node driver alongside its bindings.
 const location=execFileSync('python',['-c',
  "import pathlib,playwright; print(pathlib.Path(playwright.__file__).parent / 'driver' / 'package')"
 ],{encoding:'utf8',env:cleanEnv,windowsHide:true,timeout:5000,stdio:['ignore','pipe','ignore']}).trim();
 return require(location).chromium;
}

const id=()=>randomBytes(24).toString('hex');
const room={id:id()};
const members=Array.from({length:20},()=>({id:id(),room_id:room.id,status:'accepted',generation:1}));
const counts=new Map(),tickets=new Map(),attempted=new Set();
const stages=[3,5,9,19];
let size=4,phase='init',failure;
const started=Date.now();
const elapsed=()=>Date.now()-started;
// Only authorization rows are synthetic. Requests, tickets, SDP validation,
// grants and the real provider API all go through the application's backend.
async function query(sql,[rid,key,actor,generation]){
 const active=members.slice(0,size);
 if(rid!==room.id||!active.some(p=>p.id===actor&&p.generation===generation))return [];
 const count=(counts.get(key)||0)+1;
 counts.set(key,count);
 return active.map(p=>({id:p.id,generation:p.generation,count}));
}
async function bridge(index,op,description,mids){
 if(!live||!Number.isInteger(index)||index<0||index>=size||
    !(index===0?op==='publish':op==='subscribe'||op==='answer')||
    attempted.has(index+'-'+op))throw Error('unexpected request');
 attempted.add(index+'-'+op);
 const member=members[index];
 const body=op==='publish'?{op,active:3,description,mids}:
  op==='subscribe'?{op,publisher:members[0].id,ticket:tickets.get(0)}:
  {op,ticket:tickets.get(index),description};
 const fail=status=>{failure??={index,op,status};throw Error('media request failed');};
 const result=await sfuRequest({query,room,member,body,fail});
 if(op==='answer'){
  if(!result.ok)fail(502);
  tickets.delete(index);
  return true;
 }
 if(result.active!==3||!result.ticket)fail(502);
 if(op==='subscribe'&&(!result.mids?.[0]||!result.mids?.[1]||result.mids[2]!==null||result.mids[3]!==null))fail(502);
 tickets.set(index,result.ticket);
 return {description:result.description,mids:result.mids};
}

// Evaluated in a blank Chrome tab. The only signaling channel is the private
// Playwright binding. It accepts no URL, credentials, ticket or participant ID.
async function startSource(isLive){
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 const wait=async(predicate,ms)=>{
  const until=performance.now()+ms;
  while(!predicate()&&performance.now()<until)await sleep(60);
  return predicate();
 };
 const rtc=()=>new RTCPeerConnection({bundlePolicy:'max-bundle',iceServers:[]});
 const source=rtc(),receivers=[];
 const ctx=new AudioContext(),tone=ctx.createOscillator(),gain=ctx.createGain(),out=ctx.createMediaStreamDestination();
 gain.gain.value=.1;tone.frequency.value=360;tone.connect(gain).connect(out);tone.start();await ctx.resume();
 const canvas=document.createElement('canvas');canvas.width=320;canvas.height=180;
 const g=canvas.getContext('2d',{alpha:false});let frame=0;
 function draw(){
  g.fillStyle='#103357';g.fillRect(0,0,320,180);
  g.fillStyle='#4dd7be';g.fillRect((frame++*5)%300,35,20,110);
 }
 draw();
 const sweep=setInterval(draw,125);
 const video=canvas.captureStream(8);
 const tracks=[out.stream.getAudioTracks()[0],video.getVideoTracks()[0],'video','audio'];
 const tx=tracks.map(t=>source.addTransceiver(t,{direction:'sendonly'}));
 async function describe(pc,desc){
  await pc.setLocalDescription(desc);
  await wait(()=>pc.iceGatheringState==='complete',3100);
  return pc.localDescription.toJSON();
 }
 function newReceiver(index){
  const pc=rtc(),stream=new MediaStream(),player=document.createElement('video');
  // Chrome runs with --mute-audio, but each player must decode both tracks.
  player.autoplay=true;player.playsInline=true;player.volume=.02;player.srcObject=stream;
  player.width=80;player.height=45;document.body.appendChild(player);
  const entry={pc,stream,index};receivers.push(entry);
  pc.ontrack=({track,transceiver})=>{
   if(entry.mids&&entry.mids[track.kind==='audio'?0:1]!==transceiver.mid)return;
   stream.addTrack(track);
  };
  return entry;
 }
 async function join(index){
  const {description,mids}=await window.callMedia(index,'subscribe');
  const entry=newReceiver(index);entry.mids=mids;
  const {pc}=entry;
  await pc.setRemoteDescription(description);
  const answer=await describe(pc,await pc.createAnswer());
  await window.callMedia(index,'answer',answer);
 }
 async function sample(pc,type){
  const stats=await pc.getStats();
  let packets=0,frames=0,energy=0,bytes=0;
  stats.forEach(r=>{
   if(r.type!==type)return;
   if(r.kind==='audio'){packets+=r.packetsReceived??r.packetsSent??0;energy+=r.totalAudioEnergy||0;}
   if(r.kind==='video')frames+=r.framesDecoded??r.framesEncoded??0;
   bytes+=r.bytesReceived??r.bytesSent??0;
  });
  return {packets,frames,energy,bytes};
 }
 async function snapshot(){
  return Promise.all(receivers.map(({pc})=>sample(pc,'inbound-rtp')));
 }
 window.checkGroup=async count=>{
  if(isLive){
   // Four workers avoid a burst of 19 signaling operations and reuse all
   // earlier receivers, including the very first three.
   let next=receivers.length+1;
   await Promise.all(Array.from({length:Math.min(4,count-receivers.length)},async()=>{
    while(next<=count)await join(next++);
   }));
  }
  const ready=({pc,stream})=>pc.connectionState==='connected'&&
   ['audio','video'].every(k=>stream.getTracks().some(t=>t.kind===k&&!t.muted&&t.readyState==='live'));
  await wait(()=>receivers.length===count&&receivers.every(ready),10500);
  const before=await snapshot(),out0=await sample(source,'outbound-rtp'),t=performance.now();
  await sleep(2700);
  const after=await snapshot(),out1=await sample(source,'outbound-rtp'),seconds=(performance.now()-t)/1000;
  const delta=after.map((b,i)=>({
   index:receivers[i].index,ready:ready(receivers[i]),
   packets:b.packets-before[i].packets,frames:b.frames-before[i].frames,
   energy:b.energy>before[i].energy,bytes:b.bytes-before[i].bytes
  }));
  const frames=delta.map(d=>d.frames).sort((a,b)=>a-b);
  const failed=delta.filter(d=>!d.ready||d.packets<=0||d.frames<=0).map(d=>d.index);
  return {participants:count+1,receivers:receivers.length,connected:delta.filter(d=>d.ready).length,
   audio:delta.filter(d=>d.packets>0).length,audioEnergy:delta.filter(d=>d.energy).length,
   video:delta.filter(d=>d.frames>0).length,failed,
   minAudioPackets:Math.min(...delta.map(d=>d.packets)),minFramesDecoded:frames[0],
   minFps:+(frames[0]/seconds).toFixed(2),medianFps:+(frames[Math.floor(frames.length/2)]/seconds).toFixed(2),
   sourceFps:+((out1.frames-out0.frames)/seconds).toFixed(2),
   sourceKbps:Math.round((out1.bytes-out0.bytes)*8/1000/seconds),
   receivedKbps:Math.round(delta.reduce((s,d)=>s+d.bytes,0)*8/1000/seconds),
   sampleMs:Math.round(seconds*1000)};
 };
 window.finish=async()=>{
  clearInterval(sweep);receivers.forEach(({pc})=>pc.close());source.close();
  tone.stop();tracks.slice(0,2).forEach(t=>t.stop());await ctx.close();
 };
 const description=await describe(source,await source.createOffer());
 const mids=tx.map(t=>t.mid);
 if(isLive){
  const result=await window.callMedia(0,'publish',description,mids);
  await source.setRemoteDescription(result.description);
 }else{
  // Check the same source and counters strictly on loopback, with no provider.
  const {pc}=newReceiver(1);
  await pc.setRemoteDescription(description);
  await source.setRemoteDescription(await describe(pc,await pc.createAnswer()));
 }
 if(!await wait(()=>source.connectionState==='connected',10000))throw Error('source unavailable');
}

let browser;
async function run(){
 phase='chrome';
 browser=await chrome().launch({channel:'chrome',headless:true,env:cleanEnv,args:[
  '--disable-background-networking','--autoplay-policy=no-user-gesture-required',
  '--disable-background-timer-throttling','--disable-renderer-backgrounding','--mute-audio']});
 const page=await browser.newPage();
 await page.route('**/*',route=>route.abort());
 if(live)await page.exposeFunction('callMedia',bridge);
 try{
  phase='source';
  await page.evaluate(startSource,live);
  for(const count of live?stages:[1]){
   phase='receivers-'+count;size=count+1;
   const result=await page.evaluate(n=>window.checkGroup(n),count);
   console.log(JSON.stringify({mode:live?'sfu':'local',...result,elapsedMs:elapsed()}));
   if(result.receivers!==count||result.failed.length||!result.sourceFps)throw Error('incomplete media');
  }
 }finally{
  await page.evaluate(()=>window.finish?.()).catch(()=>{});
 }
}

if(process.argv.length!==3||!['--preflight','--live'].includes(process.argv[2])){
 console.error('Use --preflight (somente local) ou --live (serviço real).');
 process.exitCode=2;
}else if(live&&sfuPolicy()?.min!==4){
 console.error('Configuração de mídia ausente ou mínimo diferente de quatro.');
 process.exitCode=2;
}else{
 let timer;
 const hardLimit=setTimeout(()=>process.exit(124),119000);
 const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('timeout')),110000);});
 try{
  await Promise.race([run(),timeout]);
 }catch{
  // Keep raw errors, provider requests and session descriptions out of logs.
  console.error(JSON.stringify({failed:true,phase,...failure,elapsedMs:elapsed()}));
  process.exitCode=1;
 }finally{
  clearTimeout(timer);
  await browser?.close().catch(()=>{});
  clearTimeout(hardLimit);
 }
}
