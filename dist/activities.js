(() => {
 'use strict';
 const $=id=>document.getElementById(id);
 const zh=()=>document.documentElement.lang.startsWith('zh'), tr=(pt,cn)=>zh()?cn:pt;
 const make=(tag,text)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;return n;};
 const btn=(name,fn)=>{const b=make('button',name);b.type='button';b.onclick=fn;return b;};
 const user=(tag,text)=>{const n=make(tag,text);n.dataset.userContent='true';n.dir='auto';return n;};
 const start=btn('',open);start.id='activitiesButton';start.hidden=true;
 document.querySelector('.room-actions').prepend(start);
 const panel=make('dialog');panel.id='activityPanel';panel.setAttribute('aria-labelledby','activityTitle');
 const head=make('header'),title=make('strong'),body=make('section');title.id='activityTitle';
 head.append(title,btn('×',()=>panel.close()));panel.append(head,body);$('meeting').append(panel);
 const deckBar=make('div');deckBar.id='activityNav';deckBar.hidden=true;
 $('screenStage').querySelector('.screenhead').after(deckBar);
 const slides=window.lessonPresenter;
 panel.addEventListener('close',()=>slides?.cancelVideo());
 function chooseSlides(){
   if(dead||!teacher()||room.ended||room.you.status!=='accepted'||$('lessonImport').disabled)return;
   panel.close();$('lessonFile').click();
 }
 const switchToFile=btn('',chooseSlides);
 switchToFile.id='presentFile';switchToFile.hidden=true;
 $('screenStage').querySelector('.screen-actions').prepend(switchToFile);
 let room,game,question,grant,page,received=0,sequence=0,shown='',lastMove=0,drag,dead=false;
 const teacher=()=>room?.you.role==='teacher';
 const pupils=()=>room.online.filter(m=>m.role==='student'&&room.connected(m.id));
 const send=(data,to)=>room.send({v:2,kind:'activity',...data},to);
 const publish=(to)=>send({op:'round',question:question||null},to);
 const valid=s=>typeof s==='string'&&s.length>0&&s.length<=120;
 const same=(a,b)=>a.trim().normalize('NFKC').toLowerCase()===b.trim().normalize('NFKC').toLowerCase();
 const shuffle=list=>{const a=list.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
 function show(label){
  title.textContent=label;body.replaceChildren();
  if(!panel.open)panel.show();
 }
 function buttonLabel(){
  const label=question?tr('Exercício','练习'):tr('Materiais','教学材料');
  if(start.title!==label){start.title=label;start.setAttribute('aria-label',label);start.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5Q17 3 12 6Z M12 6v14"/></svg>';start.append(make('span',label));}
  start.hidden=!room||room.ended||room.you.status!=='accepted'||(!teacher()&&!question);
 }
 let draft='',goal='',mode='choice';
 function open(){
  if(question)return play();
  if(!teacher())return;
  show(tr('Materiais da aula','教学材料'));
  const file=btn(tr('Apresentar PowerPoint ou WPS','演示 PowerPoint 或 WPS 文件'),chooseSlides);
  file.id='presentSlides';file.className='activityPrimary';
  const note=make('small',tr('Use “Passar controle” para o aluno clicar nos slides do PPTX. Também aceita PDF e imagens.','点击“移交控制权”让学生操作 PPTX 幻灯片。也支持 PDF 和图片。'));
  const movie=make('input');movie.type='file';movie.id='lessonVideoFile';movie.accept='.mp4,.m4v,.webm';movie.hidden=true;
  const movieButton=btn(tr('Apresentar vídeo','播放视频'),()=>movie.click());
  movieButton.id='presentVideo';
  const formats=make('small',tr('MP4, M4V ou WebM · até 200 MB. Os participantes recebem uma cópia temporária dos vídeos, inclusive os do PPTX. As legendas usam o áudio do vídeo quando ativas.','支持 MP4、M4V 或 WebM，最大 200 MB。参与者会收到视频的临时副本，包括 PPTX 中的视频。开启视频字幕后会处理视频中的音频。'));
  const result=make('small');result.id='videoImportStatus';result.setAttribute('role','status');
  movie.onchange=async()=>{
   const video=movie.files[0];movie.value='';
   if(!video||dead||!teacher()||room.ended||room.you.status!=='accepted')return;
   if($('lessonImport').disabled){result.textContent=tr('Aguarde o material atual terminar de abrir.','请等当前材料加载完成。');return;}
   file.disabled=movieButton.disabled=true;
   result.setAttribute('role','status');
   result.textContent=tr('Verificando o vídeo…','正在检查视频…');
   try {
    const opened=await slides.presentVideo(video);
    if(opened&&result.isConnected)panel.close();
    result.textContent=opened?'':tr('Aguarde e tente abrir o vídeo novamente.','请稍后重新打开视频。');
   } catch(err) {
    result.setAttribute('role','alert');
    result.textContent=window.lessonDeck.messageFor(err,tr('Não foi possível abrir o vídeo. Confira o arquivo e tente novamente.','无法打开视频，请检查文件后重试。'));
   } finally {file.disabled=movieButton.disabled=false;}
  };
  const objective=make('input');objective.placeholder=tr('Objetivo da atividade','练习目标');objective.maxLength=120;objective.value=goal;objective.oninput=()=>goal=objective.value;
  const type=make('select');type.add(new Option(tr('Escolher a resposta','选择答案'),'choice'));type.add(new Option(tr('Escrever a resposta','填写答案'),'write'));type.value=mode;type.onchange=()=>mode=type.value;
  const pairs=make('textarea');pairs.rows=5;pairs.placeholder='你好 = Olá\n谢谢 = Obrigado\n再见 = Até logo';pairs.value=draft;pairs.oninput=()=>draft=pairs.value;
  const upload=make('input');upload.type='file';upload.accept='.txt,.tsv,.csv,.json';upload.hidden=true;
  const error=make('small');error.setAttribute('role','alert');
  upload.onchange=async()=>{const f=upload.files[0];if(!f)return;try{if(f.size>48000)throw Error();const text=await f.text();
    if(/\.json$/i.test(f.name)){
      const item=JSON.parse(text);
      if(item.format!=='aula-global-1'||typeof item.pairs!=='string'||typeof item.goal!=='string'||item.goal.length>120||!['choice','write'].includes(item.mode))throw Error();
      goal=objective.value=item.goal;mode=type.value=item.mode;draft=pairs.value=item.pairs;
    }else draft=pairs.value=text;
    error.textContent='';}catch{error.textContent=tr('Escolha um texto UTF-8 de até 48 KB.','请选择不超过 48 KB 的 UTF-8 文本。');}};
  const save=btn(tr('Baixar exercício','下载练习'),()=>{
    const file=new Blob([JSON.stringify({format:'aula-global-1',goal,mode,pairs:draft})],{type:'application/json'});
    if(!draft.trim()||file.size>48000){error.textContent=tr('Inclua uma lista de até 48 KB.','请添加不超过 48 KB 的词表。');return;}
    const link=make('a');link.download='aula-global.json';link.href=URL.createObjectURL(file);link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  });
  const generate=btn(tr('Gerar e enviar à sala','生成并发送给全班'),()=>{
    const rows=draft.split(/\r?\n/).filter(s=>s.trim()).map(s=>s.split(/\s*(?:=|\t|;|,)\s*/).map(x=>x.trim()));
    if(!rows.length||rows.length>50||rows.some(r=>r.length!==2||!r.every(valid))||new Set(rows.map(r=>r[0])).size!==rows.length||(mode==='choice'&&new Set(rows.map(r=>r[1])).size<2)){
      error.textContent=tr('Use até 50 pares diferentes, com até 120 caracteres por campo. Para múltipla escolha, use pelo menos duas respostas.','请填写不重复的词语和答案，最多 50 组，每项最多 120 字。选择题至少需要两个不同答案。');return;
    }
    game={rows:shuffle(rows),index:0,mode,goal:goal.trim()};next();
  });
  generate.className='activityPrimary';
  for(const node of [objective,type,pairs])node.setAttribute('aria-label',node.placeholder||tr('Tipo de exercício','练习类型'));
  body.append(file,note,movie,movieButton,formats,result,make('h3',tr('Criar exercício','创建练习')),objective,type,make('small',tr('Um par por linha · palavra = resposta','每行一组 · 词语 = 答案')),pairs,upload,btn(tr('Importar TXT, TSV, CSV ou exercício JSON','导入 TXT、TSV、CSV 或练习 JSON'),()=>upload.click()),save,error,generate);
 }
 function next(){
  const [prompt,answer]=game.rows[game.index];
  const choices=game.mode==='choice'?shuffle([answer,...shuffle([...new Set(game.rows.map(r=>r[1]))].filter(a=>!same(a,answer))).slice(0,3)]):[];
  game.answer=answer;
  question={id:crypto.randomUUID(),prompt,goal:game.goal,choices,number:game.index+1,total:game.rows.length,results:[]};
  buttonLabel();publish();play();
 }
 function end(){
  game=question=null;publish();panel.close();buttonLabel();
 }
 function submit(value){
  if(!question||!valid(value))return;
  if(teacher())score(room.you,value);
  else send({op:'answer',id:question.id,value},room.teacher.id);
 }
 function score(member,value){
  if(!game||!valid(value)||question.choices.length&&!question.choices.includes(value))return;
  const results=question.results;
  if(results.some(r=>r.by===member.id&&r.correct))return;
  question.results=[...results.filter(r=>r.by!==member.id),{by:member.id,correct:same(value,game.answer),value}].slice(-10);
  publish();if(panel.open)play();
 }
 function play(){
  const q=question;
  const previous=body.querySelector('input[data-answer]'),writing=previous?.value||'',focused=previous&&document.activeElement===previous;
  show(tr('Exercício','练习')+' · '+q.number+' / '+q.total);
  body.append(user('small',q.goal),user('h2',q.prompt));
  if(!q.results.some(r=>r.by===room.you.id&&r.correct)){
    if(q.choices.length)for(const choice of q.choices){const b=btn(choice,()=>submit(choice));b.dataset.userContent='true';body.append(b);}
    else{
      const input=make('input');input.dataset.answer='1';input.maxLength=120;input.placeholder=tr('Resposta','答案');input.autocomplete='off';
      if(previous?.dataset.round===q.id)input.value=writing;
      input.dataset.round=q.id;input.onkeydown=e=>{if(!e.isComposing&&e.key==='Enter')submit(input.value.trim());};
      body.append(input,btn(tr('Responder','提交'),()=>submit(input.value.trim())));if(focused)input.focus();
    }
  }
  for(const r of q.results){
    const who=room.online.find(m=>m.id===r.by);
    const p=user('div',(r.correct?'✓ ':'↻ ')+(who?.name||'…')+' · '+r.value);p.className=r.correct?'right':'again';body.append(p);
  }
  if(teacher()){
    if(game.index+1<game.rows.length){const advance=btn(tr('Próxima','下一题'),()=>{game.index++;next();});advance.className='activityPrimary';body.append(advance);}
    body.append(btn(tr('Encerrar exercício','结束练习'),end));
  }
 }
 const targets=make('div');targets.id='slideTargets';$('lessonContent').append(targets);
 const feedback=make('span');feedback.setAttribute('role','status');
 let retry,timeout;
 function clearMove(){
  clearTimeout(retry);clearTimeout(timeout);feedback.textContent='';
 }
 function slideButtons(links){
  // Keep the encrypted control message small. Destinations stay on the teacher's device.
  return links.slice(0,24).map(({x,y,width,height,label})=>
   [x,y,width,height].map(n=>Math.round(n*100000)/100000).concat(String(label||'').slice(0,32)));
 }
 function validButton(b){
  return Array.isArray(b)&&b.length===5&&b.slice(0,4).every(n=>Number.isFinite(n)&&Math.abs(n)<=2)&&
   b[2]>0&&b[3]>0&&typeof b[4]==='string'&&b[4].length<=32;
 }
 function renderTargets(){
  const buttons=teacher()?slideButtons(page.links):(page.buttons||[]);
  const id=page.id;
  buttons.forEach((b,i)=>{
   if(!validButton(b))return;
   const [x,y,w,h,name]=b;
   const label=name||tr('Botão do slide ','幻灯片按钮 ')+(i+1);
   const choose=()=>{if(page?.id===id)move({link:i,x:x+w/2,y:y+h/2});};
   const hit=btn('',choose);
   hit.className='slideTarget';hit.setAttribute('aria-label',label);hit.title=label;
   Object.assign(hit.style,{left:x*100+'%',top:y*100+'%',width:w*100+'%',height:h*100+'%'});
   // The first link returned by the reader is the topmost shape.
   targets.prepend(hit);
   if(buttons.length===1&&name){
    const direct=btn(name,choose);direct.className='slideAction';direct.dataset.userContent='true';
    deckBar.append(direct);
   }
  });
 }
 function publishDeck(to){
  send({op:'deck',page:page?{id:page.id,visit:page.visit,index:page.index,count:page.count,standalone:!!page.standalone,by:grant||'',key:page.key,buttons:grant&&(!to||grant===to)?slideButtons(page.links):[]}:null},to);
 }
 function ownDeck(){
  return room.presenter?.id===room.you.id&&room.presenter.media?.shareKey?slides.deck():null;
 }
 function pageChanged(){
  if(!room||!teacher()||dead)return;
  const deck=ownDeck();
  if(!deck||deck.standalone||page?.key!==room.presenter?.media?.shareKey)grant=null;
  received=0;
  const visit=deck&&page?.index===deck.index&&page.key===room.presenter.media?.shareKey?page.visit:crypto.randomUUID();
  page=deck?{...deck,id:crypto.randomUUID(),visit,key:room.presenter.media?.shareKey||''}:null;
  shown='';publishDeck();nav();
 }
 function nav(){
  const active=page&&room.presenter?.id===room.teacher?.id&&page.key===room.presenter?.media?.shareKey;
  switchToFile.hidden=!teacher()||!room.presenter||room.presenter.id!==room.you.id||!!slides.deck()||room.ended;
  if(!switchToFile.hidden){
    const label=tr('Abrir slides interativos','打开互动幻灯片');
    if(switchToFile.textContent!==label)switchToFile.textContent=label;
    switchToFile.title=tr('Escolha um arquivo para substituir a tela compartilhada','选择文件以替换当前共享屏幕');
    switchToFile.disabled=$('lessonImport').disabled;
  }
  window.slideVideo?.sync(room,active?page:null);
  deckBar.hidden=!active;
  if(!active){if(shown||targets.childElementCount){targets.replaceChildren();shown='';clearMove();}return;}
  const can=teacher()||page.by===room.you.id;
  const people=teacher()?pupils():[];
  const key=JSON.stringify([page.id,people.map(p=>p.id),grant,can,zh()]);
  if(shown===key)return;shown=key;deckBar.replaceChildren();targets.replaceChildren();clearMove();
  if(page.standalone){
   deckBar.append(make('strong',tr('Vídeo','视频')));
   window.slideVideo?.toolbar(deckBar);
   return;
  }
  const back=btn('←',()=>move({step:-1})),forward=btn('→',()=>move({step:1}));
  back.disabled=page.index===0;forward.disabled=page.index+1===page.count;
  back.title=tr('Slide anterior','上一页');forward.title=tr('Próximo slide','下一页');
  if(can)deckBar.append(back);
  deckBar.append(make('strong',(page.index+1)+' / '+page.count));
  if(can)deckBar.append(forward);
  if(teacher()){
    const chooser=make('select');chooser.setAttribute('aria-label',tr('Passar controle','移交控制权'));
    chooser.add(new Option(tr('Passar controle','移交控制权'),''));
    for(const p of people){const option=new Option(p.name,p.id);option.dataset.userContent='true';chooser.add(option);}
    chooser.disabled=!people.length;chooser.value=grant||'';
    chooser.onchange=()=>{grant=chooser.value;pageChanged();};
    deckBar.append(chooser);
    if(grant)deckBar.append(btn(tr('Retomar controle','收回控制权'),()=>{grant=null;pageChanged();}));
    if(page.links.length)deckBar.append(make('small',tr('Botões ativos','可点击按钮')+' · '+page.links.length));
  }else if(can)deckBar.append(btn(tr('Sua vez · devolver','您可操作 · 归还'),()=>send({op:'return',id:page.id},room.teacher.id)));
  if(can){renderTargets();deckBar.append(feedback);}
  window.slideVideo?.toolbar(deckBar);
 }
 function requestMove(action){
  const id=page.id, by=room.teacher.id, packet={op:'move',id,seq:++sequence,...action};
  clearMove();
  feedback.textContent=tr('Abrindo…','正在打开…');
  const sendClick=()=>{
   if(page?.id===id&&page.by===room.you.id&&!deckBar.hidden&&!dead)
    Promise.resolve(send(packet,by)).catch(()=>{});
  };
  sendClick();
  // A lost click may be retried once. The teacher checks both the page ID and sequence.
  retry=setTimeout(sendClick,1000);
  timeout=setTimeout(()=>{
   if(page?.id!==id||dead||deckBar.hidden)return;
   feedback.textContent=tr('Sem confirmação. Tente novamente.','未收到确认，请重试。');
   Promise.resolve(send({op:'request'},by)).catch(()=>{});
  },3500);
 }
 function move(action){
  if(!page||page.standalone||deckBar.hidden||dead)return;
  if(!teacher()){
   if(page.by===room.you.id)requestMove(action);
   return;
  }
  const deck=ownDeck();
  if(!deck||page.index!==deck.index||Date.now()-lastMove<250)return;
  let to;
  if(action.step===1||action.step===-1)to=deck.index+action.step;
  else if(Number.isInteger(action.link)&&action.link>=0&&action.link<24)to=deck.links[action.link]?.to;
  else if([action.x,action.y].every(n=>Number.isFinite(n)&&n>=0&&n<=1)){
    to=deck.links.find(r=>action.x>=r.x&&action.x<=r.x+r.width&&action.y>=r.y&&action.y<=r.y+r.height)?.to;
  }
  if(Number.isInteger(to)&&to>=0&&to<deck.count){
   const id=page.id;lastMove=Date.now();
   slides.navigate(to).then(ok=>{
    if(ok===false&&page?.id===id)feedback.textContent=tr('Não foi possível abrir o slide. Tente novamente.','无法打开幻灯片，请重试。');
   });
  }
 }
 const view=$('screenViewport');
 view.addEventListener('pointerdown',e=>{drag=[e.clientX,e.clientY];},true);
 view.addEventListener('click',e=>{
  if(!page||!drag||deckBar.hidden||$('lessonContent').querySelector('.lesson-annotations-surface[data-editing=true]')||Math.hypot(e.clientX-drag[0],e.clientY-drag[1])>6||e.target.closest('button,input,textarea,select,.slide-movie-box'))return;
  const box=$('lessonContent').getBoundingClientRect();
  if(!box.width||!box.height)return;
  const x=(e.clientX-box.left)/box.width,y=(e.clientY-box.top)/box.height;
  if(!teacher()&&page.buttons?.length&&page.buttons.length<24&&
     !page.buttons.some(([l,t,w,h])=>x>=l&&x<=l+w&&y>=t&&y<=t+h))return;
  move({x,y});
 },true);
 function receive(member,p){
  if(dead||!room||room.ended||room.you.status!=='accepted'||!room.online.some(m=>m.id===member.id&&m.status==='accepted'))return;
  if(teacher()){
   if(member.role!=='student')return;
   if(p.op==='request'){publish(member.id);publishDeck(member.id);return;}
   if(p.op==='answer'&&game&&p.id===question.id)score(member,p.value);
   if(!page||p.id!==page.id||page.key!==room.presenter?.media?.shareKey||room.presenter?.id!==room.you.id||!grant||member.id!==grant||!room.connected(grant))return;
   if(p.op==='return'){grant=null;pageChanged();}
   if(p.op==='move'&&Number.isSafeInteger(p.seq)&&p.seq>received){received=p.seq;move(p);}
   return;
  }
  if(member.id!==room.teacher?.id||member.role!=='teacher')return;
  if(p.op==='round'){
   const q=p.question;
   if(!q){if(question)panel.close();question=null;buttonLabel();return;}
   if(!valid(q.id)||!valid(q.prompt)||typeof q.goal!=='string'||q.goal.length>120||![q.number,q.total].every(n=>Number.isInteger(n)&&n>0&&n<=50)||!Array.isArray(q.choices)||q.choices.length>4||!q.choices.every(valid)||!Array.isArray(q.results)||q.results.length>10||!q.results.every(r=>valid(r?.by)&&valid(r.value)&&typeof r.correct==='boolean'))return;
   const fresh=question?.id!==q.id;question=q;buttonLabel();if(fresh||panel.open)play();
  }
  if(p.op==='deck'){
   const d=p.page;
   if(d?.visit!==undefined&&!valid(d.visit))return;
   if(d?.standalone!==undefined&&(typeof d.standalone!=='boolean'||d.standalone&&(d.index!==0||d.count!==1||d.by||d.buttons?.length)))return;
   if(d&&(!valid(d.id)||!Number.isInteger(d.index)||!Number.isInteger(d.count)||d.index<0||d.index>=d.count||d.count>200||typeof d.key!=='string'||typeof d.by!=='string'))return;
   if(d?.buttons!==undefined&&(!Array.isArray(d.buttons)||d.buttons.length>24||!d.buttons.every(validButton)))return;
   page=d;nav();
  }
 }
 function peerReady(member){
  if(!room||dead)return;
  if(teacher()){publish(member.id);publishDeck(member.id);}
  else if(member.role==='teacher')send({op:'request'},member.id);
 }
 function sync(value){
  if(dead)return;
  const connected=room?.teacher?.id;
  room=value;if(room.ended)return destroy();
  if(teacher()){
   if(grant&&!pupils().some(m=>m.id===grant)){grant=null;pageChanged();}
   const key=ownDeck()?room.presenter.media.shareKey:null;
   if(key!==(page?.key||null))pageChanged();
  }else if(!room.teacher){question=page=null;panel.close();}
  else if(connected!==room.teacher.id&&room.connected(room.teacher.id))peerReady(room.teacher);
  buttonLabel();nav();
 }
 function destroy(){dead=true;clearMove();targets.remove();panel.close();game=question=page=grant=null;draft=goal='';body.replaceChildren();deckBar.hidden=start.hidden=switchToFile.hidden=true;}
 window.classActivities={sync,receive,peerReady,pageChanged,destroy};
})();
