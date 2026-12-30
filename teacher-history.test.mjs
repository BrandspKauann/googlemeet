import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';
import {readHistory} from './cloud/history.mjs';
import {PGlite} from '@electric-sql/pglite';

const run = (file, env) => vm.runInNewContext(fs.readFileSync(new URL('./dist/' + file + '.js', import.meta.url), 'utf8'), env);
const settle = () => new Promise(resolve => setImmediate(resolve));
function browser() {
  const nodes = new Map(), saved = new Map();
  function createElement(tag) {
    return {
      tag, textContent:'', value:'', children:[], dataset:{},
      append(...children) { this.children.push(...children); },
      replaceChildren(...children) { this.children = children.flatMap(el => el.tag === 'fragment' ? el.children : el); },
      setAttribute(key,value) { this[key] = value; },
      addEventListener(event, fn) { this['on'+event] = fn; },
      click(){this.onclick?.();},
      querySelector(){return createElement('button');},
      closest(){return this;}
    };
  }
  const $ = id => {
    if (!nodes.has(id)) nodes.set(id, createElement('div'));
    return nodes.get(id);
  };
  const document = {
    documentElement:{lang:'zh-CN'}, getElementById:$, createElement, querySelectorAll:()=>[],
    createDocumentFragment:()=>createElement('fragment')
  };
  const localStorage = {getItem:key => saved.get(key) || null, setItem:(key,value) => saved.set(key,value)};
  return {$, document, window:{addEventListener(){}}, saved, localStorage};
}

test('teacher languages are local, reusable and scoped by account without saving personal details', async () => {
  const env = browser(), {window, saved, $} = env;
  const source = $('teacherLanguage'), target = $('targetLanguage');
  source.options = target.options = ['zh','pt','yue','en'].map(value => ({value}));
  run('dueto',{...env,roomId:null,crypto:webcrypto,TextEncoder,MutationObserver:class {observe(){}}});
  const preferences = window.lessonPreferences;
  await preferences.signIn('One@example.test');
  assert.deepEqual([source.value,target.value],['zh','pt']);
  target.value='yue';target.onchange();
  await preferences.remember();
  assert.deepEqual([...saved.values()],['["zh","yue"]']);
  assert.doesNotMatch([...saved.keys()][0], /one|@|example/);
  await preferences.signIn('two@example.test');
  assert.equal(target.value,'pt');
  await preferences.signIn('one@example.test');
  assert.equal(target.value,'yue');
  assert.equal($('yueHint').hidden,false);
  const reset = source.children[0];
  target.value='en';target.onchange();
  assert.equal(reset.disabled,false);
  reset.click();
  assert.equal(target.value,'yue');
  assert.equal(reset.disabled,true);
});

const room = {id:'a'.repeat(48),title:'Conversação',teacher_language:'zh',student_language:'pt',students:['João','安'],started_at:'2026-01-01T10:00:00Z',ended_at:'2026-01-01T10:50:00Z'};
const second = {...room,id:'b'.repeat(48),title:'Pronúncia',ended_at:null};
async function history({locked=false, delay, status=200}={}) {
  const env = browser(), {$,window} = env;
  const calls = [], downloads = [];
  env.localStorage.setItem('aulaInterfaceLanguage','pt');
  window.roomSecurity = {openHistory:async id=>{
    if (locked || id===second.id) return null;
    return async row => {if (delay) await delay; return row.payload;};
  }};
  const records = [
    {cursor:'1',payload:{at:room.started_at,kind:'speech',language:'zh',name:'Lin',text:'早上好',rawText:'RAW TEXT',translations:{pt:'Bom dia'}}},
    {cursor:'2',payload:{at:room.ended_at,kind:'gap',text:'PRIVATE ERROR',name:'Technical details',translations:{pt:'PRIVATE ERROR'}}}
  ];
  async function fetch(path) {
    calls.push(path);
    if (path === '/api/history?offset=0') return {ok:true,json:async()=>({rooms:[room,second],more:false})};
    const index = path.endsWith('after=0') ? 0 : 1;
    return {ok:status===200,status,json:async()=>({rows:[records[index]],more:index===0})};
  }
  const URL = {createObjectURL(blob){downloads.push(blob);return 'blob:fixture';}};
  run('history',{...env, fetch, URL, Blob, setTimeout:()=>{}});
  await settle();
  return {$,calls,downloads,window};
}

