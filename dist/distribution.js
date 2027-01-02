// Media only. Keep the original data channels and negotiated direct paths open.
// No subscriber may turn off its direct copy until it has received actual RTP.
(function(){
 const kinds=['audio','video','video','audio'];
 const mask=tracks=>tracks.reduce((n,t,i)=>n|(t&&t.readyState!=='ended'?1<<i:0),0);
 const validTicket=t=>typeof t==='string'&&/^[a-zA-Z0-9_-]{64,768}$/.test(t);
 const connected=pc=>pc.connectionState==='connected';
 function waitFor(pc,test,event,timeout,optional=false){
  if(test())return Promise.resolve();
  return new Promise((resolve,reject)=>{
   const end=ok=>{
    clearTimeout(timer);pc.removeEventListener(event,check);
    if(ok)resolve();else reject(Error('Transporte indisponível.'));
   };
   const check=()=>{if(test())end(true);else if(['closed','failed'].includes(pc.connectionState))end(false);};
   const timer=setTimeout(()=>end(optional),timeout);
   pc.addEventListener(event,check);
  });
 }
 async function describe(pc,description){
  await pc.setLocalDescription(description);
  await waitFor(pc,()=>pc.iceGatheringState==='complete','icegatheringstatechange',3100,true);
  return {type:pc.localDescription.type,sdp:pc.localDescription.sdp};
 }
 function create({id,min=4,peers,tracks,ice,send,call,rebind,note=()=>{}}){
  let enabled=false,closed=false,publisher,timer,settle,retry=0,allowed=new Set();
  const receivers=new Map(),relayed=new Map(),backoff=new Map();
  const pcFor=()=>new RTCPeerConnection({bundlePolicy:'max-bundle',iceServers:ice()});
  const canUse=peer=>enabled&&allowed.has(peer)&&peers.get(peer)?.captions?.readyState==='open';
  function talk(op,peer,data={}){
   if(!closed)Promise.resolve(send({kind:'distribution',op,...data},peer)).catch(()=>{});
  }
  function direct(peer){
   if(relayed.delete(peer))Promise.resolve(rebind(peer)).catch(()=>{});
  }
  function closeInput(peer,failed=false){
   const r=receivers.get(peer);if(!r)return;
   receivers.delete(peer);
   if(failed){
    backoff.set(peer,Date.now()+20000);
    note('sfu_fallback',{peer:peer.slice(0,6)});
   }
   clearTimeout(r.probe);
   if(r.active)peers.get(peer)?.showMesh();
   talk('direct',peer,{ticket:r.ticket});r.pc.close();
  }
  function closeOutput(failed=false){
   const old=publisher;publisher=null;
   if(failed){retry=Date.now()+20000;note('sfu_fallback');}
   for(const peer of relayed.keys())direct(peer);
   if(old){if(old.ticket)talk('stop',undefined,{ticket:old.ticket});old.pc.close();}
  }
  function announce(peer){
   const p=publisher;
   if(!p?.ticket||!connected(p.pc))return;
   talk('offer',peer,{ticket:p.ticket,active:p.mask});
  }
  function bind(p){
   p.change=(p.change||Promise.resolve()).then(async()=>{
    if(publisher!==p)return;
    const local=tracks();
    await Promise.all(p.senders.map((sender,i)=>sender.track!==local[i]?sender.replaceTrack(local[i]||null):null));
    if(publisher!==p)return;
    const next=mask(local);
    if(next!==p.mask)syncTracks();
   }).catch(()=>{if(publisher===p)closeOutput(true);});
   return p.change;
  }
  async function publish(){
   const p=publisher={pc:pcFor(),mask:0};
   try{
    const local=tracks(),pc=p.pc;
    const transceivers=kinds.map((kind,i)=>pc.addTransceiver(local[i]||kind,{direction:'sendonly'}));
    p.senders=transceivers.map(t=>t.sender);p.mask=mask(local);
    pc.onconnectionstatechange=()=>{if(publisher===p&&pc.connectionState==='failed')closeOutput(true);};
    const description=await describe(pc,await pc.createOffer());
    if(publisher!==p)return;
    const result=await call({op:'publish',active:p.mask,description,mids:transceivers.map(t=>t.mid)});
    if(publisher!==p)return;
    if(!validTicket(result.ticket))throw Error();
    await pc.setRemoteDescription(result.description);
    await waitFor(pc,()=>connected(pc),'connectionstatechange',10000);
    if(publisher!==p)return;
    await bind(p);if(publisher!==p)return;
    p.ticket=result.ticket;p.started=Date.now();announce();
    note('sfu_ready',{roomSize:allowed.size+1});
   }catch{if(publisher===p)closeOutput(true);}
  }
  function evaluate(r){
   if(receivers.get(r.peer)!==r||!r.ready||!connected(r.pc)||!canUse(r.peer))return;
   const ready=kinds.every((kind,i)=>!(r.mask&(1<<i))||
    (r.tracks[i]?.kind===kind&&!r.tracks[i].muted&&r.tracks[i].readyState==='live'));
   if(!r.mask||!ready){
    r.waiting??=Date.now();
    if(Date.now()-r.waiting>6500)closeInput(r.peer,true);
    return;
   }
   r.waiting=undefined;
   if(!r.active&&!r.decoded){
    if(r.checking)return;
    r.checking=true;
    // The first unmute event may arrive before a decodable keyframe.
    r.pc.getStats().then(reports=>{
     if(receivers.get(r.peer)!==r)return;
     const readyTracks=new Set();
     reports.forEach(s=>{
      if(s.type==='inbound-rtp'&&(s.kind==='video'?s.framesDecoded>0:s.packetsReceived>0))readyTracks.add(s.mid);
     });
     r.decoded=r.mids.every(mid=>mid===null||readyTracks.has(mid));
     r.checking=false;
     if(r.decoded)evaluate(r);
     else if(Date.now()-r.connectedAt>8000)closeInput(r.peer,true);
     else r.probe=setTimeout(()=>evaluate(r),240);
    }).catch(()=>{if(receivers.get(r.peer)===r)closeInput(r.peer,true);});
    return;
   }
   if(!r.active){peers.get(r.peer).showTracks(r.tracks);r.active=true;}
   talk('ready',r.peer,{ticket:r.ticket,active:r.mask});
  }
  async function subscribe(peer,packet){
   const r={peer,pc:pcFor(),ticket:packet.ticket,mask:packet.active,tracks:[],last:Date.now(),generation:peers.get(peer).member.generation};
   receivers.set(peer,r);
   const current=()=>receivers.get(peer)===r;
   try{
    const response=await call({op:'subscribe',publisher:peer,ticket:r.ticket});
    if(!current())return;
    r.pc.ontrack=({track,transceiver})=>{
     const i=response.mids.indexOf(transceiver.mid);
     if(i<0||track.kind!==kinds[i])return;
     r.tracks[i]=track;
     track.onunmute=()=>evaluate(r);
     track.onended=()=>{if(current())closeInput(peer,true);};
    };
    r.pc.onconnectionstatechange=()=>{
     if(!current())return;
     if(r.pc.connectionState==='failed')closeInput(peer,true);else evaluate(r);
    };
    await r.pc.setRemoteDescription(response.description);
    const description=await describe(r.pc,await r.pc.createAnswer());
    if(!current())return;
    await call({op:'answer',ticket:response.ticket,description});
    await waitFor(r.pc,()=>connected(r.pc),'connectionstatechange',10000);
    if(!current())return;
    if(!kinds.every((_,i)=>!(r.mask&(1<<i))||r.tracks[i]))throw Error();
    r.mids=response.mids;r.connectedAt=Date.now();r.ready=true;evaluate(r);
   }catch{if(current())closeInput(peer,true);}
  }
  function receive(peer,p){
   if(!canUse(peer)||!validTicket(p?.ticket))return;
   const r=receivers.get(peer);
   if(p.op==='stop'){if(r?.ticket===p.ticket)closeInput(peer);return;}
   if(p.op==='direct'){if(publisher?.ticket===p.ticket)direct(peer);return;}
   if(!Number.isInteger(p.active)||p.active<1||p.active>15)return;
   if(p.op==='ready'&&p.ticket===publisher?.ticket&&p.active===publisher.mask&&connected(publisher.pc)){
    const first=!relayed.has(peer);
    relayed.set(peer,Date.now());
    if(first)Promise.resolve(rebind(peer)).catch(()=>direct(peer));
   }else if(p.op==='offer'){
    if(r?.ticket===p.ticket){r.last=Date.now();r.mask=p.active;evaluate(r);return;}
    if((backoff.get(peer)||0)>Date.now())return;
    if(r)closeInput(peer);
    backoff.set(peer,Date.now()+3500);
    void subscribe(peer,p).catch(()=>closeInput(peer,true));
   }
  }
  function syncTracks(){
   if(!enabled)return;
   const next=mask(tracks());
   if(!next){closeOutput();return;}
   if(publisher&&publisher.mask!==next){
    // Subscriptions only include live tracks. Return to direct before changing the set.
    closeOutput();clearTimeout(settle);
    retry=Date.now()+450;settle=setTimeout(syncTracks,500);return;
   }
   if(publisher){void bind(publisher);return;}
   if(Date.now()>=retry&&[...allowed].some(canUse)){
    try{void publish().catch(()=>closeOutput(true));}catch{closeOutput(true);}
   }
  }
  async function measure(r,now){
   if(r.measuring||!r.active)return;
   r.measuring=true;
   try{
    const reports=await r.pc.getStats();let bytes=0;
    reports.forEach(s=>{if(s.type==='inbound-rtp')bytes+=s.bytesReceived||0;});
    if(receivers.get(r.peer)!==r)return;
    if(bytes!==r.bytes)r.changed=now;
    if(now-r.changed>11000){closeInput(r.peer,true);return;}
    r.bytes=bytes;
    if(now-(r.reportAt||0)>=30000){
     note('sfu_usage',{peer:r.peer.slice(0,6),rxBytes:Math.max(0,bytes-(r.reportBytes||0)),intervalMs:now-(r.reportAt||r.last)});
     r.reportBytes=bytes;r.reportAt=now;
    }
   }catch{}finally{r.measuring=false;}
  }
  function tick(){
   const now=Date.now();
   for(const [peer,last] of relayed)if(!canUse(peer)||now-last>11000||!publisher||!connected(publisher.pc))direct(peer);
   for(const [peer,r] of receivers){
    if(!canUse(peer)||now-r.last>11000||peers.get(peer).member.generation!==r.generation)closeInput(peer);
    else void measure(r,now);
   }
   if(publisher?.started&&now-publisher.started>7*3600000)closeOutput();
   syncTracks();announce();
  }
  function stop(){
   enabled=false;clearInterval(timer);clearTimeout(settle);closeOutput();
   for(const peer of receivers.keys())closeInput(peer);
   backoff.clear();
  }
  function syncMembers(members){
   if(closed)return;
   allowed=new Set(members.filter(m=>m.id!==id&&m.online&&m.status==='accepted').map(m=>m.id));
   if(allowed.size+1<min){if(enabled)stop();return;}
   if(!enabled){enabled=true;timer=setInterval(tick,3500);tick();}
   for(const peer of relayed.keys())if(!allowed.has(peer))direct(peer);
   for(const peer of receivers.keys())if(!allowed.has(peer))closeInput(peer);
  }
  function peerReady(peer){if(canUse(peer)){direct(peer);closeInput(peer);syncTracks();announce(peer);}}
  return {syncMembers,syncTracks,peerReady,receive,usingRelay:peer=>relayed.has(peer),receiving:peer=>!!receivers.get(peer)?.active,
   upstream:()=>publisher?.pc,
   inbound:peer=>{const r=receivers.get(peer);if(r?.active)return {pc:r.pc,mids:r.mids};},
   fallback:peer=>{
    // Back off after sustained loss. Retry this participant separately.
    if(peer){closeInput(peer,true);backoff.set(peer,Date.now()+120000);}
    else{closeOutput(true);retry=Date.now()+120000;}
   },
   close(){stop();closed=true;}};
 }
 window.classSFU={create};
})();
