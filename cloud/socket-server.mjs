import http from 'node:http';
import pg from 'pg';
import {WebSocketServer} from 'ws';
import {verify} from './room-notices.mjs';

export function directUrl(connectionString){
 const url=new URL(connectionString);
 if(url.hostname.endsWith('.neon.tech')){
  url.hostname=url.hostname.replace(/-pooler\./,'.');
  url.searchParams.set('sslmode','verify-full');
 }
 return url.href;
}

// One dedicated LISTEN connection per active instance, never per viewer.
export function socketServer({secret=process.env.ROOM_PUSH_SECRET,connect=()=>new pg.Client({
 connectionString:directUrl(process.env.DATABASE_URL_UNPOOLED||process.env.DATABASE_URL),
 connectionTimeoutMillis:6000,keepAlive:true,keepAliveInitialDelayMillis:15000
})}={}){
 const server=http.createServer((req,res)=>{res.writeHead(426,{'Cache-Control':'no-store'});res.end('WebSocket required')});
 const sockets=new WebSocketServer({server,maxPayload:512,perMessageDeflate:false});
 const rooms=new Map();
 let session,idle;
 function release(s){
  if(session!==s)return;
  session=null;
  clearTimeout(idle);
  for(const group of rooms.values())for(const socket of group)socket.terminate();
  s.db.end().catch(()=>{});
 }
 function subscribe(){
  clearTimeout(idle);
  if(session)return session;
  const db=connect();
  const s=session={db};
  db.on('error',()=>release(s));
  db.on('end',()=>release(s));
  db.on('notification',event=>{
   if(session!==s||event.channel!=='ag_room_updates')return;
   for(const socket of rooms.get(event.payload)||[]){
    if(socket.readyState===1&&socket.bufferedAmount<4096)socket.send('update');
   }
  });
  s.ready=db.connect().then(()=>db.query('LISTEN ag_room_updates'));
  return s;
 }
 function checkIdle(){
  if(!rooms.size&&session){
   const s=session;
   clearTimeout(idle);idle=setTimeout(()=>release(s),5000);idle.unref();
  }
 }
 sockets.on('connection',socket=>{
  socket.on('error',()=>socket.terminate());
  const timeout=setTimeout(()=>socket.terminate(),10000);
  socket.once('close',()=>{clearTimeout(timeout);checkIdle()});
  socket.once('message',async raw=>{
   const topic=secret&&verify(secret,raw.toString(),'watch');
   if(!topic)return socket.close(1008);
   socket.on('message',()=>socket.close(1008));
   let s;
   try{
    s=subscribe();
    await s.ready;
    if(s!==session||socket.readyState!==1){socket.terminate();checkIdle();return}
    clearTimeout(timeout);
    if(!rooms.has(topic))rooms.set(topic,new Set());
    const group=rooms.get(topic);group.add(socket);
    socket.once('close',()=>{
     group.delete(socket);
     if(!group.size)rooms.delete(topic);
     checkIdle();
    });
    socket.send('ready');
   }catch{
    if(s)release(s);
    socket.close(1011);
   }
  });
 });
 server.on('close',()=>{if(session)release(session)});
 return server;
}
