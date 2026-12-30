(() => {
 'use strict';
 const $=id=>document.getElementById(id);
 const tr=(pt,zh)=>document.documentElement.lang.startsWith('zh')?zh:pt;
 const viewport=$('screenViewport');
 const label=document.createElement('label'),toggle=document.createElement('input'),name=document.createElement('span');
 label.className='presenter-toggle';label.hidden=true;toggle.type='checkbox';toggle.id='videoSubtitles';toggle.checked=true;
 label.append(toggle,name);document.querySelector('#sharingOptions > div').append(label);
 const line=document.createElement('div'),target=document.createElement('strong'),original=document.createElement('span');
 line.id='videoSubtitlesLayer';line.hidden=true;line.dataset.userContent='true';
 line.append(target,original);viewport.append(line);
 const alert=document.createElement('button');
 alert.type='button';alert.id='videoCaptionNotice';alert.hidden=true;alert.dataset.userContent='true';viewport.append(alert);
 let room,owner,stream,deck=false,enabled=false,obtain,send,policy='',job=null,serial=0,destroyed=false;
 let timer,resize,lastBox,lastNotice='',noticeTimer,playTimer,translationAt=-Infinity;
 const local=()=>room?.you.role==='teacher'&&owner?.id===room.you.id;
 const publicMode=()=>room?.lesson?.captionsAudience!=='teacher';
 const share=()=>owner?.media?.shareKey||'';
 const revision=()=>room?.lesson?.captionsRevision||0;
 const valid=()=>!destroyed&&enabled&&!room?.ending&&!room?.ended&&room.you.status==='accepted'&&owner?.role==='teacher'&&share()&&room.lesson?.captionsEnabled!==false;
 const allowed=()=>valid()&&local()&&toggle.checked;
 const clipFor=vid=>vid?.closest('.slide-movie-box')?.dataset.clip||'';
 function hide(){
  clearTimeout(timer);clearInterval(resize);resize=null;lastBox=null;
  line.hidden=true;translationAt=-Infinity;target.textContent=original.textContent='';
 }
 function position(){
  if(!lastBox?.isConnected||viewport.clientWidth===0)return hide();
  const panel=viewport.getBoundingClientRect(),view=lastBox.getBoundingClientRect();
  // Exclude the bars of object-fit:contain, including in zoom and fullscreen.
  const sw=lastBox.videoWidth,sh=lastBox.videoHeight;
  const fit=sw&&sh?Math.min(view.width/sw,view.height/sh):0;
  const dx=fit?Math.max(0,(view.width-sw*fit)/2):0,dy=fit?Math.max(0,(view.height-sh*fit)/2):0;
  const x=Math.max(panel.left,view.left+dx),y=Math.max(panel.top,view.top+dy);
  const w=Math.min(panel.right,view.right-dx)-x,h=Math.min(panel.bottom,view.bottom-dy)-y;
  if(w<120||h<60){line.hidden=true;return;}
  const controls=local()&&lastBox.controls&&h>185;
  const inset=controls?Math.min(65,h*.24):Math.min(30,h*.05);
  line.style.left=(x-panel.left+w/2)+'px';
  line.style.bottom=(panel.bottom-y-h+inset)+'px';
  line.style.width=Math.min(w*.95,900)+'px';
  line.style.fontSize=Math.max(12,Math.min(w*.038,h*.066,28))+'px';
  line.hidden=false;
 }
 function display(packet){
  const box=packet.clip?[...viewport.querySelectorAll('.slide-movie')].find(v=>clipFor(v)===packet.clip):$('screenVideo');
  if(!box||packet.clip&&Math.abs(box.currentTime-packet.at)>4)return;
  if(!packet.text&&!packet.translation)return hide();
  const translated=packet.translation.trim(),raw=packet.text.trim();
  if(!translated&&!raw)return;
  // Retain the previous translation while the next original is still forming.
  if(!translated&&lastBox===box&&performance.now()-translationAt<2250)return;
  if(translated)translationAt=performance.now();
  // Truncate the start of a long utterance so the newest words are visible.
  const short=(text,n)=>Array.from(text).length>n?'…'+Array.from(text).slice(-n).join('').replace(/^[^ ]{1,10} /u,''):text;
  const width=box.getBoundingClientRect().width;
  const limit=width<400?63:96;
  target.textContent=short(translated||raw,limit);
  original.textContent=translated&&translated!==raw?short(raw,width<410?24:42):'';
  original.hidden=!original.textContent;
  lastBox=box;position();clearTimeout(timer);
  if(!line.hidden&&!resize)resize=setInterval(position,250);
  timer=setTimeout(hide,packet.final?4700:6000);
 }
 function notice(kind){
  clearTimeout(noticeTimer);
  lastNotice=kind;alert.hidden=!['retry','failed','silent'].includes(kind);
  if(alert.hidden)return;
  if(kind==='silent')noticeTimer=setTimeout(()=>{alert.hidden=true;},7000);
  alert.disabled=kind!=='failed';
  alert.textContent=kind==='failed'?tr('Legendas do vídeo indisponíveis · Tentar novamente','视频字幕暂不可用 · 点击重试'):
    kind==='silent'?tr('Compartilhe também o áudio para traduzir o vídeo.','请同时共享音频，以便翻译视频。'):
    tr('Reconectando legendas do vídeo…','正在重新连接视频字幕…');
 }
 function tag(){return [share(),revision(),publicMode(),room?.studentLanguage,owner?.id].join('/');}
 function canSend(packet){
  return valid()&&local()&&publicMode()&&packet.key===share()&&packet.revision===revision()&&
   (!packet.text&&!packet.translation||toggle.checked&&packet.serial===serial);
 }
 function deliver(text,translation,final,clip='',at=0){
  const packet={kind:'videoCC',v:1,key:share(),revision:revision(),serial,clip,at,
   text:text.slice(-700),translation:translation.slice(-700),final};
  if(text||translation)display(packet);else hide();
  if(canSend(packet))send(packet).catch(()=>{});
 }
 function receive(member,packet){
  if(!valid()||!publicMode()||local()||member.id!==owner.id||member.role!=='teacher'||member.status!=='accepted'||
    packet.v!==1||packet.key!==share()||packet.revision!==revision()||typeof packet.clip!=='string'||packet.clip.length>90||
    !Number.isFinite(packet.at)||typeof packet.text!=='string'||typeof packet.translation!=='string'||
    packet.text.length>700||packet.translation.length>700)return;
  if(!packet.text&&!packet.translation)hide();else display(packet);
 }
 function stop(clear=true){
  if(job)serial++;
  clearTimeout(playTimer);
  const previous=job;job=null;
  if(previous){clearTimeout(previous.wait);previous.audio?.stop();previous.cleanup?.();}
  hide();notice('');
  if(clear&&previous&&publicMode()&&valid()&&local()){
   // Clear a caption on the remote display even when the option was just turned off.
   send({kind:'videoCC',v:1,key:share(),revision:revision(),serial,clip:'',at:0,text:'',translation:'',final:true}).catch(()=>{});
  }
 }
 const sources=new WeakMap();
 function movieAudio(v){
  if(!sources.has(v)){
   if(v.captureStream||v.mozCaptureStream){
    const tracks=(v.captureStream||v.mozCaptureStream).call(v);
    for(const copy of tracks.getVideoTracks())copy.stop();
    sources.set(v,tracks);
   }else{
    const ctx=new AudioContext(),src=ctx.createMediaElementSource(v),dest=ctx.createMediaStreamDestination();
    src.connect(ctx.destination);src.connect(dest);ctx.resume().catch(()=>{});
    v.addEventListener('emptied',()=>{src.disconnect();ctx.close().catch(()=>{});sources.delete(v);},{once:true});
    sources.set(v,dest.stream);
   }
  }
  return sources.get(v);
 }
 function begin(v){
  if(!allowed()||v&&(v.paused||v.seeking||!v.isConnected)||!v&&deck)return;
  if(job&&job.video===v&&!job.ending)return;
  stop();
  const j=job={video:v,serial,scope:policy,source:stream};
  function validJob(){return job===j&&serial===j.serial&&allowed()&&policy===j.scope&&(!v||v.isConnected);}
  function attach(){
   if(!validJob()||j.ending)return;
   try{
    const source=v?movieAudio(v):stream;
    let track;
    function connect(){
     if(!validJob()||j.ending||track?.readyState==='live')return;
     track=source.getAudioTracks().find(t=>t.readyState==='live');
     if(!track){
      if(!v)notice('silent');
      else j.wait=setTimeout(()=>{if(validJob()&&!j.ending&&!track)notice('failed');},4000);
      return;
     }
     clearTimeout(j.wait);notice('');
     track.addEventListener('ended',ended);
     j.audio=window.videoVoice.listen(track,{
      valid:validJob,session:()=>obtain(share()),
      status:code=>{if(validJob())notice(code);},
      caption:(text,translated,final)=>{
       if(validJob()&&(!v||!v.seeking))deliver(text,translated,final,clipFor(v),v?.currentTime||0);
      }
     });
    }
    function ended(){
     if(!validJob()||j.ending)return;
     if(v&&(v.ended||v.paused)){finish();return;}
     track?.removeEventListener('ended',ended);
     j.audio?.stop();track=null;connect();
    }
    source.addEventListener('addtrack',connect);
    j.cleanup=()=>{
     source.removeEventListener('addtrack',connect);track?.removeEventListener('ended',ended);
     if(v&&(v.captureStream||v.mozCaptureStream)){
      sources.delete(v);
      for(const copy of source.getTracks())copy.stop();
     }
    };
    connect();
   }catch{if(validJob())notice('failed');}
  }
  attach();
 }
 function run(){
  if(!allowed())return;
  if(!deck){if(stream)begin(null);return;}
  const v=[...viewport.querySelectorAll('.slide-movie')].find(v=>!v.paused&&!v.seeking);
  if(v)begin(v);
 }
 function playback(event){
  const v=event.target;
  if(!v.matches?.('.slide-movie')||!allowed())return;
  if(event.type==='playing'||event.type==='seeked'){if(!v.paused)begin(v);return;}
  if(job?.video!==v)return;
  if(event.type==='seeking'||event.type==='emptied'){stop();return;}
  finish();
 }
 function finish(){
  if(!job||job.ending)return;
  clearTimeout(job.wait);
  job.ending=true;job.audio?.finish();
  playTimer=setTimeout(()=>stop(),5100);
 }
 for(const event of ['playing','seeked','seeking','pause','ended','emptied'])viewport.addEventListener(event,playback,true);
 toggle.onchange=()=>{stop();run();};
 alert.onclick=()=>{if(lastNotice==='failed'){stop();run();}};
 function sync(next){
  if(destroyed)return;
  ({room,owner,stream,deck,enabled,obtain,send}=next);
  name.textContent=tr('Legendas do vídeo','视频字幕');
  label.hidden=!(valid()&&local());
  const now=tag()+'/'+!!valid()+'/'+deck;
  if(policy===now){
   if(job&&!deck&&job.source!==stream){stop();run();}
   else if(!job&&allowed()&&!deck&&stream)begin(null);
   return;
  }
  policy=now;stop(false);run();
 }
 function resetClip(){if(job?.video)stop();else if(!local())hide();}
 function destroy(){destroyed=true;stop(false);line.remove();alert.remove();label.remove();}
 window.videoCaptions={sync,receive,canSend,resetClip,destroy};
})();
