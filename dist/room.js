const $=id=>document.getElementById(id);
const passwordField=$('password'),passwordToggle=$('togglePassword');
function setPasswordVisible(visible){passwordField.type=visible?'text':'password';passwordToggle.setAttribute('aria-pressed',String(visible));passwordToggle.setAttribute('aria-label',visible?'Ocultar senha':'Mostrar senha');passwordToggle.title=visible?'Ocultar senha':'Mostrar senha';}
passwordToggle.onclick=()=>setPasswordVisible(passwordField.type==='password');
const names=window.languageRouting.labels;
let roomId=new URLSearchParams(location.search).get('room'),token='',state,cursor=0,pollTimer,closing=false,finished=false,lastApproval='',transcriptCursor='0',historyCursor='0',profile,transcriptsLoaded=false;
let cameraStream,rawCameraStream,audioStream,screenStream,viewLang='en',translationQueue=Promise.resolve();
let sfuBridge;
const peers=new Map(),records=new Map(),translators=new Map(),pendingWrites=new Map();
let previewSend=Promise.resolve();
const privateTurns=new Set();
const teacherOnly=()=>state?.lesson?.captionsAudience==='teacher';
const chatOnly=()=>teacherOnly()&&state?.you.role!=='teacher';
const revision=()=>state?.lesson?.captionsRevision||0;
function privateTurn(turnId){
 if(turnId&&teacherOnly()){
  privateTurns.add(turnId);
  if(privateTurns.size>256)privateTurns.delete(privateTurns.values().next().value);
 }
 return teacherOnly()||privateTurns.has(turnId);
}
function studentCanRead(body){
 return state.you.role==='teacher'||body.chat===true||body.kind==='typed'||
   (!chatOnly()&&!body.teacherOnly&&body.payload?.audience!=='teacher'&&
    (body.captionsRevision===undefined||body.captionsRevision===revision()));
}
const liveCaptions=window.liveCaptionFactory.create({
 self:()=>state.you,target:source=>translationTarget(source),translate:async(source,target,text)=>(await getTranslator(source,target)).translate(text),
 send:packet=>{
  const restricted=privateTurn(packet.turnId),version=revision();
  if(restricted&&state.you.role==='teacher')return;
  previewSend=previewSend.then(async()=>{if(!state||state.ended||finished)return;const encoded=await window.roomSecurity.encode({text:JSON.stringify(packet),kind:'preview',clientId:crypto.randomUUID(),capturedAt:new Date().toISOString()});const message=JSON.stringify(encoded);for(const p of peers.values()){
   if(p.member.role!=='teacher'&&(restricted||teacherOnly()||version!==revision()))continue;
   if(p.captions?.readyState!=='open')continue;
   try{
    if(p.captions.bufferedAmount<65536)p.captions.send(message);
    else if(packet.kind==='paired')window.classDiagnostics?.note('preview_error',{peer:p.member.id?.slice(0,6)});
   }catch{window.classDiagnostics?.note('preview_error',{peer:p.member.id?.slice(0,6)});}
  }}).catch(()=>{});},
 commit:(member,p)=>{
  if(chatOnly()||state.ended||state.lesson?.captionsEnabled===false||revision()!==p.version||finished)return;
  const source=p.spokenLanguage||member.language;
  addRecord({id:'live:'+member.id+':'+p.clientId,clientId:p.clientId,memberId:member.id,name:member.name,
   language:source,at:p.capturedAt,text:p.text,kind:'speech',liveTurnId:p.turnId,pending:true,provisional:p.provisional===true,
   translations:p.translated?{[translationTarget(source)]:p.translated}:{}});
 },
 render:(member,draft)=>{
  if(finished||chatOnly()||(member.id===state.you.id&&privateTurns.has(draft.turnId)&&state.you.role==='student'))return;
  if(member.id!==state.you.id)window.classDiagnostics?.note(draft.translated?'preview_pair':'preview_in',{source:draft.spokenLanguage||member.language});
  const source=draft.spokenLanguage||member.language;
  const lines=captionLines(source,draft.text,draft.translated,draft.translationSource);
  const status=source!==translationTarget(source)&&!draft.translated?'Traduzindo…':'Prévia simultânea · pode mudar';
  window.captionUI?.set(member.name,lines.text,lines.original,names[lines.secondaryLanguage],status,member.role,{primary:lines.primaryLanguage,secondary:lines.secondaryLanguage});
  window.conversationUI?.preview(member,draft,{...lines,status});
 },
 restore:(member,turnId)=>{if(chatOnly())return;if(!turnId)window.conversationUI?.removePreview(member);const record=turnId?[...records.values()].find(r=>r.data.memberId===member.id&&r.data.liveTurnId===turnId):latestRecord(member.role);if(turnId&&!record)return;if(record)queueTranslation(record);else window.captionUI?.set(member.name,'Aguardando fala…','','','',member.role);}
});
let lessonSend=Promise.resolve(),lessonPending=0,lessonResyncTimer,deckFrameTimer;
function retryLessonSync(peer){peer.lessonResync=true;if(lessonResyncTimer||finished)return;lessonResyncTimer=setTimeout(()=>{lessonResyncTimer=null;for(const p of peers.values()){if(!p.lessonResync)continue;if(lessonPending||p.captions?.bufferedAmount>65536){retryLessonSync(p);continue;}if(p.captions?.readyState==='open'){p.lessonResync=false;{window.lessonPresenter?.peerReady(p.member);window.classActivities?.peerReady(p.member);}}}},1000);}

function sendLesson(packet,target){
 if(lessonPending>=256){for(const p of peers.values())if(!target||p.member.id===target)retryLessonSync(p);return Promise.resolve(false);}lessonPending++;
 const task=lessonSend.then(async()=>{if(!state||finished||state.ended)return false;const text=JSON.stringify(packet);if(text.length>7800)return false;const encoded=await window.roomSecurity.encode({text,kind:'lesson',clientId:crypto.randomUUID(),capturedAt:new Date().toISOString()});if(packet.kind==='videoCC'&&!window.videoCaptions.canSend(packet))return false;const message=JSON.stringify(encoded);for(const peer of peers.values()){if(target&&peer.member.id!==target)continue;const channel=peer.captions;if(channel?.readyState!=='open')continue;try{if(channel.bufferedAmount<=131072)channel.send(message);else retryLessonSync(peer);}catch{retryLessonSync(peer);}}return true;}).finally(()=>lessonPending--);lessonSend=task.catch(()=>{});return task;
}
let shareKey='',localMaterial='',broadcast=null,screenChoice='',screenTimer,screenCallback;
const promptedShares=new Set();
const shareId=m=>m.id+':'+m.media?.shareKey;
const shareText=(pt,zh)=>document.documentElement.lang.startsWith('zh')?zh:pt;
const motionLabel=document.createElement('label'),motionCheck=document.createElement('input');
motionLabel.className='presenter-toggle';motionLabel.hidden=true;
motionCheck.type='checkbox';motionCheck.id='screenMotion';motionCheck.checked=true;
motionLabel.append(motionCheck,'Priorizar vídeo fluido');
document.querySelector('#sharingOptions > div')?.prepend(motionLabel);
motionCheck.onchange=()=>{
 const track=broadcast?.getVideoTracks()[0];
 if(!window.screenMotion.isDisplay(track))return;
 window.screenMotion.preferMotion(track,motionCheck.checked);
 for(const p of peers.values())bindTracks(p).catch(()=>window.classDiagnostics?.fault('share_error'));
};
const pickScreen=document.createElement('select');
pickScreen.id='pickScreen';pickScreen.hidden=true;
document.querySelector('.screen-actions').prepend(pickScreen);
const shareNotice=document.createElement('div');
shareNotice.id='shareNotice';shareNotice.hidden=true;shareNotice.setAttribute('role','status');
$('meeting').append(shareNotice);
const askScreen=document.createElement('dialog');
askScreen.id='askScreen';
askScreen.innerHTML='<h2></h2><p></p><div><button type="button" id="declineScreen"></button><button type="button" id="acceptScreen"></button></div>';
document.body.append(askScreen);
let requestScreen;
async function choosePresentation(member,decline=false){
 if(!member||!member.media.shareKey)return;
 try{
  await api('present',{id:member.id,key:member.media.shareKey,decline});
  window.classDiagnostics?.note(decline?'screen_declined':'screen_selected');
  promptedShares.add(shareId(member));
  if(requestScreen===member)askScreen.close();
 }catch(error){toast(error.message);}
}
$('acceptScreen').onclick=()=>busy($('acceptScreen'),()=>choosePresentation(requestScreen));
$('declineScreen').onclick=()=>busy($('declineScreen'),()=>choosePresentation(requestScreen,true));
askScreen.oncancel=e=>{e.preventDefault();$('declineScreen').click();};
pickScreen.onchange=()=>{const m=state.members.find(x=>shareId(x)===pickScreen.value);if(m)choosePresentation(m);};
function activePresentation(online,teacher){
 const candidates=online.filter(m=>m.media?.screen&&!m.media.denied&&m.id!==state.you.id);
 if(screenStream&&shareKey)candidates.push({...state.you,media:{screen:true,shareKey}});
 const selected=candidates.find(m=>shareId(m)===teacher?.media?.focus);
 // Older rooms do not advertise request keys.
 const active=selected||candidates.find(m=>m.role==='teacher')||candidates.find(m=>!m.media.shareKey);
 if(state.you.role==='teacher'&&!closing&&!finished&&!state.ended){
  const available=candidates.filter(m=>m.media.shareKey);if(selected)promptedShares.add(shareId(selected));
  if(askScreen.open&&!available.some(m=>shareId(m)===shareId(requestScreen)))askScreen.close();
  const waiting=available.find(m=>m.role==='student'&&!promptedShares.has(shareId(m))&&m!==selected);
  if(waiting&&!askScreen.open){
   requestScreen=waiting;
   askScreen.querySelector('h2').textContent=shareText('Pedido de compartilhamento','屏幕共享请求');
   askScreen.querySelector('p').textContent=waiting.name+shareText(' quer apresentar a tela para a turma. Você pode alternar entre as telas pelo menu da apresentação.',' 请求向全班共享屏幕。您可在演示菜单中切换屏幕。');
   $('acceptScreen').textContent=shareText('Mostrar tela','显示屏幕');
   $('declineScreen').textContent=shareText('Recusar','拒绝');
   askScreen.showModal();
  }
  pickScreen.hidden=available.length<2;
  const signature=JSON.stringify(available.map(m=>[shareId(m),m.name]))+document.documentElement.lang;
  if(signature!==pickScreen.dataset.key){
   pickScreen.dataset.key=signature;
   pickScreen.setAttribute('aria-label',shareText('Escolher apresentação','选择共享屏幕'));
   pickScreen.replaceChildren(...available.map(m=>new Option(m.id===state.you.id?shareText('Minha tela','我的屏幕'):m.name,shareId(m))));
  }
  if(active&&document.activeElement!==pickScreen)pickScreen.value=shareId(active);
 }
 return active;
}
function showPresentation(presenter){
 const local=presenter&&presenter.id===state.you.id;
 const next=local?screenStream:null;
 motionLabel.hidden=!window.screenMotion.isDisplay(next?.getVideoTracks()[0]);
 if(broadcast!==next){
  broadcast=next;
  for(const p of peers.values())bindTracks(p).catch(()=>window.classDiagnostics?.fault('share_error'));
  if(next)window.classDiagnostics?.note('screen_sending');
 }
 const waiting=screenStream&&!local;
 shareNotice.hidden=!waiting;
 if(waiting){
  const msg=state.you.role==='teacher'?shareText('Sua tela está em espera. Selecione “Minha tela” para voltar.','您的屏幕正在等待，可选择“我的屏幕”恢复共享。'):shareText('Sua tela está em espera. A professora controla a apresentação.','屏幕正在等待，老师可切换演示。');
  if(shareNotice.textContent!==msg)shareNotice.textContent=msg;
 }
 for(const p of peers.values()){
  const audible=presenter?.id===p.member.id;
  p.screenAudio.muted=!audible;
  if(!audible)p.soundRetry.hidden=true;else if(p.screenAudio.paused)p.playScreenAudio();
 }
 const video=$('screenVideo'),stream=local?screenStream:peers.get(presenter?.id)?.screen||null;
 const choice=presenter?shareId(presenter):'';
 if(choice===screenChoice&&video.srcObject===stream&&$('screenStage').hidden===!presenter)return;
 screenChoice=choice;
 clearTimeout(screenTimer);
 if(screenCallback!=null)video.cancelVideoFrameCallback?.(screenCallback);
 screenCallback=null;video.onplaying=null;
 $('shareAudioStatus').hidden=!local;
 if(!presenter){$('screenStage').hidden=true;video.srcObject=null;return;}
 if(!local)window.classDiagnostics?.note('screen_waiting');
 const ownLabel=localMaterial==='video'?shareText('Você está apresentando um vídeo','您正在播放视频'):
  localMaterial?shareText('Você está apresentando um material','您正在演示教学材料'):shareText('Você está compartilhando a tela','您正在共享屏幕');
 const name=local?ownLabel:presenter.name+shareText(' está compartilhando',' 正在共享屏幕');
 showScreen(stream,local?name:shareText('Conectando à tela de ','正在连接屏幕 · ')+presenter.name,local);
 const live=()=>{if(screenChoice!==choice||video.srcObject!==stream)return;clearTimeout(screenTimer);$('screenOwner').textContent=name;if(!local)window.classDiagnostics?.note('screen_received');};
 if(!local)screenTimer=setTimeout(()=>{
  if(screenChoice!==choice)return;
  window.classDiagnostics?.fault('screen_timeout');
  $('screenOwner').textContent=shareText('Aguardando imagem de ','等待画面 · ')+presenter.name;
  if(stream)video.play().catch(()=>{});
 },8000);
 if(stream){
  if(video.requestVideoFrameCallback)screenCallback=video.requestVideoFrameCallback(live);else video.onplaying=live;
  video.play().catch(e=>{if(e.name!=='AbortError')window.classDiagnostics?.fault('share_error');});
 }
}
function syncLesson(){
 if(!state||finished)return;
 if(screenStream&&state.you.media?.denied&&state.you.media.shareKey===shareKey){
  toast(shareText('Pedido de compartilhamento recusado.','共享请求已被拒绝。'));void stopScreen();return;
 }
 const online=state.members.filter(m=>m.status==='accepted'&&m.online),teacher=online.find(m=>m.role==='teacher');
 const presenter=activePresentation(online,teacher);showPresentation(presenter);
 window.videoCaptions?.sync({room:state,owner:presenter,stream:broadcast,deck:!!localMaterial,
  enabled:profile?.speechProvider==='soniox'&&!closing,obtain:key=>api('videovoice',{shareKey:key}),send:sendLesson});
 window.lessonPresenter?.sync({you:state.you,teacher,presenter,presenting:!!presenter,ended:finished||state.ended,teacherPresenting:presenter?.role==='teacher',localScreen:broadcast});
 window.classActivities?.sync({you:state.you,teacher,online,presenter,ended:finished||state.ended||closing||state.ending,send:sendLesson,connected:id=>peers.get(id)?.captions?.readyState==='open'});
 for(const p of peers.values())p.tile.style.order=p.member.role==='teacher'?'0':'1';
 $('selfTile').style.order=state.you.role==='teacher'?'0':'1';
}

