import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import {webcrypto} from 'node:crypto';
test('diagnostic batches retry with the same id and measure audio without storing captions',async()=>{
 let timer,now=10000;
 const sent=[],window={addEventListener(){}};
 const flush=()=>new Promise(resolve=>setImmediate(resolve));
 vm.runInNewContext(fs.readFileSync('dist/diagnostics.js','utf8'),{
  window,Date:{now:()=>now},AbortSignal,crypto:webcrypto,clearInterval(){},setInterval(f){timer=f;return 1;},
  async fetch(_,request){sent.push(JSON.parse(request.body));return {ok:sent.length>1};}
 });
 const d=window.classDiagnostics;
 d.start('test','local');await flush();d.microphone(true);
 window.sonioxDiagnostics=()=>({sessions:1,capture:{inputSamples:144000,audioBytes:192000,originalTokens:0,receivedMessages:10},lastFailure:{message:'sensitive'}});
 now+=15000;timer();await flush();
 assert.equal(sent[0].batch,sent[1].batch);
 now+=15000;timer();await flush();
 const events=sent[2].events;
 assert.equal(events.find(e=>e.code==='audio').sentMs,6000);
 assert.ok(events.some(e=>e.code==='no_tokens'));
 assert.ok(!JSON.stringify(sent).includes('sensitive'));
 d.stop();await flush();assert.ok(sent.at(-1).events.some(e=>e.code==='leave'));
});
