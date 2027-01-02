import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source=fs.readFileSync(new URL('./dist/room.js',import.meta.url),'utf8');
function setup(remote=true){
  const elements=new Map(),requests=[],captions=[];
  const element=id=>{if(!elements.has(id))elements.set(id,{hidden:false,textContent:''});return elements.get(id)};
  let unavailable=false,downloads=0;
  const window={captionUI:{set(...args){captions.push(args)}}};
  Object.defineProperty(window,'Translator',{get(){downloads++;throw new Error('Browser translation must not be accessed')}});
  const context={window,liveCaptions:{has:()=>false,cachedTranslate:(s,t,text,run)=>run()},state:{teacherLanguage:'zh',studentLanguage:'pt'},profile:{remoteTranslation:remote},viewLang:'pt',names:{zh:'中文 — Mandarim',pt:'Português'},translators:new Map(),records:new Map(),translationLanes:new Map(),translationQueue:Promise.resolve(),$:element,
    recordRole:record=>record.data.role,latestRecord:role=>[...context.records.values()].filter(record=>record.data.role===role).at(-1),
    api:async(action,body)=>{requests.push({action,body});if(unavailable)throw new Error('Servidor de tradução indisponível.');return {text:'Olá. Quantas letras tem a palavra “carro”?' };}};
  vm.createContext(context);
  vm.runInContext(source.slice(source.indexOf('const privateTurns='),source.indexOf('const liveCaptions=window.liveCaptionFactory')),context);
  vm.runInContext(fs.readFileSync(new URL('./dist/language-routing.js',import.meta.url),'utf8'),context);
  vm.runInContext(source.slice(source.indexOf('function configureTranslationUI('),source.indexOf("$('prepareTranslate').onclick=")),context);
  vm.runInContext(source.slice(source.indexOf('function captionLines('),source.indexOf('async function exportTranscript(')),context);
  return {context,element,requests,captions,downloads:()=>downloads,setOffline:value=>unavailable=value};
}
function record(text='你好。“汽车”这个词有几个字？'){
  return {data:{id:'1',language:'zh',role:'teacher',name:'Teacher',text,kind:'speech'},node:{textContent:''},translations:{}};
}

test('slow retry from one student never holds ready pairs or another student',async()=>{
 const {context:c}=setup();
 c.setTimeout=setTimeout;c.state.you={id:'local',role:'teacher'};
 const calls=[];
 c.api=async(_,{text})=>{
  calls.push(text);
  if(text==='甲'&&calls.length===1)throw Error('timeout');
  return {text:text==='乙'?'Segundo':'Primeiro'};
 };
 const records=['甲','乙','丙'].map((word,i)=>{
  const r=record(word);Object.assign(r.data,{id:String(i),memberId:i===1?'student2':'student1',role:'student'});
  c.records.set(r.data.id,r);return r;
 });
 records[2].translations.pt='Terceiro';
 const delayed=c.queueTranslation(records[0]);
 await Promise.all([c.queueTranslation(records[1]),c.queueTranslation(records[2])]);
 assert.equal(records[1].translations.pt,'Segundo');
 assert.equal(records[2].node.textContent,'Terceiro');
 assert.equal(records[0].translations.pt,undefined);
 await delayed;
 assert.equal(records[0].translations.pt,'Primeiro');
 assert.deepEqual(calls,['甲','乙','甲']);
});
test('remote translation starts without browser Translator or preparation',async()=>{
  const s=setup();s.context.configureTranslationUI();
  assert.equal(s.element('prepareTranslate').hidden,true);
  assert.equal(s.element('quickTranslate').hidden,true);
  assert.match(s.element('translationPrivacy').textContent,/conexão protegida.+criptografada/);
  const r=record();s.context.records.set(r.data.id,r);await s.context.queueTranslation(r);
  assert.equal(s.downloads(),0);assert.equal(s.requests.length,1);
  assert.equal(s.requests[0].action,'translate');
  assert.equal(s.requests[0].body.text,r.data.text);assert.equal(s.requests[0].body.source,'zh');assert.equal(s.requests[0].body.target,'pt');
  assert.equal(r.translations.pt,'Olá. Quantas letras tem a palavra “carro”?');
  assert.equal(r.node.textContent,r.translations.pt);assert.equal(s.captions.at(-1)[1],r.translations.pt);
});