window.lessonPresenter?.configure({send:sendLesson,postNote:text=>postText(text,'typed'),getTranscript:()=>[...records.values()].filter(r=>r.data.kind!=='gap').map(r=>({name:r.data.name,text:r.data.text,language:r.data.language})),startDeck:async (canvas,format)=>{await stopScreen(true);if(finished||closing||state.ended||state.ending)throw Error('Aula encerrada.');screenStream=canvas.captureStream();localMaterial=format;shareKey=crypto.randomUUID();deckFrameTimer=setInterval(()=>{canvas.getContext('2d').drawImage(canvas,0,0);},500);canvas.getContext('2d').drawImage(canvas,0,0);const track=screenStream.getVideoTracks()[0];track.contentHint='detail';track.onended=stopScreen;syncLesson();$('shareAudioStatus').textContent=format==='video'?'':shareText('Use Passar controle para liberar os botões do slide. A reprodução fica com a professora.','点击“移交控制权”允许学生点击幻灯片按钮。视频由老师控制。');window.meetingUI.controlLabel('share','Parar apresentação');await updateTracks();syncLesson();}});
function receiveLiveChannel(p,channel){if(channel.label!=='aula-live-v1'){channel.close();return;}liveCaptions.resetPeer(p.member.id);p.captions=channel;let receiving=Promise.resolve();const ready=()=>{sfuBridge?.peerReady(p.member.id);window.lessonPresenter?.peerReady(p.member);window.classActivities?.peerReady(p.member);};channel.addEventListener('open',ready);if(channel.readyState==='open')ready();channel.onmessage=event=>{receiving=receiving.then(async()=>{try{if(typeof event.data!=='string'||event.data.length>30000||finished||!state.members.some(m=>m.id===p.member.id&&m.status==='accepted'&&m.online))return;const record=await window.roomSecurity.response({...JSON.parse(event.data),memberId:p.member.id});if(p.captions!==channel||peers.get(p.member.id)!==p)return;if(record.kind==='preview'&&!chatOnly())liveCaptions.receive(p.member,JSON.parse(record.text));else if(record.kind==='lesson'){const packet=JSON.parse(record.text);if(packet?.kind==='distribution')sfuBridge?.receive(p.member.id,packet);else if(packet?.kind==='videoCC')window.videoCaptions?.receive(p.member,packet);else if(packet?.v===2&&packet.kind==='activity')window.classActivities?.receive(p.member,packet);else window.lessonPresenter?.receive(p.member,packet);}}catch{window.classDiagnostics?.note('preview_error');}});};}


const syncStatus=document.createElement('p');syncStatus.id='syncStatus';syncStatus.setAttribute('role','status');document.querySelector('.livebox').append(syncStatus);
const olderButton=document.createElement('button');olderButton.textContent='Carregar falas anteriores';olderButton.hidden=true;$('transcript').before(olderButton);document.getElementById('conversationHistoryActions')?.append(olderButton);
const queueId=clientId=>roomId+':'+state.you.id+':'+clientId;
function updateSyncStatus(){syncStatus.textContent=pendingWrites.size?shareText('Salvando a conversa…','正在保存对话…'):shareText('Conversa salva','对话已保存');}
const compareRecords=(a,b)=>Date.parse(a.at)-Date.parse(b.at)||(a.seq&&b.seq?(BigInt(a.seq)>BigInt(b.seq)?1:BigInt(a.seq)<BigInt(b.seq)?-1:0):String(a.clientId).localeCompare(String(b.clientId)));
const recordRole=record=>state.members.find(m=>m.id===record.data.memberId)?.role||'student';
const latestRecord=role=>[...records.values()].filter(r=>recordRole(r)===role&&r.data.kind!=='gap').reduce((a,b)=>!a||compareRecords(b.data,a.data)>=0?b:a,null);
const translationLanes=new Map();
async function loadLatestTranscripts(){const page=await api('transcripts?latest=true');for(const t of page.records)addRecord(t);transcriptCursor=page.cursor||'0';historyCursor=page.records[0]?.seq||'0';olderButton.hidden=!page.more;transcriptsLoaded=true;}
olderButton.onclick=()=>busy(olderButton,async()=>{const page=await api('transcripts?before='+historyCursor);for(const t of page.records)addRecord(t);historyCursor=page.records[0]?.seq||historyCursor;olderButton.hidden=!page.more;});
const localTracks=()=>[audioStream?.getAudioTracks()[0]||null,cameraStream?.getVideoTracks()[0]||null,broadcast?.getVideoTracks()[0]||null,broadcast?.getAudioTracks()[0]||null];
function cleanNotice(text){
 const general=shareText('Não foi possível concluir. Tente novamente.','操作未完成，请重试。');
 if(!text||typeof text!=='string'||text.length>320||/soniox|api[_ -]?key|http[s:]|websocket|whisper|paraformer|docker|quota|token|localhost|indexeddb|failed to|request_timeout|WebRTC|notreadable|notallowed|exception|undefined|[a-z]+_[a-z]+/i.test(text))return general;
 return text;
}
function toast(text){$('toast').textContent=cleanNotice(text);$('toast').style.display='block';setTimeout(()=>$('toast').style.display='none',4500)}
async function api(action,body,global=false){
 const endpoint=global?'/api/'+action:`/api/rooms/${roomId}/${action}`;
 for(let attempt=0;attempt<2;attempt++){
  let res;try{res=await fetch(endpoint,{method:body===undefined?'GET':'POST',signal:AbortSignal.timeout(12000),headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});}catch(error){if(body===undefined&&!attempt){await new Promise(resolve=>setTimeout(resolve,400));continue;}throw Object.assign(Error('Sem conexão. Estamos tentando novamente.'),{status:0});}
  if(body===undefined&&!attempt&&[502,503,504].includes(res.status)){await new Promise(resolve=>setTimeout(resolve,400));continue;}
  let data;try{data=await res.json();}catch{throw Object.assign(Error('Não foi possível concluir. Tente novamente.'),{status:res.status||503});}if(!res.ok)throw Object.assign(Error(data.error||'Falha na conexão.'),{status:res.status});return window.roomSecurity.response(data);
 }
}

window.lessonClock?.configure({save:async body=>{state=await api('lesson',body);renderState();return state;}});
window.lessonVoice?.configure({save:async patch=>{state=await api('lesson',patch);renderState();}});
let voicePolicy,personalPause=false,pauseVersion=0;
const pauseButton=document.createElement('button'), pauseHint=document.createElement('button');
pauseButton.type=pauseHint.type='button';pauseButton.id='pauseMyVoice';pauseHint.id='voicePauseHint';
pauseButton.hidden=pauseHint.hidden=true;
$('lessonVoiceToggle').before(pauseButton);
$('meeting').append(pauseHint);
function pausedTeacher(){return state?.you?.role==='teacher'&&personalPause;}
function showMyPause(){
 const visible=state?.you.role==='teacher'&&state.you.status==='accepted'&&!finished&&!closing&&!state.ended&&!state.ending;
 pauseButton.hidden=!visible;pauseHint.hidden=!visible||!personalPause;
 const set=(button,value)=>{if(button.textContent!==value)button.textContent=value;};
 set(pauseButton,personalPause?'Retomar minha tradução':'Pausar minha tradução');
 pauseButton.setAttribute('aria-pressed',String(personalPause));
 set(pauseHint,audioStream?'Minha tradução pausada · Ainda podem me ouvir · Retomar':'Minha tradução pausada · Microfone desligado · Retomar');
}
pauseButton.onclick=pauseHint.onclick=()=>{
 if(state?.you?.role!=='teacher'||state.you.status!=='accepted'||finished||closing||state.ended||state.ending)return;
 personalPause=!personalPause;pauseVersion++;
 try{sessionStorage.setItem('voicePaused:'+roomId+':'+state.you.id,personalPause?'1':'0');}catch{}
 showMyPause();
 if(personalPause){
  cancelRecognitionStart();window.speechEngine.abort();speechGrouper.abort();liveCaptions.discardOwnDraft();
  $('retryCaptions').hidden=true;
  $('mediaStatus').textContent='Minha transcrição e tradução estão pausadas.';
  toast(audioStream?'O aluno ainda ouve você. Para uma conversa privada, desligue o microfone.':'Minha transcrição e tradução estão pausadas.');
 }else if(audioStream&&state.lesson?.captionsEnabled!==false){
  startRecognition(audioStream).catch(error=>toast(error.message));
 }else $('mediaStatus').textContent=state.lesson?.captionsEnabled===false?'Tradução desligada pela professora.':'Ligue o microfone para transcrever e traduzir.';
};

function pausePaidRecognition(){
 if(startRecognition.stopping)return startRecognition.stopping;cancelRecognitionStart();
 const promise=(async()=>{try{await window.speechEngine.stop();await speechGrouper.flush();}catch{}finally{window.speechEngine.abort();$('retryCaptions').hidden=true;if(state.lesson?.captionsEnabled===false){$('translationStatus').textContent='Tradução desligada pela professora.';if(audioStream)$('mediaStatus').textContent='Microfone ligado. Transcrição e tradução desligadas pela professora.';}}})();startRecognition.stopping=promise;promise.finally(()=>{if(startRecognition.stopping===promise)startRecognition.stopping=null;});return promise;
}
let studentRestricted=false;
function syncVoicePolicy(){
 if(chatOnly()!==studentRestricted){
  studentRestricted=chatOnly();
  if(!studentRestricted)transcriptsLoaded=false;
  for(const member of state.members){
   liveCaptions.resetPeer(member.id);
   window.conversationUI?.removePreview(member);
  }
 }
 showMyPause();const enabled=state.lesson?.captionsEnabled!==false;window.lessonVoice?.sync(state);if(enabled===voicePolicy)return;const previous=voicePolicy;voicePolicy=enabled;if(previous===undefined&&enabled)return;if(!enabled)pausePaidRecognition();else if(audioStream&&!micOperation&&!finished&&!closing)startRecognition(audioStream).catch(error=>$('mediaStatus').textContent='Legendas temporariamente indisponíveis. A chamada continua.');}

