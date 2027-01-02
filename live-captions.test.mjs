import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const tick=()=>new Promise(r=>setImmediate(r));
test('confirmed pairs can travel without a database round trip and reject mismatched speakers',()=>{
 const window={},rows=[],wire=[];
 vm.runInNewContext(fs.readFileSync('dist/live-captions.js','utf8'),{window,setTimeout,clearTimeout});
 const student={id:'s',language:'en'},teacher={id:'t',language:'zh'};
 const opts={target:s=>s==='en'?'zh':'en',send:p=>wire.push(p),commit:(m,p)=>rows.push([m.id,p.text,p.translated])};
 const speaker=window.liveCaptionFactory.create({...opts,self:()=>student});
 const listener=window.liveCaptionFactory.create({...opts,self:()=>teacher});
 const turn={liveTurnId:'abc',clientId:'feefeb12-9692-4fe3-a40d-7d46103c4084',text:'Hello',translations:{zh:'你好'},capturedAt:new Date().toISOString()};
 speaker.complete(turn,2);
 listener.receive(teacher,wire[0]);listener.receive(student,{...wire[0],clientId:'bad'});
 listener.receive(student,wire[0]);listener.confirmed('s','abc');listener.receive(student,wire[0]);
 assert.deepEqual(rows,[['s','Hello','你好']]);
 speaker.close();listener.close();
});
test('a pending final can recover its exact earlier pair after a later turn, until retracted',()=>{
 const {manager,student}=setup();
 const p={kind:'draft',turnId:'a',revision:1,language:'pt',target:'zh',text:'Maçã',translated:'苹果'};
 manager.receive(student,p);
 manager.receive(student,{...p,revision:2,turnId:'b',text:'Café',translated:'咖啡'});
 assert.equal(manager.exactPreview(student.id,'a','pt','Maçã'),'苹果');
 assert.equal(manager.exactPreview(student.id,'a','pt','Café'),undefined);
 manager.receive(student,{...p,revision:3,kind:'retract',text:''});
 assert.equal(manager.exactPreview(student.id,'a','pt','Maçã'),undefined);
 manager.resetPeer(student.id);
 assert.equal(manager.exactPreview(student.id,'b','pt','Café'),undefined);
 manager.close();
});
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return {promise,resolve,reject}};
function setup(){
 const window={},sent=[],shown=[],restored=[],requests=[],timers=new Map();let clock=0;
 vm.runInNewContext(fs.readFileSync('dist/live-captions.js','utf8'),{window,setTimeout,clearTimeout,Date,Promise,Map,Set});
 const me={id:'teacher',role:'teacher',language:'zh'},student={id:'student',role:'student',language:'pt'};
 const manager=window.liveCaptionFactory.create({self:()=>me,target:l=>l==='zh'?'pt':'zh',send:p=>sent.push(p),render:(m,p)=>shown.push({...p}),restore:(...a)=>restored.push(a),setTimer:f=>{const id=++clock;timers.set(id,()=>{timers.delete(id);f()});return id},clearTimer:id=>timers.delete(id),translate:(source,target,text)=>manager.cachedTranslate(source,target,text,()=>{const d=deferred();requests.push({text,...d});return d.promise})});
 return {manager,me,student,sent,shown,restored,requests,timers};
}
test('live captions keep latest raw preview while enriching it with slower translated context',async()=>{
 const s=setup();s.manager.preview('你好','one');await tick();s.manager.preview('你好同学','one');s.manager.preview('你好同学们','one');
 assert.equal(s.shown.at(-1).text,'你好同学们');assert.equal(s.requests.length,1);
 s.requests[0].resolve('Olá');await tick();assert.equal(s.shown.at(-1).text,'你好同学们');assert.equal(s.shown.at(-1).translationSource,'你好');assert.equal(s.shown.at(-1).translated,'Olá');assert.equal(s.requests.length,2);assert.equal(s.requests[1].text,'你好同学们');
 s.manager.confirmed(s.me.id,'one');s.requests[1].resolve('Olá turma');await tick();assert.equal(s.manager.has('teacher'),false);assert.equal(s.shown.at(-1).translated,'Olá');s.manager.close();
});
test('sealing a turn drops its pending preview, shares final result and reuses an identical in-flight translation',async()=>{
 const s=setup();s.manager.preview('你好','one');await tick();s.manager.preview('你好同学','one');s.manager.seal('one');s.manager.final('你好','one');
 s.requests[0].resolve('Olá');await tick();assert.equal(s.requests.length,1);assert.ok(s.sent.some(p=>p.kind==='final-translation'&&p.translated==='Olá'));
 s.manager.preview('下一句','two');await tick();assert.equal(s.requests.length,1);s.manager.settled('one');await tick();assert.equal(s.requests.length,2);s.requests[1].resolve('Próxima');await tick();s.manager.close();
});
test('received final translation resolves a peer wait without another model request',async()=>{
 const s=setup(),packet={kind:'final-wait',turnId:'student:1',revision:2,language:'pt',target:'zh',text:'Bom dia'};
 s.manager.receive(s.student,packet);let calls=0;const result=s.manager.cachedTranslate('pt','zh','Bom dia',()=>{calls++;return 'wrong'},s.student.id);
 s.manager.receive(s.student,{...packet,kind:'final-translation',translated:'早上好'});
 assert.equal(await result,'早上好');assert.equal(calls,0);assert.equal(s.restored.at(-1)[1],'student:1');assert.equal(s.timers.size,0);s.manager.close();
});
test('expired peer wait falls back, malformed packets are ignored and confirmed old turns cannot erase a newer preview',async()=>{
 const s=setup(),p={kind:'draft',turnId:'a',revision:1,language:'pt',target:'zh',text:'Oi'};
 for(const wrong of [{...p,language:'zh'},{...p,target:'pt'},{...p,text:{html:'x'}},{...p,revision:NaN},{...p,translated:'a'.repeat(3501)}])s.manager.receive(s.student,wrong);
 assert.equal(s.shown.length,0);s.manager.receive(s.student,p);s.manager.receive(s.student,{...p,turnId:'b',revision:3,text:'Novo'});s.manager.confirmed(s.student.id,'a');s.manager.receive(s.student,{...p,revision:2});assert.equal(s.shown.at(-1).text,'Novo');
 s.manager.receive(s.student,{...p,kind:'final-wait',turnId:'c',text:'Tarde',revision:4});let calls=0;const result=s.manager.cachedTranslate('pt','zh','Tarde',()=>{calls++;return '下午'},s.student.id);
 [...s.timers.values()].at(-1)();assert.equal(await result,'下午');assert.equal(calls,1);s.manager.close();assert.equal(s.timers.size,0);
});
test('confirmed source cannot resurrect through a late translated draft; independent translations run concurrently and duplicates coalesce',async()=>{
 const s=setup(),a=deferred();let calls=0;
 const first=s.manager.cachedTranslate('zh','pt','a',()=>{calls++;return a.promise});const repeated=s.manager.cachedTranslate('zh','pt','a',()=>{throw Error('duplicate')});const second=s.manager.cachedTranslate('pt','zh','b',()=>{calls++;return '乙'});
 await tick();assert.equal(calls,2);a.resolve('A');assert.equal(await first,'A');assert.equal(await repeated,'A');assert.equal(await second,'乙');assert.equal(calls,2);
 s.manager.confirmed(s.student.id,'old');s.manager.receive(s.student,{kind:'draft',turnId:'old',revision:5,language:'pt',target:'zh',text:'Oi',translated:'你好'});assert.equal(s.shown.length,0);s.manager.close();
});

