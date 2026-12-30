(() => {
 // Keep only short energy measurements from the ASR copy. Never mute the call.
 function mandarinActivity(){
  const levels=new Float32Array(3000); // 60 seconds, 20 ms per measurement
  let block=0,sum=0,size=0;
  function observe(samples){
   for(const sample of samples){
    sum+=sample*sample;
    if(++size===320){levels[block++%levels.length]=Math.sqrt(sum/size);sum=size=0;}
   }
  }
  function signal(start,end){
   const timed=Number.isFinite(start)&&Number.isFinite(end)&&end>start;
   const first=timed?Math.floor(start/20):Math.max(0,block-60);
   const last=timed?Math.ceil(end/20):block;
   if(first<block-levels.length||first>=block||last>block+2)return 'unknown';
   let peak=0,active=0;
   for(let i=Math.max(0,first);i<Math.min(last,block);i++){
    const level=levels[i%levels.length];peak=Math.max(peak,level);
    if(level>=.003)active++;
   }
   if(timed&&peak<.0001&&last-first>=3)return 'silent';
   return active>=2?'voice':'quiet';
  }
  return {observe,signal};
 }

 // Detect short clause loops independently in each stream. A translation
 // can repeat even while the source is advancing normally.
 function compactClauses(value,source){
  const clauses=value.match(/[^。！？!?，,、；;….\n]+[。！？!?，,、；;….\n]*|[。！？!?，,、；;….\n]+/gu)||[];
  const keys=clauses.map(c=>c.replace(/[。！？!?，,、；;….\s]+$/gu,'').trim().toLowerCase());
  const counts=new Map(),seen=new Set();
  for(const k of keys)if(/^[\p{L} ]{1,18}$/u.test(k))counts.set(k,(counts.get(k)||0)+1);
  let result='';
  for(let i=0;i<keys.length;){
   let j=i+1;
   const k=keys[i];
   while(j<keys.length&&keys[j]===k)j++;
   const total=counts.get(k)||0;
   const shortReply=/^(sim|certo|isso|hum|yes|对|對|是|好|嗯|唔|呃)$/u.test(k);
   if(total&&((shortReply&&j-i>=3)||total>=5)){
    const unsupported=source!==undefined&&/^(sim|certo|isso|hum|yes)$/u.test(k)&&!/[对對是嗯好行可没沒]/u.test(source);
    if(!unsupported&&(total<5||!seen.has(k)))result+=clauses[i];
    seen.add(k);
   }else result+=clauses.slice(i,j).join('');
   i=j;
  }
  return result.trim();
 }

 // Only standalone hesitation clauses qualify. Keep words, quotes and examples intact.
 function cleanMandarin(text,translation,signal,final){
  if(signal==='silent')return null;
  const confirmations=/^(?:对的?|對的?|是的?|好[的啊]?|嗯+|唔+|呃+|没错|沒錯|行)$/u;
  const words=text.split(/[\s。！？!?，,、；;….]+/u).filter(Boolean);
  if(words.length&&words.every(w=>confirmations.test(w))){
   if(signal==='quiet'||!final||words.length>=3)return null;
  }
  if(/^(?:对|對|是|好){3,}[。！!]*$/u.test(text))return null;
  const beforeCompact=text;
  text=compactClauses(text);
  translation=compactClauses(translation,text);
  const parts=text.split(/(?<=[。！？!?，,、；;….\n])/u);
  const filler=part=>/^\s*[嗯唔呃][嗯唔呃\s。！？!?，,、；;….]*$/u.test(part);
  const hesitations=beforeCompact.split(/(?<=[。！？!?，,、；;….\n])/u).filter(filler).join('').match(/[嗯唔呃]/gu)?.length||0;
  if(!hesitations)return {text,translation};
  const rest=parts.filter(p=>!filler(p)).join('').trim();
  const alone=!/[\p{L}\p{N}]/u.test(rest);
  // Hold a single acknowledgement for confirmation. Never stream a loop of filler.
  if(alone){
   if(!final||hesitations>1||signal!=='voice')return null;
   return {text,translation};
  }
  if(hesitations===1&&signal!=='quiet')return {text,translation};
  const cleaned=translation.replace(/(^|[.!?…。！？,，;；]\s*|\s+)(?:(?:h+u?m+|um{2,}|u+h+|[嗯唔呃]+)(?:[.!?…。！？,，;；]+\s*|\s+|$))+/giu,'$1').trim();
  return {text:rest,translation:cleaned};
 }

 // Final tokens append once; provisional tokens are replaced on each response.
 function accumulator(emit,preview,expectTranslation=true,activity,translationConfig){
  const pair=translationConfig?.type==='two_way'?[translationConfig.language_a,translationConfig.language_b]:null;
  let spoken;
  const opposite=language=>pair.find(item=>item!==language);
  function info(language){
   return pair&&language?{language,target:opposite(language)}:{};
  }
  let original='',translated='',turn=1,originalEnded=false,translationEnded=false;
  let start,end,visible=false;
  let missingSince=null,requestedAt=null,lastSource='',changedAt;
  // Ask for a boundary once if the source advances without any Chinese.
  function needsFinalize(now){
   if(missingSince===null||requestedAt!==null)return false;
   if(now-changedAt<1600&&now-missingSince<5000)return false;
   requestedAt=now;
   return true;
  }
  function filter(text,translation,final,from,to,language){
   if(pair&&language!=='zh')return {text,translation};
   return activity?cleanMandarin(text,translation,activity.signal(from,to),final):{text,translation};
  }
  function flush(force=false){
   if(!original.trim()||(!force&&(!originalEnded||(expectTranslation&&!translationEnded))))return;
   const result=filter(original.trim(),translated.trim(),true,start,end,spoken);
   if(!result)window.classDiagnostics?.note('asr_dropped');if(result)emit(result.text,{turn,translation:result.translation,...info(spoken)});
   missingSince=requestedAt=null;lastSource='';visible=false;spoken=undefined;turn++;original=translated='';originalEnded=translationEnded=false;start=end=undefined;
  }
  function push(data){
   let interimOriginal='',interimTranslation='',draftStart,draftEnd,draftLanguage;
   for(const t of data.tokens||[]){
    const isTranslation=t.translation_status==='translation';
    if(t.text==='<end>'||t.text==='<fin>'){if(t.is_final){if(isTranslation)translationEnded=true;else originalEnded=true;}continue;}
    if(typeof t.text!=='string'||/^<[^>]+>$/.test(t.text))continue;
    // Avoid attaching the next sentence's translation to an untranslated endpoint.
    if(translationConfig?.target_language==='zh'&&originalEnded&&original&&!translated&&!isTranslation&&t.is_final&&t.text.trim())flush(true);
    // A bilingual room can switch languages during a turn. Route by the
    // language of each token, keeping the first spoken language as source.
    let secondary=isTranslation;
    if(pair){
     const detected=isTranslation?t.source_language:t.language;
     const language=pair.includes(detected)?detected:
      isTranslation&&pair.includes(t.language)?opposite(t.language):spoken||draftLanguage||pair[0];
     if(t.is_final)spoken??=language;
     draftLanguage??=language;
     const tokenLanguage=pair.includes(t.language)?t.language:isTranslation?opposite(language):language;
     secondary=tokenLanguage!==(spoken||draftLanguage);
    }
    if(t.is_final){
     if(secondary)translated+=t.text;else original+=t.text;
     if(!isTranslation){start??=t.start_ms;end=t.end_ms??end;}
    }else{
     if(secondary)interimTranslation+=t.text;else interimOriginal+=t.text;
     if(!isTranslation){draftStart??=t.start_ms;draftEnd=t.end_ms??draftEnd;}
    }
   }
   const text=(original+interimOriginal).trim(),translation=(translated+interimTranslation).trim();
   if(translationConfig?.target_language==='zh'&&text&&!translation&&!data.finished){
    const now=Date.now();
    missingSince??=now;
    if(lastSource!==text){lastSource=text;changedAt=now}
   }else if(text||translation){missingSince=requestedAt=null;lastSource='';}
   const draft=text&&filter(text,translation,false,start??draftStart,draftEnd??end,spoken||draftLanguage);
   if(draft){preview({...draft,turn,...info(spoken||draftLanguage)});visible=true;}
   else if(visible&&activity){preview({text:'',translation:'',turn});visible=false;}
   // End markers may be untagged and follow translation in the same response.
   if(originalEnded&&translated&&!interimTranslation)translationEnded=true;
   flush(!!data.finished);if((original.length+translated.length)>12000)throw Error('Trecho de fala muito longo. Desligue o microfone para salvar.');
  }
  return {push,needsFinalize,flush:()=>flush(true)};
 }
 let active,generation=0,run=0,desired,retryTimer,lastFailure=null,preparedContext,captureInfo={};
 // Only these public messages may reach the status panel or a transcript gap.
 const copy={
  ready:'Microfone ligado. Legendas e tradução ativadas.',
  retry:'Reconectando as legendas… O áudio da chamada continua.',
  wait:'As legendas estão indisponíveis. Vamos tentar novamente em instantes.',
  unavailable:'Legendas indisponíveis. Tente reconectar em instantes.',
  paused:'Legendas pausadas. Toque em Reconectar legendas.',
  ended:'As legendas foram encerradas. Toque em Reconectar legendas.',
  incomplete:'Não foi possível confirmar a última fala.',
  gap:'Parte da conversa ficou sem legendas.',
  busy:'Legendas já ativadas.',
  cancelled:'Ativação das legendas cancelada.'
 };
 class CaptionIssue extends Error {
  constructor(code,retryable=false,status){
   super(copy[code]||copy.unavailable);
   this.code=code;this.retryable=retryable;
   if(Number.isInteger(status)&&status>=400&&status<=599)this.status=status;
  }
 }
 function issue(error){
  if(error instanceof CaptionIssue)return error;
  const status=error?.status;
  if(status===402)return new CaptionIssue('balance',false,status);
  if(status===408||status===504||error?.name==='TimeoutError')return new CaptionIssue('timeout',true,status);
  if(error?.name==='NotAllowedError'||error?.name==='NotSupportedError')return new CaptionIssue('paused');
  if(error?.name==='AbortError')return new CaptionIssue('cancelled');
  if(status===429||status>=500)return new CaptionIssue('service',true,status);
  if(status>=400)return new CaptionIssue('access',false,status);
  return new CaptionIssue(error?.name==='TypeError'||error?.name==='NetworkError'?'network':'other',true);
 }
 function providerIssue(data){
  const code=data.error_type;
  if(Number(data.error_code)===402||['organization_balance_exhausted','project_monthly_budget_exhausted','organization_monthly_budget_exhausted'].includes(code))
   return new CaptionIssue('balance');
  if(code==='request_timeout')return new CaptionIssue('timeout',true);
  const retryable=['service_unavailable','internal_error','max_duration_reached','temp_api_key_session_expired'].includes(code)||Number(data.error_code)===429;
  return new CaptionIssue('service',retryable);
 }
 function report(problem,metrics={}){
  if(problem.code==='cancelled'||problem.code==='busy')return;
  const category={balance:'asr_balance',timeout:'asr_timeout',network:'asr_network'}[problem.code]||'asr_error';
  window.classDiagnostics?.fault(category);
  lastFailure={at:Date.now(),code:problem.code,...metrics};
 }
 async function startOnce(stream,c){
  if(active)throw new CaptionIssue('busy');
  const sessionRun=++run,ticket=++generation,credential=await c.session();
  if(ticket!==generation)throw new CaptionIssue('cancelled');
  let gate=null,ws;
  if(window.WebAssembly){
   try{gate=await (await import('./voice-gate.mjs?v=1')).createGate();}catch{gate=null;}
   if(ticket!==generation){gate?.close();throw new CaptionIssue('cancelled');}
  }
  try{ws=new WebSocket(credential.url,['soniox-api-key',credential.apiKey]);}
  catch(error){gate?.close();throw issue(error);}
  let context,source,capture,mute,stopping=false,closed=false,stopPromise,resolveFinished,rejectFinished;
  let tail=[],tailSize=0,heartbeat,lastAudio=Date.now(),resume,openTimer,rejectOpen,started=false,startProblem;
  const finish=new Promise((resolve,reject)=>{resolveFinished=resolve;rejectFinished=reject});
  finish.catch(()=>{});
  let writes=Promise.resolve();
  captureInfo={vad:gate?"webrtc":"unavailable",inputSamples:0,audioFrames:0,audioBytes:0,receivedMessages:0,originalTokens:0,translatedTokens:0,contextState:'preparing'};
  const activity=credential.config.translation?.type==='two_way'||(c.language||credential.config.language_hints?.[0])==='zh'?mandarinActivity():null;
  const collect=accumulator((text,meta)=>{writes=writes.catch(()=>{}).then(()=>c.text(text,{...meta,turn:sessionRun+'.'+meta.turn,target:meta.target||credential.target}));writes.catch(()=>{});},data=>c.preview({...data,turn:sessionRun+'.'+data.turn,target:data.target||credential.target}),!!credential.config.translation,activity,credential.config.translation);
  function release(){
   if(closed)return;closed=true;gate?.close();clearTimeout(openTimer);clearInterval(heartbeat);
   if(resume){window.removeEventListener?.('online',resume);document.removeEventListener?.('visibilitychange',resume);}
   if(context)context.onstatechange=null;
   if(capture)capture.port.onmessage=null;
   source?.disconnect();capture?.disconnect();mute?.disconnect();context?.close().catch(()=>{});
   ws.close();tail=[];tailSize=0;
  }
  function failed(error){
   if(closed)return;
   const problem=issue(error);
   // The startup catch handles early errors exactly once, including an
   // onerror followed by onclose before the first sample reached the socket.
   if(!started&&!stopping){startProblem=problem;rejectOpen(problem);release();return;}
   report(problem,{lastAudioAgeMs:Date.now()-lastAudio,bufferedBytes:ws.bufferedAmount||0});
   if(!stopping){
    if(!problem.retryable)c.status(problem.message);
    c.reconnect?.(true,{retryable:problem.retryable});
    collect.flush();
    Promise.resolve(c.gap(copy.gap)).catch(()=>{});
   }
   rejectFinished(problem);release();
  }
  const socketReady=new Promise((resolve,reject)=>{
   rejectOpen=reject;
   openTimer=setTimeout(()=>failed(new CaptionIssue('timeout',true)),12000);
   ws.onopen=()=>{
    if(closed)return;
    clearTimeout(openTimer);
    try{ws.send(JSON.stringify(credential.config));resolve();}
    catch{failed(new CaptionIssue('network',true));}
   };
   ws.onerror=()=>failed(new CaptionIssue('network',true));
  });
  ws.onmessage=e=>{
   if(closed)return;
   try{
    const data=JSON.parse(e.data);
    captureInfo.receivedMessages++;
    captureInfo.translatedTokens+=(data.tokens||[]).filter(t=>t.translation_status==='translation'&&t.text&&!/^<[^>]+>$/.test(t.text)).length;
    captureInfo.originalTokens+=(data.tokens||[]).filter(t=>t.translation_status!=='translation'&&t.text&&!/^<[^>]+>$/.test(t.text)).length;
    if(data.error_code){failed(providerIssue(data));return;}
    collect.push(data);
    if(data.finished){
     resolveFinished();
     if(!stopping){c.status(copy.ended);c.reconnect?.(true);}
     release();
    }
   }catch(error){failed(error);}
  };
  ws.onclose=()=>failed(new CaptionIssue('network',true));
 const pcm=samples=>{const b=new ArrayBuffer(samples.length*2),v=new DataView(b);activity?.observe(samples);for(let i=0;i<samples.length;i++)v.setInt16(i*2,Math.round(Math.max(-1,Math.min(1,samples[i]))*32767),true);return b;};
  function sendTail(finish=false){if(!tailSize&&!finish)return;if(ws.readyState!==1||ws.bufferedAmount>512000)throw new CaptionIssue('network',true);const samples=new Float32Array(tailSize);let at=0;for(const p of tail){samples.set(p,at);at+=p.length;}tail=[];tailSize=0;
   const input=window.asrUtils.resample(samples,context.sampleRate);
   captureInfo.inputSamples+=input.length;
   const speech=gate?gate.push(input,finish):input;
   if(!finish&&collect.needsFinalize(Date.now()))ws.send(JSON.stringify({type:'finalize'}));
   if(!speech.length)return;
   const bytes=pcm(speech);ws.send(bytes);captureInfo.audioFrames++;captureInfo.audioBytes+=bytes.byteLength;}
  const connection=active={
   abort(){
    const problem=new CaptionIssue('cancelled');
    rejectOpen(problem);rejectFinished(problem);release();
    if(active===connection)active=null;
   },
   stop(){
    if(stopPromise)return stopPromise;
    if(!started){connection.abort();return Promise.resolve();}
    stopPromise=(async()=>{
     stopping=true;
     if(capture)capture.port.onmessage=null;
     try{
      if(!closed){
       sendTail(true);ws.send('');
       let timer;
       try{await Promise.race([finish,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new CaptionIssue('timeout')),15000);})]);}
       finally{clearTimeout(timer);}
      }
      await writes;
     }catch(error){
      if(!closed)report(issue(error));
      collect.flush();await writes.catch(()=>{});
      throw new CaptionIssue('incomplete');
     }finally{release();if(active===connection)active=null;}
    })();
    return stopPromise;
   }
  };
  try{
   await socketReady;
   if(closed)throw new CaptionIssue('cancelled');
   context=preparedContext||new AudioContext();preparedContext=null;
   await context.audioWorklet.addModule('/capture-processor.js');
   if(closed)throw new CaptionIssue('cancelled');
   let resumeTimer;
   try{await Promise.race([context.resume(),new Promise((_,reject)=>{resumeTimer=setTimeout(()=>reject(new CaptionIssue('paused')),5000);})]);}
   finally{clearTimeout(resumeTimer);}
   if(context.state==='suspended')throw new CaptionIssue('paused');
   if(closed)throw new CaptionIssue('cancelled');
   source=context.createMediaStreamSource(stream);
   capture=new AudioWorkletNode(context,'classroom-capture',{channelCount:1,channelCountMode:'explicit'});
   mute=context.createGain();mute.gain.value=0;
   capture.port.onmessage=e=>{
    if(stopping||closed)return;
    lastAudio=Date.now();
    try{tail.push(e.data);tailSize+=e.data.length;if(tailSize>=context.sampleRate*.08)sendTail();}
    catch(error){failed(error);}
   };
   source.connect(capture);capture.connect(mute);mute.connect(context.destination);
   resume=()=>{if(!closed&&!stopping&&context.state==='suspended')context.resume().catch(()=>{});};
   context.onstatechange=resume;
   window.addEventListener?.('online',resume);document.addEventListener?.('visibilitychange',resume);
   started=true;
   heartbeat=setInterval(()=>{
    if(closed||stopping)return;
    captureInfo.contextState=context.state;resume();
    if(Date.now()-lastAudio>10000){
     window.classDiagnostics?.note('no_audio');failed(new CaptionIssue('stalled',true));return;
    }
    try{if(ws.readyState===1&&ws.bufferedAmount<512000)ws.send(JSON.stringify({type:'keepalive'}));}
    catch{failed(new CaptionIssue('network',true));}
   },5000);
   window.classDiagnostics?.note('asr_ready');
   if(!gate)window.classDiagnostics?.note('vad_unavailable');
   c.reconnect?.(false);c.status(copy.ready);
  }catch(error){release();if(active===connection)active=null;throw startProblem||issue(error);}
 }
 async function start(stream,c){
  if(desired)throw new CaptionIssue('busy');
  const session={failures:[],cancelled:false};desired=session;
  const valid=()=>desired===session&&!session.cancelled;
  function startupProblem(problem){
   report(problem);
   window.classDiagnostics?.note('asr_unavailable',{http:problem.status});
  }
  function schedule(){
   if(!valid()||retryTimer)return;
   window.classDiagnostics?.note('asr_retry');
   const now=Date.now();session.failures=session.failures.filter(at=>now-at<60000);
   const delay=session.failures.length>=3?Math.max(30000,60000-(now-session.failures[0])+1000):Math.min(8000,2000*2**session.failures.length);
   if(session.failures.length<3)session.failures.push(now);
   c.status(delay>=30000?copy.wait:copy.retry);c.reconnect?.(true);
   retryTimer=setTimeout(async()=>{
    retryTimer=null;
    if(!valid())return;
    try{await active?.stop();if(valid())await startOnce(stream,wrapped);}
    catch(error){
     if(!valid())return;
     const problem=issue(error);startupProblem(problem);
     if(problem.retryable)schedule();
     else{c.status(problem.message);c.reconnect?.(true);}
    }
   },delay);
  }
  const wrapped={...c,text:(...args)=>c.text(...args),preview:(...args)=>c.preview(...args),reconnect:(show,info)=>{
   if(!valid())return;
   if(show&&info?.retryable===true)schedule();
   else c.reconnect?.(show);
  }};
  try{await startOnce(stream,wrapped);}
  catch(error){
   if(!valid())throw new CaptionIssue('cancelled');
   const problem=issue(error);startupProblem(problem);
   if(problem.retryable){
    Promise.resolve(c.gap(copy.gap)).catch(()=>{});
    schedule();return {unavailable:true};
   }
   session.cancelled=true;desired=null;clearTimeout(retryTimer);retryTimer=null;
   throw problem;
  }
 }

 function prepareCapture(){
  try{
   if(!preparedContext||preparedContext.state==='closed')preparedContext=new AudioContext();
   preparedContext.resume().catch(()=>{});
  }catch{/* startOnce will report any persistent failure without blocking mic audio. */}
 }
 function cancelRetries(){if(desired)desired.cancelled=true;desired=null;clearTimeout(retryTimer);retryTimer=null;generation++;}
 window.sonioxDiagnostics=()=>({provider:'soniox',sessions:run,capture:{...captureInfo},lastFailure:lastFailure?{...lastFailure}:null});
 window.sonioxASR={start,prepareCapture,stop:()=>{cancelRetries();preparedContext?.close().catch(()=>{});preparedContext=null;return active?.stop()||Promise.resolve()},abort:(options)=>{cancelRetries();if(!options?.keepPrepared){preparedContext?.close().catch(()=>{});preparedContext=null;}return active?.abort()},accumulator};
})();