function busy(button,fn){button.disabled=true;return Promise.resolve().then(fn).catch(e=>toast(e.message)).finally(()=>button.disabled=false)}
function downloadText(text,filename){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)}
function signedIn(u){
  $('accessDialog').close();
  $('duetInfo').close();
  document.body.classList.add('class-entry');
  $('createForm').hidden=false;
  const needsName = !u.name || u.name === 'Professor';
  $('welcome').textContent=needsName?'Vamos abrir sua aula?':'Olá, '+u.name+'. Vamos abrir sua aula?';
  $('teacherDisplayName').value=needsName?'':u.name;
  const setup=()=>window.lessonPreferences?.signIn(u.email);
  if(window.lessonPreferences)setup();else document.addEventListener('DOMContentLoaded',setup,{once:true});
  $('lobbyStatus').textContent='';
}
for(const field of [$('teacherLanguage'),$('targetLanguage')])field.addEventListener('change',()=>{$('yueHint').hidden=![$('teacherLanguage').value,$('targetLanguage').value].includes('yue');});
$('createForm').onsubmit=async e=>{e.preventDefault();await busy(e.submitter,async()=>{await window.roomSecurity.create();const result=await api('rooms',{title:$('roomTitle').value,name:$('teacherDisplayName').value,language:$('teacherLanguage').value,targetLanguage:$('targetLanguage').value},true);window.lessonPreferences?.remember();roomId=result.roomId;history.replaceState({},'',`?room=${roomId}`);await enter(result)})};
$('joinForm').onsubmit=async e=>{e.preventDefault();await busy(e.submitter,async()=>enter(await api('join',{name:$('studentName').value})))};
async function init(){try{profile=await window.roomSecurity.init();if(profile.mode==='local'){const link=document.createElement('a');link.href='/asr-compare.html';link.textContent='Comparar Whisper com um áudio de teste';$('createForm').append(link)}if(profile.mode==='cloud'){
 const entry=document.createElement('a');entry.href='/history.html';entry.className='history-link';entry.textContent='Minhas aulas';$('createForm').append(entry);
 for(const id of ['createForm','joinForm','authForm']){
  if(!$(id))continue;
  const detail=document.createElement('details'),summary=document.createElement('summary');
  detail.className='class-privacy';
  summary.textContent='Privacidade e uso da sala';detail.append(summary);
  for(const text of [
   'Com as legendas ativas, um serviço externo processa a voz e o áudio das apresentações com som. O Aula Global não grava a chamada.',
   'Ao compartilhar, use apenas conteúdo autorizado. Os participantes recebem cópias temporárias dos vídeos em Materiais. As legendas dos vídeos ficam fora do histórico.',
   'O histórico da conversa é criptografado. Mantenha sua chave de acesso em segurança.',
   'Para investigar falhas, guardamos eventos técnicos por cerca de 30 dias. O nome do microfone é protegido por criptografia.'
  ]){const p=document.createElement('p');p.textContent=text;detail.append(p);}
  if(id!=='authForm'){
   const info=document.createElement('small');info.className='history-notice';info.textContent='Sua aula usa um serviço de voz para criar legendas. O Aula Global não grava o áudio.';$(id).append(info);
  }
  $(id).append(detail);
 }
 document.querySelector('header .tag').textContent='SALA PRIVADA';window.localASR?.cloudMode(profile);document.body.classList.toggle('server-recognition',!!profile.remoteASR);}if(roomId){await window.roomSecurity.activate(roomId);$('teacherEntry').hidden=true;$('studentEntry').hidden=false;try{const info=await api('info');$('joinTitle').textContent=info.title;if(info.ended){$('joinForm').hidden=true;$('lobbyStatus').textContent='Esta aula já foi encerrada.'}const saved=sessionStorage.getItem('aula:'+roomId)||await window.roomSecurity.savedToken(roomId);if(saved){token=saved;try{const s=await api('resume',{});await enter({...s,token,roomId})}catch{token='';sessionStorage.removeItem('aula:'+roomId)}}}catch(e){$('lobbyStatus').textContent=cleanNotice(e.message);$('joinForm').hidden=true}}else{try{signedIn(await api('me',undefined,true))}catch{}}}catch(error){$('lobbyStatus').textContent=cleanNotice(error.message);}}
