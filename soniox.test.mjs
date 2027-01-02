import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import fs from 'node:fs';import {createSonioxRelay} from './cloud/soniox-relay.mjs';
const source=fs.readFileSync('dist/soniox-asr.js','utf8'),tick=()=>new Promise(r=>setImmediate(r));
function harness(fakeClock=false,withGate=false){let now=0,seq=0,blockedResume=false;const contexts=[];const timers=new Map(),intervals=new Map();const timer=(fn,ms)=>{timers.set(++seq,{fn,at:now+ms});return seq};const interval=(fn,ms)=>{intervals.set(++seq,{fn,ms,at:now+ms});return seq};const statuses=[],faults=[],notes=[],sockets=[],texts=[],previews=[],gaps=[],window={classDiagnostics:{fault:code=>faults.push(code),note:code=>notes.push(code)},WebAssembly:withGate?WebAssembly:null,asrUtils:{resample:s=>s}},nodes=[];class WebSocket{constructor(url,protocols){this.url=url;this.protocols=protocols;this.readyState=1;this.bufferedAmount=0;this.sent=[];sockets.push(this);setImmediate(()=>this.onopen())}send(data){this.sent.push(data)}close(){this.readyState=3}message(data){this.onmessage({data:JSON.stringify(data)})}}class AudioContext{constructor(){this.state='suspended';contexts.push(this);this.sampleRate=16000;this.audioWorklet={addModule:async()=>{}}}async resume(){if(blockedResume)return new Promise(()=>{});this.state='running'}async close(){this.state='closed'}createMediaStreamSource(){return {connect(){},disconnect(){}}}createGain(){return {gain:{value:1},connect(){},disconnect(){}}}}class AudioWorkletNode{constructor(){this.port={};nodes.push(this)}connect(){}disconnect(){}}vm.runInNewContext(source,{window,WebSocket,AudioContext,AudioWorkletNode,Float32Array,DataView,ArrayBuffer,setTimeout:fakeClock?timer:setTimeout,clearTimeout:fakeClock?id=>timers.delete(id):clearTimeout,setInterval:fakeClock?interval:setInterval,clearInterval:fakeClock?id=>intervals.delete(id):clearInterval,Date:fakeClock?{now:()=>now}:Date,document:{addEventListener(){},removeEventListener(){}},Math,Promise,Error},{filename:fs.realpathSync('dist/soniox-asr.js'),importModuleDynamically:vm.constants.USE_MAIN_CONTEXT_DEFAULT_LOADER});const config={session:async()=>({url:'wss://example.test',apiKey:'temporary',target:'pt',config:{translation:{type:'one_way',target_language:'pt'}}}),text:(t,m)=>texts.push({t,m}),preview:p=>previews.push(p),gap:g=>gaps.push(g),status:t=>statuses.push(t),reconnect(){}};return {api:window.sonioxASR,diagnostics:window.sonioxDiagnostics,statuses,faults,notes,config,sockets,texts,previews,gaps,nodes,timers,intervals,contexts,blockResume(value=true){blockedResume=value},async advance(ms){now+=ms;for(const [id,t]of [...intervals])if(t.at<=now){t.at=now+t.ms;t.fn()}for(const [id,t]of [...timers])if(t.at<=now){timers.delete(id);await t.fn()}await tick();}}}
const token=(text,is_final=true,translation_status='original')=>({text,is_final,translation_status});
test('Soniox relay returns only a short-lived single-use key and configured room languages',async()=>{let sent;const api=createSonioxRelay({getKey:()=> 'private-project-key',fetcher:async(url,options)=>{sent={url,options};return Response.json({api_key:'temporary-only',expires_at:'later'},{status:201})}});const r=await api.session({id:'m',role:'student',language:'pt'},{id:'r',teacher_language:'zh',student_language:'pt'});assert.equal(r.apiKey,'temporary-only');assert.ok(!JSON.stringify(r).includes('private-project-key'));assert.equal(r.config.translation.target_language,'zh');const b=JSON.parse(sent.options.body);assert.equal(b.single_use,true);assert.equal(b.expires_in_seconds,60);assert.equal(b.max_session_duration_seconds,7200);assert.equal(b.usage_type,'transcribe_websocket');});
test('Soniox relay sanitizes credential and provider failures',async()=>{for(const status of [401,402,403,500]){const api=createSonioxRelay({getKey:()=> 'secret',fetcher:async()=>Response.json({api_key:'secret'},{status})});await assert.rejects(api.session({},{id:'r'}),e=>!e.message.includes('secret')&&e.status>=400)}});
test('Soniox previews replace non-final words and confirmed bilingual turns preserve token spacing',()=>{const s=harness(),a=s.api.accumulator((t,m)=>s.texts.push({t,m}),p=>s.previews.push(p));a.push({tokens:[token('老师',false)]});a.push({tokens:[token('老师你好',false)]});assert.equal(s.previews.at(-1).text,'老师你好');assert.equal(s.texts.length,0);a.push({tokens:[token('老师你好'),token('Olá, professor.',true,'translation'),token('<end>')]});assert.equal(s.texts[0].t,'老师你好');assert.equal(s.texts[0].m.translation,'Olá, professor.');a.push({tokens:[],finished:true});assert.equal(s.texts.length,1)});
test('Soniox sends binary PCM and stop waits for final translated response and durable write',async()=>{const s=harness();await s.api.start({},s.config);const ws=s.sockets[0];assert.deepEqual(Array.from(ws.protocols),['soniox-api-key','temporary']);s.nodes[0].port.onmessage({data:new Float32Array(1600).fill(.2)});assert.ok(ws.sent[1] instanceof ArrayBuffer);let saved=false;s.config.text=async()=>{await tick();saved=true};const stopping=s.api.stop();await tick();assert.equal(ws.sent.at(-1),'');assert.equal(saved,false);ws.message({tokens:[token('你好'),token('Olá',true,'translation')],finished:true});await stopping;assert.equal(saved,true);assert.equal(ws.readyState,3)});
test('Soniox balance failure keeps call stream untouched and exposes recovery',async()=>{const s=harness(),track={stop(){assert.fail('original audio must remain active')}};await s.api.start({getTracks:()=>[track]},s.config);s.sockets[0].message({error_code:402,error_type:'organization_balance_exhausted'});assert.equal(s.gaps[0],'Parte da conversa ficou sem legendas.');assert.deepEqual(s.faults,['asr_balance']);assert.equal(s.diagnostics().lastFailure.code,'balance');assert.doesNotMatch([...s.statuses,...s.gaps].join(' '),/soniox|saldo|painel|limite|créditos/i);await s.api.stop();assert.equal(s.sockets[0].readyState,3)});
test('credential failures use HTTP codes only and never expose account data in status, gaps or thrown errors',async()=>{
 for(const [status,retry,diagnostic] of [[402,false,'asr_balance'],[403,false,'asr_error'],[429,true,'asr_error'],[503,true,'asr_error']]){
  const s=harness(true);
  let attempts=0;
  s.config.session=async()=>{
   attempts++;
   // Deliberately misleading text must not control retries or diagnostics.
   throw Object.assign(Error(retry?'saldo bloqueado, permissão negada SECRET':'request_timeout SECRET'),{status});
  };
  if(retry){
   const result=await s.api.start({},s.config);
   assert.equal(result.unavailable,true);
   assert.deepEqual(s.gaps,['Parte da conversa ficou sem legendas.']);
   await s.advance(2000);
  }else{
   await assert.rejects(s.api.start({},s.config),error=>error.status===status&&!error.retryable&&
    error.message==='Legendas indisponíveis. Tente reconectar em instantes.');
   await s.advance(60000);
  }
  assert.equal(attempts,retry?2:1);
  assert.equal(s.faults[0],diagnostic);
  assert.doesNotMatch(JSON.stringify([s.statuses,s.gaps,s.diagnostics().lastFailure]),/SECRET|saldo|request_timeout|permissão/i);
  s.api.abort();
 }
});
test('provider and browser exception text cannot reach the classroom, including after reconnect',async()=>{
 const s=harness(true);
 await s.api.start({},s.config);
 assert.equal(s.statuses.at(-1),'Microfone ligado. Legendas e tradução ativadas.');
 s.sockets[0].message({error_code:408,error_type:'request_timeout',error_message:'SECRET account'});
 assert.deepEqual(s.faults,['asr_timeout']);
 assert.equal(s.diagnostics().lastFailure.code,'timeout');
 await s.advance(2000);
 s.sockets[1].message({error_code:400,error_type:'SECRET internal_code',error_message:'SECRET'});
 await s.advance(60000);
 assert.equal(s.sockets.length,2);
 assert.ok(s.gaps.every(g=>g==='Parte da conversa ficou sem legendas.'));
 assert.doesNotMatch(JSON.stringify([s.gaps,s.statuses,s.diagnostics().lastFailure]),/SECRET|soniox|request_timeout|detector|internal_code/i);
 s.api.abort();
});
test('a failed opening socket schedules one retry and one gap even when both error and close fire',async()=>{
 const s=harness(true);
 const started=s.api.start({},s.config);
 await tick(); // The fake socket opens on the following tick.
 assert.equal(s.sockets.length,1);
 s.sockets[0].onerror();s.sockets[0].onclose();
 assert.equal((await started).unavailable,true);
 assert.deepEqual(s.faults,['asr_network']);
 assert.equal(s.gaps.length,1);
 await s.advance(2000);
 assert.equal(s.sockets.length,2);
 s.api.abort();
});
test('a failed final write is reported without the private exception message',async()=>{
 const s=harness(true);
 s.config.text=async()=>{throw Error('SECRET save error')};
 await s.api.start({},s.config);
 const stopping=s.api.stop();
 s.sockets[0].message({tokens:[token('您好'),token('Olá',true,'translation')],finished:true});
 await assert.rejects(stopping,error=>error.code==='incomplete'&&error.message==='Não foi possível confirmar a última fala.');
 assert.equal(s.intervals.size,0);
});

