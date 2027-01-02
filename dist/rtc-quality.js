// Adaptive WebRTC budgets. Operate on active senders only. Never restart a
// microphone, remove an effect, switch devices or inspect participant content.
(() => {
 'use strict';
 const period=3000;
 const finite=n=>Number.isFinite(n)&&n>=0;
 function high(fields,key,value){
  if(finite(value))fields[key]=Math.max(fields[key]||0,Math.round(value));
 }
 function delta(row,prior,key){
  if(finite(row[key])&&finite(prior?.[key])&&row[key]>=prior[key])return row[key]-prior[key];
 }
 // Retain only cumulative counters between samples. Candidate addresses, SDP,
 // hardware labels and reports are never passed to the diagnostic queue.
 function measure(report,rec,trans,now){
  const elapsed=now-rec.at;
  const recent=elapsed>=500&&elapsed<=period*4;
  const last=recent?rec.counters:null;
  rec.counters=new Map();rec.at=now;
  const f={},totals={};
  if(recent)f.intervalMs=elapsed;
  let route,receipt;
  for(const row of report.values()){
   if(row.type==='transport'&&row.selectedCandidatePairId){
    const pair=report.get(row.selectedCandidatePairId);
    if(!pair)continue;
    route=row.selectedCandidatePairId;
    receipt=finite(row.bytesReceived)?row.bytesReceived:pair.bytesReceived;
    const a=report.get(pair.localCandidateId),b=report.get(pair.remoteCandidateId);
    if(a&&b)f.relay=Number(a.candidateType==='relay'||b.candidateType==='relay');
    if(finite(pair.currentRoundTripTime))high(f,'rttMs',pair.currentRoundTripTime*1000);
    if(finite(pair.availableOutgoingBitrate))high(f,'availableKbps',pair.availableOutgoingBitrate/1000);
    continue;
   }
   if(!['inbound-rtp','outbound-rtp','remote-inbound-rtp'].includes(row.type))continue;
   const kind=row.kind||row.mediaType;
   if(kind!=='audio'&&kind!=='video')continue;
   const video=kind==='video',out=row.type==='outbound-rtp',remote=row.type==='remote-inbound-rtp';
   if((out||remote)?rec.skipSend:rec.skipReceive)continue;
   const before=last?.get(row.id);
   const diff=key=>delta(row,before,key);
   const counters={};
   for(const key of ['timestamp','packetsLost','packetsReceived','bytesReceived','bytesSent','framesEncoded','framesDecoded','freezeCount','framesDropped','totalEncodeTime']){
    if(finite(row[key]))counters[key]=row[key];
   }
   rec.counters.set(row.id,counters);
   if(remote&&before?.timestamp!=null&&row.timestamp===before.timestamp)continue;
   if(!out){
    if(finite(row.jitter))high(f,kind+'JitterMs',row.jitter*1000);
    if(remote&&finite(row.roundTripTime))high(f,'rttMs',row.roundTripTime*1000);
    const received=diff('packetsReceived'),lost=diff('packetsLost');
    const key=kind+(remote?'Send':'')+'LossPermille';
    if(finite(lost)&&finite(received)&&received+lost>=10)high(f,key,1000*lost/(lost+received));
    else if(remote&&finite(row.fractionLost)&&row.fractionLost<=1)high(f,key,row.fractionLost*1000);
    if(remote)continue;
   }
   const bytes=diff(out?'bytesSent':'bytesReceived');
   if(finite(bytes)){
    const k=out?'outKbps':'inKbps';
    totals[k]=(totals[k]||0)+bytes*8/elapsed;
   }
   if(!video)continue;
   const screen=row.mid!=null&&row.mid===trans[2]?.mid;
   const camera=row.mid!=null&&row.mid===trans[1]?.mid;
   if(!screen&&!camera)continue;
   const track=screen?'screen':'camera';
   const frames=diff(out?'framesEncoded':'framesDecoded');
   high(f,out?track+'Fps':screen?'receivedScreenFps':'receivedFps',
     finite(row.framesPerSecond)?row.framesPerSecond:finite(frames)?frames*1000/elapsed:undefined);
   if(out){
    if(finite(bytes))high(f,track+'Kbps',bytes*8/elapsed);
    high(f,track+'Height',row.frameHeight);
    const encode=diff('totalEncodeTime');
    if(row.qualityLimitationReason==='cpu'||frames>5&&encode*1000>elapsed*.85)f.cpuLimited=1;
    if(row.qualityLimitationReason==='bandwidth')f.bandwidthLimited=1;
   }else if(camera){
    // A slide can be static for minutes. Only camera freezes are a warning.
    high(f,'freezes',diff('freezeCount'));
    high(f,'droppedFrames',diff('framesDropped'));
   }
  }
  for(const [key,value] of Object.entries(totals))high(f,key,value);
  for(const kind of ['audio','video']){
   high(f,'lossPermille',f[kind+'LossPermille']);
   high(f,'sendLossPermille',f[kind+'SendLossPermille']);
   high(f,'jitterMs',f[kind+'JitterMs']);
  }
  rec.changed=!!(route&&rec.route&&route!==rec.route);
  if(rec.changed||f.relay!==rec.relay)flushUsage(rec);
  if(!rec.sfuPath&&recent&&f.relay===1&&rec.relay===1&&route&&route===rec.route&&
     Number.isSafeInteger(receipt)&&finite(rec.receipt)&&receipt>=rec.receipt){
   rec.rxBytes+=receipt-rec.receipt;
   rec.rxMs+=elapsed;
   if(rec.rxMs>=30000)flushUsage(rec);
  }
  rec.receipt=receipt;rec.relay=f.relay;
  if(route)rec.route=route;
  return f;
 }
 function flushUsage(rec){
  // The final transport is the BUNDLE transport for a classroom peer.
  // Count only inbound deltas once, never combine these with RTP counters.
  if(rec?.rxBytes>0){
   window.classDiagnostics?.note('rtc_usage',{peer:rec.peer,relay:1,rxBytes:rec.rxBytes,intervalMs:rec.rxMs});
   rec.rxBytes=0;rec.rxMs=0;
  }
 }
 function grade(f,video){
  const low=video&&finite(f.availableKbps);
  const loss=Math.max(f.sendLossPermille||0,f.lossPermille||0);
  if(loss>=100||f.audioJitterMs>=110||f.rttMs>=900||(low&&f.availableKbps<420))return 2;
  // Chrome can report "bandwidth" just because the application capped a
  // sender. Require independent evidence before reducing that cap again.
  if(loss>=35||f.audioJitterMs>=55||f.rttMs>=520||
     (low&&f.availableKbps<1000)||f.freezes>=2)return 1;
  return 0;
 }
 // Hysteresis: two bad intervals to step down, eight healthy samples for each
 // step up. A single transitory RTT peak does not resize the outgoing picture.
 function updateLevel(rec,grade){
  const current=rec.level||0;
  rec.bad=grade>current?(rec.bad||0)+1:0;
  rec.good=grade<current?(rec.good||0)+1:0;
  if(rec.bad>=2||rec.good>=8){
   rec.level=grade>current?grade:current-1;
   rec.bad=rec.good=0;
  }
  return rec.level||0;
 }
 // Per-destination caps, never a promise of delivered throughput. RTC still
 // does congestion control. No cap is added on a healthy 1:1 call.
 function budget(n,level,sharing,camera){
  const group=n>=2;
  const cam=group?Math.max(200,Math.round((sharing?950:2250)/n)):Infinity;
  const screen=group?Math.max(430,Math.round(3900/n)):Infinity;
  const height=group?(sharing?360:n===2?720:n===3?540:360):Infinity;
  return [
   {priority:'high'},
   {priority:'low',rate:Math.min(cam,[Infinity,sharing?200:480,sharing?80:150][level]),
    height:Math.min(height,[Infinity,360,180][level])},
   {priority:'medium',rate:Math.min(screen,[Infinity,camera?570:850,camera?160:240][level]),
    height:Math.min(group&&n>=3?900:Infinity,[Infinity,720,360][level])},
   {priority:'high'}
  ];
 }
 async function tune(sender,settings,memory){
  const track=sender?.track;
  if(!track||track.readyState==='ended'||!sender.getParameters||!sender.setParameters)return;
  try{
   const params=sender.getParameters();
   if(params.encodings?.length!==1)return;
   const encoding=params.encodings[0];
   if(!memory.has(sender))memory.set(sender,{...encoding});
   const base=memory.get(sender);
   let changed=false;
   if(track.kind==='video'){
    const h=track.getSettings?.()?.height;
    const bits=finite(settings.rate)?Math.min(base.maxBitrate??Infinity,settings.rate*1000):base.maxBitrate;
    const scale=finite(settings.height)&&h>settings.height?
      Math.max(base.scaleResolutionDownBy||1,Math.round(h/settings.height*100)/100):base.scaleResolutionDownBy;
    for(const [key,value] of [['maxBitrate',bits],['scaleResolutionDownBy',scale]]){
     if(value!==encoding[key]){if(value===undefined)delete encoding[key];else encoding[key]=value;changed=true;}
    }
   }
   for(const key of ['priority','networkPriority']){
    if(key in encoding&&encoding[key]!==settings.priority){
     encoding[key]=settings.priority;changed=true;
    }
   }
   if(changed&&sender.track===track)await sender.setParameters(params);
  }catch{ /* Browser may reject optional hints or be negotiating. */ }
 }
 // Both effect pipelines consume the original camera frames. Under sustained
 // CPU pressure reduce the work before either pass, without ever revealing a
 // private background or toggling an effect. Restore the saved constraints.
 function adjustCapture(session,pressure){
  const track=session.options.rawCamera?.()?.getVideoTracks?.()[0];
  if(track!==session.capture?.track){
   session.capture=null;
   if(!track?.getConstraints||!track.getSettings||!track.applyConstraints)return;
   const constraints=track.getConstraints(),{width,height}=track.getSettings();
   if(!width||!height||height<480||['width','height'].some(k=>{
    const bound=constraints[k];
    return bound!=null&&(typeof bound!=='object'||'exact' in bound||'min' in bound||'max' in bound);
   }))return;
   session.capture={track,constraints,width,height,level:0,applied:0};
  }
  const state=session.capture;
  if(!state||state.busy||track.readyState==='ended')return;
  const previous=state.level;
  updateLevel(state,pressure);
  if(state.level===state.applied||state.failed===state.level)return;
  const wanted=state.level;
  const h=Math.min(state.height,wanted===2?360:540);
  const c=wanted?{...state.constraints,width:{ideal:Math.round(state.width*h/state.height)},height:{ideal:h}}:state.constraints;
  state.busy=true;
  void Promise.resolve().then(async()=>{
   if(session.closed||session.capture!==state)return;
   await track.applyConstraints(c);
   state.applied=wanted;state.failed=undefined;
   if(session.closed&&wanted&&track.readyState==='live')await track.applyConstraints(state.constraints);
  }).catch(()=>{state.failed=wanted;state.level=previous;}).finally(()=>{state.busy=false;});
 }
 function warn(session,pt,zh){
  const now=Date.now();
  if(now-session.lastWarning<45000)return;
  session.lastWarning=now;
  session.options.notify?.(document.documentElement.lang.startsWith('zh')?zh:pt);
 }
 function sample(session,peer,n,viaSfu=false){
  const stats=session.stats;
  const pc=peer.pc;
  if(peer.sfu||!pc?.getStats||pc.connectionState!=='connected'){
   if(pc){flushUsage(stats.get(pc));stats.delete(pc);}
   return;
  }
  let rec=stats.get(pc);
  if(!rec||rec.session!==session){
   rec={session,level:0,cpu:{level:0},lastSummary:-Infinity,lastIce:-Infinity,
    peer:peer.member?.id?.slice(0,6),sfuPath:viaSfu,rxMs:0,rxBytes:0};
   stats.set(pc,rec);
  }
  if(rec.busy)return;
  rec.busy=true;
  const valid=()=>!session.closed&&stats.get(pc)===rec&&pc.connectionState==='connected'&&
    (peer.mids?session.options.sfuInbound?.(peer.member.id)?.pc===pc:viaSfu?session.options.sfuConnection?.()===pc:session.options.peers.get(peer.member.id)===peer);
  void Promise.resolve().then(async()=>{
   if(!valid())return;
   const report=await pc.getStats();
   if(!valid()||!report?.values)return;
   const now=Date.now(),all=pc.getTransceivers(),trans=peer.mids?peer.mids.map(mid=>mid===null?null:all.find(t=>t.mid===mid)):all;
   rec.skipSend=!!peer.mids||!viaSfu&&!!session.options.usingSfu?.(peer.member.id);
   rec.skipReceive=!viaSfu&&!!session.options.receivingSfu?.(peer.member.id);
   const camera=!rec.skipSend&&!!trans[1]?.sender?.track,share=!rec.skipSend&&!!trans[2]?.sender?.track;
   let f=measure(report,rec,trans,now);
   if(rec.skipSend&&rec.skipReceive)return; // P2P only carries data.
   const cpu=f.cpuLimited?1:0;
   if(!f.intervalMs)rec.bad=rec.good=rec.extreme=0;
   const before=rec.level,priorCPU=rec.cpu.level;
   const net=grade(f,camera||share);
   const level=updateLevel(rec,net);
   const cpuLevel=updateLevel(rec.cpu,cpu);
   f={...f,...(rec.peer?{peer:rec.peer}:{}),sfuPath:Number(viaSfu),roomSize:session.options.peers.size+1,qualityLevel:level,
     effectLevel:session.capture?.applied||0};
   const note=(code,urgent=false)=>window.classDiagnostics?.[urgent?'fault':'note']?.(code,f);
   if(now-rec.lastSummary>=30000){note('rtc_quality');rec.lastSummary=now;}
   if(rec.changed)note('rtc_route_change');
   if(f.freezes>0&&now-(rec.freezeAt??-Infinity)>=30000){rec.freezeAt=now;note('rtc_video_stall',true);}
   if(!priorCPU&&cpuLevel){
    note('rtc_cpu',true);
    warn(session,'O processamento do vídeo está lento. Se necessário, desative os efeitos da câmera.',
      '视频处理较慢。如有需要，请关闭摄像头特效。');
   }else if(priorCPU&&!cpuLevel)note('rtc_cpu_recovered');
   if(!before&&level){
    note('rtc_degraded',true);
    warn(session,'Conexão instável. O áudio tem prioridade. Se necessário, desligue a câmera.',
      '连接不稳定，已优先保障音频。如有需要，请关闭摄像头。');
   }else if(before&&!level)note('rtc_recovered');
   if(level!==before||rec.groupSize!==n||rec.sharing!==share||cpuLevel!==priorCPU){
    rec.sharing=share;rec.groupSize=n;
    if(camera||share)note('rtc_adapt');
   }
   const limits=budget(n,Math.max(level,cpuLevel),share,camera);
   if(!rec.skipSend&&pc.signalingState==='stable')await Promise.all(trans.slice(0,4).map((t,i)=>tune(t.sender,limits[i],session.senders)));
   if(!valid())return;
   // Let the ordinary disconnect recovery own failed links. On a *connected*
   // path re-gather ICE only for repeated severe audio loss. The initiator
   // may select a new direct or TURN route; never force a relay-only outage.
   const audioLoss=Math.max(f.audioLossPermille||0,f.audioSendLossPermille||0);
   rec.extreme=audioLoss>=250&&level===2?(rec.extreme||0)+1:0;
   if(viaSfu&&rec.extreme>=6&&now-rec.lastIce>=120000){
    rec.lastIce=now;rec.extreme=0;
    note('rtc_ice_retry');
    session.options.sfuFallback?.(peer.member?.id);
   }
   if(!viaSfu&&rec.extreme>=6&&now-rec.lastIce>=120000&&now-session.lastIce>=30000&&
      (peer.initiator??pc.localDescription?.type==='offer')&&pc.signalingState==='stable'&&peer.recovery?.request){
    rec.lastIce=session.lastIce=now;rec.extreme=0;
    note('rtc_ice_retry');
    await peer.recovery.request();
   }
  }).catch(()=>{}).finally(()=>{rec.busy=false;});
 }
 function tick(session){
  if(session.closed)return;
  try{
   const peers=session.options.peers,now=Date.now();
   const sfu=session.options.sfuConnection?.();
   const live=new Set([...peers.values()].map(p=>p.pc));
   if(sfu)live.add(sfu);
   const inputs=[];
   for(const peer of peers.values()){
    const input=session.options.sfuInbound?.(peer.member.id);
    if(input){inputs.push({...input,member:peer.member});live.add(input.pc);}
   }
   for(const [pc,rec] of session.stats){
    if(!live.has(pc)){flushUsage(rec);session.stats.delete(pc);}
   }
   let pressure=0,outputs=0;
   for(const p of peers.values())if(!session.options.usingSfu?.(p.member.id))outputs++;
   if(sfu?.connectionState==='connected')outputs++;
   for(const pc of live){
    const rec=session.stats.get(pc);
    if(rec?.session===session&&now-rec.at<period*3&&rec.cpu.level)pressure=peers.size>=3?2:1;
   }
   for(const p of peers.values())sample(session,p,Math.max(outputs,1));
   for(const input of inputs)sample(session,input,1,true);
   if(sfu)sample(session,{pc:sfu},Math.max(outputs,1),true);
   adjustCapture(session,pressure);
  }catch{ /* Never interrupt the room on unsupported devices. */ }
 }
 let current;
 function start(options){
  if(!options?.peers)return;
  if(current?.options.peers===options.peers){current.options=options;return;}
  stop();
  const session=current={options,senders:new WeakMap(),stats:new Map(),lastWarning:-Infinity,lastIce:-Infinity};
  session.timer=setInterval(()=>tick(session),period);
  tick(session);
 }
 function stop(){
  if(!current)return;
  const session=current;
  current=null;session.closed=true;
  clearInterval(session.timer);
  for(const rec of session.stats.values())flushUsage(rec);
  session.stats.clear();
  const c=session.capture;
  if(c?.applied&&!c.busy&&c.track.readyState==='live'){
   void Promise.resolve().then(()=>c.track.applyConstraints(c.constraints)).catch(()=>{});
  }
 }
 window.rtcQuality={start,stop};
})();
