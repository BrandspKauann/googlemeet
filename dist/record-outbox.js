// Entries stay encrypted in the durable queue until the server acknowledges the same id.
(function(){
 function create({pending,send,failed=()=>{},parallel=3,now=Date.now,random=Math.random}){
  const attempts=new Map(),running=new Map();
  let timer,closed=false;
  function pump(){
   clearTimeout(timer);
   if(closed)return;
   let next=Infinity;
   for(const [key,body] of pending){
    if(running.size>=parallel)break;
    if(running.has(key))continue;
    const retry=attempts.get(key);
    if(retry?.at>now()){next=Math.min(next,retry.at);continue;}
    const task=Promise.resolve().then(()=>send(body,key)).then(()=>{
     pending.delete(key);attempts.delete(key);
    }).catch(err=>{
     const count=(retry?.count||0)+1;
     const delay=Math.min(30000,800*2**Math.min(6,count-1))*(1+random()*.3);
     attempts.set(key,{count,at:now()+Math.round(delay)});
     failed(err,count);
    }).finally(()=>{running.delete(key);pump();});
    running.set(key,task);
   }
   if(next!==Infinity&&running.size<parallel)timer=setTimeout(pump,Math.max(1,next-now()));
  }
  function resume(){for(const entry of attempts.values())entry.at=0;pump();}
  async function drain(){
   resume();
   while(running.size)await Promise.allSettled([...running.values()]);
   return !pending.size;
  }
  function close(){closed=true;clearTimeout(timer);window.removeEventListener?.('online',resume);}
  window.addEventListener?.('online',resume);
  return {pump,drain,close};
 }
 window.recordOutbox={create};
})();