let managedIce=[],renewIce=0;
async function prepareIce(snapshot){
 if(!profile?.managedTurn||snapshot.you.status!=='accepted'||snapshot.ended||snapshot.ending||Date.now()<renewIce)return;
 renewIce=Date.now()+60000;
 try{
  managedIce=(await api('ice',{})).iceServers;
  renewIce=Date.now()+5*3600000;
 }catch{window.classDiagnostics?.fault('rtc_turn_error');console.warn('TURN indisponível. Tentando conexão direta.')}
}
async function enter(result){token=result.token;await window.roomSecurity.activate(result.id,result.you.id,token);window.roomSecurity.showBackup();state=result;if(profile?.mode==='cloud'&&result.you.status==='accepted'&&!result.ended)window.classDiagnostics?.start(roomId,token);await prepareIce(result);personalPause=state.you.role==='teacher'&&sessionStorage.getItem('voicePaused:'+roomId+':'+state.you.id)==='1';cursor=result.cursor||0;sessionStorage.setItem('aula:'+roomId,token);viewLang=state.you.language;window.chineseScript?.configure(viewLang,[state.teacherLanguage,state.studentLanguage]);window.localASR.configureLanguage?.(state.you.language);$('lobby').hidden=true;$('meeting').hidden=false;document.body.classList.add('in-meeting');$('inviteLink').value=window.roomSecurity.invitation(location.origin+'/?room='+roomId);$('meetingTitle').textContent=state.title;$('sessionTitle').dataset.userContent='true';$('sessionTitle').textContent=state.title;$('selfName').textContent=state.you.name;$('selfInitial').textContent=state.you.name[0].toUpperCase();$('selfLabel').textContent=state.you.name+' · Você';window.meetingUI.controlLabel('leave',state.you.role==='teacher'?'Encerrar reunião':'Sair da reunião');window.captionUI?.configure(state);$('teacherLanguageSummary').textContent='Professora: '+names[state.teacherLanguage||state.you.language]+' ⇄ Aluno: '+names[state.studentLanguage||'en']+'. Definidos antes de abrir a sala.';$('myLanguage').textContent=state.you.role==='teacher'?'Idiomas definidos por você':'Sua conversa e o histórico da aula';$('captionLanguage').textContent=names[viewLang];configureTranslationUI();renderState();try{for(const entry of await window.durableQueue.list(roomId,state.you.id)){pendingWrites.set(entry.clientId,entry.body);if(!studentCanRead(entry.body))continue;const content=entry.body.payload?await window.roomSecurity.response({payload:entry.body.payload,memberId:state.you.id,clientId:entry.clientId}):entry.body;addRecord({id:'pending:'+entry.clientId,clientId:entry.clientId,memberId:state.you.id,name:state.you.name,language:content.spokenLanguage||content.language||state.you.language,provisional:content.provisional,at:entry.body.capturedAt||new Date().toISOString(),text:content.text,rawText:content.rawText,kind:content.kind,liveTurnId:content.liveTurnId,translations:content.translations,pending:true});}}catch{toast('Não foi possível guardar as falas neste dispositivo. Mantenha a aula aberta até salvar.')}if(state.incremental&&state.you.status==='accepted')await loadLatestTranscripts();poll();}
$('copyLink').onclick=async()=>{try{await navigator.clipboard.writeText($('inviteLink').value);toast(state.localOnly?'Convite copiado. Localhost funciona apenas neste computador.':'Convite privado copiado. Compartilhe somente com seu aluno.')}catch{$('inviteLink').select();toast('Selecione e copie o link com Ctrl+C.')}};
function admitStudent(id,accept){return api('admit',{id,accept})}
function renderState(){
 const me=state.you;syncVoicePolicy();window.conversationUI?.configure?.(state);window.lessonClock?.sync(state);window.meetingDevices?.sync(state,rawCameraStream);window.lessonCompanion?.sync({state,cameraStream,peers});window.captionUI?.configure(state);window.beautyCamera?.configure(state);window.backgroundBlur?.configure(state);const approved=me.status==='accepted';$('roomStatus').textContent=state.ended?'Reunião encerrada':me.status==='pending'?'Aguardando aprovação':me.status==='rejected'?'Entrada recusada':'Sala conectada';
 if(state.ending){$('roomStatus').textContent='Salvando os últimos trechos…';if(!closing){closing=true;stopMic().then(async()=>{await outbox.drain();if(!pendingWrites.size)await api('flush',{})}).catch(()=>{})}}
 if(approved&&lastApproval!=='accepted'&&!state.ended)updateTracks().catch(e=>toast(e.message));lastApproval=me.status;
 const online=state.members.filter(m=>m.online&&m.status==='accepted');$('count').textContent=online.length+(online.length===1?' pessoa':' pessoas');$('emptyRoom').hidden=online.some(m=>m.id!==me.id);$('selfTile').hidden=me.status==='rejected';
 for(const id of ['mic','share','sendMessage','prepareTranslate'])$(id).disabled=!approved||state.ended||state.ending||(id==='mic'&&!!micOperation);
 $('leave').disabled=state.ended;
 if(approved&&!state.ending&&!state.ended&&!closing&&!finished){
  audioMonitor.start();
  window.rtcQuality?.start({peers,rawCamera:()=>rawCameraStream,notify:toast,usingSfu:id=>!!sfuBridge?.usingRelay(id),receivingSfu:id=>!!sfuBridge?.receiving(id),sfuConnection:()=>sfuBridge?.upstream(),sfuInbound:id=>sfuBridge?.inbound(id),sfuFallback:id=>sfuBridge?.fallback(id)});
  if(profile?.mode==='cloud')window.regionCheck?.start({country:profile.country});
  syncDistribution();
 }else{audioMonitor.stop();stopDistribution();}
 for(const [id,p]of peers){if(!online.some(m=>m.id===id&&m.generation===p.member.generation)){p.recovery?.close();p.pc.close();p.tile.remove();p.soundRetry.remove();peers.delete(id)}}
 if(approved&&!state.ended)for(const m of online.filter(m=>m.id!==me.id)){
  if(!peers.has(m.id)&&me.id<m.id){const p=createPeer(m,true);p.ready=offer(p,m.id).catch(e=>{$('mediaStatus').textContent='Sem conexão. Estamos tentando novamente.';p.recovery?.close();p.pc.close();p.tile.remove();p.soundRetry.remove();if(peers.get(m.id)===p)peers.delete(m.id)})}
  const p=peers.get(m.id);if(p){p.member=m;if(m.media?.microphone&&p.audio.paused)p.recovery?.play();p.video.hidden=!m.media?.camera;p.avatar.hidden=!!m.media?.camera;if(!m.media?.camera)p.retry.hidden=true;else if(p.video.paused)p.playCamera();}
 }
 for(const t of state.transcripts||[])addRecord(t);
 if(me.status==='rejected'){cleanup();$('mediaStatus').textContent='A professora recusou sua entrada.'}
 window.essentialRoom?.sync(state,closing||finished?null:admitStudent);
 if(state.ended&&!finished)finish();else syncLesson();
}
function syncDistribution(){
 if(!profile?.sfu||!window.classSFU)return;
 sfuBridge??=window.classSFU.create({
  id:state.you.id,min:profile.sfu.min,peers,tracks:localTracks,send:sendLesson,
  call:body=>api('sfu',body),ice:()=>[...state.iceServers,...managedIce],
  rebind:id=>{const peer=peers.get(id);if(peer)return bindTracks(peer);},
  note:(code,values)=>window.classDiagnostics?.note(code,values)
 });
 sfuBridge.syncMembers(state.members);
}
function stopDistribution(){
 window.rtcQuality?.stop();window.regionCheck?.stop();
 sfuBridge?.close();sfuBridge=undefined;
}
function createPeer(member,initiator){
 const pc=new RTCPeerConnection({iceServers:[...state.iceServers,...managedIce]});const tile=document.createElement('article');tile.className='tile remote';tile.dataset.name=member.name;tile.dataset.role=member.role;const avatar=document.createElement('div');avatar.className='avatar';avatar.textContent=member.name[0];const video=document.createElement('video');video.autoplay=true;video.playsInline=true;video.muted=true;video.style.transform='none';video.hidden=true;const audio=document.createElement('audio');audio.autoplay=true;const label=document.createElement('div');label.className='tilelabel';label.textContent=member.name;const info=document.createElement('div');info.className='peerstate';info.textContent='Conectando…';tile.append(avatar,video,audio,label,info);$('tiles').append(tile);
 const retry=document.createElement('button');retry.type='button';retry.className='remote-video-retry';retry.textContent='Mostrar câmera';retry.hidden=true;tile.append(retry);
 const screenAudio=document.createElement('audio');screenAudio.autoplay=true;const soundRetry=document.createElement('button');soundRetry.type='button';soundRetry.className='screen-audio-retry';soundRetry.textContent='Ouvir som compartilhado';soundRetry.hidden=true;tile.append(screenAudio);document.querySelector('.screen-actions').prepend(soundRetry);for(const output of [audio,screenAudio])window.meetingDevices?.applyOutput(output).catch(()=>{});const playScreenAudio=()=>{if(!screenAudio.srcObject||screenAudio.muted||pc.connectionState==='closed')return;screenAudio.play().then(()=>{soundRetry.hidden=true}).catch(()=>{soundRetry.hidden=false;});};soundRetry.onclick=playScreenAudio;
 const p={pc,initiator,tile,video,avatar,audio,retry,screenAudio,soundRetry,playScreenAudio,member,screen:null,candidates:[],ready:Promise.resolve()};
 const playCamera=()=>{if(!video.srcObject||pc.connectionState==='closed')return;video.play().then(()=>{retry.hidden=true}).catch(error=>{if(error.name==='AbortError')return;retry.hidden=false;info.textContent='Clique para mostrar a câmera';});};retry.onclick=playCamera;video.addEventListener('loadeddata',playCamera);video.addEventListener('canplay',playCamera);p.playCamera=playCamera;peers.set(member.id,p);
 const videoPeer=state.you.role==='teacher'||member.role==='teacher';
 const channelReady=channel=>{
  if(peers.get(member.id)!==p||closing||finished){channel.close();return;}
  if(videoPeer&&channel.label==='aula-ppt-video-v1'&&window.slideVideo){
   window.slideVideo.attach(member.id,channel,state.you.role==='teacher',()=>!finished&&!closing&&peers.get(member.id)===p&&p.member.status==='accepted'&&p.member.online);
  }else receiveLiveChannel(p,channel);
 };
 pc.ondatachannel=e=>channelReady(e.channel);
 if(initiator){
  receiveLiveChannel(p,pc.createDataChannel('aula-live-v1'));
  if(videoPeer&&window.slideVideo)channelReady(pc.createDataChannel('aula-ppt-video-v1',{ordered:true,priority:'low'}));
 }
 if(initiator){for(const kind of ['audio','video','video','audio'])pc.addTransceiver(kind,{direction:'sendrecv'});}
 pc.onicecandidate=e=>{if(e.candidate)api('signal',{to:member.id,type:'ice',payload:e.candidate.toJSON()}).catch(()=>{})};
 const remoteStreams=new WeakMap();
 p.showTracks=tracks=>tracks.forEach((track,index)=>{
   if(!track||peers.get(member.id)!==p)return;
   const e={track};let s=remoteStreams.get(track);
   if(!s){s=new MediaStream([track]);remoteStreams.set(track,s);}
   if([audio.srcObject,video.srcObject,p.screen,screenAudio.srcObject][index]===s)return;if(index===0){audio.srcObject=s;e.track.addEventListener('unmute',p.recovery.play);p.recovery.play()}else if(index===1){video.srcObject=s;e.track.addEventListener('unmute',()=>{playCamera();syncLesson();});playCamera();syncLesson()}else if(index===3){screenAudio.srcObject=s;screenAudio.muted=screenChoice!==shareId(p.member);e.track.addEventListener('unmute',playScreenAudio);playScreenAudio()}else if(index===2){
   p.screen=s;
   const received=()=>{if(peers.get(p.member.id)!==p||finished)return;syncLesson();if($('screenVideo').srcObject===s)$('screenVideo').play().catch(()=>{});};
   e.track.addEventListener('unmute',received);received();
  }});
 p.showMesh=()=>p.showTracks(p.directTracks||[]);
 pc.ontrack=e=>{
  const index=pc.getTransceivers().indexOf(e.transceiver);
  if(index<0||index>3)return;
  (p.directTracks??=[])[index]=e.track;
  if(!sfuBridge?.receiving(member.id))p.showMesh();
 };
 p.recovery=window.callRecovery.attach({
  pc,tile,info,audio,initiator,playCamera,peer:member.id.slice(0,6),
  valid:()=>!finished&&!closing&&peers.get(member.id)===p,
  announce:(message,last)=>{if(!last||$('mediaStatus').textContent===last)$('mediaStatus').textContent=message;},
  restart:async()=>{
   if(!initiator)return api('signal',{to:member.id,type:'restart',payload:{}});
   if(pc.signalingState!=='stable')return false;
   if(profile?.managedTurn&&!managedIce.length){renewIce=0;await prepareIce(state);}
   if(pc.signalingState!=='stable'||peers.get(member.id)!==p)return false;
   pc.setConfiguration({...pc.getConfiguration(),iceServers:[...state.iceServers,...managedIce]});
   try{await offer(p,member.id,true)}
   catch(error){
    if(pc.signalingState==='have-local-offer')await pc.setLocalDescription({type:'rollback'}).catch(()=>{});
    throw error;
   }
  }
 });
 return p;
}
function bindTracks(p){
 // Read current tracks when the preceding switch finishes, never replay stale media.
 const bind=async()=>{
  if(p.pc.signalingState==='closed')return;
  const tracks=sfuBridge?.usingRelay(p.member.id)?[]:localTracks();
  await Promise.all(p.pc.getTransceivers().map(async(t,i)=>{
   if(t.direction!=='sendrecv')t.direction='sendrecv';
   const next=tracks[i]||null;
   if(t.sender.track!==next)await t.sender.replaceTrack(next);
   if(i===2)await window.screenMotion.tune(t.sender,next);
  }));
 };
 p.binding=(p.binding||Promise.resolve()).catch(()=>{}).then(bind);
 return p.binding;
}
let mediaQueue=Promise.resolve(),lastMedia='';
async function updateTracks({microphoneOnly=false}={}){
 try{sfuBridge?.syncTracks();}catch{window.classDiagnostics?.fault('rtc_signal_error');}
 syncLesson();
 if(state){window.lessonCompanion?.sync({state,cameraStream,peers});window.meetingDevices?.sync(state,rawCameraStream);}
 const bindings=[...peers.values()].map(async p=>{
  const current=()=>peers.get(p.member.id)===p&&p.pc.signalingState!=='closed'&&!finished;
  try{await bindTracks(p);}catch(error){
   if(!current())return;
   if(!microphoneOnly)throw error;
   // A single failed sender must not interrupt capture or the other participants.
   window.classDiagnostics?.fault('rtc_signal_error',{peer:p.member.id.slice(0,6)});
   if(p.micRetry)return;
   p.micRetry=setTimeout(async()=>{
    p.micRetry=null;
    if(!current()||closing)return;
    try{await bindTracks(p);}catch{
     if(current())try{await p.recovery?.request();}catch{}
    }
   },700);
  }
 });
 if(!microphoneOnly)await Promise.all(bindings);
 else void Promise.allSettled(bindings);
 if(state?.you.status!=='accepted'||state.ended)return;
 const announce=async()=>{
  if(finished||state.ended)return;
  const payload={camera:!!cameraStream,microphone:!!audioStream,screen:!!screenStream,shareKey};
  const signature=JSON.stringify(payload);
  if(lastMedia===signature)return;
  lastMedia='';
  await api('media',payload);
  lastMedia=signature;
 };
 mediaQueue=mediaQueue.catch(()=>{}).then(announce);
 return mediaQueue;
}
async function offer(p,to,restart=false){await bindTracks(p);await p.pc.setLocalDescription(await p.pc.createOffer(restart?{iceRestart:true}:undefined));await api('signal',{to,type:'offer',payload:p.pc.localDescription.toJSON()})}
async function signal(data){let p=peers.get(data.from);const member=state.members.find(m=>m.id===data.from);if(!member||data.toGeneration!==state.you.generation||data.fromGeneration!==member.generation)return;if(data.type==='restart'){p?.recovery.request();return}
 if(!p)p=createPeer(member,false);
 if(data.type==='ice'){const desc=p.pc.remoteDescription,ufrag=data.payload.usernameFragment;
  if(desc&&(!ufrag||desc.sdp.includes('a=ice-ufrag:'+ufrag)))await p.pc.addIceCandidate(data.payload);
  else if(p.candidates.length<100)p.candidates.push(data.payload);return}
 if(data.type==='offer'){await p.pc.setRemoteDescription(data.payload);await bindTracks(p);await p.pc.setLocalDescription(await p.pc.createAnswer());await api('signal',{to:data.from,type:'answer',payload:p.pc.localDescription.toJSON()})}
 else {if(p.pc.signalingState!=='have-local-offer')return;await p.pc.setRemoteDescription(data.payload);}
 for(const c of p.candidates.splice(0)){
  if(!c.usernameFragment||p.pc.remoteDescription.sdp.includes('a=ice-ufrag:'+c.usernameFragment))await p.pc.addIceCandidate(c).catch(()=>{});
 }
}
let pollFailure=false,pollErrors=0,wakeScheduled=false;
// WebSockets carry invalidations only. The authenticated HTTP snapshot is authoritative.
let noticesSocket,noticesReady=false,retryAt=0,backoff=1000,pollRunning=false,wakePending=false;
function wakeRoom(){
 if(finished)return;
 if(pollRunning){wakePending=true;return}
 // Coalesce on the first notification, never defer until the room goes quiet.
 if(wakeScheduled)return;
 wakeScheduled=true;
 clearTimeout(pollTimer);pollTimer=setTimeout(poll,60);
}
function closeNotices(){
 const socket=noticesSocket;noticesSocket=null;noticesReady=false;
 if(socket)socket.close();
}
function watchRoom(push){
 if(!push||finished){closeNotices();return}
 if(noticesSocket||Date.now()<retryAt||!window.WebSocket)return;
 let socket;
 try{socket=new WebSocket(push.url==='/api/updates'?location.origin.replace(/^http/,'ws')+push.url:push.url)}catch{retryAt=Date.now()+30000;return}
 noticesSocket=socket;
 const opening=setTimeout(()=>{if(!noticesReady)socket.close()},8000);
 socket.onopen=()=>socket.send(push.ticket);
 socket.onmessage=({data})=>{
  if(socket!==noticesSocket)return;
  if(data==='ready'){clearTimeout(opening);noticesReady=true;backoff=1000}
  if(data==='ready'||data==='update')wakeRoom();
 };
 socket.onclose=()=>{
  clearTimeout(opening);
  if(socket!==noticesSocket)return;
  noticesSocket=null;noticesReady=false;
  retryAt=Date.now()+backoff+Math.random()*500;
  backoff=Math.min(60000,backoff*2);
  wakeRoom();
 };
}
window.addEventListener('online',wakeIfJoined);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)wakeIfJoined()});
function wakeIfJoined(){if(state&&token&&!$('meeting').hidden)wakeRoom()}
async function poll(){
 wakeScheduled=false;
 if(finished||pollRunning)return;
 pollRunning=true;wakePending=false;
 try{
  const result=await api(state.incremental?'sync?since='+cursor+'&after='+transcriptCursor:'events?since='+cursor);
  if((result.state.lesson?.captionsRevision||0)<revision())result.state.lesson=state.lesson;
  if(profile?.mode==='cloud'&&result.state.you.status==='accepted'&&!result.state.ended)window.classDiagnostics?.start(roomId,token);
  await prepareIce(result.state);
  state=result.state;renderState();
  watchRoom(result.push);
  if(state.incremental&&state.you.status==='accepted'){
   if(!transcriptsLoaded)await loadLatestTranscripts();
   else for(const record of result.records){
    addRecord(record);
    if(BigInt(record.seq)>BigInt(transcriptCursor))transcriptCursor=record.seq;
   }
  }
  for(const event of result.events)if(event.type==='signal'&&!finished){
   try{await signal(event.data)}catch(e){window.classDiagnostics?.fault('rtc_signal_error',{peer:event.data.from?.slice(0,6)});$('mediaStatus').textContent='Sem conexão. Estamos tentando novamente.'}
  }
  cursor=result.cursor;
  if(result.more)wakePending=true;
  if(pollFailure){window.classDiagnostics?.note('network_up');pollFailure=false;if($('mediaStatus').textContent==='Sem conexão. Estamos tentando novamente.'||$('mediaStatus').textContent==='连接中断，正在尝试重新连接。')$('mediaStatus').textContent=pendingWrites.size?'Conexão restabelecida. Reenviando as falas pendentes…':'Conexão restabelecida.';}if(!state.ended&&!state.ending)$('roomStatus').textContent=state.you.status==='pending'?'Aguardando aprovação':state.you.status==='accepted'?'Sala conectada':'Entrada recusada';}catch(e){if(!pollFailure)window.classDiagnostics?.note('network_down',{http:e.status});pollFailure=true;$('roomStatus').textContent='Reconectando…';$('mediaStatus').textContent='Sem conexão. Estamos tentando novamente.';}
 finally{
  pollRunning=false;
  if(pendingWrites.size)outbox.pump();
  pollErrors=pollFailure?Math.min(pollErrors+1,4):0;
  const delay=wakePending?80:state?.ending?750:pollFailure?Math.min(10000,1500*2**(pollErrors-1)):pendingWrites.size?1500:
   !state?.incremental?1000:!noticesReady?1250:state.you.status==='pending'||!peers.size?3500:12000;
  if(!finished){
   wakeScheduled=wakePending;
   // Spread fallback and heartbeat requests without slowing real-time notifications.
   const jitter=delay>=1000?Math.floor(Math.random()*Math.min(600,delay*.15)):0;
   pollTimer=setTimeout(poll,delay+jitter);
  }
 }
}
function mediaError(e){return ({NotAllowedError:'Permita o acesso nas configurações do navegador.',NotFoundError:'Dispositivo não encontrado.',NotReadableError:'Dispositivo ocupado. Feche outros aplicativos que estejam usando-o.'})[e.name]||'Não foi possível acessar o dispositivo. Confira suas permissões e tente novamente.'}
function showScreen(stream,name,local){$('screenStage').hidden=false;if($('screenVideo').srcObject!==stream)$('screenVideo').srcObject=stream;$('screenOwner').textContent=name;$('stopScreen').hidden=!local;}
async function showCameraPreview(stream){const video=$('selfVideo');video.style.transform='scaleX(-1)';if(video.srcObject!==stream)video.srcObject=stream;video.hidden=!stream;$('selfPlaceholder').hidden=!!stream;$('selfPlaceholder').querySelector('p').textContent=rawCameraStream&&!stream?'Câmera pausada':'Câmera desligada';if(stream)try{await video.play()}catch(error){if(error.name!=='AbortError'||video.srcObject===stream)throw error}}
let cameraOperation=null,cameraGeneration=0,cameraHealthStop;
async function toggleCamera(){
 if(cameraOperation)return cameraOperation;
 if(finished||closing||state.you.status!=='accepted')return;
 const ticket=cameraGeneration;
 cameraOperation=(async()=>{
  if(rawCameraStream){cameraGeneration++;releaseCamera();}
  else{
   let source;
   try{
    try{source=await navigator.mediaDevices.getUserMedia({video:window.meetingDevices?.videoConstraints()||{width:{ideal:1280},height:{ideal:720}},audio:false});}
    catch(error){if(error.name!=='NotReadableError'&&error.name!=='AbortError')throw error;
     await new Promise(resolve=>setTimeout(resolve,600));if(ticket!==cameraGeneration||finished||closing)return;
     source=await navigator.mediaDevices.getUserMedia({video:window.meetingDevices?.fallbackVideo()||true,audio:false});
    }
    if(ticket!==cameraGeneration||finished||closing){source.getTracks().forEach(t=>t.stop());return;}
    rawCameraStream=source;const sourceTrack=source.getVideoTracks?.()[0];if(sourceTrack)sourceTrack.addEventListener('ended',()=>{if(rawCameraStream!==source)return;cameraGeneration++;releaseCamera();showCameraPreview(null);window.meetingUI.controlLabel('camera','Ligar câmera');$('camera').setAttribute('aria-pressed','false');$('mediaStatus').textContent='A câmera foi desconectada. Escolha outra em Áudio e vídeo.';updateTracks().catch(()=>{});});window.meetingDevices?.refresh();
    const publish=async next=>{if(ticket!==cameraGeneration||rawCameraStream!==source||finished)return;cameraHealthStop?.();cameraHealthStop=null;
      // The canvas and blur streams normally favour motion over resolution.
      const videoTrack=next?.getVideoTracks?.()[0];
      if(videoTrack&&window.meetingDevices?.preferDetail?.()&&'contentHint' in videoTrack){
        videoTrack.contentHint='detail';
      }
      cameraStream=next;const sending=updateTracks();showCameraPreview(next).catch(()=>{});await sending;if(!next||ticket!==cameraGeneration||rawCameraStream!==source||finished||cameraStream!==next)return;cameraHealthStop=window.cameraHealth?.watch(source,next,async error=>{if(ticket!==cameraGeneration||rawCameraStream!==source||cameraStream!==next||finished)return;cameraHealthStop?.();cameraHealthStop=null;if(window.backgroundBlur?.enabled?.()){await window.backgroundBlur.fail();return;}await publish(source);window.backgroundBlur?.detach();window.beautyCamera?.detach();$('mediaStatus').textContent=shareText('Câmera ativa sem efeitos. Abra Filtros para tentar novamente.','摄像头已恢复原画。可在滤镜中重试。');});};
    await window.backgroundBlur.attach(source,publish);
    if(ticket===cameraGeneration&&rawCameraStream===source&&!finished)window.beautyCamera?.attach(source,async next=>{if(ticket===cameraGeneration&&rawCameraStream===source&&!finished)await window.backgroundBlur.attach(next,publish)}).catch(error=>{$('mediaStatus').textContent=shareText('O filtro está indisponível. Sua câmera continua ligada.','滤镜暂不可用，摄像头仍在工作。');});
   }catch(error){window.classDiagnostics?.fault(error.name==='NotReadableError'?'camera_busy':error.name==='NotAllowedError'?'camera_permission':'camera_error');source?.getTracks().forEach(t=>t.stop());if(ticket===cameraGeneration){releaseCamera();await showCameraPreview(null);await updateTracks().catch(()=>{});window.meetingUI.controlLabel('camera','Ligar câmera');$('camera').setAttribute('aria-pressed','false');}throw Error(error.name==='NotReadableError'?'O navegador não conseguiu iniciar a câmera. Feche outras abas da aula, Meet, Zoom ou o aplicativo Câmera e tente novamente.':mediaError(error));}
  }
  if(finished||closing)return;
  await showCameraPreview(cameraStream);window.meetingUI.controlLabel('camera',rawCameraStream?'Desligar câmera':'Ligar câmera');$('camera').setAttribute('aria-pressed',String(!!rawCameraStream));await updateTracks();
 })().finally(()=>cameraOperation=null);
 return cameraOperation;
}
function releaseCamera(){cameraHealthStop?.();cameraHealthStop=null;window.backgroundBlur?.detach();window.beautyCamera?.detach();for(const stream of new Set([cameraStream,rawCameraStream]))stream?.getTracks().forEach(t=>t.stop());cameraStream=rawCameraStream=null;}
$('camera').onclick=()=>busy($('camera'),toggleCamera);
window.meetingDevices?.configure({settled:kind=>kind==='camera'?cameraOperation:kind==='microphone'?micOperation:Promise.resolve(),active:kind=>kind==='camera'?!!rawCameraStream:kind==='microphone'?!!(audioStream||micRecovery||openingMic):true,camera:active=>busy($('camera'),async()=>{if(rawCameraStream)await toggleCamera();if(active)await toggleCamera();}),microphone:active=>{
 if(!active||!canReconnect())return;
 $('mic').disabled=true;
 // Propagate permission failures so the device picker can restore the prior selection.
 micOperation=renewMicrophone().finally(()=>{micOperation=null;$('mic').disabled=!canReconnect();});
 return micOperation;
},speaker:async()=>{
 const outputs=[...peers.values()].flatMap(p=>[p.audio,p.screenAudio]);
 outputs.push(...document.querySelectorAll('.slide-movie-box video'));
 await Promise.all(outputs.map(element=>window.meetingDevices.applyOutput(element)));
}});
$('share').onclick=()=>busy($('share'),async()=>{if(screenStream){await stopScreen();return}try{toast(state.you.role==='teacher'&&state.lesson?.captionsEnabled!==false&&profile?.speechProvider==='soniox'?shareText('Marque Compartilhar áudio para ouvir o vídeo e gerar legendas. Ajuste em ••• acima da apresentação.','勾选共享音频后可播放声音并生成字幕。在演示上方的 ••• 中调整。'):shareText('Para enviar som, marque Compartilhar áudio.','如需声音，请勾选共享音频。'));const captured=await navigator.mediaDevices.getDisplayMedia(window.screenMotion.captureOptions());
 if(finished||closing||state.ended){captured.getTracks().forEach(t=>t.stop());return;}
 screenStream=captured;localMaterial='';shareKey=crypto.randomUUID();
 window.classDiagnostics?.note('screen_requested');
 const track=captured.getVideoTracks()[0];
 motionCheck.checked=true;
 window.screenMotion.preferMotion(track,true);
 track.onended=()=>{if(screenStream===captured)void stopScreen();};
 const sound=captured.getAudioTracks()[0];if(sound){sound.contentHint='music';sound.onended=()=>{if(screenStream!==captured)return;$('shareAudioStatus').textContent='O som compartilhado foi interrompido. Pare e compartilhe novamente com áudio.'};$('shareAudioStatus').textContent='Som da tela sendo compartilhado.'}else{$('shareAudioStatus').textContent='Compartilhamento sem som. Pare e compartilhe novamente marcando Compartilhar áudio.'} window.meetingUI.controlLabel('share','Parar tela');await updateTracks();
 }catch(e){if(screenStream)await stopScreen();if(e.name!=='NotAllowedError')window.classDiagnostics?.fault('share_error');throw new Error(mediaError(e))}});