test('My Classes shows only the roster in the UI and reuses the selected setup without an invitation',async()=>{
  const {$,window} = await history();
  assert.equal($('participants').textContent,'Alunos · João, 安');
  $('language').click();
  assert.equal($('participants').textContent,'学生 · João、安');
  const storage = new Map();
  window.sessionStorage={setItem:(key,value)=>storage.set(key,value)};
  let path;
  window.location={assign:url=>path=url};
  $('repeat').click();
  assert.equal(path,'/');
  assert.deepEqual([...storage.entries()],[['aula:setup',room.id]]);
  const env=browser();
  const el=env.$, source=el('teacherLanguage'), target=el('targetLanguage');
  source.options = target.options = ['zh','pt','yue','en'].map(value => ({value}));
  env.window.sessionStorage={getItem:k=>storage.get(k),removeItem:k=>storage.delete(k)};
  const routes=[];
  const api=async route=>{routes.push(route);return {lesson:{title:room.title,teacher_language:'en',student_language:'pt'}};};
  run('dueto',{...env,roomId:null,api,crypto:webcrypto,TextEncoder,MutationObserver:class {observe(){}}});
  const prefs=env.window.lessonPreferences;
  await prefs.signIn('one@example.test');
  assert.deepEqual(routes,['history/template?lesson='+room.id]);
  assert.equal(storage.size,0);
  assert.equal(el('roomTitle').value,'Conversação');
  assert.deepEqual([source.value,target.value],['en','pt']);
  await prefs.remember();
  assert.deepEqual([...env.saved.values()],['["en","pt"]']);
  await prefs.signIn('one@example.test');
  assert.equal(routes.at(-1),'history/template');
  assert.equal(el('roomTitle').value,'我的课堂');
  source.children[0].click();
  assert.equal(el('roomTitle').value,'Conversação');
});

test('History returns only accepted student names and prevents reusing lessons of another account',async()=>{
  const db = new PGlite();
  try {
    await db.exec(`CREATE TABLE ag_rooms(id text,owner_id text,title text,started_at timestamptz,ended_at timestamptz,student_language text);
      CREATE TABLE ag_participants(room_id text,language text,name text,role text,status text);
      CREATE TABLE ag_transcripts(room_id text);
      INSERT INTO ag_rooms VALUES(repeat('a',48),'teacher','Conversação',now(),null,'pt');
      INSERT INTO ag_participants VALUES
       (repeat('a',48),'zh','Lin','teacher','accepted'), (repeat('a',48),'pt','João','student','accepted'),
       (repeat('a',48),'pt','Blocked','student','rejected'), (repeat('a',48),'pt','Pending','student','pending');`);
    const query=async(sql,p)=>(await db.query(sql,p)).rows;
    const read=(owner,route,params={})=>readHistory(query,owner,route,new URLSearchParams(params),code=>{throw Error(String(code));});
    assert.deepEqual((await read('teacher','history')).rooms[0].students,['João']);
    assert.deepEqual((await read('teacher','history/template',{lesson:room.id})).lesson,{teacher_language:'zh',student_language:'pt',title:'Conversação'});
    assert.equal((await read('other','history/template')).lesson,null);
    await assert.rejects(read('other','history/template',{lesson:room.id}),/404/);
  } finally { await db.close(); }
});

test('teacher archive displays names and duration, downloads all pages and localizes gaps without exporting diagnostics', async () => {
  const {$,calls,downloads} = await history();
  assert.equal(calls.length,3);
  assert.equal($('label').textContent,'Mandarim ⇄ Português');
  assert.match($('when').textContent,/50 min/);
  assert.equal($('rows').children.length,2);
  $('query').value='Bom dia';$('query').oninput();
  assert.equal($('rows').children.length,1);
  $('download').click();
  const pt = await downloads[0].text();
  assert.match(pt,/早上好/);
  assert.match(pt,/Bom dia/);
  assert.match(pt,/Trecho sem transcrição/);
  assert.doesNotMatch(pt,/RAW TEXT|PRIVATE ERROR|Technical details|aaaaaaa/);
  $('language').click();$('download').click();
  assert.equal($('label').textContent,'普通话 ⇄ 葡萄牙语');
  assert.match(await downloads[1].text(),/此段没有文字记录/);
});

test('unavailable classroom keys and expired sessions keep the transcript and download unavailable', async () => {
  for (const options of [{locked:true},{status:401}]) {
    const {$,calls,downloads} = await history(options);
    assert.equal(calls.length,options.locked ? 1 : 2);
    assert.equal($('rows').children.length,0);
    assert.equal($('download').disabled,true);
    $('download').click();
    assert.equal(downloads.length,0);
  }
});

test('a delayed response cannot expose a different classroom after the teacher changes selection', async () => {
  let resolve;
  const delay = new Promise(done=>resolve=done);
  const {$,calls} = await history({delay});
  await $('list').children[1].onclick();
  resolve();await settle();
  assert.equal($('title').textContent,'Pronúncia');
  assert.equal($('rows').children.length,0);
  assert.equal($('download').disabled,true);
  assert.equal(calls.length,2);
});
