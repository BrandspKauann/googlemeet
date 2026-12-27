(() => {
 'use strict';
 const el=id=>document.getElementById(id),stage=el('screenStage'),view=el('screenViewport');
 const text=(pt,zh)=>document.documentElement.lang.startsWith('zh')?zh:pt;
 const button=(name,handler)=>{const b=document.createElement('button');b.type='button';b.textContent=name;b.onclick=handler;return b;};
 const start=button('',open);start.id='wpsStart';start.hidden=true;
 stage.querySelector('.screen-actions').prepend(start);
 const bar=document.createElement('div');bar.id='wpsBar';bar.hidden=true;
 stage.querySelector('.screenhead').after(bar);
 const dialog=document.createElement('dialog');dialog.id='wpsSetup';dialog.setAttribute('aria-labelledby','wpsTitle');
 dialog.innerHTML='<h2 id="wpsTitle"></h2><p></p><a href="/AulaGlobal-Slides.zip" download></a><label for="wpsPupil"></label><select id="wpsPupil"></select><div id="wpsMessage" role="status"></div><footer></footer>';
 stage.append(dialog);
 const choice=el('wpsPupil'),message=el('wpsMessage');
 const cancel=button('',()=>dialog.close()),connect=button('',pair);
 dialog.querySelector('footer').append(cancel,connect);
 let room,session,gesture,peersKey='',signature='',destroyed=false;
 const endedGrants=new Set();
 const teacher=()=>room?.you.role==='teacher';
 const key=()=>room?.presenter?.media?.shareKey;
 const presenting=()=>room&&!room.ended&&room.you.status==='accepted'&&room.teacher&&room.presenter?.id===room.teacher.id&&!!key();
 const track=()=>room?.stream?.getVideoTracks()[0];
 const windowShared=()=>track()?.readyState==='live'&&!track().muted&&track().getSettings().displaySurface==='window';
 const pupils=()=>room.online.filter(m=>m.role==='student'&&m.status==='accepted'&&room.connected(m.id));
 const valid=s=>s&&session===s&&presenting()&&s.key===key()&&room.connected(s.peer)&&
   (teacher()?windowShared()&&s.track===track()&&pupils().some(p=>p.id===s.peer&&p.generation===s.generation):s.peer===room.teacher.id);
 const packet=(s,op,extra={})=>room.send({v:1,kind:'wps',op,key:s.key,grant:s.grant,...extra},s.peer).catch(()=>{});
 const status=msg=>{message.textContent=msg;};
 function stop(reason='',notify=true){
   const s=session;session=null;gesture=null;signature='';
   if(s){
     clearInterval(s.timer);
     endedGrants.add(s.grant);
     if(endedGrants.size>64)endedGrants.delete(endedGrants.values().next().value);
     if(s.socket){
       s.socket.onmessage=s.socket.onopen=s.socket.onclose=s.socket.onerror=null;
       s.socket.close();
     }
     if(notify&&s.page)packet(s,teacher()?'stop':'return');
   }
   if(reason){if(dialog.open)status(reason);else room?.toast(reason);}
   render();
 }
 function render(){
   const visible=!destroyed&&presenting();
   start.hidden=!visible||!teacher()||!!session||!!window.lessonPresenter?.deck();
   const name=text('Controlar slides','幻灯片控制');
   if(start.textContent!==name)start.textContent=name;
   if(dialog.open){
     if(!visible||!teacher()||window.lessonPresenter?.deck()){dialog.close();return;}
     const list=pupils(),hash=JSON.stringify(list.map(p=>[p.id,p.name]));
     if(hash!==peersKey){
       peersKey=hash;const old=choice.value;
       choice.replaceChildren(new Option(list.length?text('Escolha um aluno','请选择学生'):text('Aguardando aluno conectado','等待学生连接'),''));
       for(const member of list){const o=new Option(member.name,member.id);o.dataset.userContent='true';choice.add(o);}
       choice.value=old;
     }
     choice.disabled=!!session||!windowShared();
     connect.disabled=!!session||!choice.value||!windowShared();
   }
   bar.hidden=!visible||!session?.page;
   if(bar.hidden){stage.classList.remove('wpsCursor');return;}
   const s=session;
   const sig=[s.grant,s.position,s.count,teacher(),document.documentElement.lang].join('/');
   if(signature===sig)return;
   signature=sig;bar.replaceChildren();
   stage.classList.toggle('wpsCursor',!teacher());
   const label=document.createElement('strong');label.dataset.userContent='true';
   label.textContent=teacher()?text('Controle com ','正在控制：')+s.name:text('Sua vez · clique nos slides','轮到你了 · 点击幻灯片');
   bar.append(label);
   const prev=button('←',()=>command({step:-1})),next=button('→',()=>command({step:1}));
   prev.title=text('Slide anterior','上一页');next.title=text('Próximo slide','下一页');
   prev.disabled=s.position<=1;next.disabled=s.position>=s.count;
   if(!teacher())bar.append(prev);
   const page=document.createElement('span');page.textContent=s.position+' / '+s.count;bar.append(page);
   if(!teacher())bar.append(next);
   const end=button(teacher()?text('Retomar controle','收回控制权'):text('Devolver controle','归还控制权'),()=>stop());
   end.id='wpsRevoke';bar.append(end);
 }
 function open(){
   if(!teacher()||session||!presenting())return;
   el('wpsTitle').textContent=text('PowerPoint ou WPS','PowerPoint 或 WPS');
   dialog.querySelector('p').textContent=text('Inicie o PPTX em tela cheia no PowerPoint ou WPS e compartilhe a janela dos slides. Feche o auxiliar antigo, extraia o ZIP e abra AulaGlobal-Slides.exe. Se o Chrome pedir acesso à rede local, permita para conectar ao auxiliar.','在 PowerPoint 或 WPS 中全屏放映 PPTX 并共享放映窗口。关闭旧助手，解压 ZIP 并运行 AulaGlobal-Slides.exe。如浏览器请求访问本地网络，请允许以连接助手。');
   dialog.querySelector('a').textContent=text('Baixar auxiliar para Windows (.zip)','下载 Windows 助手 (.zip)');
   dialog.querySelector('label').textContent=text('Quem pode clicar e mudar os slides?','允许谁点击和翻页？');
   cancel.textContent=text('Cancelar','取消');connect.textContent=text('Conectar ao auxiliar','连接助手');
   status(windowShared()?text('A autorização dura até 15 minutos. Você pode retomá-la a qualquer momento.','授权最多 15 分钟，您可以随时收回。'):text('Pare o compartilhamento e escolha Janela → apresentação do PowerPoint ou WPS. Uma aba ou a tela inteira não permite controle.','请停止共享，选择“窗口”中的 PowerPoint 或 WPS 放映窗口。标签页或整个屏幕不支持控制。'));
   peersKey='';choice.value='';dialog.showModal();render();
 }
 choice.onchange=render;
 dialog.onclose=()=>{if(session&&!session.page)stop();};
 const failed=()=>text('Não conectou. Abra o auxiliar, confira a permissão de rede local e tente novamente.','连接失败。请打开助手，检查本地网络权限并重试。');
 function pair(){
   const pupil=pupils().find(p=>p.id===choice.value);
   if(!dialog.open||!teacher()||!presenting()||!windowShared()||!pupil||session)return;
   const s=session={key:key(),track:track(),peer:pupil.id,generation:pupil.generation,name:pupil.name,grant:crypto.randomUUID(),seq:0,last:Date.now(),sent:0,lastCommand:0};
   status(text('Conectando ao auxiliar…','正在连接助手…'));render();
   try{s.socket=new WebSocket('ws://127.0.0.1:47682/wps/');}catch{return stop(failed());}
   const socket=s.socket;
   socket.onopen=()=>{if(valid(s))socket.send('hello:'+pupil.name.slice(0,60));else stop();};
   socket.onerror=()=>{if(session===s)stop(failed());};
   socket.onclose=()=>{if(session===s)stop(text('O auxiliar encerrou o controle.','助手已停止控制。'));};
   socket.onmessage=e=>{
     if(!valid(s))return stop();
     s.last=Date.now();
     if(e.data==='noshow')return stop(text('Inicie um PPTX em tela cheia no PowerPoint ou WPS. Para usar o PowerPoint, abra o novo auxiliar AulaGlobal-Slides.','请在 PowerPoint 或 WPS 中全屏放映 PPTX 文件。使用 PowerPoint 时请运行新版 AulaGlobal-Slides 助手。'));
     if(/^pair:[0-9A-F]{6}$/.test(e.data)){
       status(text('No auxiliar, confira o aluno e escolha a apresentação compartilhada. Autorize se o código for ','请在助手中核对学生并选择共享的幻灯片，配对码一致后再授权：')+e.data.slice(5));
       return;
     }
     if(e.data==='waiting')return;
     const [result,id,pos,total]=String(e.data).split(':');
     if(!['ready','ok','unsupported','outside','busy','stale'].includes(result)||![id,pos,total].every(positive)||+pos>+total)return stop(failed());
     const changed=s.page!==+id;
     s.page=+id;s.position=+pos;s.count=+total;
     if(dialog.open)dialog.close();
     if(changed||result!=='ready'||Date.now()-s.sent>2800){
       s.sent=Date.now();
       packet(s,'grant',{page:s.page,position:s.position,count:s.count,result});
     }
     render();
   };
   s.timer=setInterval(()=>{
     if(!valid(s)||Date.now()-s.last>16000)return stop(failed());
     if(socket.readyState===1)socket.send('ping');
   },1200);
 }
 function positive(n){return Number.isSafeInteger(+n)&&+n>0&&+n<=2147483647;}
 function command(action){
   const s=session;
   if(teacher()||!valid(s)||!s.page||bar.hidden||Date.now()-s.lastCommand<330)return;
   s.lastCommand=Date.now();
   packet(s,'move',{page:s.page,seq:++s.seq,...action});
 }
 function receive(member,p){
   if(destroyed||!presenting()||p.key!==key()||p.v!==1||typeof p.grant!=='string'||p.grant.length!==36||member.status!=='accepted'||!room.connected(member.id))return;
   let s=session;
   if(teacher()){
     if(!valid(s)||member.id!==s.peer||p.grant!==s.grant||!s.page||member.role!=='student')return;
     if(p.op==='return')return stop();
     if(p.op!=='move'||p.page!==s.page||!Number.isSafeInteger(p.seq)||p.seq<=s.seq||Date.now()-s.lastCommand<280||s.socket.readyState!==1||s.socket.bufferedAmount>0)return;
     let msg;
     if(p.step===1||p.step===-1)msg='step:'+s.page+':'+p.step;
     else{
       if(![p.x,p.y].every(v=>Number.isFinite(v)&&v>=0&&v<=1))return;
       const {width,height}=s.track.getSettings();
       const ratio=width/height;if(!(ratio>.2&&ratio<6))return;
       msg=['click',s.page,p.x,p.y,ratio].join(':');
     }
     s.seq=p.seq;s.lastCommand=Date.now();s.socket.send(msg);return;
   }
   if(member.role!=='teacher'||member.id!==room.teacher.id)return;
   if(p.op==='stop'&&s?.grant===p.grant)return stop('',false);
   if(endedGrants.has(p.grant)||p.op!=='grant'||![p.page,p.position,p.count].every(n=>typeof n==='number'&&positive(n))||p.position>p.count)return;
   if(!s||s.grant!==p.grant){
     stop('',false);
     session=s={key:key(),peer:member.id,grant:p.grant,seq:0,lastCommand:0};
     s.timer=setInterval(()=>{if(!valid(s)||Date.now()-s.last>13000)stop();},1000);
   }
   s.last=Date.now();s.page=p.page;s.position=p.position;s.count=p.count;
   if(p.result==='unsupported')room.toast(text('Este elemento não aceita controle remoto.','此元素不支持远程控制。'));
   if(p.result==='stale')room.toast(text('O slide mudou. Clique novamente.','页面已更改，请重新点击。'));
   render();
 }
 view.addEventListener('pointerdown',e=>{
   gesture=e.button===0&&session?.page&&!teacher()?{x:e.clientX,y:e.clientY,page:session.page,grant:session.grant}:null;
 },true);
 view.addEventListener('pointercancel',()=>gesture=null,true);
 view.addEventListener('click',e=>{
   const g=gesture;gesture=null;
   if(!g||g.grant!==session?.grant||g.page!==session.page||stage.classList.contains('screen-annotating')||e.target.closest('button,select,input,textarea,a')||Math.hypot(e.clientX-g.x,e.clientY-g.y)>6)return;
   const box=el('lessonContent').getBoundingClientRect();
   const x=(e.clientX-box.left)/box.width,y=(e.clientY-box.top)/box.height;
   if(x>=0&&x<=1&&y>=0&&y<=1)command({x,y});
 },true);
 window.wpsControl={
   sync(value){if(destroyed)return;room=value;if(session&&!valid(session))stop();render();},
   receive,stop:()=>{dialog.close();stop();},
   disconnected(id){if(session?.peer===id)stop();},
   destroy(){destroyed=true;dialog.close();stop();}
 };
})();
