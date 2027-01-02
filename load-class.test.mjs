import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {benchmark,defaults,percentile} from './scripts/load-class.mjs';
import {syncRoom} from './cloud/room-sync.mjs';

test('control-plane scenarios have bounded concurrency and a nearest-rank p95',async()=>{
 assert.equal(percentile(Array.from({length:100},(_,i)=>i+1),.95),95);
 assert.deepEqual(defaults.map(({rooms,size})=>rooms*size),[4,6,10,20,200,800]);
 await assert.rejects(benchmark({concurrency:0}));
 await assert.rejects(benchmark({cases:[{rooms:501,size:20}]}));
});
test('real sync handler on loopback isolates an entire 20-person signaling burst and multiple 4-person rooms',async()=>{
 const cases=[{rooms:1,size:20},{rooms:3,size:4}];
 const rows=await benchmark({cases,rounds:2,concurrency:8});
 for(const row of rows){
  assert.equal(row.requests,row.clients*row.rounds);
  assert.equal(row.sql,row.requests);
  assert.equal(row.errors,0);
  assert.equal(row.extra,0);
  assert.ok(row.p50ms<=row.p95ms&&row.p95ms<=row.p99ms);
  assert.ok(row.bytesPerRequest>0);
 }
});
test('targeted events filter before pagination, skip private tails, and never consume the next readable record',async t=>{
 const db=new PGlite();t.after(()=>db.close());
 await db.exec(readFileSync(new URL('./db/schema.sql',import.meta.url),'utf8'));
 await db.exec(`INSERT INTO ag_users(id,email,name,salt,password_hash) VALUES ('a','a','Teacher','s','h');
  INSERT INTO ag_rooms(id,owner_id,title) VALUES ('r','a','Demo');
  INSERT INTO ag_participants(id,room_id,name,language,role,status,token_hash) VALUES
    ('t','r','Teacher','pt','teacher','accepted','teacher-key'),
    ('s','r','Student','zh','student','accepted','student-key'),
    ('w','r','Waiting','zh','student','pending','waiting-key');
  INSERT INTO ag_events(room_id,type,recipient_id,data)
   SELECT 'r','signal',CASE WHEN i%2=0 THEN 't' ELSE 's' END,jsonb_build_object('i',i)
   FROM generate_series(1,102) i;
  INSERT INTO ag_events(room_id,type) VALUES ('r','members');
  INSERT INTO ag_events(room_id,type,recipient_id,data)
   SELECT 'r','signal','t',jsonb_build_object('i',i) FROM generate_series(1,250) i;
  INSERT INTO ag_transcripts(id,room_id,member_id,client_id,payload,captured_at)
   SELECT i::text,'r','t',i::text,jsonb_build_object('algorithm','AES-GCM','v',1,'iv','test',
     'ciphertext','test','audience',CASE WHEN i%2=0 THEN 'teacher' ELSE 'all' END),now()
   FROM generate_series(1,102) i;`);
 const query=async(sql,args)=>(await db.query(sql,args)).rows;
 const page=await syncRoom(query,'r','student-key','0','0');
 assert.equal(page.cursor,'99');assert.equal(page.events.length,50);assert.equal(page.records.length,50);assert.ok(page.more);
 assert.ok(page.events.every(e=>e.data.i%2===1&&typeof e.seq==='string'));
 assert.ok(page.records.every(t=>Number(t.clientId)%2===1));
 const next=await syncRoom(query,'r','student-key',page.cursor,page.records.at(-1).seq);
 assert.deepEqual(next.events.map(e=>e.seq),['101','103']);
 assert.deepEqual(next.records.map(t=>t.clientId),['101']);
 assert.equal(next.cursor,'353');assert.equal(next.more,false);
 const none=await syncRoom(query,'r','student-key','353','101');
 assert.equal(none.records.length+none.events.length,0);
 const pending=await syncRoom(query,'r','waiting-key','0','0');
 assert.equal(pending.state.you.status,'pending');assert.equal(pending.records.length,0);
 assert.equal(pending.events.length,1);assert.equal(pending.events[0].type,'members');
 assert.equal(pending.cursor,'353');assert.equal(pending.more,false);
});
test('a stream of push invalidations cannot keep postponing the initial sync',()=>{
 const src=readFileSync('dist/room.js','utf8'),timers=[];
 const begin=src.indexOf('let pollFailure='),end=src.indexOf('function closeNotices()',begin);
 assert.ok(begin>=0&&end>begin);
 const context={finished:false,pollTimer:null,setTimeout:(fn,ms)=>timers.push([fn,ms]),clearTimeout(){},poll(){}};
 vm.runInNewContext(src.slice(begin,end),context);
 for(let i=0;i<200;i++)context.wakeRoom();
 assert.equal(timers.length,1);assert.equal(timers[0][1],60);
 vm.runInContext('pollRunning=true;wakeScheduled=false;wakeRoom();',context);
 assert.ok(vm.runInContext('wakePending',context));assert.equal(timers.length,1);
});