test('Soniox no-translation mode confirms original on endpoint',()=>{const s=harness(),a=s.api.accumulator((t,m)=>s.texts.push({t,m}),()=>{},false);a.push({tokens:[token('Olá'),token('<end>')]});assert.equal(s.texts[0].t,'Olá')});

test('stopping during temporary-key creation cancels startup before opening a paid audio stream',async()=>{const s=harness();let release;s.config.session=()=>new Promise(resolve=>release=resolve);const start=s.api.start({},s.config);await s.api.stop();release({url:'wss://example.test',apiKey:'temporary',target:'pt',config:{}});await assert.rejects(start,error=>error.code==='cancelled');assert.equal(s.sockets.length,0)});

test('Soniox keeps connection alive without inventing audio and clears heartbeat on stop',async()=>{
 const s=harness(true);await s.api.start({},s.config);const ws=s.sockets[0];await s.advance(5000);assert.equal(JSON.parse(ws.sent.at(-1)).type,'keepalive');assert.equal(ws.sent.filter(x=>x instanceof ArrayBuffer).length,0);const stopped=s.api.stop();ws.message({tokens:[],finished:true});await stopped;assert.equal(s.intervals.size,0);const n=ws.sent.length;await s.advance(30000);assert.equal(ws.sent.length,n);
});
test('request timeout creates a fresh session automatically and preserves unique caption turn IDs',async()=>{
 const s=harness(true);await s.api.start({},s.config);s.sockets[0].message({tokens:[token('Olá'),token('你好',true,'translation'),token('<end>')]});await tick();const first=s.texts[0].m.turn;
 s.sockets[0].message({error_code:408,error_type:'request_timeout'});assert.equal(s.sockets[0].readyState,3);await s.advance(2000);assert.equal(s.sockets.length,2);s.sockets[1].message({tokens:[token('Bom dia'),token('早上好',true,'translation'),token('<end>')]});await tick();assert.notEqual(s.texts[1].m.turn,first);assert.equal(s.nodes.length,2);s.api.abort();assert.equal(s.intervals.size,0);
});
test('automatic retries back off after three quick attempts and billing errors never trigger retries',async()=>{
 const s=harness(true);await s.api.start({},s.config);for(const delay of [2000,4000,8000]){s.sockets.at(-1).message({error_code:408,error_type:'request_timeout'});await s.advance(delay)}assert.equal(s.sockets.length,4);s.sockets.at(-1).message({error_code:408,error_type:'request_timeout'});await s.advance(9000);assert.equal(s.sockets.length,4);s.api.abort();
 const billing=harness(true);await billing.api.start({},billing.config);billing.sockets[0].message({error_code:402,error_type:'organization_balance_exhausted'});await billing.advance(9000);assert.equal(billing.sockets.length,1);billing.api.abort();
});
test('stopping the microphone cancels a pending automatic reconnect',async()=>{
 const s=harness(true);await s.api.start({},s.config);s.sockets[0].message({error_code:408,error_type:'request_timeout'});await s.api.stop();await s.advance(10000);assert.equal(s.sockets.length,1);assert.equal(s.intervals.size,0);
});
test('stalled audio capture is detected before waiting indefinitely for provider timeout',async()=>{
 const s=harness(true);await s.api.start({},s.config);await s.advance(11000);assert.equal(s.gaps[0],'Parte da conversa ficou sem legendas.');assert.ok(s.notes.includes('no_audio'));assert.equal(s.diagnostics().lastFailure.code,'stalled');await s.advance(2000);assert.equal(s.sockets.length,2);s.api.abort();
});

