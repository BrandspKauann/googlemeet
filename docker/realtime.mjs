import http from 'node:http';
import Redis from 'ioredis';
import {WebSocketServer} from 'ws';
import {verify} from '../cloud/room-notices.mjs';

const key=process.env.ROOM_PUSH_SECRET;
if(!key||key.length<32)throw Error('Configure ROOM_PUSH_SECRET');
const options={enableOfflineQueue:false,maxRetriesPerRequest:1,commandTimeout:3000};
const pub=new Redis(process.env.REDIS_URL,options),sub=pub.duplicate();
const rooms=new Map();
let listening=false;
function ready(){return listening&&pub.status==='ready'&&sub.status==='ready'}
for(const client of [pub,sub]){
 client.on('error',()=>{});
 client.on('close',()=>{
  if(client===sub)listening=false;
  for(const clients of rooms.values())for(const ws of clients)ws.terminate();
 });
}
sub.on('ready',async()=>{
 try{await sub.subscribe('aula:updates');listening=true;}
 catch{sub.disconnect(true)}
});
sub.on('message',(_,topic)=>{
 for(const ws of rooms.get(topic)||[])if(ws.readyState===1&&ws.bufferedAmount<4096)ws.send('update');
});
const server=http.createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store');
 if(req.url==='/health'){res.writeHead(ready()?200:503);return res.end(ready()?'ready':'offline')}
 const topic=req.method==='POST'&&req.url==='/wake'&&verify(key,req.headers.authorization?.replace(/^Bearer /,''),'wake');
 if(!topic){res.writeHead(403);return res.end()}
 try{
  if(!ready())throw Error();
  await pub.publish('aula:updates',topic);
  res.writeHead(204);
 }catch{res.writeHead(503)}
 res.end();
});
const wss=new WebSocketServer({server,path:'/updates',maxPayload:512,perMessageDeflate:false});
wss.on('connection',ws=>{
 if(!ready())return ws.terminate();
 const timer=setTimeout(()=>ws.terminate(),6000);
 ws.alive=true;
 ws.on('error',()=>ws.terminate());
 ws.on('pong',()=>ws.alive=true);
 ws.once('message',raw=>{
  clearTimeout(timer);
  const topic=verify(key,raw.toString(),'watch');
  if(!topic)return ws.close(1008);
  if(!rooms.has(topic))rooms.set(topic,new Set());
  const clients=rooms.get(topic);
  clients.add(ws);
  ws.on('close',()=>{clients.delete(ws);if(!clients.size)rooms.delete(topic)});
  ws.on('message',()=>ws.close(1008));
  ws.send('ready');
 });
 ws.on('close',()=>clearTimeout(timer));
});
setInterval(()=>{
 for(const ws of wss.clients){
  if(!ws.alive||!ready()){ws.terminate();continue}
  ws.alive=false;ws.ping();
 }
},20000).unref();
server.listen(8080,'0.0.0.0');
