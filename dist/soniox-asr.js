(() => {
 // Keep only short energy measurements from the ASR copy. Never mute the call.
 function speechActivity(){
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
  // Token timestamps and this counter both follow the PCM sent to this socket.
  return {observe,signal,lag:start=>Number.isFinite(start)&&block*20>=start?Math.round(block*20-start):undefined};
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

 // Detection applies only to ASR output. Keep recent measurements in memory,
 // never microphone samples, words or snippets in diagnostic events.
 const note=(code,fields)=>window.classDiagnostics?.note?.(code,fields);
 const normalize=text=>text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu,'');
 const number=/^\p{N}+$/u;
 const teaching=/["“”「」『』«»]|(?:repet|repit|rep[eé]t|contag|contar|repeat|practice|practic|pronounc|spell|count|digits?|n[uú]mero|number|telefone|phone|c[oó]digo|password|example|exemplo|exemple|повтор|произнес|練習|练习|复述|重复|重複|再说|再說|读一遍|读三遍|跟我|发音|發音|数字|數字|电话号码|電話號碼|例如|繰り返|반복|ฝึก)/iu;
 // Token offsets retain the exact original script and punctuation. Treat each
 // ideograph as a unit, keep multidigit numbers intact, and also catch a
 // continuously repeated digit or syllable without separators.
 function loopIn(text,ms,weak){
  const units=[];
  for(const m of text.matchAll(/\p{Script=Han}|[\p{L}\p{M}]+|\p{N}+/gu)){
   const value=m[0].normalize('NFKC').toLowerCase();
   units.push({value,begin:m.index,end:m.index+m[0].length});
  }
  const example=teaching.test(text);
  const suspect=(n,chars,digit)=>{
   // Very short drills/phone numbers and clearly paced repetition are valid.
   const fast=ms>0&&(chars*1000/ms>(digit?11:22)||n>=5&&ms<=n*150);
   return n>=(weak?4:fast&&!example?4:example?13:ms>0&&!fast?10:5);
  };
  for(let i=0;i<units.length;i++){
   const u=units[i],digit=number.test(u.value);
   if(u.value.length>=8&&(!digit||u.value.length>=12)&&!example){
    for(let k=1;k<=Math.min(12,Math.floor(u.value.length/6));k++){
     const pattern=u.value.slice(0,k),times=u.value.length/k;
     if(Number.isInteger(times)&&pattern.repeat(times)===u.value&&suspect(times,u.value.length,digit)){
      return {begin:u.begin,end:u.end,n:times,digit,chars:u.value.length};
     }
    }
   }
   for(let size=1;size<=12&&i+size*4<=units.length;size++){
    if(units[i+size].value!==u.value)continue;
    let j=i+size;
    while(j<units.length&&units[j].value===units[j-size].value)j++;
    const n=Math.floor((j-i)/size);
    if(n<4)continue;
    const group=units.slice(i,i+size);
    const digits=group.every(w=>number.test(w.value));
    const chars=n*group.reduce((v,w)=>v+[...w.value].length,0);
    if(suspect(n,chars,digits))return {begin:u.begin,end:units[i+n*size-1].end,n,digit:digits,chars};
   }
  }
 }
 function loopGuard(){
  const history=[[],[]],recent=[];
  let restart=false,lastHit=-Infinity,lastTurn=-1;
  function flag(side,kind,n,ms,turn,weak){
   const now=Date.now();
   if(turn===lastTurn&&now-lastHit<1000)return;
   lastHit=now;lastTurn=turn;
   const detail={count:n,elapsedMs:ms};
   note(side?'asr_loop_translation':'asr_loop_source',detail);
   note(kind,detail);
   if(weak)note('asr_loop_noise',detail);
   while(recent.length&&now-recent[0]>10000)recent.shift();
   recent.push(now);
   if(recent.length>=3)restart=true;
  }
  function clean(value,side,final,from,to,signal,turn,drill=false){
   if(!value)return '';
   const now=Date.now(),ms=to>from?Math.round(to-from):0;
   const weak=signal==='quiet'||signal==='silent';
   let text=value,hit;
   for(let pass=0;pass<4&&(hit=loopIn(text,ms,weak));pass++){
    if(drill&&hit.n<13){if(final)note('asr_loop_held',{count:hit.n,elapsedMs:ms});return value;}
    flag(side,hit.digit?'asr_loop_number':'asr_loop_phrase',hit.n,ms,turn,weak);
    if(ms>0&&(hit.chars*1000/ms>22||hit.n>=5&&ms<=hit.n*150))note('asr_loop_rate',{count:hit.n,elapsedMs:ms});
    const rest=text.slice(hit.end).replace(/^[\s\p{P}]+/u,'');
    text=(text.slice(0,hit.begin).trim()+' '+rest).trim();
    if(!normalize(text))return '';
   }
   const key=normalize(text);
   if(!key||key.length>90||drill||teaching.test(text))return text;
   const stream=history[side];
   while(stream.length&&(now-stream[0].at>8000||stream.length>16))stream.shift();
   // Count utterances, not mutations of a preview. A late API batch must not
   // look like rapid repetition: prefer timestamped speech over arrival time.
   let first=stream.length;
   while(first>0&&stream[first-1].key===key)first--;
   const count=stream.length-first+1;
   const elapsed=to>stream[first]?.from?to-stream[first].from:now-stream[first]?.at;
   if(final)stream.push({key,from,at:now});
   if(count>=4&&(weak||count>=5&&elapsed<150*count||count>=6&&elapsed<5000||elapsed>0&&count*[...key].length*1000/elapsed>22)){
    flag(side,'asr_loop_temporal',count,Math.max(0,Math.round(elapsed)),turn,weak);
    return '';
   }
   return text;
  }
  return {clean,needsRestart:()=>restart};
 }
 // Only stable text is committed. In a single long finalized packet, prefer
 // complete clauses and spaces to visual line breaks. Preserve both languages
 // verbatim, and keep unmatched text out of the following speaker's turn.
 const terminal=/[.!?。！？؟।…][”"」』)]*$/u;
 function parts(text,n){
  const all=Array.from(text),out=[];
  // A very short side can run out of words, but no source block may be
  // empty while an unreported tail of the translation is still pending.
  if(!all.length)return [];
  n=Math.min(n,all.length);
  let index=0;
  for(let remaining=n;remaining>1;remaining--){
   const target=Math.ceil((all.length-index)/remaining);
   let cut=index+target;
   const lo=index+Math.floor(target*.7),hi=Math.min(all.length-remaining+1,cut+Math.ceil(target*.22));
   for(const re of [/[.!?。！？؟।…]/u,/[,，、;；:\s]/u]){
    let best=-1;
    for(let i=lo;i<hi;i++){
     if(!re.test(all[i])||/[.,]/.test(all[i])&&/\d/.test(all[i-1])&&/\d/.test(all[i+1]))continue;
     if(best<0||Math.abs(i+1-index-target)<Math.abs(best-index-target))best=i+1;
    }
    if(best>index){cut=best;break;}
   }
   out.push(all.slice(index,cut).join('').trim());index=cut;
  }
  out.push(all.slice(index).join('').trim());return out;
 }
 // Final tokens append once; provisional tokens are replaced on each response.
 function accumulator(emit,preview,expectTranslation=true,activity,translationConfig,sourceLanguage){
  const pair=translationConfig?.type==='two_way'?[translationConfig.language_a,translationConfig.language_b]:null;
  let spoken;
  const opposite=language=>pair.find(item=>item!==language);
  function info(language){
   return pair&&language?{language,target:opposite(language)}:{};
  }
  const guard=loopGuard();
  let original='',translated='',turn=1,originalEnded=false,translationEnded=false;
  let start,end,visible=false,hadTranslation=false;
  let began=null,requestedAt=null,lastRequest=-Infinity,lastSource='',changedAt=0,missing=false,stalled=false;
  function reset(){
   began=requestedAt=null;lastSource='';missing=visible=hadTranslation=false;spoken=undefined;
   turn++;original=translated='';originalEnded=translationEnded=false;start=end=undefined;
  }
  function elapsed(now){return Math.max(0,now-(began??now),end>start?end-start:0);}
  function retract(){
   if(visible){preview({text:'',translation:'',turn,...info(spoken)});visible=false;hadTranslation=false;note('asr_retracted');}
  }
  function needsFinalize(now,silence=0){
   if(began===null)return false;
   const age=elapsed(now),idle=now-changedAt;
   if(age>=10000||requestedAt!==null&&now-requestedAt>=4000){
    if(original.trim()){
     note('asr_boundary_timeout',{elapsedMs:age});flush(true);return false;
    }
    if(requestedAt!==null&&now-requestedAt>=4000){stalled=true;retract();}
   }
   // One request per turn and no more than one every few seconds per socket.
   if(requestedAt!==null||now-lastRequest<2200)return false;
   const pause=silence>=350&&idle>=240;
   const boundary=terminal.test(lastSource)&&idle>=450;
   if(age<6000&&!pause&&!boundary&&!(missing&&idle>=1600))return false;
   requestedAt=lastRequest=now;
   note('asr_finalize',{elapsedMs:age});return true;
  }
  function filter(text,translation,final,from,to,language){
   const signal=activity?.signal(from,to)||'unknown';
   if(signal==='silent'){
    if(final)note('asr_quiet',{elapsedMs:Math.max(0,Math.round(to-from)||0)});
    return null;
   }
   const zh=(language||sourceLanguage)==='zh';
   // Existing Mandarin-specific filler cleanup preserves context around 嗯.
   const drill=teaching.test(text);
   const input=zh&&!drill?cleanMandarin(text,translation,signal,final):{text,translation};
   // Count pathological loops even if language-specific cleanup has already
   // suppressed them. Never classify a single short acknowledgement as a loop.
   if(!input||input.text!==text)guard.clean(text,0,false,from,to,signal,turn);
   if(!input||input.translation!==translation)guard.clean(translation,1,false,from,to,signal,turn);
   if(!input)return null;
   const source=guard.clean(input.text,0,final,from,to,signal,turn,drill);
   if(!source)return null;
   return {text:source,translation:guard.clean(input.translation,1,final,from,to,signal,turn,drill)};
  }
  function flush(force=false){
   if(!original.trim()||(!force&&(!originalEnded||(expectTranslation&&!translationEnded))))return;
   const result=filter(original.trim(),translated.trim(),true,start,end,spoken);
   if(!result){retract();note('asr_dropped');}
   else{
    if(!result.translation&&translated.trim()&&hadTranslation)retract();
    const age=elapsed(Date.now());
    const width=Math.max(Array.from(result.text).length,Array.from(result.translation).length);
    const count=Math.min(Array.from(result.text).length,Math.max(Math.ceil(width/220),Math.min(Math.ceil(age/10000),Math.floor(width/60)),1));
    const originals=parts(result.text,count),translations=parts(result.translation,count);
    for(let i=0;i<count;i++){
     if(!originals[i])continue;
     emit(originals[i],{turn:turn+i,translation:translations[i]||'',...info(spoken)});
    }
    note('asr_segment',{elapsedMs:age,count});
    turn+=count-1;
   }
   reset();
  }
  function push(data){
   let interimOriginal='',interimTranslation='',draftStart,draftEnd,draftLanguage;
   for(const t of data.tokens||[]){
    const isTranslation=t.translation_status==='translation';
    if(t.text==='<end>'||t.text==='<fin>'){
     if(t.is_final&&original.trim()){if(isTranslation)translationEnded=true;else originalEnded=true;}
     continue;
    }
    if(typeof t.text!=='string'||/^<[^>]+>$/.test(t.text))continue;
    if(originalEnded&&original&&!isTranslation&&t.is_final&&t.text.trim()){
     flush(true);draftLanguage=undefined;
    }
    // A translation received alone after a closed boundary must not leak into
    // the next sentence. Its source text was already handed to the fallback.
    if(isTranslation&&!original&&!interimOriginal&&!lastSource){
     if(t.is_final)note('asr_late_translation');
     continue;
    }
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
   const now=Date.now();
   if(text){
    began??=now;
    if(lastSource!==text){lastSource=text;changedAt=now;}
    missing=expectTranslation&&!translation;
   }
   const draft=text&&filter(text,translation,false,start??draftStart,draftEnd??end,spoken||draftLanguage);
   if(draft){
    if(hadTranslation&&translation&&!draft.translation)retract();
    const firstMs=activity?.lag?.(start??draftStart);
    preview({...draft,turn,...(firstMs!==undefined?{firstMs}:{}),...info(spoken||draftLanguage)});visible=true;hadTranslation=!!draft.translation;
   }else retract();
   // Unlabelled end markers commonly follow the last translated token.
   if(originalEnded&&translated&&!interimTranslation)translationEnded=true;
   const aligned=!interimOriginal&&!interimTranslation&&(!expectTranslation||translated.trim());
   const punctuated=terminal.test(original.trim())&&(!expectTranslation||terminal.test(translated.trim()));
   const boundary=aligned&&(punctuated||elapsed(now)>=6000||Math.max(original.length,translated.length)>=220);
   flush(!!data.finished||!!boundary);
   if(data.finished)retract();
  }
  return {push,needsFinalize,flush:()=>flush(true),needsRestart:()=>guard.needsRestart()?'loop':stalled?'stalled':null};
 }
 const draining=new Set();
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
  const channelNo=Math.floor(Math.random()*0x100000000);
  if(ticket!==generation)throw new CaptionIssue('cancelled');
  let gate=null,ws;
  if(window.WebAssembly){
   try{gate=await (await import('./voice-gate.mjs?v=class70')).createGate();}catch{gate=null;}
   if(ticket!==generation){gate?.close();throw new CaptionIssue('cancelled');}
  }
  try{ws=new WebSocket(credential.url,['soniox-api-key',credential.apiKey]);}
  catch(error){gate?.close();throw issue(error);}
  let context,source,capture,mute,stopping=false,closed=false,stopPromise,resolveFinished,rejectFinished;
  let tail=[],tailSize=0,heartbeat,lastAudio=Date.now(),resume,openTimer,rejectOpen,started=false,startProblem;
  const finish=new Promise((resolve,reject)=>{resolveFinished=resolve;rejectFinished=reject});
  finish.catch(()=>{});
  const writes=new Set();let writeFailed=false;
  const metrics=captureInfo={vad:gate?"webrtc":"unavailable",inputSamples:0,audioFrames:0,audioBytes:0,receivedMessages:0,originalTokens:0,translatedTokens:0,contextState:'preparing'};
  const activity=speechActivity();
  const collect=accumulator((text,meta)=>{
   // Deliver immediately in arrival order. Durable local writes may finish
   // independently without delaying the next turn or its translation.
   let sent;
   try{sent=c.text(text,{...meta,turn:sessionRun+'.'+meta.turn,target:meta.target||credential.target});}
   catch(error){sent=Promise.reject(error);}
   const write=Promise.resolve(sent).catch(()=>{writeFailed=true;note('asr_write_failed');}).finally(()=>writes.delete(write));
   writes.add(write);
  },data=>c.preview({...data,turn:sessionRun+'.'+data.turn,target:data.target||credential.target}),
    !!credential.config.translation,activity,credential.config.translation,c.language||credential.config.language_hints?.[0]);
  function checkHealth(){
   if(closed||stopping)return;
   const reason=collect.needsRestart();
   if(reason){
    if(reason==='loop')note('asr_loop_retry');
    failed(new CaptionIssue(reason,true));
   }
  }
  function release(){
   if(closed)return;closed=true;if(started)note('asr_stop',{channelNo});gate?.close();clearTimeout(openTimer);clearInterval(heartbeat);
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
    metrics.receivedMessages++;
    metrics.translatedTokens+=(data.tokens||[]).filter(t=>t.translation_status==='translation'&&t.text&&!/^<[^>]+>$/.test(t.text)).length;
    metrics.originalTokens+=(data.tokens||[]).filter(t=>t.translation_status!=='translation'&&t.text&&!/^<[^>]+>$/.test(t.text)).length;
    if(data.error_code){failed(providerIssue(data));return;}
    collect.push(data);checkHealth();if(closed)return;
    if(data.finished){
     resolveFinished();
     if(!stopping){c.status(copy.ended);c.reconnect?.(true,{retryable:true});}
     release();
    }
   }catch(error){failed(error);}
  };
  ws.onclose=()=>failed(new CaptionIssue('network',true));
 const pcm=samples=>{const b=new ArrayBuffer(samples.length*2),v=new DataView(b);activity?.observe(samples);for(let i=0;i<samples.length;i++)v.setInt16(i*2,Math.round(Math.max(-1,Math.min(1,samples[i]))*32767),true);return b;};
  function sendTail(finish=false){if(!tailSize&&!finish)return;if(ws.readyState!==1||ws.bufferedAmount>512000)throw new CaptionIssue('network',true);const samples=new Float32Array(tailSize);let at=0;for(const p of tail){samples.set(p,at);at+=p.length;}tail=[];tailSize=0;
   const input=window.asrUtils.resample(samples,context.sampleRate);
   metrics.inputSamples+=input.length;
   const speech=gate?gate.push(input,finish):input;
   if(speech.length){
    const bytes=pcm(speech);ws.send(bytes);metrics.audioFrames++;metrics.audioBytes+=bytes.byteLength;
   }
   if(!finish&&collect.needsFinalize(Date.now(),gate?.quietMs))ws.send(JSON.stringify({type:'finalize'}));
   checkHealth();
  }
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
      await Promise.all(writes);if(writeFailed)throw new CaptionIssue('incomplete');
     }catch(error){
      if(!closed)report(issue(error));
      if(error?.code!=='cancelled')collect.flush();await Promise.all(writes);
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
    metrics.contextState=context.state;resume();
    if(Date.now()-lastAudio>10000){
     window.classDiagnostics?.note('no_audio');failed(new CaptionIssue('stalled',true));return;
    }
    try{if(ws.readyState===1&&ws.bufferedAmount<512000)ws.send(JSON.stringify({type:'keepalive'}));}
    catch{failed(new CaptionIssue('network',true));}
   },5000);
   window.classDiagnostics?.note('asr_ready',{channelNo});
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
 function stop(options){
  cancelRetries();preparedContext?.close().catch(()=>{});preparedContext=null;
  const old=active;
  if(!old)return Promise.resolve();
  const pending=old.stop();
  if(!options?.detach)return pending;
  if(active===old)active=null;
  draining.add(old);
  return pending.finally(()=>draining.delete(old));
 }
 function abort(options){
  cancelRetries();
  if(!options?.keepPrepared){
   preparedContext?.close().catch(()=>{});preparedContext=null;
   for(const old of draining)old.abort();
   draining.clear();
  }
  active?.abort();
 }
 window.sonioxASR={start,prepareCapture,stop,abort,accumulator};
})();
