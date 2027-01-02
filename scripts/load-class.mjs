// Local-only control-plane benchmark. This never needs a production URL or API key.
import http from 'node:http';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {PGlite} from '@electric-sql/pglite';
import {createCloudHandler} from '../cloud/handler.mjs';

const schema=readFileSync(new URL('../db/schema.sql',import.meta.url),'utf8');
const digest=text=>createHash('sha256').update(text).digest('hex');
const opaque=text=>digest(text).slice(0,48);
const int=(n,low,high)=>Number.isInteger(n)&&n>=low&&n<=high;
const round=n=>Math.round(n*100)/100;
export const defaults=[4,6,10,20].map(size=>({rooms:1,size})).concat([{rooms:50,size:4},{rooms:200,size:4}]);

// Synthetic fixtures exercise the same indexes as normal rooms. No fixture
// contains speech or credentials. No production DB client is constructed.
async function seed(db,rooms,size){
 await db.exec('TRUNCATE ag_users,ag_rooms,ag_participants,ag_transcripts,ag_events,ag_sessions,ag_diagnostics RESTART IDENTITY');
 const clients=[];
 for(let r=0;r<rooms;r++){
  const rid=opaque('room'+r);
  for(let n=0;n<size;n++){
   const id=opaque(rid+'member'+n);
   clients.push({rid,id,n,token:opaque('test'+id),since:'0',after:'0'});
  }
 }
 const payload=JSON.stringify(clients.map(({rid,id,n,token})=>({rid,id,n,token_hash:digest(token)})));
 await db.query(`WITH people AS MATERIALIZED (
  SELECT * FROM jsonb_to_recordset($1::jsonb) AS p(rid text,id text,n int,token_hash text)
 ), teachers AS (
  INSERT INTO ag_users(id,email,name,salt,password_hash)
  SELECT id,id||'@example.invalid','Docente de teste','fixture','fixture' FROM people WHERE n=0 RETURNING id
 ), rooms AS (
  INSERT INTO ag_rooms(id,owner_id,title,student_language)
  SELECT p.rid,t.id,'Teste local','pt' FROM people p JOIN teachers t ON t.id=p.id RETURNING id
 )
 INSERT INTO ag_participants(id,room_id,name,language,role,status,token_hash,last_seen)
 SELECT p.id,p.rid,'Pessoa '||p.n,CASE WHEN n=0 THEN 'zh' ELSE 'pt' END,
   CASE WHEN n=0 THEN 'teacher' ELSE 'student' END,'accepted',p.token_hash,now()-interval '15 seconds'
 FROM people p JOIN rooms r ON r.id=p.rid`,[payload]);
 await db.exec(`INSERT INTO ag_events(room_id,type) SELECT id,'members' FROM ag_rooms;
  INSERT INTO ag_events(room_id,type,recipient_id,data)
   SELECT a.room_id,'signal',b.id,jsonb_build_object('from',a.id,'to',b.id,'type','candidate')
   FROM ag_participants a JOIN ag_participants b ON a.room_id=b.room_id AND a.id<>b.id;
  INSERT INTO ag_transcripts(id,room_id,member_id,client_id,payload,captured_at)
   SELECT id,room_id,id,id,jsonb_build_object('algorithm','AES-GCM','v',1,'iv','mock','ciphertext',repeat('x',128),'audience','all'),now()
   FROM ag_participants WHERE role='teacher';
  ANALYZE ag_rooms;ANALYZE ag_participants;ANALYZE ag_events;ANALYZE ag_transcripts;`);
 return clients;
}

export function percentile(sorted,fraction){
 return sorted[Math.max(0,Math.ceil(fraction*sorted.length)-1)]??0;
}

