import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';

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

const room = {id:'a'.repeat(48),title:'Conversação',teacher_language:'zh',student_language:'pt',started_at:'2026-01-01T10:00:00Z',ended_at:'2026-01-01T10:50:00Z'};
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
  return {$,calls,downloads};
}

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