test('audio capture primed by the microphone click is reused after the credential request',async()=>{
 const s=harness(true);s.api.prepareCapture();assert.equal(s.contexts.length,1);assert.equal(s.contexts[0].state,'running');s.api.abort({keepPrepared:true});await s.api.start({},s.config);assert.equal(s.contexts.length,1);s.api.abort();assert.equal(s.contexts[0].state,'closed');
});
test('a browser that never resumes caption audio fails visibly within five seconds instead of hanging silently',async()=>{
 const s=harness(true);s.blockResume();const started=s.api.start({},s.config);const checked=assert.rejects(started,error=>error.code==='paused'&&error.message.includes('Reconectar legendas'));await tick();await tick();await s.advance(5000);await checked;assert.equal(s.contexts[0].state,'closed');assert.equal(s.sockets[0].readyState,3);assert.equal(s.intervals.size,0);s.blockResume(false);await s.api.start({},s.config);s.api.abort();
});


test('temporary key outages retry again after a failed reconnect and cancel cleanly',async()=>{
 const s=harness(true);let attempts=0;s.config.session=async()=>{if(++attempts<3)throw Object.assign(Error('serviço temporariamente indisponível'),{status:503});return {url:'wss://example.test',apiKey:'temporary',target:'pt',config:{}};};const result=await s.api.start({},s.config);assert.equal(result.unavailable,true);assert.equal(s.sockets.length,0);await s.advance(2000);assert.equal(attempts,2);await s.advance(4000);assert.equal(s.sockets.length,1);s.api.abort();await s.advance(100000);assert.equal(attempts,3);
});
test('caption outages recover after a cooling period instead of staying silent for the rest of class',async()=>{
 const s=harness(true);await s.api.start({},s.config);for(const delay of [2000,4000,8000]){s.sockets.at(-1).message({error_code:408,error_type:'request_timeout'});await s.advance(delay);}s.sockets.at(-1).message({error_code:408,error_type:'request_timeout'});await s.advance(9000);assert.equal(s.sockets.length,4);await s.advance(60000);assert.equal(s.sockets.length,5);s.api.abort();
});
test('usage sums only completed records belonging to this room and never exposes other billing records',async()=>{
 const room={id:'1'.repeat(48),started_at:new Date(Date.now()-3600000).toISOString()},member='2'.repeat(48);let calls=0;const api=createSonioxRelay({getKey:()=> 'private-key',fetcher:async(url,options)=>{calls++;assert.match(url,/usage-logs/);assert.ok(new URL(url).searchParams.has('start_time'));assert.equal(options.headers.Authorization,'Bearer private-key');return Response.json({usage_logs:[{uuid:'own',client_reference_id:'aula:'+room.id+':'+member,cost_usd:'0.0321',input_audio_duration_ms:60000},{uuid:'own',client_reference_id:'aula:'+room.id+':'+member,cost_usd:'0.0321',input_audio_duration_ms:60000},{uuid:'other',client_reference_id:'aula:'+('3'.repeat(48))+':'+member,cost_usd:'80',input_audio_duration_ms:99999},{uuid:'invalid',client_reference_id:'aula:'+room.id+':bad',cost_usd:'99',input_audio_duration_ms:1000}],next_page_cursor:null});}});const result=await api.usage(room);assert.equal(result.costUsd,0.0321);assert.equal(result.audioMs,60000);assert.equal(result.sessions,1);assert.equal(result.finalizedOnly,true);assert.equal(JSON.stringify(result).includes('private-key'),false);assert.equal(JSON.stringify(result).includes('other'),false);assert.deepEqual(await api.usage(room),result);assert.equal(calls,1);
});

