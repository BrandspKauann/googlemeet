(() => {
 // A diagnostic failure must never pause the call. No audio, text, URLs or exception messages.
 let room,token,timer,previous,mic=false,queue=[],pending,writing=false,last=0,device;
 const devices=new Map();
 function identify(track,selected){
  if(!room)return;
  const label=(track?.label||selected?.selectedOptions?.[0]?.textContent||'').slice(0,96);
  const key=(track?.getSettings?.().deviceId||selected?.value||'default')+':'+label;
  if(devices.has(key)){device=devices.get(key);return;}
  const id=crypto.randomUUID().slice(0,8);
  device=id;devices.set(key,id);
  if(!label||!window.roomSecurity?.enabled())return;
  window.roomSecurity.encode({clientId:'mic-'+id,text:label,rawText:'',kind:'device'}).then(({payload})=>{
   if(timer&&payload)note('mic_device',{mic:id,device:{iv:payload.iv,ciphertext:payload.ciphertext}});
  }).catch(()=>{});
 }
 function note(code,fields={}){
  if(!room)return;
  const at=Date.now();
  if(device&&/^(mic_|rtc_|audio|no_audio|send_|receive_|playback_|loss_|stats_)/.test(code))fields={mic:device,...fields};
  const same=!/^(mic_|rtc_|audio|send_|receive_|playback_|loss_|network_|join|leave)/.test(code)&&queue.find(e=>e.code===code&&at-e.at<15000&&!fields.seq&&e.peer===fields.peer&&e.source===fields.source&&e.target===fields.target);
  if(same){same.count=(same.count||1)+1;return;}
  if(queue.length>=240)queue.shift();
  queue.push({at,code,...fields});
 }
 function sample(){
  if(!mic)return;
  const d=window.sonioxDiagnostics?.();
  if(!d?.capture||!d.sessions)return;
  const c=d.capture,prev=previous?.session===d.sessions?previous.capture:{};
  previous={session:d.sessions,capture:c};
  const delta=k=>Math.max(0,(c[k]||0)-(prev[k]||0));
  const inputMs=Math.round(delta('inputSamples')/16),sentMs=Math.round(delta('audioBytes')/32);
  const tokens=delta('originalTokens'),translations=delta('translatedTokens'),responses=delta('receivedMessages');
  if(!inputMs&&!sentMs&&!responses)return;
  note('audio',{inputMs,sentMs,tokens,translations,responses});
  if(sentMs>=5000&&!tokens)note('no_tokens');
 }
 let deferred;
 function soon(){
  if(!timer||deferred||typeof setTimeout!=='function')return;
  deferred=setTimeout(()=>{deferred=null;if(writing)soon();else void flush();},Math.max(500,4050-(Date.now()-last)));
 }
 async function flush(end=false){
  if(!room||!token||(!pending&&!queue.length)||(!end&&(writing||Date.now()-last<4000)))return;
  if(!pending)pending={batch:crypto.randomUUID(),events:queue.splice(0,60)};
  const batch=pending;
  writing=true;last=Date.now();
  try{
   const r=await fetch('/api/rooms/'+room+'/diagnostics',{method:'POST',keepalive:true,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(batch),signal:AbortSignal.timeout(9000)});
   if(pending===batch&&(r.ok||r.status===400))pending=null;
  }catch{}finally{
   writing=false;
   if(end&&!pending&&queue.length)void flush(true);
  }
 }
 function start(id,auth){
  if(timer||!id||!auth)return;
  room=id;token=auth;note('join');void flush();
  timer=setInterval(()=>{sample();void flush();},15000);
 }
 function stop(){
  if(!room||!timer)return;
  clearInterval(timer);timer=null;if(deferred){clearTimeout(deferred);deferred=null;}
  sample();mic=false;note('leave');void flush(true);device=undefined;devices.clear();
 }
 function microphone(on){
  if(!on)sample();
  mic=on;note(on?'mic_on':'mic_off');
  if(!on)device=undefined;
  if(on){const d=window.sonioxDiagnostics?.();previous={session:d?.sessions,capture:d?.capture||{}};}
 }
 function fault(code,fields){
  note(code,fields);
  if(writing||Date.now()-last<4000)soon();else void flush();
 }
 window.addEventListener('pagehide',stop);
 window.addEventListener('pageshow',e=>{if(e.persisted&&room&&!timer)start(room,token);});
 window.addEventListener('offline',()=>note('network_down'));
 window.addEventListener('online',()=>{note('network_up');void flush();});
 window.addEventListener('error',()=>note('client_error'));
 window.addEventListener('unhandledrejection',()=>note('client_error'));
 window.classDiagnostics={start,stop,note,fault,microphone,identify};
})();
