import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {sfuPolicy,sfuRequest} from './cloud/sfu.mjs';

const env={CF_SFU_APP_ID:'test-app',CF_SFU_APP_SECRET:'private-test-key',AULA_SFU_ENABLED:'1'};
const room={id:'a'.repeat(48)},members=['b','c','d','e'].map(k=>({
  id:k.repeat(48),room_id:room.id,status:'accepted',generation:1,count:1
}));
const [teacher,student]=members;
const fail=(status,msg)=>{throw Object.assign(Error(msg),{status});};
const names=['mic','camera','screen','screenAudio'];
const mids=['0','1','2','3'];
const responseMids=['a','b','c','d'];
function description(type,ids=mids){
  return {type,sdp:'v=0\r\n'+ids.map((id,i)=>id===null?'':'m='+([0,3].includes(i)?'audio':'video')+' 9 UDP/TLS/RTP/SAVPF 111\r\na=mid:'+id+'\r\n').join('')};
}
const publish={op:'publish',description:description('offer'),mids};
const subscribe=ticket=>({op:'subscribe',publisher:teacher.id,ticket});
const answer=ticket=>({op:'answer',ticket,description:description('answer',responseMids)});
function fixture() {
  const calls=[];
  let serial=0;
  const request=async (url,opt)=>{
    const body=opt.body&&JSON.parse(opt.body);
    calls.push({url,body,opt});
    if(url.endsWith('/sessions/new'))return Response.json({sessionId:'opaque-session-'+(++serial)});
    if(url.endsWith('/renegotiate'))return Response.json({});
    const remote=!body.sessionDescription;
    const ids=responseMids.map((mid,i)=>body.tracks.some(t=>t.trackName===names[i])?mid:null);
    const tracks=body.tracks.map(t=>({...t,mid:remote?ids[names.indexOf(t.trackName)]:t.mid}));
    return Response.json({tracks:tracks.reverse(),sessionDescription:remote?
      description('offer',ids):description('answer')});
  };
  function run(member,body,extra={},cfg=env,fetcher=request){
    return sfuRequest({query:async()=>members,room,member,body,fail,...extra},cfg,fetcher);
  }
  return {run,calls,request};
}
test('SFU is opt-in and only publishes a valid minimum group size, never credentials',()=>{
  assert.deepEqual(sfuPolicy(env),{min:4});
  for(const n of ['3','8','20'])assert.deepEqual(sfuPolicy({...env,AULA_SFU_MIN:n}),{min:Number(n)});
  for(const bad of [{CF_SFU_APP_ID:''},{CF_SFU_APP_SECRET:''},{AULA_SFU_ENABLED:'0'},{CF_SFU_APP_ID:'test/app'},
    {AULA_SFU_MIN:'2'},{AULA_SFU_MIN:'21'},{AULA_SFU_MIN:'bad'}])assert.equal(sfuPolicy({...env,...bad}),false);
});

test('SFU publication, reception and answer expose only scoped tickets and reorder returned mids',async()=>{
  const {run,calls}=fixture();
  const pub=await run(teacher,{...publish,description:{...publish.description,extra:'ignored'}});
  assert.deepEqual(pub.description,description('answer'));
  assert.equal(calls[0].url,'https://rtc.live.cloudflare.com/v1/apps/test-app/sessions/new');
  assert.equal(calls[0].body,undefined);
  assert.deepEqual(calls[1].body,{sessionDescription:publish.description,tracks:names.map((trackName,i)=>({location:'local',trackName,mid:mids[i]}))});
  const sub=await run(student,subscribe(pub.ticket));
  assert.notEqual(pub.ticket,sub.ticket);
  assert.deepEqual(sub.description,description('offer',responseMids));
  assert.deepEqual(sub.mids,responseMids);
  assert.deepEqual(calls[3].body,{tracks:names.map(trackName=>({location:'remote',trackName,sessionId:'opaque-session-1'}))});
  const ok=await run(student,answer(sub.ticket));
  assert.deepEqual(ok,{ok:true});
  assert.equal(calls[4].url,'https://rtc.live.cloudflare.com/v1/apps/test-app/sessions/opaque-session-2/renegotiate');
  assert.equal(calls[4].opt.method,'PUT');
  assert.deepEqual(calls[4].body,{sessionDescription:description('answer',responseMids)});
  for(const {opt} of calls){
    assert.equal(opt.headers.Authorization,'Bearer '+env.CF_SFU_APP_SECRET);
    assert.equal(opt.redirect,'error');assert.ok(opt.signal);
  }
  assert.doesNotMatch(JSON.stringify([pub,sub]),/private-test-key|opaque-session|test-app/);
});

test('SFU rejects invalid descriptions, unauthorized roles, malformed and extra channels before requesting provider resources',async()=>{
  const {run,calls}=fixture();
  for(const body of [{},{op:'unknown'},{...publish,mids:['0','0','2','3']},
    {...publish,mids:['0','1','2','4']},{...publish,description:description('answer')},
    {...publish,description:{type:'offer',sdp:publish.description.sdp+'m=application 9 DTLS/SCTP\r\n'}},
    {...publish,description:{type:'offer',sdp:publish.description.sdp+'x'.repeat(100000)}},
    {op:'subscribe',publisher:student.id}]){
    await assert.rejects(run(student,body),{status:400});
  }
  await assert.rejects(run(student,publish,{},{}),{status:503});
  await assert.rejects(run({...student,status:'pending'},publish),{status:403});
  await assert.rejects(run(student,publish,{room:{...room,ended_at:new Date()}}),{status:403});
  await assert.rejects(run(student,{...publish,generation:2}),{status:409});
  assert.equal(calls.length,0);
});