test('quiet Mandarin mic does not publish fillers, including delayed final tokens, and recovers on speech',async()=>{
 const s=harness();s.config.language='zh';await s.api.start({},s.config);
 const ws=s.sockets[0],audio=value=>s.nodes[0].port.onmessage({data:new Float32Array(3200).fill(value)});
 const say=(text,translation,start_ms,isFinal=true)=>ws.message({tokens:[
  {...token(text,isFinal),start_ms,end_ms:start_ms+200},token(translation,isFinal,'translation'),...(isFinal?[token('<end>')]:[])
 ]});
 audio(0);say('嗯。','Hum.',0,false);audio(.1);say('嗯。','Hum.',0);
 say('嗯。嗯。嗯。','Hum. Hum. Hum.',200);
 await tick();assert.equal(s.texts.length,0);assert.equal(s.previews.length,0);
 say('嗯。','Hum.',200);audio(.04);say('你好！','Olá!',400);
 await tick();assert.deepEqual(s.texts.map(r=>r.t),['嗯。','你好！']);assert.equal(s.texts[1].m.translation,'Olá!');
 assert.equal(s.texts[1].m.turn,'1.4');assert.equal(s.gaps.length,0);s.api.abort();
});
test('repeating Mandarin fillers are removed on both sides without losing adjacent speech or quoted words',async()=>{
 const s=harness();s.config.language='zh';await s.api.start({},s.config);
 s.nodes[0].port.onmessage({data:new Float32Array(1600).fill(.05)});
 const ws=s.sockets[0];
 for(const final of [false,true])ws.message({tokens:[token('不是。嗯。嗯。嗯。第二声。嗯。嗯。',final),token('Não. Hum. Hum. Hum. Um segundo tom. Hum. Hum.',final,'translation'),...(final?[token('<end>')]:[])]});
 ws.message({tokens:[token('“嗯”是什么意思？'),token('O que significa “hum”?',true,'translation'),token('<end>')]});
 await tick();
 assert.equal(s.previews[0].text,'不是。第二声。');assert.equal(s.previews[0].translation,'Não. Um segundo tom.');
 assert.equal(s.texts[0].t,'不是。第二声。');assert.equal(s.texts[0].m.translation,'Não. Um segundo tom.');
 assert.equal(s.texts[1].t,'“嗯”是什么意思？');assert.equal(s.texts[1].m.translation,'O que significa “hum”?');s.api.abort();
});

