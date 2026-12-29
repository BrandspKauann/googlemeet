import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter,once} from 'node:events';
import WebSocket from 'ws';
import {socketServer,directUrl} from './cloud/socket-server.mjs';
import {hostedNotices} from './cloud/room-notices.mjs';
import {managedTurnEnabled,relayServers} from './cloud/managed-turn.mjs';

test('authenticated sockets share one listener and only wake their own room',{timeout:5000},async t=>{
 const secret='a'.repeat(40);
 const db=new EventEmitter();
 let connections=0;
 db.connect=async()=>{connections++};
 db.query=async sql=>assert.equal(sql,'LISTEN ag_room_updates');
 db.end=async()=>{};
 const server=socketServer({secret,connect:()=>db});
 const sockets=[];
 t.after(()=>{for(const socket of sockets)socket.terminate();server.close()});
 server.listen(0,'127.0.0.1');
 await once(server,'listening');
 const channel=hostedNotices((sql,[payload])=>{
  assert.equal(sql,"SELECT pg_notify('ag_room_updates',$1)");
  assert.match(payload,/^[-\w]{43}$/);
  db.emit('notification',{channel:'ag_room_updates',payload});
 },secret);
 const open=async (id,valid=true)=>{
  const {url,ticket}=channel.client(id);
  const socket=new WebSocket('ws://127.0.0.1:'+server.address().port+url);
  sockets.push(socket);
  await once(socket,'open');
  socket.send(valid?ticket:'invalid');
  if(!valid)return assert.equal((await once(socket,'close'))[0],1008);
  assert.equal((await once(socket,'message'))[0].toString(),'ready');
  return socket;
 };
 await open('bad',false);
 assert.equal(connections,0);
 const one=await open('one'),two=await open('two');
 assert.equal(connections,1);
 const messages=[];
 two.on('message',m=>messages.push(m.toString()));
 const update=once(one,'message');
 channel.wake('one');
 assert.equal((await update)[0].toString(),'update');
 const second=once(two,'message');
 channel.wake('two');
 await second;
 assert.deepEqual(messages,['update']);
 const closed=once(one,'close');
 db.emit('error',new Error('lost listener'));
 await closed;
});
test('Neon direct connection uses verified TLS and preserves database name',()=>{
 const url=new URL(directUrl('postgresql://user@node-pooler.region.neon.tech/db?sslmode=require'));
 assert.equal(url.hostname,'node.region.neon.tech');
 assert.equal(url.searchParams.get('sslmode'),'verify-full');
 assert.equal(url.pathname,'/db');
});
test('Cloudflare TURN is optional and returns only relay credentials',async()=>{
 const env={TURN_KEY_ID:'key',TURN_KEY_API_TOKEN:'private'};
 assert.equal(managedTurnEnabled({...env,TURN_URL:'turn:local'}),false);
 assert.deepEqual(await relayServers({}),[]);
 const servers=await relayServers(env,async(url,opts)=>{
  assert.equal(opts.headers.Authorization,'Bearer private');
  assert.equal(JSON.parse(opts.body).ttl,21600);
  return Response.json({iceServers:[{urls:['stun:example']},{urls:['turn:turn.cloudflare.com:3478?transport=udp','turn:other:1234','turns:turn.cloudflare.com:443?transport=tcp'],username:'short',credential:'token',extra:'private'}]});
 });
 assert.deepEqual(servers,[{urls:['turn:turn.cloudflare.com:3478?transport=udp','turns:turn.cloudflare.com:443?transport=tcp'],username:'short',credential:'token'}]);
 await assert.rejects(relayServers(env,async()=>new Response(null,{status:401})),/unavailable/);
});
