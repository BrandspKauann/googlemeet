import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const src=fs.readFileSync('dist/record-outbox.js','utf8');
function create(keys,send){
 const pending=new Map(keys.map(k=>[k,k]));
 const window={};
 vm.runInNewContext(src,{setTimeout,clearTimeout,window});
 return {pending,q:window.recordOutbox.create({pending,send})};
}
const tick=()=>new Promise(resolve=>setImmediate(resolve));
test('slow storage cannot stall other fragments, and the number in flight is bounded',async()=>{
 const sent=[],release=[];
 const {q,pending}=create([1,2,3,4,5],async(_,key)=>{
  sent.push(key);await new Promise(resolve=>release[key]=resolve);
 });
 q.pump();q.pump();await tick();assert.deepEqual(sent,[1,2,3]);
 release[2]();await tick();assert.deepEqual(sent,[1,2,3,4]);
 release[4]();await tick();assert.deepEqual(sent,[1,2,3,4,5]);
 assert.deepEqual([...pending.keys()],[1,3,5]);
 const done=q.drain();
 release[1]();release[3]();release[5]();
 assert.ok(await done);q.close();
});
test('a failure backs off, retry uses the same key, and ending waits for the retry',async()=>{
 const calls=[];
 const {q,pending}=create(['same','other'],async(_,key)=>{
  calls.push(key);if(calls.length===1)throw Error('offline');
 });
 q.pump();await tick();q.pump();await tick();
 assert.deepEqual(calls,['same','other']);assert.deepEqual([...pending.keys()],['same']);
 assert.ok(await q.drain());assert.deepEqual(calls,['same','other','same']);q.close();
});
test('ordered by time of capture even if requests are acknowledged in reverse',()=>{
 const line=fs.readFileSync('dist/room.js','utf8').split('\n').find(s=>s.startsWith('const compareRecords='));
 const order=vm.runInNewContext(line+'\ncompareRecords');
 const records=[{at:'2027-01-02T12:00:00.700Z',seq:1},{at:'2027-01-02T12:00:00.200Z',seq:3},{at:'2027-01-02T12:00:00.500Z',seq:2}];
 assert.deepEqual(records.sort(order).map(r=>r.seq),[3,2,1]);
});