test('Mandarin translation loops are cleaned independently of a progressing original',async t=>{
 const s=harness();s.config.language='zh';await s.api.start({},s.config);t.after(()=>s.api.abort());
 s.nodes[0].port.onmessage({data:new Float32Array(3200).fill(.05)});
 const ws=s.sockets[0],source='对。圣诞节。圣诞节。好，好，那我们再回忆一下上一课。';
 for(const final of [false,true])ws.message({tokens:[token(source,final),token('Sim. '.repeat(18)+'Isso. Natal. Sim. Sim. Natal. '+'Sim. '.repeat(12)+'Certo. Vamos revisar.',final,'translation'),...(final?[token('<end>')]:[])]});
 await tick();
 for(const value of [s.previews[0].translation,s.texts[0].m.translation]){
  assert.equal(value,'Sim. Isso. Natal. Natal. Certo. Vamos revisar.');
 }
 assert.equal(s.texts[0].t,source);
 ws.message({tokens:[token('圣诞节。'),token('Sim. Sim. Sim. Natal.',true,'translation'),token('<end>')]});
 await tick();assert.equal(s.texts[1].m.translation,'Natal.');
});
test('quiet acknowledgements and noisy loops disappear, spoken yes and normal repetition survive',async t=>{
 const s=harness();s.config.language='zh';await s.api.start({},s.config);t.after(()=>s.api.abort());
 const send=(a,b)=>s.sockets[0].message({tokens:[token(a),token(b,true,'translation'),token('<end>')]});
 s.nodes[0].port.onmessage({data:new Float32Array(3200).fill(.0008)});
 send('对。','Sim.');
 s.nodes[0].port.onmessage({data:new Float32Array(3200).fill(.06)});
 send('对。'.repeat(20),'Sim. '.repeat(20));send('对。','Sim.');send('再来，再来！','De novo, de novo!');
 await tick();assert.deepEqual(s.texts.map(x=>x.m.translation),['Sim.','De novo, de novo!']);
});

for(const language of ['zh','pt'])test('WebRTC VAD gates only Soniox PCM and resumes after silence in '+language,async t=>{
 const s=harness(true,true);s.config.language=language;
 await s.api.start({getTracks:()=>[{stop(){assert.fail('call must remain live')}}]},s.config);
 t.after(()=>s.api.abort());
 const ws=s.sockets[0],send=a=>{for(let i=0;i<a.length;i+=128)s.nodes[0].port.onmessage({data:a.slice(i,i+128)});};
 const count=()=>ws.sent.reduce((n,b)=>n+(b.byteLength||0),0);
 const silence=new Float32Array(48000);
 const wav=fs.readFileSync('benchmarks/'+language+'.wav');
 const speech=Float32Array.from(new Int16Array(wav.buffer,wav.byteOffset+wav.indexOf('data')+8),v=>v/32768);
 send(silence);send(silence);await s.advance(5000);
 assert.equal(count(),0);assert.equal(JSON.parse(ws.sent.at(-1)).type,'keepalive');
 send(speech);assert.ok(count()>speech.length);
 send(silence);const bytes=count();send(silence);assert.equal(count(),bytes);
 send(speech);assert.ok(count()>bytes+speech.length);
 const stopping=s.api.stop();await tick();assert.equal(ws.sent.at(-1),'');
 ws.message({finished:true});await stopping;assert.equal(s.gaps.length,0);
});