async function stopScreen(keepDeck=false){clearInterval(deckFrameTimer);if(keepDeck!==true)window.lessonPresenter?.stopDeck();if(!screenStream)return;screenStream.getTracks().forEach(t=>t.stop());screenStream=null;localMaterial='';shareKey='';window.classDiagnostics?.note('screen_stopped');$('shareAudioStatus').textContent='';window.meetingUI.controlLabel('share','Compartilhar tela');await updateTracks().catch(()=>{})}
$('stopScreen').onclick=stopScreen;
const outbox=window.recordOutbox.create({pending:pendingWrites,
 async send(b,key){
  const started=Date.now(),t=await api('transcript',b);
  if(t.clientId!==b.clientId)throw Error('Falta confirmação desta fala.');
  window.classDiagnostics?.note('stage_save',{seq:Number(t.seq),elapsedMs:Date.now()-started});
  window.classDiagnostics?.note('saved',{seq:Number(t.seq)});
  await window.durableQueue.remove(queueId(key));pendingWrites.delete(key);updateSyncStatus();
  if(!finished&&studentCanRead(t))addRecord(t);
 },
 failed(error,count){
  window.classDiagnostics?.fault('save_failed',{http:error?.status||0,count});
  if(!finished)$('mediaStatus').textContent='Uma fala ainda não foi salva. Tentaremos reenviar.';
 }
});
let lastCaptured=0;
async function postText(text,kind='speech',liveTurnId,translations,spokenLanguage,provisional=false){if(!text.trim()||state?.ended||(kind==='speech'&&pausedTeacher()))return;const rawText=text;if(kind==='speech')text=window.educationalQuotes?.format(text,spokenLanguage||state.you.language)||text;const started=Date.now(),key=crypto.randomUUID();lastCaptured=Math.max(lastCaptured+1,started);let b={text,rawText,kind,liveTurnId,translations,spokenLanguage,provisional,clientId:key,capturedAt:new Date(lastCaptured).toISOString(),punctuation:window.localASR?.punctuationEnabled()!==false};const routing=kind==='typed'?{chat:true}:{teacherOnly:privateTurn(liveTurnId),captionsRevision:revision()};
 if(kind==='speech'&&profile?.speechProvider==='soniox'&&state.lesson?.captionsEnabled!==false)liveCaptions.complete?.(b,routing.captionsRevision);
 if(!chatOnly()&&kind==='speech'&&b.punctuation)window.captionUI?.phase('Pontuando a fala…');try{b={...await window.roomSecurity.encode(b),...routing}}catch(error){$('mediaStatus').textContent=shareText('Não foi possível salvar este trecho com segurança.','此段内容无法安全保存。');return}
 const secured=Date.now();
 window.classDiagnostics?.note('stage_crypto',{elapsedMs:secured-started});
 if(studentCanRead(b))addRecord({id:'pending:'+key,clientId:key,memberId:state.you.id,name:state.you.name,language:spokenLanguage||state.you.language,at:b.capturedAt,text,rawText,kind,liveTurnId,translations,provisional,pending:true});try{await window.durableQueue.put({id:queueId(key),clientId:key,roomId,memberId:state.you.id,body:b})}catch{$('mediaStatus').textContent='Não foi possível guardar as falas neste dispositivo. Mantenha a aula aberta até salvar.'}
 window.classDiagnostics?.note('stage_local',{elapsedMs:Date.now()-secured});
 pendingWrites.set(key,b);updateSyncStatus();outbox.pump();
}
const speechGrouper=window.asrUtils.createGrouper(text=>postText(text),{idleMs:()=>profile?.remoteASR?500:2000});
function recognizedText(text,liveTurnId){if(window.localASR?.engine()==='server')return postText(text,'speech',liveTurnId);return speechGrouper.push(text,state.you.id+':'+state.you.language)}
async function startRecognition(stream){
 if(pausedTeacher()){showMyPause();return;}
 const version=pauseVersion, allowed=()=>version===pauseVersion&&!pausedTeacher();

 if(startRecognition.pending?.stream===stream)return startRecognition.pending.promise;
 const ticket=(startRecognition.ticket||0)+1;startRecognition.ticket=ticket;
 const promise=Promise.resolve().then(async()=>{
 if(startRecognition.stopping)await startRecognition.stopping;
 if(localMicDrain)await localMicDrain;
 if(startRecognition.ticket!==ticket)return;
 if(!stream||stream!==audioStream||finished||closing||!allowed())return;
 const engine=window.localASR?.engine();
 if(state.lesson?.captionsEnabled===false){$('retryCaptions').hidden=true;$('mediaStatus').textContent='Microfone ligado. Transcrição e tradução desligadas pela professora.';return;}
 try{
  if(engine==='paraformer'&&!['zh','en'].includes(state.you.language))throw Error('Paraformer reconhece mandarim e inglês. Escolha outro motor com o microfone desligado.');
  if((engine==='paraformer'&&!window.paraformerASR?.ready())||(engine==='device'&&!window.deviceASR?.ready()))throw Error('Clique em Preparar reconhecimento para ativar as legendas.');
  window.localASR?.setActive(true);
  if(profile?.speechProvider==='soniox'){window.sonioxASR?.abort({keepPrepared:true});window.sonioxASR?.prepareCapture?.();}
  const liveSession=crypto.randomUUID(),timing=new Map();
  const reportDraft=data=>{
   const id=liveSession+':'+data.turn,source=data.language||state.you.language,target=data.target||translationTarget(source);
   if(data.text){
    if(!timing.has(id)){
     timing.set(id,{start:Date.now()});
     if(timing.size>64)timing.delete(timing.keys().next().value);
     window.classDiagnostics?.note('stage_first',{source,target,elapsedMs:data.firstMs});
    }
    const clock=timing.get(id);
    if(data.translation&&!clock.paired){
     clock.paired=true;
     window.classDiagnostics?.note('stage_translation',{source,target,elapsedMs:Date.now()-clock.start});
    }
   }else timing.delete(id);
   liveCaptions.supplied(data.text,data.translation,id,data.language);
  };
  window.classDiagnostics?.note('asr_start');const config={provider:profile?.speechProvider,session:()=>api('soniox',{}),language:state.you.language,status:t=>$('mediaStatus').textContent=t,reconnect:show=>{$('retryCaptions').hidden=!show},preview:data=>profile?.speechProvider==='soniox'?reportDraft(data):liveCaptions.preview(window.educationalQuotes?.format(data.text,state.you.language)||data.text,liveSession+':'+data.turn),sealing:data=>liveCaptions.seal(liveSession+':'+data.turn),settled:data=>liveCaptions.settled(liveSession+':'+data.turn),text:(t,meta)=>{if(profile?.speechProvider==='soniox'){
   const id=liveSession+':'+meta.turn,source=meta.language||state.you.language,target=meta.target||translationTarget(source);
   const info={source,target,elapsedMs:Date.now()-(timing.get(id)?.start||Date.now())};
   timing.delete(id);
   window.classDiagnostics?.note('stage_final',info);
   const prior=!meta.translation&&target!==source&&liveCaptions.exactPreview(state.you.id,id,source,t);
   const result=meta.translation||prior;
   if(prior)window.classDiagnostics?.note('stage_preview',info);
   window.classDiagnostics?.note(!result&&target!==source?'missing_translation':'speech',{source,target});
   if(!pausedTeacher()&&state.lesson?.captionsEnabled!==false&&!finished){
    // Forward a matched pair even if persistence and polling are far behind.
    liveCaptions.supplied(t,result||'',id,meta.language);
   }
   return postText(t,'speech',id,result?{[target]:result}:{},meta.language,!!prior);
  }const id=meta?.turn?liveSession+':'+meta.turn:undefined;if(id)liveCaptions.final(window.educationalQuotes?.format(t,state.you.language)||t,id);return recognizedText(t,id);},gap:()=>postText('Parte da conversa ficou sem legendas.','gap'),phase:t=>window.captionUI?.phase(t),transcribe:async audio=>{const res=await fetch(`/api/rooms/${roomId}/asr`,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'audio/wav'},body:audio});const data=await res.json();if(!res.ok)throw Error(data.error||'Falha no motor local.');return data;}};
  for(const key of ['preview','text','gap','phase','reconnect','status','sealing','settled']){
    const fn=config[key],finalizing=['text','settled','sealing'].includes(key);
    config[key]=(...args)=>allowed()&&(finalizing||(startRecognition.ticket===ticket&&stream===audioStream))?fn(...args):undefined;
  }
  const result=await window.speechEngine.start(stream,config);
  if(!allowed()||stream!==audioStream||startRecognition.ticket!==ticket)return;
  if(!result?.unavailable)$('mediaStatus').textContent=profile?.speechProvider==='soniox'?'Legendas e tradução ativas.':engine==='browser'?'Microfone ligado. Reconhecimento do navegador selecionado.':engine==='paraformer'?'Microfone ligado com Paraformer. Áudio processado neste dispositivo.':engine==='server'?'Microfone ligado. Tradução simultânea ativa; prévias são revisadas nas pausas.':'Microfone ligado com Whisper. Áudio temporário, sem gravação.';
 }catch(error){
  if(startRecognition.ticket!==ticket||stream!==audioStream||state.lesson?.captionsEnabled===false||finished||closing)return;window.speechEngine?.abort({keepPrepared:true});
  window.classDiagnostics?.fault('asr_error');window.localASR?.setActive(true,true);
  $('mediaStatus').textContent='Microfone ligado, sem transcrição. Reconecte as legendas.';
  $('retryCaptions').hidden=false;
  postText('Parte da conversa ficou sem legendas.','gap').catch(()=>{});
 }

});startRecognition.pending={stream,promise,ticket};
 try{return await promise;}finally{if(startRecognition.pending?.ticket===ticket)startRecognition.pending=null;}
}
function cancelRecognitionStart(){startRecognition.ticket=(startRecognition.ticket||0)+1;startRecognition.pending=null;}

