// The background stays on the normal screen track. Video files go separately to
// accepted viewers, over a separate reliable WebRTC data channel. Each tab
// decodes its own temporary Blob, so playback is independent of screen FPS.
(() => {
 'use strict';
 const $=id=>document.getElementById(id);
 const tr=(pt,zh)=>document.documentElement.lang.startsWith('zh')?zh:pt;
 const make=(tag,cls)=>{const n=document.createElement(tag);n.className=cls;n.dataset.userContent='true';return n;};
 const tools=make('span','slide-movie-tools'),status=make('span','slide-movie-status');
 status.setAttribute('role','status');tools.append(status);tools.hidden=true;
 const layer=make('div','slide-movie-layer');
 $('lessonContent').prepend(layer);
 const peers=new Map(),cache=new Map();
 const maxBytes=200*1024*1024, maxClips=16;
 let room,key='',page=-1,visit='',teacher=false,standalone=false,plan=null,media=[],players=[],heartbeat,closed=false;
 let pageBirth=0,lastPing=0,skew=0,delay=Infinity;
 const current=p=>!closed&&peers.get(p.id)===p&&p.valid();
 const contact=()=>peers.get(room?.teacher?.id);
 function post(p,msg){
  return !!(key&&p&&current(p)&&p.transfer.control({...msg,key,page,visit}));
 }
 function ask(){
  lastPing=performance.now();
  post(contact(),{op:'hello',t:lastPing});
 }
 function formatClip(m){
  const {x,y,width,height,id,blob}=m;
  return {x,y,width,height,id,size:blob?.size||0,type:blob?.type||''};
 }
 function validClip(m){
  return m&&typeof m.id==='string'&&/^[A-Za-z0-9_-]{1,36}$/.test(m.id)&&
   [m.x,m.y,m.width,m.height].every(n=>Number.isFinite(n)&&n>=0&&n<=1.0001)&&
   m.width>0&&m.height>0&&m.x+m.width<=1.0001&&m.y+m.height<=1.0001&&
   Number.isSafeInteger(m.size)&&m.size>=0&&m.size<=maxBytes&&
   (!m.size||m.type==='video/mp4'||m.type==='video/webm');
 }
 function updateStatus(){
  const active=players.filter(s=>!s.failed),error=players.some(s=>s.failed);
  const students=teacher?room.online.filter(m=>m.role==='student'&&m.status==='accepted'):[];
  let label='',warn=error;
  if(error)label=tr('Vídeo indisponível · confira o formato','视频不可用，请检查格式');
  else if(active.length){
   if(!active.every(s=>s.ready)){
    const pct=teacher?'':contact()?.percent;
    label=tr('Preparando vídeo','正在加载视频')+(pct?' · '+pct+'%':'…');
   }else if(teacher&&students.length){
    const ready=students.filter(m=>peers.get(m.id)?.state==='ready').length;
    const failed=students.some(m=>peers.get(m.id)?.state==='error');
    const unavailable=students.some(m=>!peers.get(m.id)?.open);
    if(failed){warn=true;label=tr('Falha no vídeo do aluno','学生端视频加载失败');}
    else if(ready===students.length)label=tr('Vídeo pronto para todos','视频已就绪');
    else if(unavailable&&performance.now()-pageBirth>8000){
     warn=true;label=tr('Peça ao aluno para atualizar a sala','请学生刷新课堂页面');
    }else{
     const pct=students.length===1?peers.get(students[0].id)?.percent:0;
     label=tr('Preparando para a turma','正在为学生加载')+' · '+(pct?pct+'%':ready+'/'+students.length);
    }
   }else label=tr('Vídeo pronto','视频已就绪');
  }
  if(label!==status.textContent)status.textContent=label;
  tools.hidden=!label;tools.classList.toggle('movie-warning',warn);
 }
 function feedback(){
  if(!teacher&&players.length){
   const state=players.some(s=>s.failed)?'error':players.every(s=>s.ready)?'ready':'loading';
   post(contact(),{op:'status',state});
  }
  updateStatus();
 }
 function cleanPlayers(){
  if(players.length)window.videoCaptions?.resetClip();
  for(const s of players){
   s.disposed=true;
   const v=s.video;
   if(v){v.pause();v.removeAttribute('src');v.load();}
   if(s.url)URL.revokeObjectURL(s.url);
  }
  players=[];layer.replaceChildren();
 }
 function reportProblem(s){
  if(s.disposed)return;
  s.failed=true;
  if(s.play)s.play.hidden=true;
  if(s.video)s.video.hidden=true;
  s.note.textContent=standalone
   ?tr('Não foi possível reproduzir o vídeo. Verifique a conexão e tente novamente com um MP4 (H.264/AAC).','无法播放视频。请检查网络连接，并使用 MP4（H.264/AAC）重试。')
   :tr('Use um vídeo MP4 (H.264/AAC) incorporado ao PPTX.','请在 PPTX 中嵌入 MP4 视频（H.264/AAC）。');
  s.note.hidden=false;s.sound.hidden=true;feedback();
 }
 function broadcast(s,target){
  const v=s.video;
  if(!teacher||s.disposed||!v||s.failed)return;
  const message={op:'clock',i:s.i,seconds:v.currentTime,running:!v.paused&&!v.ended&&!s.stalled,at:performance.now()};
  if(target)post(target,message);else for(const p of peers.values())post(p,message);
 }
 function resumeStudent(s){
  const v=s.video;
  if(s.starting||s.failed||s.disposed)return;
  s.starting=true;
  v.play().catch(async err=>{
   if(s.disposed||!s.clock?.running||err.name==='AbortError')return;
   // Browsers can require a gesture for sound. Keep the picture in sync.
   s.sound.textContent=tr('Ativar som do vídeo','开启视频声音');s.sound.hidden=false;
   v.muted=true;
   try{await v.play();}catch{if(!s.disposed)s.sound.textContent=tr('Iniciar vídeo','播放视频');}
  }).finally(()=>{s.starting=false;});
 }
 function align(s){
  const v=s.video,c=s.clock;
  if(!s.ready||!c||s.disposed||s.failed||teacher)return;
  const now=performance.now();
  const elapsed=Math.max(0,now-c.received+(Number.isFinite(delay)?Math.max(0,c.received+skew-c.at):0));
  const seconds=Math.min(v.duration,c.seconds+(c.running?elapsed/1000:0));
  const d=seconds-v.currentTime;
  if(!c.running||seconds>=v.duration){
   if(!v.paused)v.pause();
   if(Math.abs(d)>.05)v.currentTime=seconds;
   v.playbackRate=1;return;
  }
  if(Math.abs(d)>.45||v.paused&&Math.abs(d)>.075)v.currentTime=seconds;
  const rate=Math.abs(d)>.09&&Math.abs(d)<=.45?1+Math.sign(d)*.04:1;
  if(v.playbackRate!==rate)v.playbackRate=rate;
  if(v.paused)resumeStudent(s);
 }
 function load(s,blob){
  if(!blob||s.disposed||s.video)return;
  const v=s.video=make('video','slide-movie');
  v.playsInline=true;v.preload='auto';v.controls=teacher;
  v.disableRemotePlayback=true;v.disablePictureInPicture=true;
  window.meetingDevices?.applyOutput(v).catch(()=>{});
  v.setAttribute('controlslist','nodownload noremoteplayback noplaybackrate nofullscreen');
  v.setAttribute('aria-label',standalone?tr('Vídeo da aula','课堂视频'):tr('Vídeo do slide','幻灯片视频'));
  if(!teacher)v.tabIndex=-1;
  v.onloadedmetadata=()=>{
   if(s.disposed)return;
   if(!v.videoWidth||!Number.isFinite(v.duration)||v.duration<=0)reportProblem(s);
  };
  v.oncanplay=()=>{
   if(s.ready||s.disposed||s.failed)return;
   if(s.play&&v.paused&&v.currentTime===0)s.play.hidden=false;
   s.ready=true;s.note.hidden=true;feedback();align(s);
  };
  v.onerror=()=>reportProblem(s);
  if(teacher){
   if(standalone){
    const play=s.play=make('button','slide-movie-start');
    play.type='button';play.hidden=true;
    play.setAttribute('aria-label',tr('Reproduzir vídeo para a turma','为全班播放视频'));
    play.title=play.getAttribute('aria-label');
    play.onclick=()=>v.play().catch(err=>{
     if(!s.disposed&&err.name!=='AbortError')reportProblem(s);
    });
    v.addEventListener('ended',()=>{if(!s.disposed)play.hidden=false;});
    s.box.append(play);
   }
   v.onplay=()=>{
    if(s.disposed)return;
    if(s.play)s.play.hidden=true;
    for(const other of players)if(other!==s&&other.video&&!other.video.paused)other.video.pause();
    s.stalled=false;broadcast(s);
   };
   v.onplaying=()=>{s.stalled=false;broadcast(s);};
   v.onwaiting=()=>{s.stalled=true;broadcast(s);};
   v.onpause=v.onended=v.onseeked=()=>broadcast(s);
   v.onratechange=()=>{if(v.playbackRate!==1)v.playbackRate=1;};
  }else{
   s.sound.onclick=async()=>{
    v.muted=false;
    try{if(s.clock?.running)await v.play();s.sound.hidden=true;}catch{v.muted=true;}
   };
  }
  s.url=URL.createObjectURL(blob);v.src=s.url;s.box.prepend(v);
 }
 function mount(clips){
  const nodes=clips.map((clip,i)=>{
   const box=make('div','slide-movie-box'),note=make('span','slide-movie-note'),sound=make('button','slide-movie-sound');
   sound.type='button';sound.hidden=true;
   box.dataset.owner=teacher?'teacher':'student';box.dataset.clip=visit+'-'+i;
   Object.assign(box.style,{left:clip.x*100+'%',top:clip.y*100+'%',width:clip.width*100+'%',height:clip.height*100+'%'});
   note.textContent=tr('Preparando vídeo…','正在加载视频…');
   for(const type of ['pointerdown','keydown','dblclick','click'])box.addEventListener(type,e=>e.stopPropagation());
   box.append(note,sound);layer.append(box);
   return {box,note,sound,clip,i};
  });
  players=nodes;
  for(const s of players){
   if(!s.clip.size)reportProblem(s);
   else load(s,teacher?media.find(m=>m.id===s.clip.id)?.blob:cache.get(s.clip.id));
  }
  feedback();
 }
 function sendPlan(p){
  if(!plan)return;
  post(p,{op:'plan',...plan});
  for(const s of players)broadcast(s,p);
 }
 function nextFile(){
  const p=contact();
  if(teacher||!plan||!p||p.requested)return;
  for(const m of [...plan.clips,...plan.next]){
   if(!m.size||cache.has(m.id)||p.failed.has(m.id))continue;
   const ticket=crypto.randomUUID();
   if(post(p,{op:'get',asset:m.id,ticket})){
    p.requested={...m,ticket};p.percent=0;p.progressAt=performance.now();
   }
   break;
  }
 }
 function failure(p,ticket){
  if(!current(p)||!key)return;
  if(teacher){
   if(p.sending?.ticket===ticket&&players.some(s=>s.clip.id===p.sending.asset)){p.state='error';updateStatus();}
   return;
  }
  if(ticket!==p.requested?.ticket)return;
  const id=p.requested.id;
  p.requested=null;p.failed.add(id);
  for(const s of players)if(s.clip.id===id)reportProblem(s);
  nextFile();
 }
 function completed(p,ticket,blob){
  if(p.requested?.ticket!==ticket||!current(p)||teacher)return;
  const id=p.requested.id;
  cache.set(id,blob);p.requested=null;p.percent=0;
  for(const s of players)if(s.clip.id===id)load(s,blob);
  nextFile();
 }
 function progress(p,ticket,bytes,total){
  if(p.requested?.ticket!==ticket)return;
  p.progressAt=performance.now();
  const n=Math.floor(bytes*100/total);
  if(n===p.percent||!players.some(s=>s.clip.id===p.requested.id))return;
  p.percent=n;
  if(n%5===0||n===100)post(p,{op:'progress',n});
  updateStatus();
 }
 function allow(p,id,size,type){
  const m=p.requested;
  if(teacher||!key||!m||m.ticket!==id||m.size!==size||m.type!==type||cache.has(m.id))return false;
  let total=size;
  for(const blob of cache.values())total+=blob.size;
  return total<=maxBytes&&cache.size<200;
 }
 function fromStudent(p,m){
  if(!plan)return;
  if(m.op==='hello'&&Number.isFinite(m.t)){
   if(performance.now()-(p.helloAt??-Infinity)<120)return;
   p.helloAt=performance.now();post(p,{op:'time',sent:m.t,at:performance.now()});sendPlan(p);
  }else if(m.op==='get'){
   const clip=media.find(a=>a.id===m.asset&&a.blob);
   if(!clip||typeof m.ticket!=='string'||!/^[a-f0-9-]{36}$/.test(m.ticket)||p.sending?.ticket===m.ticket||p.last===m.ticket)return;
   const count=p.sent.get(clip.id)||0;
   if(count>=3){post(p,{op:'error',ticket:m.ticket});return;}
   p.sent.set(clip.id,count+1);
   if(p.sending)p.transfer.cancel();
   const job=p.sending={ticket:m.ticket,asset:m.asset};
   p.transfer.send(m.ticket,clip.blob).then(ok=>{
    if(job!==p.sending)return;
    p.sending=null;
    if(ok)p.last=m.ticket;
    else post(p,{op:'error',ticket:m.ticket});
   });
  }else if(m.op==='status'&&['ready','loading','error'].includes(m.state)){
   p.state=m.state;updateStatus();
   if(m.state==='ready')for(const s of players)broadcast(s,p);
  }else if(m.op==='progress'&&Number.isInteger(m.n)&&m.n>=0&&m.n<=100){
   p.percent=m.n;updateStatus();
  }
 }
 function fromTeacher(p,m){
  if(p.id!==room.teacher?.id)return;
  if(m.op==='plan'){
   if(plan){feedback();return;}
   if(!Array.isArray(m.clips)||!Array.isArray(m.next)||m.clips.length>maxClips||m.next.length>maxClips||
     ![...m.clips,...m.next].every(validClip))return;
   plan={clips:m.clips,next:m.next};
   if(p.requested){
    if([...m.clips,...m.next].some(a=>a.id===p.requested.id)){
     post(p,{op:'get',asset:p.requested.id,ticket:p.requested.ticket});
    }else{
     p.requested=null;p.transfer.cancel();
    }
   }
   mount(plan.clips);nextFile();
  }else if(m.op==='time'&&Number.isFinite(m.sent)&&Number.isFinite(m.at)&&m.sent===lastPing){
   const now=performance.now(),rtt=now-m.sent;
   if(rtt>=0&&rtt<=Math.min(delay,1800)){delay=rtt;skew=m.at-(m.sent+now)/2;}
  }else if(m.op==='clock'&&Number.isInteger(m.i)&&m.i>=0&&m.i<players.length&&
   Number.isFinite(m.seconds)&&m.seconds>=0&&Number.isFinite(m.at)&&typeof m.running==='boolean'){
   const s=players[m.i];
   s.clock={...m,received:performance.now()};align(s);
  }else if(m.op==='error'&&p.requested&&m.ticket===p.requested.ticket)failure(p,m.ticket);
 }
 function attach(id,channel,sender,valid){
  if(closed||!valid()){channel.close();return;}
  peers.get(id)?.transfer.close();
  const p={id,valid,open:false,sent:new Map(),failed:new Set()};
  peers.set(id,p);
  p.transfer=window.slideTransfer.create(channel,{
   sender,valid:()=>current(p),
   onControl:m=>{
    if(!key||m.key!==key||m.page!==page||m.visit!==visit||sender!==teacher)return;
    if(sender)fromStudent(p,m);else fromTeacher(p,m);
   },
   allowFile:(id,size,type)=>allow(p,id,size,type),
   onProgress:(id,n,total)=>progress(p,id,n,total),
   onFile:(id,blob)=>completed(p,id,blob),onError:id=>failure(p,id),
   onOpen:()=>{
    p.open=true;
    if(!key)return;
    if(sender)sendPlan(p);else {ask();nextFile();}
    updateStatus();
   },
   onClose:()=>{
    if(peers.get(id)!==p)return;
    peers.delete(id);
    if(!sender)for(const s of players){s.clock=null;s.video?.pause();}
    updateStatus();
   }
  });
 }
 function resetPage(keep=false){
  clearInterval(heartbeat);cleanPlayers();
  for(const p of peers.values()){
   if(!keep){p.sending=p.requested=null;p.transfer.cancel();p.last=null;}
   p.sent.clear();p.failed.clear();
   p.state='loading';p.percent=0;p.helloAt=undefined;
  }
  plan=null;media=[];page=-1;tools.hidden=true;lastPing=0;
 }
 function tick(){
  if(!key)return;
  if(teacher){
   for(const s of players)if(s.video&&!s.video.paused)broadcast(s);
  }else{
   const p=contact(),now=performance.now();
   if(!plan&&now-lastPing>1600)ask();
   if(p?.requested&&now-p.progressAt>65000)failure(p,p.requested.ticket);
  }
  updateStatus();
 }
 function sync(next,d){
  if(closed)return;
  room=next;
  const ready=!room.ended&&room.you.status==='accepted'&&room.presenter?.role==='teacher';
  const id=ready&&d?.key||'';
  const index=id?d.index:-1;
  const generation=id?d.visit||String(index):'';
  if(key===id&&page===index&&generation===visit)return; // Granting control does not disturb playback.
  resetPage(!!id&&key===id);
  if(key!==id){cache.clear();delay=Infinity;skew=0;}
  teacher=room.you.role==='teacher';standalone=d?.standalone===true;key=id;page=index;visit=generation;
  if(!key)return;
  pageBirth=performance.now();
  if(teacher){
   const pages=window.lessonPresenter.videoPages()||[];
   const clips=(pages[page]||[]).slice(0,maxClips);
   const next=(pages[page+1]||[]).slice(0,maxClips);
   media=[...clips,...next];
   for(const p of peers.values())if(p.sending&&!media.some(m=>m.id===p.sending.asset)){
    p.sending=null;p.transfer.cancel();
   }
   plan={clips:clips.map(formatClip),next:next.map(formatClip)};
   mount(plan.clips);
   for(const p of peers.values())sendPlan(p);
  }else ask();
  heartbeat=setInterval(tick,1500);
 }
 function destroy(){
  closed=true;resetPage();cache.clear();key='';
  for(const p of peers.values())p.transfer.close();
  peers.clear();tools.remove();layer.remove();
 }
 window.slideVideo={attach,sync,toolbar:bar=>bar.append(tools),destroy};
})();
