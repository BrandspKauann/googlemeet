import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {report} from './operacao.mjs';

test('operator view reports presence, stale/ended rooms and alert totals without returning classroom or user data', async t=>{
  const db = new PGlite();
  t.after(()=>db.close());
  await db.exec(readFileSync(new URL('../db/schema.sql',import.meta.url),'utf8'));
  await db.exec(`
    INSERT INTO ag_users (id,email,name,salt,password_hash) VALUES
      (repeat('1',48),'private1@example.test','PRIVATE TEACHER','secret','secret'),
      (repeat('2',48),'private2@example.test','PRIVATE IDLE TEACHER','secret','secret');
    INSERT INTO ag_rooms(id,owner_id,title,started_at,ended_at) VALUES
      (repeat('a',48), repeat('1',48),'PRIVATE TITLE',now()-interval '2 hours',null),
      (repeat('b',48), repeat('1',48),'PRIVATE TITLE',now()-interval '1 hour',now()),
      (repeat('c',48), repeat('1',48),'PRIVATE TITLE',now()-interval '6 days',null),
      (repeat('d',48), repeat('1',48),'PRIVATE TITLE',now()-interval '20 hours',null);
    INSERT INTO ag_participants(id,room_id,name,language,role,status,token_hash,last_seen) VALUES
      ('1',repeat('a',48),'PRIVATE TEACHER','zh','teacher','accepted','1',now()),
      ('2',repeat('a',48),'PRIVATE STUDENT','pt','student','accepted','2',now()),
      ('3',repeat('a',48),'PRIVATE STUDENT','pt','student','pending','3',now()),
      ('4',repeat('a',48),'PRIVATE STUDENT','pt','student','accepted','4',now()-interval '1 hour'),
      ('5',repeat('b',48),'PRIVATE TEACHER','zh','teacher','accepted','5',now()),
      ('6',repeat('b',48),'PRIVATE STUDENT','pt','student','accepted','6',now()),
      ('7',repeat('d',48),'PRIVATE TEACHER','zh','teacher','accepted','7',now()-interval '2 hours');
    INSERT INTO ag_diagnostics(room_id,member_id,batch_id,events)
      VALUES (repeat('a',48),'1',gen_random_uuid(),'[{"code":"mic_error","deviceBox":"secret"},{"code":"mic_error"},{"code":"join"},{"code":"secret"}]');
  `);
  const query=async (sql,params)=>{
    assert.doesNotMatch(sql,/ag_transcripts|\b(email|title|name|payload|token_hash|deviceBox|delete|update|insert)\b/i);
    return (await db.query(sql,params)).rows;
  };
  let calls=0;
  const data=await report({query,now:Date.now()+1000,request:()=>{calls++;}});
  assert.equal(calls,0);
  assert.equal(data.classes.length,3);
  assert.equal(data.staff.length,2);
  assert.deepEqual(data.staff[0],{Docente:'1111111111',Salas:3,Ativas:1,Entradas:3,Online:1});
  assert.equal(data.staff[1].Salas,0);
  assert.deepEqual(data.faults.map(r=>r.Eventos),[2]);
  assert.doesNotMatch(JSON.stringify(data),/secret|private|@example|[0-9a-f]{48}/i);
});

const room='a'.repeat(48), next='b'.repeat(48), owner='c'.repeat(48), actor='d'.repeat(48);
const query=async sql=>sql.includes('ag_rooms')?[room,next].map(id=>({room:id,owner,started_at:new Date(),students:2,present:0})):[];
const row=(ref,uuid,cost=0.05)=>({client_reference_id:'aula:'+ref+':'+actor,uuid,cost_usd:cost,input_audio_duration_ms:30000});

test('one paginated lookup groups finalized usage by room and teacher, deduplicates sessions and ignores unrelated rooms',async()=>{
  const calls=[];
  const request=async (url,options)=>{
    calls.push([new URL(url).hostname,options.headers?.Authorization,options.redirect]);
    if (calls.length===1) return Response.json({usage_logs:[row(room,'a'),row(room,'a'),row(owner,'outside'),row('secret','garbage')],next_page_cursor:'page2'});
    if (calls.length===2) return Response.json({usage_logs:[row(next,'b',0.03),row(room,'c')],next_page_cursor:null});
    return Response.json({mode:'cloud',managedTurn:true,roomUpdates:true,other:'secret'});
  };
  const data=await report({query,usage:true,status:true,key:'secret',request});
  assert.deepEqual(calls,[['api.soniox.com','Bearer secret','error'],['api.soniox.com','Bearer secret','error'],['googlemeet-two.vercel.app',undefined,'error']]);
  assert.equal(data.billing,'consultado');
  assert.equal(data.staff[0].USD,0.13);
  assert.equal(data.staff[0]['Min áudio'],1.5);
  assert.equal(data.classes[0].USD,0.1);
  assert.equal(data.classes[1].USD,0.03);
  assert.match(data.health,/TURN gerenciado sim/);
  assert.doesNotMatch(JSON.stringify(data),/secret|[a-f0-9]{48}/);
});

test('bounded quota marks incomplete reports, API failures do not become zero charges or disclose credentials',async()=>{
  let count=0;
  const request=async ()=>Response.json({usage_logs:[row(room,'same')],next_page_cursor:String(++count)});
  const result=await report({query,usage:true,key:'secret',request});
  assert.equal(count,5);
  assert.equal(result.billing,'parcial');
  assert.equal(result.classes[1].USD,'—');
  const missing=await report({query,usage:true,status:true,key:'secret',request:async()=>{throw Error('secret');}});
  assert.equal(missing.billing,'indisponível');
  assert.ok(!('USD' in missing.staff[0]));
  assert.doesNotMatch(JSON.stringify(missing),/secret/);
  await assert.rejects(report({query,days:31}),/dias/);
});
