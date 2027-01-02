// Browser-only integration test. The classroom bridge itself is loaded unmodified.
// A and B exchange signaling over a reliable RTCDataChannel. Their uplinks and
// subscriptions terminate on separate local WebRTC peers, never on a provider.
window.checkDistribution = async function checkDistribution() {
 const wait=n=>new Promise(r=>setTimeout(r,n));
 const check=(test,label)=>{if(!test)throw Error(label);};
 async function until(probe,label,timeout=13000){
  const end=performance.now()+timeout;
  while(performance.now()<end){
   if(await probe())return;
   await wait(60);
  }
  throw Error('Timeout: '+label);
 }
 const members=['1','2','3','4'].map((seed,i)=>({
  id:seed.repeat(48),generation:1,status:'accepted',online:true,role:i?'student':'teacher',
  media:{microphone:true,camera:true,screen:!i}
 }));
 const clients=new Map(),servers=new Map(),pcs=[],tracks=[],timers=[],errors=[],tones=new Map();
 const graph=new AudioContext();
 const evidence={ok:false,events:[],requests:[],observations:[],publications:[]};
 let serial=0,deny='';
 const kinds=['audio','video','video','audio'];
 function connection(){
  const pc=new RTCPeerConnection({iceServers:[]});pcs.push(pc);return pc;
 }
 function microphone(hz){
  const oscillator=graph.createOscillator(),dest=graph.createMediaStreamDestination();
  oscillator.frequency.value=hz;oscillator.connect(dest);oscillator.start();
  const [track]=dest.stream.getAudioTracks();tracks.push(track);tones.set(track,hz);return track;
 }
 function video(label,color){
  const canvas=document.createElement('canvas');
  canvas.width=320;canvas.height=180;
  const ctx=canvas.getContext('2d');let i=0;
  function paint(){
   ctx.fillStyle=color;ctx.fillRect(0,0,320,180);
   ctx.fillStyle='white';ctx.font='30px sans-serif';ctx.fillText(label+' '+i,20,76);
   ctx.fillRect(i++%260,100,60,30);
  }
  paint();timers.push(setInterval(paint,70));
  const [track]=canvas.captureStream(15).getVideoTracks();tracks.push(track);return track;
 }
 async function local(pc,description){
  await pc.setLocalDescription(description);
  await until(()=>pc.iceGatheringState==='complete','local ICE gathering',4500);
  return pc.localDescription.toJSON();
 }
 async function switchCall(id,body){
  const {op,description,mids,publisher}=body;
  evidence.requests.push(id[0]+' '+op);
  const ticket=(++serial).toString(16).padStart(128,'0');
  if(op==='publish'){
   check(description.type==='offer'&&mids.length===4,'invalid publication');
   const pc=connection();
   await pc.setRemoteDescription(description);
   check(Number.isInteger(body.active)&&body.active>0&&body.active<16,'missing active mask');
   const sources=mids.map((mid,i)=>body.active&(1<<i)?pc.getTransceivers().find(tx=>tx.mid===mid)?.receiver.track:null);
   const expected=clients.get(id).media;
   check(sources.every((t,i)=>expected[i]?t?.kind===kinds[i]:t===null),'wrong publication channels');
   evidence.publications.push([id[0],body.active]);
   const answer=await local(pc,await pc.createAnswer());
   servers.set(ticket,{pc,id,sources,active:body.active});
   return {description:answer,ticket};
  }
  const endpoint=servers.get(body.ticket);
  if(op==='subscribe'){
   check(endpoint&&publisher===endpoint.id&&id!==publisher,'unknown publisher');
   const pc=connection();
   // Remote mids are not guaranteed to have the order of the publisher.
   const trans=[null,null,null,null];
   for(const i of [2,3,1,0]){
    const track=endpoint.sources[i];
    if(track)trans[i]=pc.addTransceiver(track,{direction:'sendonly'});
   }
   const offer=await local(pc,await pc.createOffer());
   servers.set(ticket,{pc,id});
   return {description:offer,ticket,mids:trans.map(t=>t?.mid??null),active:endpoint.active};
  }
  check(op==='answer'&&endpoint?.id===id&&!endpoint.sources,'invalid answer grant');
  await endpoint.pc.setRemoteDescription(description);
  servers.delete(body.ticket);
  return {ok:true};
 }
 function make(me,remote,media){
  const pc=connection();
  const c={me,remote,pc,media,display:'mesh',shown:[],direct:[],view:[],rebinds:0};
  clients.set(me.id,c);
  c.show=(name,input)=>{
   c.display=name;
   input.forEach((track,i)=>{
    if(!track||c.shown[i]===track)return;
    c.shown[i]=track;
    const v=c.view[i]??=document.createElement(kinds[i]);
    v.playsInline=true;v.autoplay=true;v.muted=true;v.srcObject=new MediaStream([track]);
    if(!v.isConnected)document.body.appendChild(v);
    v.play().catch(()=>{});
   });
  };
  c.peer={pc,member:remote,showTracks:input=>c.show('sfu',input),showMesh:()=>c.show('mesh',c.direct)};
  pc.ontrack=e=>{
   const index=pc.getTransceivers().indexOf(e.transceiver);c.direct[index]=e.track;
   if(c.display==='mesh')c.show('mesh',c.direct);
  };
  c.bind=async()=>{
   c.rebinds++;
   const live=!c.bridge?.usingRelay(remote.id);
   for(const [i,tx] of pc.getTransceivers().entries()){
    tx.direction='sendrecv';
    await tx.sender.replaceTrack(live?c.media[i]:null);
   }
  };
  c.channel=channel=>{
   c.peer.captions=channel;
   channel.onmessage=e=>{
    try{Promise.resolve(c.bridge.receive(remote.id,JSON.parse(e.data))).catch(()=>errors.push('async receiver'));}
    catch{errors.push('receiver');}
   };
  };
  c.setup=()=>{
   const peers=new Map([[remote.id,c.peer]]);
   c.bridge=window.classSFU.create({
    id:me.id,min:4,peers,tracks:()=>c.media.slice(),ice:()=>[],
    send:async(packet,target)=>{
     if(target&&target!==remote.id||c.peer.captions.readyState!=='open')return false;
     c.peer.captions.send(JSON.stringify(packet));return true;
    },
    call:async body=>{
     if(deny===body.op){
      evidence.requests.push(me.id[0]+' denied '+deny);
      throw Error('Simulated unavailable relay');
     }
     try{return await switchCall(me.id,body);}catch(error){errors.push('switch '+body.op+': '+error.name);throw error;}
    },
    rebind:async id=>{if(id===remote.id)await c.bind();},
    note:(code,fields)=>evidence.events.push(me.id[0]+' '+code)
   });
  };
  return c;
 }
 const channelsReady=c=>c.peer.captions?.readyState==='open';
 const onSwitch=c=>c.bridge.usingRelay(c.remote.id)&&c.bridge.receiving(c.remote.id)&&c.display==='sfu';
 const directOff=c=>c.pc.getSenders().every(s=>s.track===null);
 const directOn=c=>c.pc.getTransceivers().every((tx,i)=>tx.sender.track===c.media[i]);
 const frames=(c,i)=>c.view[i]?.getVideoPlaybackQuality()?.totalVideoFrames||0;
 async function moving(c,i){
  const start=frames(c,i);
  await until(()=>frames(c,i)>=start+4,'real frames '+c.me.id[0]+' '+i);
 }
 async function tone(c,i){
  const node=graph.createMediaStreamSource(new MediaStream([c.shown[i]]));
  const analyser=graph.createAnalyser();
  node.connect(analyser);
  const data=new Float32Array(analyser.frequencyBinCount);
  const target=tones.get(clients.get(c.remote.id).media[i]);
  const resolution=graph.sampleRate/analyser.fftSize;
  try{
   await until(()=>{
    analyser.getFloatFrequencyData(data);
    const peak=Math.max(...data);
    return peak>-45&&Math.abs(data.indexOf(peak)*resolution-target)<=resolution;
   },'real sound '+c.me.id[0]+' '+i);
  }finally{node.disconnect();}
 }
 try {
  await graph.resume();
  const left=make(members[0],members[1],[microphone(440),video('A','#294abc'),video('P','#a2bd50'),microphone(850)]);
  const right=make(members[1],members[0],[microphone(600),video('B','#b33'),null,null]);
  const pair=[left,right];
  left.channel(left.pc.createDataChannel('aula-live-v1'));
  right.pc.ondatachannel=e=>right.channel(e.channel);
  for(const [i,kind] of kinds.entries())left.pc.addTransceiver(left.media[i]||kind,{direction:'sendrecv'});
  await right.pc.setRemoteDescription(await local(left.pc,await left.pc.createOffer()));
  await right.bind();
  await left.pc.setRemoteDescription(await local(right.pc,await right.pc.createAnswer()));
  await until(()=>pair.every(channelsReady),'direct channel');
  await Promise.all([moving(left,1),moving(right,1),moving(right,2),tone(left,0),tone(right,0),tone(right,3)]);
  evidence.observations.push('Direct media and data verified');
  for(const c of pair)c.setup();
  for(const c of pair){c.bridge.syncMembers(members);c.bridge.peerReady(c.remote.id);}
  await until(()=>pair.every(c=>onSwitch(c)&&directOff(c)),'forwarded media');
  for(const c of pair){
   const tx=c.bridge.upstream().getTransceivers();
   check(tx.length===4&&tx.every((t,i)=>t.sender.track===c.media[i]),'inactive slots');
   const remote=clients.get(c.remote.id);
   check(kinds.every((kind,i)=>!remote.media[i]||c.shown[i]?.kind===kind&&c.shown[i]!==c.direct[i]),'receiver selection');
  }
  await Promise.all([moving(left,1),moving(right,1),moving(right,2),tone(left,0),tone(right,0),tone(right,3)]);
  evidence.observations.push('Four tracks on A, only two on B. Verified decoded camera, presentation and sound on active paths, direct senders detached');
  right.media[2]=video('B2','#65a');
  right.media[3]=microphone(1000);
  right.bridge.syncTracks();await right.bind();
  await until(()=>evidence.requests.length>=9&&pair.every(c=>onSwitch(c)&&directOff(c)),'republication');
  await Promise.all([moving(left,2),tone(left,3)]);
  check(pair.every(c=>onSwitch(c)&&directOff(c)),'new tracks not relayed');
  check(evidence.requests.length===9,'unexpected renegotiation');
  evidence.observations.push('B added presentation video and sound. Only the changed source republished');
  const mic=right.media[0];
  right.media[0]=null;
  right.bridge.syncTracks();await right.bind();
  await until(()=>evidence.requests.length>=12&&pair.every(c=>onSwitch(c)&&directOff(c)),'sparse channels');
  await Promise.all([moving(left,1),moving(left,2),tone(left,3)]);
  check(evidence.publications.at(-1)[1]===14,'muted microphone still advertised');
  evidence.observations.push('B muted microphone. Both videos and presentation sound still reach A');
  for(const c of pair)c.bridge.syncMembers(members.slice(0,2));
  right.media[0]=mic;await right.bind();
  await until(()=>pair.every(c=>channelsReady(c)&&!c.bridge.usingRelay(c.remote.id)&&!c.bridge.receiving(c.remote.id)&&
   !c.bridge.upstream()&&c.display==='mesh'&&directOn(c)),'fallback');
  await Promise.all(pair.flatMap(c=>[moving(c,1),moving(c,2),tone(c,0),tone(c,3)]));
  evidence.observations.push('Below threshold, direct camera, presentation and both audio paths restored, same data channel');
  deny='subscribe';
  for(const c of pair)c.bridge.syncMembers(members);
  await until(()=>evidence.events.filter(e=>e.endsWith('sfu_fallback')).length===2,'subscription fallback events');
  check(pair.every(c=>channelsReady(c)&&c.display==='mesh'&&directOn(c)),'subscription denial lost direct media');
  await Promise.all(pair.flatMap(c=>[moving(c,1),moving(c,2),tone(c,0),tone(c,3)]));
  evidence.observations.push('Subscriptions denied. Active direct streams remain available');
  for(const c of pair)c.bridge.syncMembers(members.slice(0,2));
  deny='publish';
  for(const c of pair)c.bridge.syncMembers(members);
  await until(()=>evidence.events.filter(e=>e.endsWith('sfu_fallback')).length===4,'publication fallback events');
  check(pair.every(c=>channelsReady(c)&&!c.bridge.upstream()&&c.display==='mesh'&&directOn(c)),'publication denial lost direct media');
  await Promise.all(pair.flatMap(c=>[moving(c,1),moving(c,2),tone(c,0),tone(c,3)]));
  evidence.observations.push('Returning to four members with publication denied leaves both direct streams and data intact');
  check(!errors.length,'unexpected errors');
  evidence.ok=true;
 }catch(e){
  evidence.failure=e.message.slice(0,120);
  evidence.errors=errors;
  evidence.state=[...clients.values()].map(c=>({
   display:c.display,up:c.bridge?.upstream()?.connectionState,mesh:c.pc.connectionState,
   incoming:c.bridge?.receiving(c.remote.id),outgoing:c.bridge?.usingRelay(c.remote.id),
   muted:c.shown.map(t=>t?.muted),frames:[frames(c,1),frames(c,2)]
  }));
 }finally{
  for(const c of clients.values())c.bridge?.close();
  tracks.forEach(t=>t.stop());pcs.forEach(p=>p.close());timers.forEach(t=>clearInterval(t));await graph.close();
 }
 return evidence;
};