$('retryCaptions').onclick=async()=>{
 if(!audioStream||pausedTeacher()||state.lesson?.captionsEnabled===false||finished||closing)return;
 const control=$('retryCaptions');
 if(control.disabled)return;
 control.disabled=true;
 try{
  if(profile?.speechProvider==='soniox')await startRecognition(audioStream);
  else await window.speechEngine?.retry();
 }catch{window.classDiagnostics?.fault('asr_error');}
 finally{control.disabled=false;}
};
window.addEventListener('aula-recognition-ready',()=>{if(audioStream&&!pausedTeacher()&&state.lesson?.captionsEnabled!==false)startRecognition(audioStream)});
let micEpoch=0,openingMic=false,micRecovery,localMicDrain;
const micDrains=new Set();
function micActive(){
 return !finished&&!closing&&state?.you?.status==='accepted'&&!state.ended&&!state.ending;
}
function showMic(active,opening=false){
 const button=$('mic');
 button.setAttribute('aria-pressed',String(active));
 button.setAttribute('aria-busy',String(opening));
 button.classList[active?'add':'remove']('selected');
 const label=opening?shareText('Cancelar ativação do microfone','取消开启麦克风'):active?'Desligar microfone':'Ligar microfone';
 window.meetingUI.controlLabel('mic',label);
}
function publishMic(epoch,retry=0){
 if(epoch!==micEpoch||finished)return;
 // The track is already live (or already stopped). Only room metadata may need retrying.
 updateTracks({microphoneOnly:true}).catch(()=>{
  if(epoch!==micEpoch||!micActive())return;
  window.classDiagnostics?.fault('rtc_signal_error');
  if(retry<3)setTimeout(()=>publishMic(epoch,retry+1),1000*2**retry);
 });
}
function drainCaptions(){
 const detached=profile?.speechProvider==='soniox';
 const drain=(async()=>{
  try{await window.speechEngine.stop({detach:detached});}
  catch{window.classDiagnostics?.fault('asr_error');}
  // Cloud transcripts are grouped per connection. The local engine uses one shared grouper.
  if(!detached)await speechGrouper.flush();
 })().catch(()=>window.classDiagnostics?.fault('asr_error'));
 if(!detached)localMicDrain=drain;
 micDrains.add(drain);
 drain.finally(()=>{micDrains.delete(drain);if(localMicDrain===drain)localMicDrain=null;});
}
function cancelMicRecovery(){
 if(micRecovery)clearTimeout(micRecovery.timer);
 micRecovery=null;
}
function retryDevice(job,delay){
 if(!job||job!==micRecovery||openingMic)return;
 clearTimeout(job.timer);
 job.timer=setTimeout(async()=>{
  if(job!==micRecovery||!micActive()||openingMic)return;
  job.attempts++;
  try{await startMic(job);}
  catch(error){
   if(micRecovery!==job||!micActive())return;
   if(job.attempts<4&&error.name!=='NotAllowedError'&&error.name!=='SecurityError'){
    retryDevice(job,[0,1200,3000,8000][job.attempts]);return;
   }
   cancelMicRecovery();showMic(false);
   const message=shareText('Microfone desconectado. Escolha o dispositivo em Áudio e vídeo.','麦克风已断开，请在音频和视频设置中选择设备。');
   $('reconnectStatus').textContent=$('mediaStatus').textContent=message;toast(message);
  }
 },delay);
}
navigator.mediaDevices?.addEventListener?.('devicechange',()=>retryDevice(micRecovery,200));
function lostMic(stream){
 if(stream!==audioStream||!micActive())return;
 window.classDiagnostics?.fault('mic_ended');
 void stopMic();
 micRecovery={attempts:0};
 showMic(false,true);
 const message=shareText('Microfone desconectado. Tentando reconectar… Toque no microfone para cancelar.','麦克风已断开，正在尝试重新连接。点击麦克风可取消。');
 $('reconnectStatus').textContent=$('mediaStatus').textContent=message;
 retryDevice(micRecovery,350);
}
async function startMic(recovery=null){
 if(!micActive()||audioStream||openingMic)return;
 if(!recovery)cancelMicRecovery();
 const epoch=++micEpoch;
 openingMic=true;showMic(false,true);
 if(!pausedTeacher()&&profile?.speechProvider==='soniox'&&state.lesson?.captionsEnabled!==false){
  try{window.sonioxASR?.prepareCapture?.();}catch{window.classDiagnostics?.fault('asr_error');}
 }
 let requested;
 try{
  requested=await navigator.mediaDevices.getUserMedia({audio:window.meetingDevices?.audioConstraints()||{echoCancellation:true,noiseSuppression:true},video:false});
  if(epoch!==micEpoch||!micActive()){requested.getTracks().forEach(t=>t.stop());return;}
  const track=requested.getAudioTracks()[0];
  if(!track||track.readyState==='ended'){
   requested.getTracks().forEach(t=>t.stop());
   throw Object.assign(Error('Microfone indisponível.'),{name:'NotReadableError'});
  }
 }catch(error){
  if(epoch!==micEpoch||!micActive())return;
  window.classDiagnostics?.identify?.(null,$('microphoneDevice'));
  const reason={NotAllowedError:'mic_permission',SecurityError:'mic_permission',NotReadableError:'mic_busy',NotFoundError:'mic_missing',OverconstrainedError:'mic_missing'};
  window.classDiagnostics?.fault(reason[error.name]||'mic_error');
  if(profile?.speechProvider==='soniox')window.sonioxASR?.abort({keepPrepared:true});
  if(!recovery){
   showMic(false);
   $('mediaStatus').textContent='Não foi possível ligar o microfone. '+mediaError(error);
  }
  throw Object.assign(Error(mediaError(error)),{name:error.name});
 }finally{if(epoch===micEpoch)openingMic=false;}
 cancelMicRecovery();
 audioStream=requested;
 const track=requested.getAudioTracks()[0];
 track.addEventListener?.('ended',()=>lostMic(requested),{once:true});
 showMic(true);showMyPause();
 if(!$('reconnectRoom').disabled)$('reconnectStatus').textContent='';
 window.classDiagnostics?.identify?.(track,$('microphoneDevice'));
 window.classDiagnostics?.microphone(true);
 if(recovery)window.classDiagnostics?.note('mic_resumed');
 publishMic(epoch);
 window.meetingDevices?.refresh();
 // Do not hold the microphone control while a recognition session negotiates.
 void startRecognition(requested).catch(()=>{
  if(epoch!==micEpoch||audioStream!==requested)return;
  window.classDiagnostics?.fault('asr_error');
  $('retryCaptions').hidden=false;
  $('mediaStatus').textContent='Microfone ligado, sem transcrição. Reconecte as legendas.';
 });
}
async function stopMic(){
 const stream=audioStream,epoch=++micEpoch;
 openingMic=false;cancelMicRecovery();cancelRecognitionStart();
 const closingRoom=closing||state?.ending;
 if(stream){
  stream.getAudioTracks().forEach(t=>t.enabled=false);
  audioStream=null;
  window.classDiagnostics?.microphone(false);
  drainCaptions();
  stream.getTracks().forEach(t=>t.stop());
  publishMic(epoch);
 }
 $('retryCaptions').hidden=true;
 showMyPause();showMic(false);
 window.localASR?.setActive(false);
 $('mediaStatus').textContent='Microfone desligado. Ligue para transcrever e traduzir.';
 if(closingRoom){
  const heartbeat=state?.incremental&&state.ending?setInterval(()=>api('state').catch(()=>{}),10000):null;
  try{await Promise.allSettled([...micDrains,startRecognition.stopping].filter(Boolean));}
  finally{if(heartbeat)clearInterval(heartbeat);}
 }
}
let micOperation;
const reconnectRoom=$('reconnectRoom');
function canReconnect(){
 return !finished&&!closing&&state?.you.status==='accepted'&&!state.ended&&!state.ending;
}
async function renewMicrophone(){
 // Only renew the local microphone the participant already had on.
 // Use the same capture, caption privacy and pending-transcript path as the mic button.
 try{await stopMic()}catch{window.speechEngine?.abort()}
 if(canReconnect())await startMic();
}
reconnectRoom.onclick=async()=>{
 if(!canReconnect()||reconnectRoom.disabled)return;
 const status=$('reconnectStatus');
 if(micOperation){status.textContent='Aguarde o ajuste do microfone e tente novamente.';return;}
 reconnectRoom.disabled=true;
 reconnectRoom.setAttribute('aria-busy','true');
 status.textContent='Reconectando…';
 window.classDiagnostics?.fault('audio_retry');
 try{
  wakeRoom();
  const participants=[...peers.values()];
  // Retry playback in the click gesture, before awaiting permissions or signaling.
  for(const p of participants){p.recovery.play();p.playScreenAudio();}
  const attempts=participants.map(p=>p.recovery.request());
  let micReady=true;
  if(audioStream){
   $('mic').disabled=true;
   micOperation=renewMicrophone().catch(()=>{micReady=false}).finally(()=>{
    micOperation=null;
    $('mic').disabled=!canReconnect();
   });
  }
  const [results]=await Promise.all([Promise.allSettled(attempts),micOperation]);
  if(!canReconnect())return;
  if(!micReady||audioStream?.getAudioTracks()[0]?.readyState==='ended'){
   status.textContent='Microfone indisponível. Confira a permissão e selecione o microfone em Áudio e vídeo.';
  }else if(!participants.length){
   status.textContent='Aguardando outro participante para conectar a chamada.';
  }else if(results.some(r=>r.status==='rejected'||!r.value)){
   status.textContent='Não foi possível iniciar outra tentativa agora. Aguarde alguns segundos e tente novamente.';
  }else{
   status.textContent='Reconexão solicitada. Teste o som com a outra pessoa.';
  }
 }finally{
  reconnectRoom.disabled=false;
  reconnectRoom.setAttribute('aria-busy','false');
 }
};
$('mic').onclick=()=>{
 if(micOperation)return micOperation;
 if(!canReconnect())return;
 if(audioStream||openingMic||micRecovery)return stopMic();
 if(state.lesson?.captionsEnabled!==false&&!profile?.remoteTranslation&&!$('prepareTranslate').disabled){
  try{$('prepareTranslate').click();}catch{window.classDiagnostics?.fault('asr_error');}
 }
 return startMic().catch(error=>toast(error.message));
};
const activeMic=()=>audioStream?.getAudioTracks()[0];
const audioMonitor=window.audioHealth.monitor({
 peers,microphone:activeMic,active:canReconnect,
 usingSfu:id=>!!sfuBridge?.usingRelay(id),receivingSfu:id=>!!sfuBridge?.receiving(id),
 alert(code){
  const warning={
   mic_muted:'O dispositivo suspendeu o microfone. Confira Áudio e vídeo.',
   send_stall:'O microfone captou som, mas o envio parou. Tente Reconectar chamada.',
   receive_stall:'Não chegam pacotes de áudio. Tente Reconectar chamada.',
   playback_stall:'O áudio chega, mas a reprodução está parada. Tente Reconectar chamada.',
   audio_loss:'A rede está perdendo pacotes de áudio.'
  }[code];
  if(warning){$('reconnectStatus').textContent=warning;toast(warning);}
 }
});
window.addEventListener('pagehide',()=>audioMonitor.stop());
$('testMic').onclick=()=>busy($('testMic'),async()=>{
 if(!canReconnect())return;
 const status=$('reconnectStatus');
 status.textContent='Fale por 5 segundos. O microfone continua aberto na chamada.';
 const result=await window.audioHealth.test(activeMic(),activeMic);
 if(!canReconnect()||result==='cancel')return;
 if(result!=='off')window.classDiagnostics?.fault(result);
 status.textContent={
  off:'Ligue o microfone para testar.',
  mic_test_ok:'Som detectado neste microfone. Confirme com a outra pessoa se ela ouviu.',
  mic_test_quiet:'Nenhum som claro no teste. Se você falou, confira o microfone em Áudio e vídeo.',
  mic_test_error:'Não foi possível medir o som neste navegador.'
 }[result];
});
$('reportAudio').onclick=()=>{
 if(!canReconnect()||!state.incremental)return;
 window.classDiagnostics.fault('audio_report');
 $('reconnectStatus').textContent='Horário marcado para diagnóstico. O envio depende da conexão.';
 $('reportAudio').disabled=true;setTimeout(()=>{$('reportAudio').disabled=false},10000);
};
$('sendMessage').onclick=()=>busy($('sendMessage'),async()=>{const draft=$('message').value,text=draft.trim();if(!text)return;await postText(text,'typed');if($('message').value===draft)$('message').value=''});
function configureTranslationUI(){
 if(!profile?.remoteTranslation)return;
 $('prepareTranslate').hidden=true;$('quickTranslate').hidden=true;
 $('translationStatus').textContent='Tradução automática';
 $('translationPrivacy').textContent=profile?.speechProvider==='soniox'?'Sua aula usa um serviço de voz para criar legendas. O Aula Global não grava o áudio.':'O texto é enviado por conexão protegida ao servidor de tradução e processado temporariamente. A transcrição continua criptografada ao ser salva. Tela e áudio não são gravados.';
}
function translationTarget(source){return source===viewLang?([state.teacherLanguage,state.studentLanguage].find(language=>language&&language!==source)||viewLang):viewLang;}
function updateRemoteTranslationStatus(){
 if(!profile?.remoteTranslation)return;if(state.lesson?.captionsEnabled===false){$('quickTranslate').hidden=true;$('translationStatus').textContent='Tradução desligada pela professora.';return;}
 const failed=[...records.values()].some(record=>record.translationErrors?.[translationTarget(record.data.language)]);
 $('quickTranslate').hidden=profile?.speechProvider==='soniox'||!failed;
 if(!failed)$('translationStatus').textContent='Tradução automática';
}
async function getTranslator(source,target,allowCreate=false){
 if(window.languageRouting.providerLanguage(source)===window.languageRouting.providerLanguage(target))return {translate:async text=>text};if(state.lesson?.captionsEnabled===false)throw Error('Transcrição e tradução desligadas pela professora.');
 const key=(profile?.remoteTranslation?'server:':'browser:')+source+':'+target;if(translators.has(key))return translators.get(key);
 if(profile?.speechProvider==='soniox'){
  // Only reuse a model already installed on this device. No audio or text upload.
  if(window.Translator?.availability){
   return {async translate(text){
    const options={sourceLanguage:source,targetLanguage:target};
    const signal=AbortSignal.timeout(3500);
    if(await Translator.availability(options)!=='available')throw Error('Tradução indisponível · original preservado');
    const local=await Translator.create({...options,signal});
    try{
     const result=(await local.translate(text,{signal})).trim();
     if(!result||result===text)throw Error('Tradução indisponível · original preservado');
     return result;
    }finally{local.destroy?.()}
   }};
  }
  throw Error('Tradução indisponível · original preservado');
 }
 if(profile?.remoteTranslation){
  const tr={async translate(text,participant){return liveCaptions.cachedTranslate(source,target,text,async()=>{const parts=[];let rest=text;const limit=(source==='zh'||target==='zh')?160:2000;while(rest.length>limit){const head=rest.slice(0,limit);let cut=Math.max(head.lastIndexOf('。')+1,head.lastIndexOf('!')+1,head.lastIndexOf('?')+1,head.lastIndexOf('. ')+1,head.lastIndexOf(' '));if(cut<limit/2)cut=limit;parts.push(rest.slice(0,cut));rest=rest.slice(cut);}if(rest)parts.push(rest);const outputs=[];for(const part of parts){const result=await api('translate',{text:part,source,target});if(typeof result.text!=='string'||!result.text.trim())throw new Error('O servidor não retornou a tradução. O original continua salvo.');outputs.push(result.text);}return outputs.join(target==='zh'?'':' ');},participant);}};
  translators.set(key,tr);return tr;
 }
 const route=window.languageRouting.translation(source,target);if(route.provider==='identity')return {translate:async text=>text};
 if(!allowCreate||!window.Translator)throw new Error('Clique em Preparar tradução no Chrome para carregar '+names[source]+' → '+names[target]+'.');
 const create=async(a,b)=>{if(Translator.availability&&await Translator.availability({sourceLanguage:a,targetLanguage:b})==='unavailable')throw new Error('Idioma indisponível.');return Translator.create({sourceLanguage:a,targetLanguage:b,monitor(m){m.addEventListener('downloadprogress',e=>$('translationStatus').textContent='Baixando idioma: '+Math.round(e.loaded*100)+'%')}})};
 let tr;try{tr=await create(source,target)}catch{if(source!==route.pivot&&target!==route.pivot){let first;try{first=await create(source,route.pivot);const second=await create(route.pivot,target);tr={async translate(t){return second.translate(await first.translate(t))},destroy(){first.destroy();second.destroy()}}}catch{first?.destroy()}}if(!tr)throw new Error('O navegador não conseguiu carregar '+names[source]+' → '+names[target]+'. O original continua salvo.');}
 translators.set(key,tr);return tr;
}
$('prepareTranslate').onclick=()=>busy($('prepareTranslate'),async()=>{if(profile?.remoteTranslation){$('translationStatus').textContent='Retomando traduções…';for(const r of records.values())queueTranslation(r);await translationQueue;updateRemoteTranslationStatus();return;}const sources=new Set([state.you.language,state.teacherLanguage||'pt',state.studentLanguage||'en',...state.members.filter(m=>m.status==='accepted').map(m=>m.language),...[...records.values()].map(r=>r.data.language)]);$('translationStatus').textContent='Preparando idiomas…';let failures=[];for(const source of sources){try{await getTranslator(source,translationTarget(source),true)}catch(e){failures.push(e.message)}}$('quickTranslate').hidden=!failures.length;$('translationStatus').textContent=failures.join(' ')||'Tradução pronta. As falas serão traduzidas para '+names[viewLang]+'.';for(const r of records.values())queueTranslation(r);await translationQueue;});
function addRecord(data){
 if(data?.kind==='gap')data={...data,text:shareText('Trecho sem transcrição.','此段没有文字记录。'),rawText:'',translations:{}};
 let previousPreview;if(!studentCanRead(data)||records.has(data.id))return;if(!data.pending&&data.clientId){const pendingId=data.memberId===state.you.id?'pending:'+data.clientId:'live:'+data.memberId+':'+data.clientId;
 const pending=records.get(pendingId);if(pending){if(pending.data.memberId===data.memberId&&pending.data.text===data.text&&pending.data.liveTurnId===data.liveTurnId)previousPreview=pending.previewPair;pending.replaced=true;pending.node.parentElement.remove();records.delete(pendingId)}}if(data.pending&&[...records.values()].some(r=>r.data.clientId===data.clientId&&r.data.memberId===data.memberId))return;const row=document.createElement('div');row.className='entry'+(data.kind==='gap'?' gap':'');const meta=document.createElement('div');meta.className='meta';meta.textContent=data.name+' · '+new Date(data.at).toLocaleTimeString('pt-BR')+' · '+names[data.language]+(data.kind==='typed'?' · texto digitado':data.kind==='gap'?' · interrupção':'');if(data.pending)meta.textContent+=' · salvamento pendente';const original=document.createElement('p');original.textContent=data.text;window.chineseScript?.bind(original,data.text,data.language);const translated=document.createElement('small');translated.className='translated';row.append(meta,original,translated);if(data.rawText&&data.rawText!==data.text){const raw=document.createElement('details');const summary=document.createElement('summary');summary.textContent='Ver texto reconhecido sem ajuste';const rawText=document.createElement('small');rawText.textContent=data.rawText;raw.append(summary,rawText);row.append(raw);}const next=[...records.values()].sort((a,b)=>compareRecords(a.data,b.data)).find(r=>compareRecords(r.data,data)>0);if(next)$('transcript').insertBefore(row,next.node.parentElement);else $('transcript').append(row);const record={data,node:translated,translations:Object.fromEntries(Object.entries(data.translations||{}).filter(([lang,text])=>names[lang]&&typeof text==='string'&&text.length<=8000))};if(data.kind==='speech'&&!record.translations[translationTarget(data.language)]){
  record.previewPair=liveCaptions.exactPreview(data.memberId,data.liveTurnId,data.language,data.text)||data.clientId&&previousPreview;
 }records.set(data.id,record);if(data.liveTurnId||latestRecord(recordRole(record))===record)liveCaptions.confirmed(data.memberId,data.liveTurnId);queueTranslation(record);$('transcript').scrollTop=$('transcript').scrollHeight;}