test('English teacher keeps English source and Chinese translation separate',async()=>{
 const relay=createSonioxRelay({getKey:()=> 'test',fetcher:async()=>Response.json({api_key:'temporary'})});
 const room={id:'r',teacher_language:'en',student_language:'zh'};
 const {config}=await relay.session({id:'t',role:'teacher',language:'en'},room);
 assert.deepEqual(config.language_hints,['en','zh']);
 assert.equal(config.language_hints_strict,true);
 assert.deepEqual(config.translation,{type:'two_way',language_a:'en',language_b:'zh'});
 const student=await relay.session({id:'s',role:'student',language:'zh'},room);
 assert.deepEqual(student.config.translation,{type:'two_way',language_a:'zh',language_b:'en'});
 const s=harness(),a=s.api.accumulator((text,m)=>s.texts.push({text,...m}),p=>s.previews.push(p),true,null,config.translation);
 for(const final of [false,true])a.push({tokens:[token('Good morning',final),token('早上好',final,'translation'),...(final?[token('<end>')]:[])]});
 for(const line of [...s.previews,...s.texts]){assert.equal(line.text,'Good morning');assert.equal(line.translation,'早上好');}
 assert.equal(s.texts.length,1);
});

test('teacher and student can speak either language, including a late translation',()=>{
 for(const [language_a,language_b] of [['en','zh'],['zh','en']]){
  const events=[],drafts=[];
  const stream=harness().api.accumulator((text,m)=>events.push({text,...m}),d=>drafts.push(d),true,null,{type:'two_way',language_a,language_b});
  for(const [language,target,text,translation] of [['zh','en','可以了吗？','Is it ready?'],['en','zh','Yes, it is.','可以了。']]){
   const original={...token(text),language},translated={...token(translation,true,'translation'),language:target,source_language:language};
   stream.push({tokens:[original]});
   stream.push({tokens:[{...translated,is_final:false}]});
   stream.push({tokens:[translated,token('<end>')]});
   for(const e of [drafts.at(-2),drafts.at(-1),events.at(-1)]){
    assert.deepEqual([e.language,e.text,e.target,e.translation],[language,text,target,translation]);
   }
  }
  assert.equal(events.length,2);
 }
});

test('Portuguese microphone sends a single finalization request for stalled Chinese captions',async()=>{
 const relay=createSonioxRelay({getKey:()=> 'test-key',fetcher:async()=>Response.json({api_key:'temp'})});
 const s=harness(true);
 s.config.session=()=>relay.session({id:'s',language:'pt',role:'student'},{id:'r',teacher_language:'zh',student_language:'pt'});
 await s.api.start({},s.config);
 const ws=s.sockets[0],config=JSON.parse(ws.sent[0]);
 assert.equal(config.language_hints_strict,true);
 assert.deepEqual(config.language_hints,['pt']);
 assert.equal(config.translation.target_language,'zh');
 const audio=()=>s.nodes[0].port.onmessage({data:new Float32Array(1600)});
 const requests=()=>ws.sent.filter(item=>typeof item==='string'&&JSON.parse(item).type==='finalize').length;
 ws.message({tokens:[token('Bom dia'),token('<end>')]});
 await s.advance(1500);audio();assert.equal(requests(),0);
 await s.advance(150);audio();assert.equal(requests(),1);
 await s.advance(2000);audio();assert.equal(requests(),1);
 ws.message({tokens:[token('早上好',true,'translation'),token('<fin>',true,'translation')]});
 await tick();assert.equal(s.texts.length,1);
 assert.equal(s.texts[0].m.translation,'早上好');
 await s.advance(2000);audio();assert.equal(requests(),1);
 s.api.abort();
});
test('missing Chinese on one endpoint cannot take the following sentence translation',()=>{
 const s=harness(),a=s.api.accumulator((text,m)=>s.texts.push({text,...m}),()=>{},true,null,{type:'one_way',target_language:'zh'});
 a.push({tokens:[token('Primeira'),token('<end>')]});
 a.push({tokens:[token('Segunda'),token('第二',true,'translation'),token('<end>')]});
 assert.deepEqual(s.texts.map(t=>[t.text,t.translation]),[['Primeira',''],['Segunda','第二']]);
});
test('one failed write cannot block later bilingual results',async()=>{
 const s=harness(true);let n=0;
 s.config.text=async()=>{if(++n===1)throw Error('test')};
 await s.api.start({},s.config);
 for(const [a,b] of [['早上好','Bom dia'],['晚安','Boa noite']])s.sockets[0].message({tokens:[token(a),token(b,true,'translation'),token('<end>')]});
 await tick();assert.equal(n,2);s.api.abort();
});


