(() => {
 // The first negotiated transceiver is the microphone. Never count presentation audio.
 function snapshot(pc,report){
  const voice=pc.getTransceivers()[0],mid=voice?.mid;
  if(mid==null)return null;
  let out,input,source,relay,unmapped=false;
  for(const item of report.values()){
   if(item.type==='transport'&&item.selectedCandidatePairId){
    const pair=report.get(item.selectedCandidatePairId);
    const local=report.get(pair?.localCandidateId),remote=report.get(pair?.remoteCandidateId);
    if(local&&remote)relay=Number([local,remote].some(c=>c.candidateType==='relay'));
   }
   if((item.kind||item.mediaType)!=='audio')continue;
   if(item.type==='inbound-rtp'&&item.mid==null)unmapped=true;
   if(item.type==='media-source'&&item.trackIdentifier===voice.sender.track?.id)source=item;
   if(item.mid!==mid)continue;
   if(item.type==='outbound-rtp')out=item;
   if(item.type==='inbound-rtp')input=item;
  }
  source=report.get(out?.mediaSourceId)||source;
  return {out,input,source,relay,unmapped};
 }
 function change(a,b,key){
  if(!a||!b||a.id!==b.id||!Number.isFinite(a[key])||!Number.isFinite(b[key])||a[key]<b[key])return;
  return a[key]-b[key];
 }
 function signal(a,b){
  const energy=change(a,b,'totalAudioEnergy'),duration=change(a,b,'totalSamplesDuration');
  if(energy!==undefined&&duration>0)return Number(energy>0);
 }
 function observe(record,pair,now,local,remote,audio,report){
  const last=record.last;
  record.last={...pair,now,local,remote};
  if(!last||last.local!==local||last.remote!==remote||now-last.now>15000){
   record.since={};record.summary=0;return;
  }
  const tx=local?change(pair.out,last.out,'packetsSent'):undefined;
  const rx=remote?change(pair.input,last.input,'packetsReceived'):undefined;
  const lost=remote?change(pair.input,last.input,'packetsLost'):undefined;
  const values={intervalMs:now-last.now,micEnabled:+!!local,remoteEnabled:+remote,relay:pair.relay,
   tx,rx,lost,captureSignal:local?signal(pair.source,last.source):undefined,
   receivedSignal:remote?signal(pair.input,last.input):undefined,
   playing:remote?Number(!!audio.srcObject&&!audio.paused&&!audio.muted&&audio.volume>0):undefined};
  function flag(code,recovered,bad,good){
   if(bad){
    const issue=record.since[code]??={at:last.now};
    if(!issue.sent&&now-issue.at>=12000){
     issue.sent=true;report(code,{...values,elapsedMs:now-issue.at},true);
    }
   }else if(good){
    const issue=record.since[code];
    if(issue?.sent)report(recovered,{...values,elapsedMs:now-issue.at});
    delete record.since[code];
   }else if(!record.since[code]?.sent)delete record.since[code];
  }
  // Silence is normal. Require continuing input activity for a send warning.
  flag('send_stall','send_resumed',local&&values.captureSignal===1&&tx===0,tx>0);
  flag('receive_stall','receive_resumed',remote&&(rx===0||(!pair.unmapped&&!pair.input&&!last.input)),rx>0);
  flag('playback_stall','playback_resumed',remote&&rx>0&&!values.playing,rx>0&&values.playing);
  flag('audio_loss','loss_cleared',remote&&lost>=5&&lost/(rx+lost)>=0.1,rx>0&&lost/(rx+lost)<0.1);
  if(!record.summary||now-record.summary>=30000){report('audio_path',values);record.summary=now;}
 }
 function monitor({peers,microphone,active,alert,usingSfu=()=>false,receivingSfu=()=>false}){
  const memory=new WeakMap(),diag=window.classDiagnostics;
  let timer,track,lastMuted,mutedAlert=false;
  async function inspect(p,track){
   // A mesh data channel can stay connected after one or both audio directions
   // move to the SFU. Its now-idle RTP counters are not a failed microphone.
   const id=p.member.id,pc=p.pc;
   const outgoing=()=>usingSfu(id)?null:microphone();
   const incoming=()=>!receivingSfu(id)&&!!p.member.media?.microphone;
   const local=usingSfu(id)?null:track,remote=incoming();
   if(pc.connectionState!=='connected'||(!local&&!remote)){memory.delete(p);return;}
   let rec=memory.get(p);
   if(!rec){rec={};memory.set(p,rec);}
   if(rec.running)return;
   rec.running=true;
   const peer=p.member.id.slice(0,6);
   const report=(code,fields,urgent)=>{
    const data={...fields,peer};
    if(urgent){diag.fault(code,data);alert(code);}
    else diag.note(code,data);
   };
   try{
    const stats=await pc.getStats();
    if(!timer||!active()||memory.get(p)!==rec||peers.get(p.member.id)!==p||
       pc.connectionState!=='connected'||outgoing()!==local||remote!==incoming())return;
    const data=snapshot(pc,stats);
    if(data)observe(rec,data,Date.now(),local,remote,p.audio,report);
   }catch{
    if(!rec.error&&timer&&active()&&pc.connectionState==='connected'){
     rec.error=true;diag.note('stats_error',{peer});
    }
   }finally{rec.running=false;}
  }
  function tick(){
   if(!active())return;
   const local=microphone();
   if(local!==track){track=local;lastMuted=null;mutedAlert=false;}
   if(local?.muted){
    lastMuted??=Date.now();
    if(!mutedAlert&&Date.now()-lastMuted>=8000){mutedAlert=true;diag.fault('mic_muted');alert('mic_muted');}
   }else if(lastMuted!=null){
    if(mutedAlert)diag.note('mic_resumed',{elapsedMs:Date.now()-lastMuted});
    lastMuted=null;mutedAlert=false;
   }
   for(const p of peers.values())void inspect(p,local);
  }
  return {start(){if(!timer)timer=setInterval(tick,4000);},stop(){clearInterval(timer);timer=null;track=null;}};
 }
 // Local, user-initiated check only. The analyser has no output and retains no recording.
 async function test(track,current){
  if(!track?.enabled||track.readyState!=='live')return 'off';
  let ctx;
  try{
   ctx=new AudioContext();
   const node=ctx.createMediaStreamSource(new MediaStream([track])),meter=ctx.createAnalyser();
   meter.fftSize=2048;node.connect(meter);
   await ctx.resume();
   const buf=new Float32Array(meter.fftSize);
   let hits=0;
   for(let i=0;i<50;i++){
    await new Promise(resolve=>setTimeout(resolve,100));
    if(current()!==track||!track.enabled||track.readyState!=='live')return 'cancel';
    if(ctx.state!=='running')return 'mic_test_error';
    meter.getFloatTimeDomainData(buf);
    let power=0;for(const value of buf)power+=value*value;
    if(Math.sqrt(power/buf.length)>0.005)hits++;
   }
   return hits>=2?'mic_test_ok':'mic_test_quiet';
  }catch{return 'mic_test_error';}
  finally{if(ctx)void ctx.close().catch(()=>{});}
 }
 window.audioHealth={monitor,test,snapshot,observe};
})();
