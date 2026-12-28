import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {syncRoom,iceServers} from './cloud/room-sync.mjs';
import {notices,verify} from './cloud/room-notices.mjs';

test('one query per sync, private text, targeted events, pending users, revocation and cursors',async()=>{
 const db=new PGlite();
 try{
  await db.exec(readFileSync('db/schema.sql','utf8'));
  await db.exec(`INSERT INTO ag_users(id,name,email,salt,password_hash) VALUES ('a','Teacher','a','s','h');
   INSERT INTO ag_rooms(id,owner_id,title) VALUES ('r','a','Test'),('unrelated','a','Other');
   INSERT INTO ag_participants(id,room_id,name,language,role,status,token_hash) VALUES
   ('t','r','Teacher','pt','teacher','accepted','teacher-key'),
   ('s','r','Student','zh','student','accepted','student-key'),
   ('w','r','Waiting','zh','student','pending','waiting-key');
   INSERT INTO ag_events(room_id,type,recipient_id,data) VALUES ('r','signal','t','{"type":"offer"}'),('r','members',null,'{}');
   INSERT INTO ag_transcripts(id,room_id,member_id,client_id,payload,captured_at)
    SELECT tag,'r','t',tag,jsonb_build_object('algorithm','AES-GCM','v',1,'iv','x','ciphertext',tag,'audience',tag),now()
    FROM unnest(ARRAY['all','teacher','chat']) tag;`);
  let count=0;
  const query=async(sql,params)=>{count++;return (await db.query(sql,params)).rows};
  const sync=(token,from='0',after='0')=>syncRoom(query,'r',token,from,after);
  const a=await sync('teacher-key'),b=await sync('student-key');
  assert.equal(count,2);
  assert.equal(a.events.length,2);assert.equal(b.events.length,1);
  assert.deepEqual(b.records.map(r=>r.clientId),['all','chat']);
  assert.equal(a.records.length,3);assert.equal(a.state.members.length,3);
  assert.equal(b.state.members.length,2);
  assert.ok(!JSON.stringify(b).includes('teacher-key'));
  assert.equal((await sync('waiting-key')).records.length,0);
  assert.equal(await sync('invalid'),null);
  assert.equal(await syncRoom(query,'unrelated','teacher-key','0','0'),null);
  const next=await sync('student-key',b.cursor,b.records.at(-1).seq);
  assert.equal(next.records.length+next.events.length,0);
  await db.exec(`UPDATE ag_rooms SET lesson_settings='{"captionsAudience":"teacher"}';
    UPDATE ag_participants SET last_seen=now()-interval '1 minute' WHERE id='s';`);
  const locked=await sync('student-key');
  assert.equal(locked.state.you.online,true);
  assert.deepEqual(locked.records.map(r=>r.clientId),['chat']);
  await db.exec("UPDATE ag_participants SET status='rejected' WHERE id='s'");
  assert.equal((await sync('student-key')).records.length,0);
 }finally{await db.close()}
});
test('notices grant subscription only for one opaque channel',()=>{
 const key='k'.repeat(48),bus=notices({ROOM_PUSH_SECRET:key,ROOM_PUSH_URL:'https://push.example.org'});
 const a=bus.client('roomA'),b=bus.client('roomB');
 assert.ok(verify(key,a.ticket,'watch'));assert.ok(!a.ticket.includes('roomA'));
 assert.notEqual(verify(key,a.ticket,'watch'),verify(key,b.ticket,'watch'));
 assert.equal(verify(key,a.ticket,'wake'),undefined);
 assert.equal(verify(key,a.ticket+'1','watch'),undefined);
});
test('only admitted participants get expiring TURN credentials',()=>{
 const env={TURN_URL:'turn:relay.test:3478,turn:relay.test:3478?transport=tcp',TURN_SECRET:'server-only'};
 assert.equal(iceServers({status:'pending'},env).length,1);
 const ice=iceServers({status:'accepted',id:'u'},env);
 assert.equal(ice[1].urls.length,2);
 assert.match(ice[1].username,/^\d+:u$/);
 assert.ok(!JSON.stringify(ice).includes(env.TURN_SECRET));
});
