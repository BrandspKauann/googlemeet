import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import http from 'node:http';
import {randomBytes} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {createCloudHandler} from './cloud/handler.mjs';

test('Teacher account recovery, revocation and access boundaries',async t=>{
  const db=new PGlite();
  await db.exec(readFileSync('db/schema.sql','utf8'));
  const server=http.createServer(createCloudHandler(()=>db));
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const previous=process.env.TEACHER_INVITE_CODE;
  const inviteCode=process.env.TEACHER_INVITE_CODE='29846351';
  t.after(async()=>{
    if(previous===undefined)delete process.env.TEACHER_INVITE_CODE;
    else process.env.TEACHER_INVITE_CODE=previous;
    server.close();await db.close();
  });
  const email='teacher@example.test', password=randomBytes(16).toString('hex'), newPassword=randomBytes(16).toString('hex');
  const request=(route,data,cookie='',headers={})=>fetch('http://127.0.0.1:'+server.address().port+'/api/'+route,{
    method:data?'POST':'GET',headers:{'Content-Type':'application/json',cookie,...headers},body:data?JSON.stringify(data):undefined
  });
  const cookie=r=>r.headers.get('set-cookie').split(';')[0];
  const a=cookie(await request('auth',{email,password,mode:'register',inviteCode}));
  const b=cookie(await request('auth',{email,password,mode:'login'}));
  const other=cookie(await request('auth',{email:'other@example.test',password,mode:'register',inviteCode}));
  const issue=()=>request('account/code',{currentPassword:password},a);
  await t.test('Issuance requires password, account and same origin',async()=>{
    assert.equal((await request('account/code',{currentPassword:password})).status,401);
    assert.equal((await request('account/code',{currentPassword:'incorrect'},a)).status,403);
    assert.equal((await request('account/code',{currentPassword:password},a,{Origin:'https://example.invalid'})).status,403);
    assert.equal((await request('account/code',null,a)).status,405);
  });
  const old=(await (await issue()).json()).code;
  const result=await issue();
  assert.equal(result.headers.get('cache-control'),'no-store');
  const {code,expiresAt}=await result.json();
  assert.match(code,/^[0-9a-f]{8}(-[0-9a-f]{8}){7}$/);
  assert.ok(Date.parse(expiresAt)>Date.now());
  await t.test('Does not store plaintext and cannot be used for login or other accounts',async()=>{
    const records=(await db.query("SELECT token_hash FROM ag_sessions WHERE token_hash LIKE 'recovery:%'")).rows;
    assert.equal(records.length,1);
    assert.notEqual(records[0].token_hash.slice(9),code.replaceAll('-',''));
    assert.equal((await request('me',null,'session='+code.replaceAll('-','').slice(0,48))).status,401);
    for(const fields of [{email,code:old},{email:'other@example.test',code},{email,code:inviteCode}]){
      assert.equal((await request('account/reset',{...fields,newPassword})).status,403);
    }
    assert.equal((await request('account/reset',{email,code,newPassword:'1'})).status,400);
  });
  await t.test('Single use even under concurrent redemption, revokes other sessions of the teacher only',async()=>{
    const responses=await Promise.all([1,2].map(()=>request('account/reset',{email,code,newPassword})));
    assert.deepEqual(responses.map(r=>r.status).sort(),[200,403]);
    assert.equal((await request('account/reset',{email,code,newPassword})).status,403);
    for(const c of [a,b])assert.equal((await request('me',null,c)).status,401);
    assert.equal((await request('me',null,other)).status,200);
    assert.equal((await request('auth',{email,password,mode:'login'})).status,401);
  });
  const next=cookie(await request('auth',{email,password:newPassword,mode:'login'}));
  await t.test('Expired codes fail and changing a password requires reauthentication',async()=>{
    const exp=await(await request('account/code',{currentPassword:newPassword},next)).json();
    await db.query("UPDATE ag_sessions SET expires_at=now()-interval '1 minute' WHERE token_hash LIKE 'recovery:%'");
    assert.equal((await request('account/reset',{email,code:exp.code,newPassword:password})).status,403);
    assert.equal((await request('account/change',{currentPassword:newPassword,newPassword:password},next)).status,200);
    assert.equal((await request('me',null,next)).status,401);
    assert.equal((await request('auth',{email,password,mode:'login'})).status,200);
  });
  await t.test('Limits retries',async()=>{
    let res;
    for(let i=0;i<5;i++)res=await request('account/reset',{email,code,newPassword});
    assert.equal(res.status,429);
  });
});
