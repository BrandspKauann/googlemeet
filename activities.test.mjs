import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync('dist/room.js','utf8');
const section=(start,end)=>source.slice(source.indexOf(start),source.indexOf(end,source.indexOf(start)+start.length));
test('English stays first for the teacher, translated Mandarin first for the learner',()=>{
 const env={state:{teacherLanguage:'en',studentLanguage:'zh'},viewLang:'en'};
 vm.runInNewContext(section('function translationTarget','function updateRemoteTranslationStatus')+section('function captionLines','function queueTranslation'),env);
 const lines=()=>env.captionLines('en','Hello','你好');
 assert.equal(lines().text,'Hello');assert.equal(lines().original,'你好');
 env.viewLang='zh';assert.equal(lines().text,'你好');assert.equal(lines().original,'Hello');
});
test('personal pause aborts just the teacher recognizer, leaves microphone live and can resume',()=>{
 const elements={};const el=id=>elements[id]??={before(){},append(){},setAttribute(){}};
 const calls=[];
 const context={state:{you:{role:'teacher',status:'accepted',id:'T'}},roomId:'test',finished:false,closing:false,
  document:{createElement:()=>({setAttribute(){}})},$:el,sessionStorage:{setItem(){}},window:{speechEngine:{abort:()=>calls.push('abort')}},
  audioStream:{active:true},cancelRecognitionStart(){},liveCaptions:{discardOwnDraft:()=>calls.push('discard')},
  speechGrouper:{abort(){}},toast(){},startRecognition:async()=>calls.push('resume')};
 vm.runInNewContext(section('let voicePolicy,personalPause','function pausePaidRecognition')+';this.click=pauseButton.onclick;',context);
 context.click();assert(context.pausedTeacher());assert(context.audioStream.active);assert.deepEqual(calls,['abort','discard']);
 context.click();assert(!context.pausedTeacher());assert.deepEqual(calls,['abort','discard','resume']);
 context.state.you.role='student';context.click();assert.equal(calls.length,3);
});

test('slide control is cleared when sharing changes and cannot control another presentation',()=>{
 const activities=fs.readFileSync('dist/activities.js','utf8');
 const between=(a,b)=>activities.slice(activities.indexOf(a),activities.indexOf(b,activities.indexOf(a)));
 const student={id:'S',role:'student',status:'accepted'};
 const room={you:{id:'T',status:'accepted'},online:[student],connected:()=>true,presenter:{id:'T',media:{shareKey:'first'}}};
 const moves=[];
 const context={room,teacher:()=>true,slides:{deck:()=>({index:0,count:4,links:[]})},crypto,dead:false,
  publishDeck(){},nav(){},pupils:()=>[student],buttonLabel(){},move:p=>moves.push(p)};
 vm.runInNewContext('let page,grant,received,shown;'+between(' function ownDeck()', ' function nav()')+
  between(' function receive(member,p)', ' function peerReady(')+between(' function sync(value)', ' function destroy()')+
  'this.allow=()=>{grant="S";pageChanged();return page.id;};this.current=()=>[page?.key,grant];',context);
 context.sync(room);
 const send=(id,seq)=>context.receive(student,{op:'move',id,seq,step:1});
 const first=context.allow();
 send(first,1);assert.equal(moves.length,1);
 room.presenter.media.shareKey='next';
 send(first,2);assert.equal(moves.length,1);
 context.sync(room);
 assert.equal(context.current()[0],'next');assert.equal(context.current()[1],null);
 const next=context.allow();
 send(first,3);assert.equal(moves.length,1);
 send(next,1);assert.equal(moves.length,2);
 room.presenter=null;context.sync(room);
 assert.equal(context.current()[0],undefined);assert.equal(context.current()[1],null);
});
