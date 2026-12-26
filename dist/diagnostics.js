(() => {
 // A diagnostic failure must never pause the call. No audio, text, URLs or exception messages.
 let room,token,timer,previous,mic=false,queue=[],pending,writing=false,last=0;
 function note(code,fields={}){
  if(!room)return;
  const at=Date.now();
  const same=queue.find(e=>e.code===code&&at-e.at<15000&&!fields.seq&&code!=='audio'&&e.source===fields.source&&e.target===fields.target);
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
  clearInterval(timer);timer=null;sample();mic=false;note('leave');void flush(true);
 }
 function microphone(on){
  if(!on)sample();
  mic=on;note(on?'mic_on':'mic_off');
  if(on){const d=window.sonioxDiagnostics?.();previous={session:d?.sessions,capture:d?.capture||{}};}
 }
 function fault(code){note(code);void flush();}
 window.addEventListener('pagehide',stop);
 window.addEventListener('pageshow',e=>{if(e.persisted&&room&&!timer)start(room,token);});
 window.addEventListener('offline',()=>note('network_down'));
 window.addEventListener('online',()=>{note('network_up');void flush();});
 window.addEventListener('error',()=>note('client_error'));
 window.addEventListener('unhandledrejection',()=>note('client_error'));
 window.classDiagnostics={start,stop,note,fault,microphone};
})();
