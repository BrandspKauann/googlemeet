// One independent audio stream per presentation, never a microphone or peer mix.
// Buffer only the first seconds while a short-lived credential is in flight.
(() => {
 'use strict';
 const MAX_SAMPLES = 16000 * 7;
 function listen(track, hooks) {
  let channelNo,closed=false,streaming=false,opening=false,ending=false,ws,context,source,processor,sink;
  let pending=[],pendingSamples=0,openingTimer,heartbeat,finishTimer,attempts=0,retryAt=0;
  let frames=[],length=0,lastSpeech=0,lastInput=Date.now(),lastSend=0;
  const active=()=>!closed&&hooks.valid();
  function releaseGraph(){
   if(processor)processor.port.onmessage=null;
   source?.disconnect();processor?.disconnect();sink?.disconnect();
   context?.close().catch(()=>{});context=null;
   frames=[];length=0;
  }
  function disconnect(){
   if(streaming)window.classDiagnostics?.note('asr_video_end',{channelNo});
   opening=streaming=false;
   clearTimeout(openingTimer);
   if(ws){ws.onclose=ws.onerror=ws.onmessage=ws.onopen=null;ws.close();ws=null;}
  }
  function stop(){
   if(closed)return;
   closed=true;clearInterval(heartbeat);clearTimeout(finishTimer);
   releaseGraph();disconnect();pending=[];pendingSamples=0;
  }
  function fail(retry=true){
   if(closed)return;
   disconnect();
   if(ending||!active()){stop();return;}
   if(retry&&attempts<2){
    retryAt=Date.now()+2000*(++attempts);
    hooks.status('retry');
   }else{stop();hooks.status('failed');}
  }
  function flush(){
   if(!streaming||ws.readyState!==1)return;
   if(ws.bufferedAmount>512000)return fail();
   while(pending.length){
    const audio=pending.shift();pendingSamples-=audio.length;
    ws.send(audio.buffer);
   }
   lastSend=Date.now();
  }
  async function open(){
   if(!active()||opening||streaming||Date.now()<retryAt)return;
   opening=true;hooks.status('loading');
   try{
    const credential=await hooks.session();
    if(!active()){stop();return;}
    const config=credential.config;
    const collect=window.sonioxASR.accumulator(
     (text,meta)=>{if(active())hooks.caption(text,meta.translation||'',true);},
     part=>{if(active()&&part.text)hooks.caption(part.text,part.translation||'',false);},
     !!config.translation,undefined,config.translation
    );
    const current=ws=new WebSocket(credential.url,['soniox-api-key',credential.apiKey]);
    openingTimer=setTimeout(()=>fail(),9000);
    ws.onopen=()=>{
     if(current!==ws||!active()){current.close();return;}
     clearTimeout(openingTimer);
     try{
      ws.send(JSON.stringify(config));opening=false;streaming=true;channelNo=Math.floor(Math.random()*0x100000000);window.classDiagnostics?.note('asr_video_ready',{channelNo});
      hooks.status('live');flush();
      if(ending&&ws)ws.send('');
     }catch{fail();}
    };
    ws.onmessage=event=>{
     if(current!==ws||!active())return;
     try{
      const data=JSON.parse(event.data);
      if(data.error_code)return fail(['request_timeout','internal_error','service_unavailable','max_duration_reached'].includes(data.error_type));
      if(data.tokens?.length)attempts=0;
      collect.push(data);
      if(data.finished){if(ending)stop();else fail();}
     }catch{fail(false);}
    };
    ws.onclose=ws.onerror=()=>{if(current===ws)fail();};
   }catch(err){fail(!err.status||err.status>=500||err.status===409);}
  }
  function push(){
   if(!length||!context)return;
   const samples=new Float32Array(length);
   let n=0;for(const frame of frames){samples.set(frame,n);n+=frame.length;}
   frames=[];length=0;
   const mono=window.asrUtils.resample(samples,context.sampleRate);
   const pcm=new Int16Array(mono.length);
   let peak=0;
   for(let i=0;i<mono.length;i++){
    pcm[i]=Math.round(Math.min(1,Math.max(-1,mono[i]))*32767);
    peak=Math.max(peak,Math.abs(pcm[i]));
   }
   // Avoid paying for a silent screen. Keep a short pre-roll for soft onsets.
   const now=Date.now();
   if(peak>65)lastSpeech=now;
   pending.push(pcm);pendingSamples+=pcm.length;
   const limit=opening||streaming||now-lastSpeech<1200?MAX_SAMPLES:6400;
   while(pendingSamples>limit&&pending.length)pendingSamples-=pending.shift().length;
   if(streaming)flush();
   else if(!ending&&now-lastSpeech<1200)void open();
  }
  async function capture(){
   try{
    context=new AudioContext();
    const ctx=context;
    await Promise.all([ctx.resume(),ctx.audioWorklet.addModule('/capture-processor.js')]);
    if(!active()||ending||ctx!==context)return;
    source=ctx.createMediaStreamSource(new MediaStream([track]));
    processor=new AudioWorkletNode(ctx,'classroom-capture',{channelCount:1,channelCountMode:'explicit'});
    sink=ctx.createGain();sink.gain.value=0;
    processor.port.onmessage=e=>{
     if(!active()||ending)return;
     lastInput=Date.now();frames.push(e.data);length+=e.data.length;
     if(length>=ctx.sampleRate*.08)try{push();}catch{fail();}
    };
    source.connect(processor);processor.connect(sink);sink.connect(ctx.destination);
   }catch{if(active()&&!ending)fail(false);}
  }
  heartbeat=setInterval(()=>{
   if(!active())return stop();
   if(ending)return;
   const now=Date.now();
   if(context?.state==='suspended')context.resume().catch(()=>{});
   if(now-lastInput>9000)return fail(false);
   if(streaming&&now-lastSpeech>15000){disconnect();hooks.status('idle');}
   if(streaming&&now-lastSend>4000&&ws.readyState===1){
    try{ws.send(JSON.stringify({type:'keepalive'}));}catch{fail();}
   }
  },2000);
  void capture();
  return {stop,finish(){
   if(ending||closed)return;
   try{
    push();ending=true;releaseGraph();
    if(!opening&&!streaming)return stop();
    if(streaming)ws.send('');
    finishTimer=setTimeout(stop,3500);
   }catch{stop();}
  }};
 }
 window.videoVoice={listen};
})();