test('server failure preserves original and exposes retry without downloading fallback',async()=>{
  const s=setup(),r=record();s.context.records.set(r.data.id,r);s.setOffline(true);
  await s.context.queueTranslation(r);
  assert.equal(s.downloads(),0);assert.match(r.node.textContent,/original preservado/);
  assert.equal(s.captions.at(-1)[1],r.data.text);assert.equal(s.element('quickTranslate').hidden,false);
  assert.equal(r.translations.pt,undefined);
  s.setOffline(false);await s.context.queueTranslation(r);
  assert.equal(s.requests.length,2);assert.equal(s.downloads(),0);assert.equal(s.element('quickTranslate').hidden,true);
  assert.equal(r.translations.pt,'Olá. Quantas letras tem a palavra “carro”?');
});

test('same-language text stays local and remote translator is reused',async()=>{
  const s=setup();const identity=await s.context.getTranslator('pt','pt');
  assert.equal(await identity.translate('Texto original.'),'Texto original.');assert.equal(s.requests.length,0);
  const first=await s.context.getTranslator('zh','pt'),second=await s.context.getTranslator('zh','pt');
  assert.equal(first,second);assert.equal(s.downloads(),0);
});

test('empty server response is rejected without replacing original text',async()=>{
  const s=setup(),r=record();s.context.records.set(r.data.id,r);s.context.api=async()=>({text:'  '});
  await s.context.queueTranslation(r);
  assert.equal(r.translations.pt,undefined);assert.equal(s.captions.at(-1)[1],r.data.text);
  assert.equal(s.element('translationStatus').textContent,'Tradução indisponível · original preservado');
});


test('speaker sees their original first and the other assigned language underneath',async()=>{
 const s=setup();s.context.viewLang='zh';const r=record();s.context.records.set(r.data.id,r);await s.context.queueTranslation(r);
 const shown=s.captions.at(-1);assert.equal(shown[1],r.data.text);assert.equal(shown[2],r.translations.pt);assert.equal(shown[6].primary,'zh');assert.equal(shown[6].secondary,'pt');assert.equal(s.requests[0].body.target,'pt');
});
test('listener sees translation first and unchanged source underneath',async()=>{
 const s=setup();const r=record();s.context.records.set(r.data.id,r);await s.context.queueTranslation(r);
 const shown=s.captions.at(-1);assert.equal(shown[1],r.translations.pt);assert.equal(shown[2],r.data.text);assert.equal(shown[6].primary,'pt');assert.equal(shown[6].secondary,'zh');
});


test('recognition gaps remain in history without replacing speech captions or calling translation',async()=>{
 const s=setup();const speech=record();s.context.records.set(speech.data.id,speech);await s.context.queueTranslation(speech);
 const captionCount=s.captions.length,requestCount=s.requests.length;
 const gap={...record('Trecho omitido'),data:{...record().data,id:'gap',kind:'gap'}};
 s.context.records.set('gap',gap);await s.context.queueTranslation(gap);
 assert.equal(s.captions.length,captionCount);assert.equal(s.requests.length,requestCount);assert.match(gap.node.textContent,/Interrupção/);
});


test('long Chinese translation is split into bounded requests and rejoined',async()=>{
 const s=setup();const tr=await s.context.getTranslator('pt','zh');await tr.translate('Uma frase de aula para tradução. '.repeat(20));
 assert.ok(s.requests.length>1);assert.ok(s.requests.every(r=>r.body.text.length<=160));
});