test('a reconnected peer can restart its revision counter without stale captions blocking it',()=>{
 const s=setup(),p={kind:'draft',turnId:'old-session',revision:80,language:'pt',target:'zh',text:'Antes'};
 s.manager.receive(s.student,p);s.manager.resetPeer(s.student.id);assert.equal(s.manager.has('student'),false);s.manager.receive(s.student,{...p,turnId:'new-session',revision:1,text:'Depois'});assert.equal(s.shown.at(-1).text,'Depois');s.manager.close();
});

test('Soniox can replace stale translations and withdraw a rejected preview on both ends',()=>{
 const a=setup(),b=setup();
 for(const [text,tr] of [['你好','Olá'],['你好啊',''],['',''],['圣诞节','Natal']]){
  a.manager.supplied(text,tr,'a');b.manager.receive(a.me,a.sent.at(-1));
 }
 for(const side of [a,b]){
  assert.equal(side.shown[1].translated,'');assert.equal(side.restored.length,1);
  assert.equal(side.shown.at(-1).translated,'Natal');side.manager.close();
 }
});

test('English teacher speaking Mandarin shares the same two lines with the student',()=>{

 const rooms=[];
 for(const [me,other] of [['en','zh'],['zh','en']]){
  const window={};vm.runInNewContext(fs.readFileSync('dist/live-captions.js','utf8'),{window,setTimeout,clearTimeout});
  const peer={id:me,language:me},seen=[];
  const api=window.liveCaptionFactory.create({self:()=>peer,target:x=>x===me?other:me,render:(_,d)=>seen.push(d),send:p=>rooms[1].api.receive(peer,JSON.parse(JSON.stringify(p)))});
  rooms.push({api,seen});
 }
 rooms[0].api.supplied('可以了吗？','Is it ready?','1','zh');
 for(const {api,seen} of rooms){
  assert.equal(seen[0].spokenLanguage,'zh');assert.equal(seen[0].text,'可以了吗？');assert.equal(seen[0].translated,'Is it ready?');api.close();
 }
});

test('Chinese preview survives empty revisions only for the same student, source and turn',()=>{
 const {manager,student,shown}=setup();
 const initial={kind:'draft',turnId:'t',revision:1,text:'Bom dia',translated:'早上好',language:'pt',target:'zh'};
 manager.receive(student,initial);
 manager.receive(student,{...initial,revision:2,translated:''});
 assert.equal(shown.at(-1).translated,'早上好');
 assert.equal(manager.exactPreview(student.id,'t','pt','Bom dia'),'早上好');
 for(const args of [['other','t','pt','Bom dia'],[student.id,'u','pt','Bom dia'],[student.id,'t','pt','Boa noite']])assert.equal(manager.exactPreview(...args),undefined);
 manager.receive(student,{...initial,revision:3,text:'Boa noite',translated:''});
 assert.equal(shown.at(-1).translated,'');
 manager.close();
});
