import {createHmac,timingSafeEqual} from 'node:crypto';
function sign(key,text){return createHmac('sha256',key).update(text).digest('base64url')}
export function ticket(key,topic,action,ttl){
 const payload=topic+'.'+(Math.floor(Date.now()/1000)+ttl);
 return payload+'.'+sign(key,action+':'+payload);
}
export function verify(key,value,action){
 if(typeof value!=='string'||!/^[-\w]{43}\.\d{10}\.([-\w]{43})$/.test(value))return;
 const [topic,exp,mac]=value.split('.');
 if(+exp<=Date.now()/1000)return;
 if(timingSafeEqual(Buffer.from(mac),Buffer.from(sign(key,action+':'+topic+'.'+exp))))return topic;
}
export function notices(env=process.env){
 const key=env.ROOM_PUSH_SECRET,url=env.ROOM_PUSH_URL;
 if(!key||key.length<32||!url||!/^https:\/\/[\w.-]+(?::\d+)?$|^http:\/\/(?:localhost|127\.0\.0\.1):\d+$/.test(url))return null;
 const channel=id=>sign(key,'room:'+id);
 return {
  client:id=>({url:url.replace(/^http/,'ws')+'/updates',ticket:ticket(key,channel(id),'watch',90)}),
  async wake(id){
   const result=await fetch(url+'/wake',{method:'POST',headers:{Authorization:'Bearer '+ticket(key,channel(id),'wake',30)},signal:AbortSignal.timeout(3000),redirect:'error'});
   if(!result.ok)throw Error('Notificação indisponível');
  }
 };
}

// Same origin in production. Only the opaque room channel enters PostgreSQL notifications.
export function hostedNotices(query,key=process.env.ROOM_PUSH_SECRET){
 if(!key||key.length<32)return null;
 const channel=id=>sign(key,'room:'+id);
 return {
  client:id=>({url:'/api/updates',ticket:ticket(key,channel(id),'watch',90)}),
  wake:id=>query("SELECT pg_notify('ag_room_updates',$1)",[channel(id)])
 };
}