test('SFU grant is valid only for the room, peer, purpose, active generation and authorized receiver',async t=>{
  const {run,calls}=fixture();
  const pub=await run(teacher,publish),sub=await run(student,subscribe(pub.ticket)),size=calls.length;
  for(const attempt of [
    ()=>run(student,{...subscribe(pub.ticket),publisher:members[2].id}),
    ()=>run(student,subscribe(sub.ticket)),
    ()=>run(members[2],answer(sub.ticket)),
    ()=>run(student,answer(pub.ticket)),
    ()=>run(student,subscribe(pub.ticket),{}, {...env,CF_SFU_APP_ID:'other-app'}),
    ()=>run(student,subscribe(pub.ticket),{}, {...env,CF_SFU_APP_SECRET:'other-key'}),
    ()=>run(student,subscribe(pub.ticket),{query:async()=>members.map(m=>m===teacher?{...m,generation:2}:m)}),
    ()=>run(student,answer(sub.ticket),{query:async()=>members.filter(m=>m!==teacher)}),
    ()=>run({...student,room_id:members[3].id},subscribe(pub.ticket),{room:{id:members[3].id}})
  ])await assert.rejects(attempt(),{status:403});
  const now=Date.now();
  t.mock.method(Date,'now',()=>now+9*3600000);
  await assert.rejects(run(student,subscribe(pub.ticket)),{status:403});
  await assert.rejects(run(student,answer(sub.ticket)),{status:403});
  assert.equal(calls.length,size);
});

test('SFU does not relay failed transport details or partially negotiated tracks to the browser',async()=>{
  const {run}=fixture();
  for(const failure of [
    ()=>{throw Error('private-test-key');},
    ()=>Response.json({errorCode:'failed',errorDescription:'private-test-key'}),
    ()=>new Response('private-test-key',{status:503}),
    ()=>Response.json({sessionId:'not/a/session'}),
    ()=>Response.json({tracks:[{errorCode:'failed',errorDescription:'private-test-key'}]}),
    ()=>Response.json({tracks:[],sessionDescription:description('answer')})
  ]){
    const fetcher=async url=>url.endsWith('/sessions/new')?Response.json({sessionId:'safe'}):failure();
    await assert.rejects(run(teacher,publish,{},env,fetcher),e=>e.status===502&&!e.message.includes('private'));
  }
});

test('SFU enrollment and limits use active accepted participants, generation, room status and persistent per-member budgets',async t=>{
  const db=new PGlite();
  t.after(()=>db.close());
  await db.exec(readFileSync(new URL('./db/schema.sql',import.meta.url),'utf8'));
  await db.exec(`
    INSERT INTO ag_users(id,email,name,salt,password_hash) VALUES('1','test@example.test','sample','unused','unused');
    INSERT INTO ag_rooms(id,owner_id,title) VALUES('${room.id}','1','sample');
  `);
  for(const m of members)await db.query(`
    INSERT INTO ag_participants(id,room_id,name,language,role,status,generation,token_hash)
    VALUES($1,$2,'sample','zh',$3,'accepted',1,$1)`,[m.id,room.id,m===teacher?'teacher':'student']);
  const {run,calls}=fixture();
  const query=async(sql,args)=>(await db.query(sql,args)).rows;
  await run(teacher,publish,{query});
  for(const change of ["online=false","status='pending'","last_seen=now()-interval '1 minute'"]){
    await db.exec(`UPDATE ag_participants SET ${change} WHERE id='${teacher.id}'`);
    await assert.rejects(run(student,publish,{query}),{status:409});
    await db.exec(`UPDATE ag_participants SET online=true, status='accepted',last_seen=now() WHERE id='${teacher.id}'`);
  }
  await db.exec(`UPDATE ag_participants SET generation=2 WHERE id='${teacher.id}'`);
  await assert.rejects(run(teacher,publish,{query}),{status:403});
  for(let i=1;i<20;i++)await run({...teacher,generation:2},publish,{query});
  await assert.rejects(run({...teacher,generation:2},publish,{query}),{status:429});
  await db.exec(`UPDATE ag_rooms SET end_requested_at=now()`);
  await assert.rejects(run(student,publish,{query}),{status:403});
  assert.equal(calls.length,40);
});

test('each SFU mask preserves all sender transceivers and subscribes to exactly the tracks in its grant',async()=>{
  for(let active=1;active<=15;active++){
    const {run,calls}=fixture();
    const pub=await run(teacher,{...publish,active});
    assert.equal(pub.active,active);
    assert.deepEqual(pub.description,description('answer'));
    const enabled=names.filter((_,i)=>active&(1<<i));
    assert.deepEqual(calls[1].body.tracks.map(t=>t.trackName),enabled);
    assert.deepEqual(calls[1].body.tracks.map(t=>t.mid),mids.filter((_,i)=>active&(1<<i)));
    const sub=await run(student,{...subscribe(pub.ticket),active:15});
    const ids=responseMids.map((mid,i)=>active&(1<<i)?mid:null);
    assert.equal(sub.active,active);
    assert.deepEqual(sub.mids,ids);
    assert.deepEqual(calls[3].body.tracks.map(t=>t.trackName),enabled);
    assert.deepEqual(sub.description,description('offer',ids));
    if(active!==15)await assert.rejects(run(student,answer(sub.ticket)),{status:400});
    const ok=await run(student,{op:'answer',ticket:sub.ticket,description:description('answer',ids)});
    assert.deepEqual(ok,{ok:true});assert.equal(calls.length,5);
  }
});
test('SFU rejects an empty or malformed activity set without creating sessions',async()=>{
  const {run,calls}=fixture();
  for(const active of [0,16,1.2,'3',null,-1,false])await assert.rejects(run(teacher,{...publish,active}),{status:400});
  assert.equal(calls.length,0);
});