// Executor has no external URL parameter. Every fetch targets this process.
export async function benchmark({cases=defaults,rounds=4,concurrency=24}={}){
 if(!int(concurrency,1,100)||!int(rounds,1,30)||!Array.isArray(cases)||cases.length===0||cases.length>12||
  cases.some(c=>!int(c?.rooms,1,500)||!int(c?.size,2,20)||c.rooms*c.size>2500))throw Error('Cenário fora dos limites locais.');
 const db=new PGlite();
 let calls=0;
 const handler=createCloudHandler(()=>({query:(sql,params)=>{calls++;return db.query(sql,params);}}));
 const server=http.createServer(handler);
 try{
  await db.exec(schema);
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  const base='http://127.0.0.1:'+server.address().port+'/api/rooms/';
  const results=[];
  for(const {rooms,size} of cases){
   const clients=await seed(db,rooms,size);
   // Prime the database only. The first scenario includes the cold HTTP path.
   await db.query('SELECT 1');calls=0;
   let failed=0,requests=0,bytes=0,extra=0;
   const times=[];
   async function sync(client,first){
    const signals=new Set();
    let pages=0;
    while(true){
     const start=performance.now();requests++;
     try{
      const res=await fetch(base+client.rid+'/sync?since='+client.since+'&after='+client.after,{
       redirect:'error',headers:{Authorization:'Bearer '+client.token},signal:AbortSignal.timeout(20000)
      });
      const body=await res.text();bytes+=Buffer.byteLength(body);
      if(!res.ok)throw Error('HTTP');
      const batch=JSON.parse(body);
      if(batch.state.id!==client.rid||batch.state.you.id!==client.id||batch.state.members.length!==size)throw Error('Participantes');
      for(const event of batch.events){
       if(event.type!=='signal')continue;
       if(event.data.to!==client.id||signals.has(event.data.from))throw Error('Destinatário');
       signals.add(event.data.from);
      }
      if(batch.records.length!==(first&&!pages?1:0))throw Error('Cursor de registros');
      client.since=batch.cursor;client.after=batch.records.at(-1)?.seq||client.after;
      if(!batch.more){
       if(signals.size!==(first?size-1:0))throw Error('Eventos ausentes');
       return;
      }
      if(++pages>15)throw Error('Paginação');
      extra++;
     }catch{failed++;return;}
     finally{times.push(performance.now()-start);}
    }
   }
   const start=performance.now();
   for(let roundNo=0;roundNo<rounds;roundNo++){
    let next=0;
    await Promise.all(Array.from({length:Math.min(clients.length,concurrency)},async()=>{
     while(next<clients.length)await sync(clients[next++],roundNo===0);
    }));
   }
   const elapsed=performance.now()-start;
   times.sort((a,b)=>a-b);
   results.push({rooms,size,clients:clients.length,rounds,concurrent:Math.min(clients.length,concurrency),
    requests,extra,sql:calls,errors:failed,p50ms:round(percentile(times,.5)),p95ms:round(percentile(times,.95)),
    p99ms:round(percentile(times,.99)),milliseconds:round(elapsed),requestsPerSecond:round(requests*1000/elapsed),
    bytesPerRequest:Math.round(bytes/requests)});
  }
  return results;
 }finally{
  if(server.listening)await new Promise(resolve=>{server.close(resolve);server.closeAllConnections();});
  await db.close();
 }
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const args=process.argv.slice(2);
 if(args.some(arg=>!/^--(rounds=\d+|concurrency=\d+|json)$/.test(arg)))throw Error('Use --rounds=N --concurrency=N --json');
 const read=(key,fallback)=>Number(args.find(arg=>arg.startsWith('--'+key+'='))?.split('=')[1]??fallback);
 const results=await benchmark({rounds:read('rounds',4),concurrency:read('concurrency',24)});
 if(args.includes('--json'))console.log(JSON.stringify(results));
 else{console.log('Somente sincronização HTTP, PostgreSQL em memória. Sem vídeo, áudio ou tradução.');console.table(results);}
 if(results.some(r=>r.errors))process.exitCode=1;
}
