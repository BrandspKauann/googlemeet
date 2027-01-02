import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {report} from './operacao.mjs';
import {cloudflareUsage} from './operacao-cloudflare.mjs';
import {readRates,readMetrics} from './operacao-metricas.mjs';
import {renderDashboard,saveDashboard,readLimits} from './operacao-html.mjs';
import {mkdtemp,stat,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';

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
  assert.equal(data.faults[0].Área,'Microfone');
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

test('private dashboard only renders known metadata, rejects injected markup, and flags absent prices and limits',async()=>{
  const incidents=[{code:'camera_permission',total:1},{code:'rtc_failed',total:3},{code:'secret',total:6}];
  const data=await report({query:sql=>sql.includes('ag_rooms')?query(sql):incidents});
  assert.deepEqual(data.faults.map(row=>row.Área),['Câmera','Conexão']);
  data.staff[0].email='secret';
  data.faults[0].Alerta='<img src="a" onerror=alert(1)>';
  const html=renderDashboard(data);
  assert.match(html,/&lt;img src=&quot;a&quot;/);
  assert.doesNotMatch(html,/<img|<script|secret|[a-f0-9]{48}|US\$\s*0/);
  assert.match(html,/default-src 'none'/);
  assert.match(html,/Sem leitura de saldo e limites/);
  assert.match(html,/Consumo não consultado/);
  assert.match(html,/3<\/b>/);
});

test('manual values require a real date, separate missing from zero and carry no other environment values',()=>{
  const values={AULA_OPERACAO_SALDO_USD:'0',AULA_OPERACAO_CANAIS:'25',AULA_OPERACAO_LIMITE_USD:'1e10',DATABASE_URL:'never'};
  assert.equal(readLimits(values),null);
  assert.equal(readLimits({...values,AULA_OPERACAO_DATA:'2025-02-30'}),null);
  assert.deepEqual(readLimits({...values,AULA_OPERACAO_DATA:'2025-02-19'}),{balance:0,streams:25,spending:null,date:'19/02/2025'});
});

test('private snapshots stay outside the repo and do not overwrite each other',async t=>{
  const profile=await mkdtemp(join(tmpdir(),'aula-operacao-'));
  t.after(()=>rm(profile,{recursive:true,force:true}));
  const first=await saveDashboard('one',profile),second=await saveDashboard('two',profile);
  assert.notEqual(first,second);
  assert.equal(readFileSync(first,'utf8'),'one');
  if(process.platform!=='win32')assert.equal((await stat(first)).mode&0o077,0);
  await assert.rejects(saveDashboard('never',new URL('../dist',import.meta.url)),/Pasta pública/);
});


test('diagnostic panel separates observed bytes, month estimates, per speaker percentiles and channels using only technical fields',async t=>{
  const db=new PGlite();
  t.after(()=>db.close());
  await db.exec(readFileSync(new URL('../db/schema.sql',import.meta.url),'utf8'));
  const teacher='4'.repeat(48),student='5'.repeat(48);
  const now=Date.parse('2026-07-17T10:00:00Z'), ago=n=>now-n*60000;
  await db.exec(`
    INSERT INTO ag_users(id,email,name,salt,password_hash)
      VALUES ('${owner}','secret@example.test','PRIVATE','secret','secret');
    INSERT INTO ag_rooms(id,owner_id,title,started_at)
      VALUES ('${room}','${owner}','PRIVATE','2026-07-14T10:00:00Z');
    INSERT INTO ag_participants(id,room_id,name,language,role,status,token_hash,last_seen) VALUES
      ('${teacher}','${room}','PRIVATE','zh','teacher','accepted','1',now()),
      ('${student}','${room}','PRIVATE','pt','student','accepted','2',now());`);
  const batch=(member,received,events)=>db.query(
    'INSERT INTO ag_diagnostics(room_id,member_id,batch_id,received_at,events) VALUES($1,$2,gen_random_uuid(),$3,$4)',
    [room,member,new Date(received).toISOString(),JSON.stringify(events)]);
  await batch(teacher,ago(3000),[{code:'sfu_usage',rxBytes:999e9},{code:'rtc_quality',rttMs:900}]);
  await batch(teacher,ago(1),[
    {code:'asr_ready',at:ago(25)},{code:'asr_video_ready',at:ago(13)},{code:'asr_video_end',at:ago(3)},
    {code:'asr_stop',at:ago(5)},{code:'rtc_usage',rxBytes:2e9},{code:'rtc_quality',relay:1,rttMs:80,lossPermille:10},
    {code:'stage_first',elapsedMs:100},{code:'stage_first',elapsedMs:300},{code:'rtc_degraded'},
    {code:'mic_device',deviceBox:'secret'},{code:'unknown secret',elapsedMs:123}]);
  await batch(student,ago(1),[
    {code:'asr_ready',at:ago(15)},{code:'asr_stop',at:ago(5)},{code:'sfu_usage',rxBytes:1e9},
    {code:'rtc_quality',relay:0,rttMs:120,lossPermille:20},{code:'asr_loop_translation'},
    {code:'stage_first',elapsedMs:500},{code:'stage_failed',reason:'secret'}]);
  const query=async(sql,args)=>{
    assert.doesNotMatch(sql,/ag_transcripts|\b(email|title|name|payload|token_hash|deviceBox|delete|update|insert)\b/i);
    return (await db.query(sql,args)).rows;
  };
  const data=await report({query,now,channels:3,rates:readRates({AULA_OPERACAO_HORA_USD:'3',AULA_OPERACAO_GB_USD:'0.01'})});
  const {quality,pipeline,events,costs,streams,monthUsage}=data.metrics;
  assert.equal(quality.length,3);
  assert.equal(quality[0]['RTT ms'],100);
  assert.equal(quality[0]['Perda ↓ %'],1.5);
  assert.equal(quality[0]['TURN %'],50);
  assert.equal(pipeline.find(e=>e.Pessoa===teacher.slice(0,10)&&e.Etapa==='Primeiro resultado')['P95 ms'],290);
  assert.ok(events.some(e=>e.Papel==='Aluno'&&e.Detalhe==='Repetição na tradução'));
  assert.deepEqual(streams,{peak:3,videos:1,unclosed:0,truncated:false,limit:3,percent:100});
  assert.equal(monthUsage.gb,1002);
  assert.equal(monthUsage.turn,2);
  assert.equal(monthUsage.sfu,1000);
  assert.equal(monthUsage.excessUSD,.02);
  assert.equal(costs.length,2);
  for(const row of costs){
    assert.equal(row['Min de canal'],40);
    assert.equal(row['Voz USD'],2);
    assert.equal(row['Rede USD'],.03);
  }
  const html=renderDashboard(data);
  assert.match(html,/Limite atingido/);
  assert.match(html,/Etapas das legendas/);
  assert.match(html,/TURN e SFU|TURN · GB/);
  assert.doesNotMatch(JSON.stringify(data),/private|secret|[a-f0-9]{48}|@example/i);
  assert.doesNotMatch(html,/secret|[a-f0-9]{48}|@example/i);
});

test('reconnecting an old client does not inflate voice capacity while a real overlapping drain counts',async()=>{
 const end=Date.parse('2026-03-20T16:00:00Z');
 const range=[new Date(end-3600000).toISOString(),new Date(end).toISOString()];
 const make=(code,second,channel_no)=>({room,member:actor,owner,at_ms:end-120000+1000*second,last_seen:new Date(end),code,channel_no});
 const events=[make('asr_ready',0),make('asr_ready',10),make('asr_ready',20),make('mic_off',25),
  make('asr_ready',30,1),make('asr_ready',35,2),make('asr_stop',40,2),make('asr_stop',45,1)];
 const metrics=await readMetrics(async sql=>sql.includes('at_ms')?events:[],range);
 assert.equal(metrics.streams.peak,2);
 assert.equal(metrics.streams.unclosed,3);
 assert.equal(metrics.costs[0]['Min de canal'],.75);
});

test('missing stream stop expires after last diagnostic and no rate is inferred from the private environment',async()=>{
  const end=Date.parse('2026-03-20T16:00:00Z');
  const range=[new Date(end-3600000).toISOString(),new Date(end).toISOString()];
  const rates=readRates({AULA_OPERACAO_GB_USD:'1e4',AULA_OPERACAO_HORA_USD:'-20',OTHER:'secret'});
  assert.deepEqual(rates,{hour:null,gb:null,allowance:1000});
  const query=async sql=>sql.includes('at_ms')?[
    {room,member:actor,owner,at_ms:end-1000000,last_seen:new Date(end-985000),code:'asr_ready'},
    {room:next,member:actor,owner,at_ms:end-900000,last_seen:new Date(end-1000),code:'asr_ready'},
    {room:next,member:actor,owner,at_ms:end-840000,last_seen:new Date(end-1000),code:'asr_stop'}
  ]:[];
  const metrics=await readMetrics(query,range,{rates});
  assert.equal(metrics.streams.peak,1);
  assert.equal(metrics.streams.unclosed,1);
  assert.equal(metrics.costs[0]['Min de canal'],2);
  assert.equal(metrics.costs[0]['Voz USD'],null);
  assert.equal(metrics.costs[0]['Rede USD'],null);
  assert.equal(metrics.monthUsage.gb,null);
  assert.equal(metrics.streams.percent,null);
});

test('Cloudflare provider measurement is optional, uses aggregate SQL for the two matching resources and stays separate from browser estimates',async()=>{
  const now=Date.parse('2026-07-19T10:20:00.000Z');
  const cloudflare={CLOUDFLARE_ACCOUNT_ID:'a'.repeat(32),CLOUDFLARE_ANALYTICS_TOKEN:'private-test',
    TURN_KEY_ID:'b'.repeat(32),CF_SFU_APP_ID:'c'.repeat(32)};
  const calls=[];
  const request=async(url,options)=>{
    calls.push({url,options});
    return Response.json({data:[{egress:JSON.parse(options.body).query.includes('callsTurnUsage')?'3000000000':4000000000}]});
  };
  const data=await report({query,now,cloudflare,request});
  assert.equal(calls.length,2);
  for(const {url,options} of calls){
    assert.equal(url,'https://api.cloudflare.com/client/v4/accounts/'+cloudflare.CLOUDFLARE_ACCOUNT_ID+'/analytics/sql');
    assert.equal(options.redirect,'error');
    assert.equal(options.headers.Authorization,'Bearer private-test');
    const body=JSON.parse(options.body);
    assert.deepEqual(body.time_range,{start:'2026-07-01T00:00:00Z',end:'2026-07-19T10:20:00Z'});
    assert.match(body.query,/^SELECT SUM\(egressBytes\) AS egress FROM events\.calls(Turn)?Usage WHERE (keyId|appId) = '[bc]{32}' FORMAT JSON$/);
    assert.doesNotMatch(body.query,/session|track|customIdentifier|username|ingress|sampleInterval/i);
  }
  assert.deepEqual(data.metrics.cloudflare,{period:'2026-07',status:'consultado',turn:3,sfu:4,gb:7,percent:.7});
  assert.equal(data.metrics.monthUsage.gb,null);
  const html=renderDashboard(data);
  assert.match(html,/Cloudflare Analytics/);
  assert.doesNotMatch(JSON.stringify(data)+html,/private-test|[abc]{32}/);
});
test('Cloudflare errors, absent configuration and partial sums cannot turn into a zero bill or leak credentials',async()=>{
  const env={CLOUDFLARE_ACCOUNT_ID:'a'.repeat(32),CLOUDFLARE_ANALYTICS_TOKEN:'private-test',
    TURN_KEY_ID:'b'.repeat(32),CF_SFU_APP_ID:'c'.repeat(32)};
  const missing=await cloudflareUsage({},Date.now(),1000,{request:()=>assert.fail()});
  assert.equal(missing.status,'sem configuração');
  const partial=await cloudflareUsage(env,Date.now(),1000,{request:async(url,options)=>{
    if(options.body.includes('callsTurnUsage'))return Response.json({data:[{egress:0}]});
    throw Error('private-test');
  }});
  assert.equal(partial.status,'parcial');assert.equal(partial.turn,0);
  assert.equal(partial.sfu,null);assert.equal(partial.gb,null);assert.equal(partial.percent,null);
  const invalid=await cloudflareUsage({...env,CF_SFU_APP_ID:'bad'},Date.now(),1000,
    {request:async()=>Response.json({data:[{egress:null}]})});
  assert.equal(invalid.status,'indisponível');
  assert.doesNotMatch(JSON.stringify([partial,invalid]),/private-test|[abc]{32}/);
});
test('official CLI discovery requires a unique project name, then asks only for monthly egress',async()=>{
  const env={CLOUDFLARE_ACCOUNT_ID:'a'.repeat(32),AULA_OPERACAO_CF_CLI:'managed',AULA_OPERACAO_CF_DISCOVER:'1'};
  const calls=[];
  const invoke=async(secret,args)=>{
    calls.push(args);
    if(args[0]==='realtime')return args[1]==='turn'?[{name:'Aula Global',uid:'b'.repeat(32)}]:
      [{name:'Aula-Global test',uid:'d'.repeat(32)},{name:'Aula Global',uid:'c'.repeat(32)}];
    return {data:[{egress:'1000'}]};
  };
  const result=await cloudflareUsage(env,Date.now(),1000,{invoke});
  assert.equal(result.status,'parcial');
  assert.equal(result.sfu,null);
  assert.equal(result.turn,.000001);
  assert.equal(calls.length,3);
  assert.equal(calls.filter(args=>args[0]==='sql').length,1);
  assert.match(calls.find(args=>args[0]==='sql')[2],/events.callsTurnUsage WHERE keyId/);
});