function captionLines(source,text,translated,matchedText){
 const target=translationTarget(source);
 const reverse=source!==viewLang&&!!translated;
 return {
  text:reverse?translated:text,
  original:reverse?(matchedText||text):(translated||''),
  primaryLanguage:reverse?target:source,
  secondaryLanguage:reverse?source:target
 };
}
function queueTranslation(record){
 if(chatOnly()){
  if(record.data.kind==='typed')window.conversationUI?.record(record.data,recordRole(record),{text:record.data.text});
  return;
 }
 if(record.data.kind==='gap'){const zh=window.interfaceLanguage?.get()==='zh',gap=zh?'转写中断':'Interrupção na transcrição';window.conversationUI?.record(record.data,recordRole(record),{text:zh?'部分对话未能生成字幕。':'Parte da conversa ficou sem legendas.',status:gap});record.node.textContent=gap;window.captionUI?.phase?.(gap,recordRole(record));return;}
 const viewer=viewLang,source=record.data.language,target=translationTarget(source),role=recordRole(record),isLatest=()=>latestRecord(role)===record;
 const show=(translated,status)=>{
  if(chatOnly()||record.replaced)return;
  const lines=captionLines(source,record.data.text,translated);
  window.conversationUI?.record(record.data,role,{...lines,status});
  if(!record.reported&&record.data.kind==='speech'&&record.data.seq&&record.data.memberId!==state.you.id&&Date.now()-Date.parse(record.data.at)<120000){
   record.reported=true;
   window.classDiagnostics?.note(lines.original&&lines.original!==lines.text?'displayed':'displayed_single',{seq:Number(record.data.seq),source,target,delayMs:Math.max(0,Date.now()-Date.parse(record.data.at))});
  }
  if(isLatest()&&viewer===viewLang&&!liveCaptions.has(role)){
   window.captionUI?.set(record.data.name,lines.text,lines.original,names[lines.secondaryLanguage],status,role,{primary:lines.primaryLanguage,secondary:lines.secondaryLanguage});
  }
 };
 if(record.data.kind==='typed'&&profile?.speechProvider==='soniox'&&!record.translations[target]){record.node.textContent='Mensagem digitada · original preservado';show(null,'Mensagem digitada · original preservado');return Promise.resolve();}
 if((record.previewPair||record.data.provisional&&record.translations[target])&&target!==source){
  record.node.textContent='Prévia simultânea · pode mudar';
  show(record.translations[target]||record.previewPair,'Prévia simultânea · pode mudar');
  return Promise.resolve();
 }
 show(record.translations[target]||null,record.data.kind==='gap'?'Interrupção na transcrição':source===target?'Fala original':'Traduzindo…');
 const lane=record.data.memberId||role,ready=record.translations[target]||source===target;
 if(record.repairing?.target===target)return record.repairing.task;
 const task=(ready?Promise.resolve():translationLanes.get(lane)||Promise.resolve()).then(async()=>{
  const started=Date.now(),metrics=()=>({source,target,elapsedMs:Date.now()-started,peer:record.data.memberId?.slice(0,6)});
  try{let result=record.translations[target];
   if(!result){
    for(let attempt=0;attempt<2;attempt++){
     try{
      if(chatOnly())return;
      const tr=await getTranslator(source,target);
      result=await tr.translate(record.data.text,profile?.remoteTranslation?record.data.memberId:undefined);
      if(!result?.trim())throw Error('Sem tradução');
      break;
     }catch(error){
      if(attempt||!record.data.memberId||state.lesson?.captionsEnabled===false)throw error;
      window.classDiagnostics?.note('stage_retry',metrics());
      await new Promise(resolve=>setTimeout(resolve,300));
      result=liveCaptions.exactPreview?.(record.data.memberId,record.data.liveTurnId,source,record.data.text);
      if(result)break;
     }
    }
    if(chatOnly())return;
    record.translations[target]=result;
    if(target!==source)window.classDiagnostics?.note('stage_repaired',metrics());
   }
   if(record.translationErrors)delete record.translationErrors[target];updateRemoteTranslationStatus();
   if(viewer===viewLang){record.node.textContent=source===target?'Original':result;if(source!==target)window.chineseScript?.bind(record.node,result,target);show(result,record.data.kind==='gap'?'Interrupção na transcrição':source===target?'Fala original':'Original e tradução')}
  }catch(e){window.classDiagnostics?.note('stage_failed',metrics());record.translationErrors||={};record.translationErrors[target]=true;if(viewer===viewLang){record.node.textContent='Tradução pendente — original preservado.';$('translationStatus').textContent='Tradução indisponível · original preservado';show(null,profile?.remoteTranslation?'Tradução indisponível · original preservado':'Tradução pendente · ative a tradução');if(profile?.remoteTranslation)updateRemoteTranslationStatus();}}
 });
 if(!ready){
  record.repairing={target,task};
  translationLanes.set(lane,task);
  task.finally(()=>{if(record.repairing?.task===task)delete record.repairing;if(translationLanes.get(lane)===task)translationLanes.delete(lane);}).catch(()=>{});
 }
 translationQueue=Promise.allSettled([...translationLanes.values()]);return task;
}
async function exportTranscript(){
 if(chatOnly())return;
 const tr=shareText,status=$('exportStatus');
 const locale=document.documentElement.lang.startsWith('zh')?'zh-CN':'pt-BR';
 const languages=new Intl.DisplayNames([locale],{type:'language'});
 const language=code=>{try{return languages.of(code)||names[code];}catch{return names[code]||'';}};
 const display=(value,code)=>window.chineseScript?.format(value,code)||value;
 const gap=tr('Trecho sem transcrição.','此段没有文字记录。');
 status.textContent=tr('Organizando a transcrição…','正在整理课堂记录…');
 let missing=0;
 const render=t=>{
  const time=new Date(t.at||Date.now()).toLocaleTimeString(locale);
  if(t.kind==='gap')return '['+time+'] '+gap+'\n';
  const target=translationTarget(t.language);
  const translated=records.get(t.id)?.translations[target]||t.translations?.[target];
  const lines=['['+time+'] '+t.name+' · '+language(t.language),display(t.text,t.language)];
  if(t.language!==target&&t.kind!=='typed'){
   if(translated)lines.push(language(target)+' · '+display(translated,target));
   else{missing++;lines.push(tr('[Tradução indisponível]','[暂无翻译]'));}
  }
  return lines.join('\n')+'\n';
 };
 try{
  await window.chineseScript?.ready();
  const fresh=await api('state');
  if(fresh.you.role==='student'&&fresh.lesson?.captionsAudience==='teacher')return;
  if(fresh.incremental){
   fresh.transcripts=[];let after='0',more=true;
   while(more){
    const page=await api('transcripts?after='+after);
    fresh.transcripts.push(...page.records);
    for(const t of page.records)addRecord(t);
    after=page.cursor;more=page.more;
   }
  }else for(const t of fresh.transcripts)addRecord(t);
  await translationQueue;
  const lines=[fresh.title,new Date(fresh.startedAt).toLocaleString(locale),
   language(state.teacherLanguage)+' ⇄ '+language(state.studentLanguage),
   tr('Transcrição automática. Pode conter erros ou omissões.','自动生成的课堂记录可能存在错误或遗漏。'),''];
  for(const t of fresh.transcripts)if(studentCanRead(t))lines.push(render(t));
  if(pendingWrites.size){
   lines.push(tr('Trechos ainda não salvos','尚未保存的片段'));
   for(const b of pendingWrites.values()){
    if(!studentCanRead(b))continue;
    const local=b.payload?await window.roomSecurity.response({payload:b.payload,memberId:state.you.id,clientId:b.clientId}):b;
    lines.push(local.kind==='gap'?gap:local.text);
   }
  }
  if(chatOnly())return;
  downloadText(lines.join('\n'),'aula-global-transcricao.txt');
  status.textContent=missing?tr('Arquivo baixado. Algumas falas estão apenas no idioma original.','记录已下载。部分发言仅有原文。'):tr('Transcrição baixada com sucesso.','课堂记录已下载。');
 }catch{
  const items=[...records.values()].map(r=>r.data).filter(studentCanRead);
  if(chatOnly()||!items.length){status.textContent=tr('Não foi possível baixar a transcrição. Tente novamente.','无法下载课堂记录，请重试。');return;}
  const title=tr('Transcrição parcial. Inclui apenas os trechos disponíveis neste dispositivo.','此记录仅包含当前设备上可用的片段。');
  status.textContent=title;
  downloadText([title,'',...items.map(render)].join('\n'),'aula-global-transcricao-local.txt');
 }
}
$('download').onclick=()=>{$('endTitle').textContent=finished?'Reunião encerrada':'Transcrição até agora';$('endDialog').showModal()};$('finalDownload').onclick=()=>busy($('finalDownload'),exportTranscript);$('closeEnd').onclick=()=>$('endDialog').close();$('returnHome').onclick=()=>location.assign('/');
function cleanup(){audioMonitor.stop();stopDistribution();outbox.close();closeNotices();pauseHint.hidden=pauseButton.hidden=true;clearTimeout(screenTimer);askScreen.close();shareNotice.hidden=true;window.classDiagnostics?.stop();window.essentialRoom?.close();cameraHealthStop?.();cameraHealthStop=null;cancelRecognitionStart();clearInterval(deckFrameTimer);clearTimeout(lessonResyncTimer);window.videoCaptions?.destroy();window.slideVideo?.destroy();window.classActivities?.destroy();window.lessonPresenter?.destroy();cameraGeneration++;liveCaptions.close();$('retryCaptions').hidden=true;speechGrouper.abort();window.deviceASR?.abort();window.paraformerASR?.abort();window.speechEngine?.abort();window.captionUI?.closeFloating();window.lessonCompanion?.close();window.lessonVoice?.close();window.lessonClock?.destroy();window.meetingDevices?.close();window.backgroundBlur?.detach();window.beautyCamera?.close();for(const s of [cameraStream,rawCameraStream,audioStream,screenStream])s?.getTracks().forEach(t=>t.stop());cameraStream=rawCameraStream=audioStream=screenStream=null;for(const p of peers.values()){p.recovery?.close();p.pc.close();p.soundRetry.remove();}$('selfVideo').srcObject=null;$('selfVideo').hidden=true;$('selfPlaceholder').hidden=false;$('screenStage').hidden=true;}
function finish(){finished=true;$('returnHome').hidden=false;clearTimeout(pollTimer);cleanup();$('roomStatus').textContent=state.ended?'Reunião encerrada':'Você saiu da reunião';$('transcriptStatus').textContent='FINALIZADA';for(const id of ['camera','mic','share','leave','sendMessage'])$(id).disabled=true;$('endTitle').textContent=state.ended?'Reunião encerrada':'Você saiu da reunião';if(state.you.role==='teacher'&&state.ended&&new URLSearchParams(location.search).get('review')!=='1'){location.replace('/');return;}$('endDialog').showModal();$('prepareTranslate').disabled=false;}
function confirmEnd(){return new Promise(resolve=>{const dialog=$('confirmEnd');dialog.showModal();const answer=value=>{dialog.close();resolve(value)};$('confirmEndYes').onclick=()=>answer(true);$('confirmEndNo').onclick=()=>answer(false);dialog.oncancel=()=>resolve(false)})}
$('leave').onclick=()=>busy($('leave'),async()=>{if(state.you.role==='teacher'&&!await confirmEnd())return;closing=true;await stopMic();await outbox.drain();if(pendingWrites.size){closing=false;throw new Error('Há falas que ainda não foram salvas. Aguarde a conexão ou baixe a transcrição antes de encerrar.')}try{if(state.you.role==='teacher')state=await api('end',{});else await api('leave',{});if(!state.incremental&&!finished)finish();else if(state.incremental&&state.ended&&!finished)finish();else if(state.incremental&&state.you.role!=='teacher'&&!finished)finish();}catch(e){closing=false;throw e}});

document.addEventListener('click',()=>{for(const p of peers.values()){p.recovery?.play();p.playScreenAudio();}});
window.addEventListener('pagehide',()=>{cleanup();if(token&&!finished)fetch(`/api/rooms/${roomId}/leave`,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:'{}',keepalive:true}).catch(()=>{})});
init();