test('finals reach the application in order without a network head-of-line block',async()=>{
 const s=harness(true);let release;
 const wait=new Promise(resolve=>release=resolve);
 const arrivals=[];
 s.config.text=t=>{arrivals.push(t);if(t==='First')return wait;};
 await s.api.start({},s.config);
 const ws=s.sockets[0];
 for(const word of ['First','Second','Third'])ws.message({tokens:[token(word),token('Traduzido',true,'translation'),token('<end>')]});
 assert.deepEqual(arrivals,['First','Second','Third']);
 const drained=s.api.stop();ws.message({finished:true});release();await drained;
});
test('detached stop drains pre-mute results without interrupting the next microphone session',async()=>{
 const s=harness(true);
 await s.api.start({},s.config);
 const old=s.sockets[0],done=s.api.stop({detach:true});
 assert.equal(s.nodes[0].port.onmessage,null);
 s.api.abort({keepPrepared:true});
 await s.api.start({},s.config);
 const fresh=s.sockets[1];
 fresh.message({tokens:[token('Next'),token('Novo',true,'translation'),token('<end>')]});
 old.message({tokens:[token('Before'),token('Antes',true,'translation')],finished:true});
 await done;
 assert.deepEqual(s.texts.map(t=>[t.t,t.m.turn]),[['Next','2.1'],['Before','1.1']]);
 assert.equal(fresh.readyState,1);assert.equal(s.intervals.size,1);
 s.api.abort();assert.equal(s.intervals.size,0);
});
test('privacy abort cancels detached drains and discards late tokens',async()=>{
 const s=harness(true);await s.api.start({},s.config);
 const old=s.sockets[0],done=s.api.stop({detach:true});
 s.api.abort();
 old.message({tokens:[token('Old'),token('Antes',true,'translation')],finished:true});
 await assert.rejects(done);
 assert.equal(s.texts.length,0);assert.equal(old.readyState,3);assert.equal(s.intervals.size,0);
});
for(const [language_a,language_b] of [['zh','en'],['en','zh']])test('progressive punctuation, pauses and missing translation delimit '+language_a+' ⇄ '+language_b,async()=>{
 const s=harness(true);
 const a=s.api.accumulator((t,m)=>s.texts.push({t,...m}),p=>s.previews.push(p),true,null,{type:'two_way',language_a,language_b});
 const en=(text,translation=false)=>({...token(text,true,translation?'translation':'original'),language:'en',source_language:'zh'});
 const zh=(text,translation=false)=>({...token(text,true,translation?'translation':'original'),language:'zh',source_language:'en'});
 a.push({tokens:[en('Today.'),zh('今天。',true)]});
 a.push({tokens:[zh('你好吗？'),en('How are you?',true)]});
 assert.deepEqual(s.texts.map(t=>[t.language,t.target,t.t,t.translation]),[['en','zh','Today.','今天。'],['zh','en','你好吗？','How are you?']]);
 a.push({tokens:[en('Wait')]});
 assert.equal(a.needsFinalize(1500),false);
 assert.equal(a.needsFinalize(1610),true);assert.equal(a.needsFinalize(3000),false);
 a.push({tokens:[zh('等待',true),token('<fin>')]});
 await s.advance(5000);
 a.push({tokens:[zh('你好'),en('Hello',true)]});
 assert.equal(a.needsFinalize(5450,300),false);assert.equal(a.needsFinalize(5450,390),true);
 a.push({tokens:[token('<fin>')]});
 assert.equal(s.texts[3].t,'你好');
});
test('one request at six seconds and a stable-source fallback at ten, without translating the next utterance by mistake',async()=>{
 const s=harness(true);
 const a=s.api.accumulator((t,m)=>s.texts.push({t,...m}),()=>{},true,null,{type:'two_way',language_a:'en',language_b:'zh'});
 a.push({tokens:[token('First')]});
 for(let n=1;n<=5;n++){await s.advance(1000);a.push({tokens:[token(' more')]});assert.equal(a.needsFinalize(n*1000),false);}
 assert.equal(a.needsFinalize(6000),true);
 assert.equal(a.needsFinalize(9000),false);
 a.needsFinalize(10000);
 assert.equal(s.texts.length,1);assert.equal(s.texts[0].translation,'');
 a.push({tokens:[token('最早',true,'translation'),token('<fin>')]});
 a.push({tokens:[token('Second'),token('第二',true,'translation'),token('<end>')]});
 assert.equal(s.texts[1].translation,'第二');assert.ok(s.notes.includes('asr_late_translation'));
});
test('long finalized bursts split around readable breaks and preserve every word and unique ID',()=>{
 const s=harness(),a=s.api.accumulator((t,m)=>s.texts.push({t,...m}),()=>{});
 const t=Array.from({length:72},(_,i)=>'example'+i+'.').join(' '),tr=Array.from({length:72},(_,i)=>'例子'+i+'。').join('');
 a.push({tokens:[token(t),token(tr,true,'translation'),token('<end>')]});
 assert.ok(s.texts.length>2);assert.ok(s.texts.every(r=>r.t.length<280&&r.translation.length<280));
 assert.equal(s.texts.map(r=>r.t).join(' '),t);assert.equal(s.texts.map(r=>r.translation).join(''),tr);
 assert.equal(new Set(s.texts.map(r=>r.turn)).size,s.texts.length);
});
test('independent streams retract provisional loops, including numbers, then recover on real speech',()=>{
 for(const bad of ['920 920 920 920 920 920','四十五，'.repeat(8),'Tạm biệt. '.repeat(7),'Один два. '.repeat(9),'안녕하세요. '.repeat(7),'ลูกค้า'.repeat(9),'123'.repeat(12)]){
  const s=harness(),a=s.api.accumulator((t,m)=>s.texts.push({t,...m}),d=>s.previews.push(d));
  a.push({tokens:[token('Incomplete',false)]});
  a.push({tokens:[token(bad,false)]});
  assert.equal(s.previews.at(-1).text,'',bad);
  a.push({tokens:[token(bad),token('x',true,'translation'),token('<end>')]});
  assert.equal(s.texts.length,0,bad);
  a.push({tokens:[token('Hello'),token('你好',true,'translation'),token('<end>')]});
  assert.equal(s.texts[0].t,'Hello');assert.ok(s.notes.includes('asr_retracted'));
 }
});
test('fast number hallucinations are removed but paced numbers and deliberate drills are retained',()=>{
 const s=harness(),a=s.api.accumulator((t,m)=>s.texts.push({t,...m}),()=>{});
 function say(t,end_ms){a.push({tokens:[{...token(t),start_ms:0,end_ms},token('OK',true,'translation'),token('<end>')]});}
 say('火 火 火 火 火',450);say('si si si si si',500);
 say('400 400 400 400',180);say('400 400 400 400',6000);
 say('Please repeat: yes yes yes yes yes yes.',700);
 say('My number is 111111111111.',400);
 say('One two three four five.',150);
 assert.deepEqual(s.texts.map(x=>x.t),['400 400 400 400','Please repeat: yes yes yes yes yes yes.','My number is 111111111111.','One two three four five.']);
 assert.ok(s.notes.includes('asr_loop_number'));assert.ok(s.notes.includes('asr_loop_rate'));
});
test('translation-only loop rolls back bad provisional text and keeps the original for fallback',()=>{
 const s=harness(),a=s.api.accumulator((t,m)=>s.texts.push({t,...m}),d=>s.previews.push(d));
 a.push({tokens:[token('Today',false),token('Sim',false,'translation')]});
 a.push({tokens:[token('Today'),token('Sim. '.repeat(16),true,'translation'),token('<end>')]});
 assert.ok(s.previews.some(d=>!d.text));assert.equal(s.texts[0].t,'Today');assert.equal(s.texts[0].translation,'');
 assert.ok(s.notes.includes('asr_loop_translation'));
});
test('temporal repetition triggers an isolated recognition restart, not a call interruption',async()=>{
 const s=harness(true);
 await s.api.start({getTracks:()=>[{stop(){assert.fail('call must keep going');}}]},s.config);
 const ws=s.sockets[0];
 for(let i=0;i<8;i++){
  ws.message({tokens:[token('five'),token('cinco',true,'translation'),token('<end>')]});await s.advance(250);
 }
 assert.ok(s.notes.includes('asr_loop_temporal'));assert.ok(s.notes.includes('asr_loop_retry'));assert.equal(ws.readyState,3);
 await s.advance(2000);assert.equal(s.sockets.length,2);s.api.abort();
});
test('time-aligned digital silence suppresses spurious speech outside Mandarin',async()=>{
 const s=harness(true);s.config.language='fr';await s.api.start({},s.config);
 s.nodes[0].port.onmessage({data:new Float32Array(3200)});
 s.sockets[0].message({tokens:[{...token('Oui'),start_ms:0,end_ms:200},token('Sim',true,'translation'),token('<end>')]});
 assert.equal(s.texts.length,0);assert.ok(s.notes.includes('asr_quiet'));s.api.abort();
});