test('each viewer sees their own language first regardless of who spoke English or Mandarin',()=>{
 const {context:c}=setup();c.state={teacherLanguage:'en',studentLanguage:'zh'};
 for(const viewer of ['en','zh']){
  c.viewLang=viewer;
  for(const [src,text,tr] of [['zh','你好','Hello'],['en','Hello','你好']]){
   const lines=c.captionLines(src,text,tr);
   assert.deepEqual([lines.primaryLanguage,lines.text,lines.secondaryLanguage,lines.original],
    viewer==='en'?['en','Hello','zh','你好']:['zh','你好','en','Hello']);
  }
 }
});

test('private captions keep the typed chat available without rendering speech to students',async()=>{
 const {context:c,captions,requests}=setup();
 const messages=[];
 c.window.conversationUI={record:data=>messages.push(data.text)};
 c.state.lesson={captionsAudience:'teacher',captionsRevision:1};
 c.state.you={role:'student'};
 await c.queueTranslation(record('private'));
 const chat=record('hi');chat.data.kind='typed';
 await c.queueTranslation(chat);
 assert.deepEqual(messages,['hi']);
 assert.equal(requests.length,0);assert.equal(captions.length,0);
 c.state.you.role='teacher';
 const speech=record('private');c.records.set(speech.data.id,speech);
 await c.queueTranslation(speech);
 assert.equal(captions.at(-1)[2],'private');
 assert.equal(captions.at(-1)[1],speech.translations.pt);
});

test('a failing data channel does not prevent delivery to the next participant',async()=>{
 const {context:c}=setup();
 const sent=[];
 c.state.you={id:'s',role:'student'};c.finished=false;
 c.window.roomSecurity={encode:async body=>body};c.window.liveCaptionFactory={create:cfg=>cfg};
 c.crypto={randomUUID:()=> 'turn-client'};
 c.peers=new Map(['one','two'].map(id=>[id,{member:{id,role:'student'},captions:{readyState:'open',bufferedAmount:0,send:()=>{if(id==='one')throw Error('disconnected');sent.push(id);}}}]));
 const start=source.indexOf('const liveCaptions=window.liveCaptionFactory');
 const code=source.slice(start,source.indexOf('\n});',start)+4);
 vm.runInContext('let previewSend=Promise.resolve();'+code.replace('const liveCaptions=', 'liveCaptions='),c);
 c.liveCaptions.send({turnId:'first'});
 await vm.runInContext('previewSend',c);
 assert.deepEqual(sent,['two']);
});
test('private previews only go to the teacher, even across audience changes',async()=>{
 const {context:c}=setup();
 const sent=[];
 c.state.lesson={captionsAudience:'teacher',captionsRevision:1};
 c.state.you={id:'s',role:'student'};
 c.window.roomSecurity={encode:async body=>body};
 c.window.liveCaptionFactory={create:config=>config};
 c.crypto={randomUUID:()=> 'turn-client'};
 c.finished=false;
 c.peers=new Map(['student','teacher'].map(role=>[role,{member:{role},captions:{readyState:'open',bufferedAmount:0,send:()=>sent.push(role)}}]));
 const start=source.indexOf('const liveCaptions=window.liveCaptionFactory');
 const code=source.slice(start,source.indexOf('\n});',start)+4);
 vm.runInContext('let previewSend=Promise.resolve();'+code.replace('const liveCaptions=', 'liveCaptions='),c);
 c.liveCaptions.send({turnId:'first'});
 await vm.runInContext('previewSend',c);
 assert.deepEqual(sent,['teacher']);
 c.state.you.role='teacher';sent.length=0;
 c.liveCaptions.send({turnId:'private'});
 c.state.lesson={captionsAudience:'all',captionsRevision:2};
 c.liveCaptions.send({turnId:'private'});
 await vm.runInContext('previewSend',c);
 assert.deepEqual(sent,[]);
 c.peers.delete('teacher');
 c.liveCaptions.send({turnId:'public'});
 await vm.runInContext('previewSend',c);
 assert.deepEqual(sent,['student']);
});
