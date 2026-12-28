import WebSocket from 'ws';
import {randomUUID} from 'node:crypto';
import {notices} from '../cloud/room-notices.mjs';
const bus=notices(),id=randomUUID(),client=bus.client(id);
const timer=setTimeout(()=>{console.error('No update');process.exit(1)},12000);
const socket=new WebSocket(client.url);
socket.onopen=()=>socket.send(client.ticket);
socket.onerror=e=>{console.error(e.message);process.exit(1)};
socket.onmessage=async({data})=>{
 if(data==='ready'){
  console.log('Subscribed');
  await bus.wake(id);
 }else if(data==='update'){
  console.log('Room update received via Redis');
  clearTimeout(timer);
  socket.close();
 }
};
