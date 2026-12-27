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
