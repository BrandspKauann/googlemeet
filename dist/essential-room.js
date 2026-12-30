// The room owns the streams and controls. This layer only arranges them.
(() => {
  const get = id => document.getElementById(id);
  const meeting = get('meeting');
  const room = meeting.querySelector('.room');
  const header = room.querySelector('.roomhead');
  const controls = room.querySelector('.controls');
  const panel = get('lessonPanel');
  const invite = room.querySelector('.invite-details');
  const clock = get('lessonClockSettings');
  const narrow = matchMedia('(max-width:800px)');
  const short = matchMedia('(max-height:500px)');
  const paths = {
    present:'<rect x="2" y="4" width="20" height="14" rx="3"/><path d="M9 21h6M12 16V8m-3 3 3-3 3 3"/>',
    help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3 2.45l-.5 2M12 16h.01"/>',
    testMic:'<path d="M3 10v4m4-8v12m5-15v18m5-15v12m4-8v4"/>',
    report:'<path d="M5 21V4q3-2 7 0t7 0v10q-3 2-7 0t-7 0"/>',
    reconnect:'<path d="M3 11a9 9 0 0 1 15.4-5L21 9m0-6v6h-6m6 4a9 9 0 0 1-15.4 5L3 15m0 6v-6h6"/>',
    chat:'<path d="M20 16a4 4 0 0 1-4 3H9l-6 3 1.5-6C.5 7 5 3 12 3c6 0 10 5 8 13zM8 9h8m-8 4h5"/>',
    cc:'<rect x="2" y="4" width="20" height="16" rx="4"/><path d="M10 10.2a2.5 2.5 0 1 0 0 3.6m8-3.6a2.5 2.5 0 1 0 0 3.6"/>',
    fx:'<path d="M10 3c1 7 2 8 9 9-7 1-8 2-9 9-1-7-2-8-9-9 7-1 8-2 9-9zM19 2v5m-2.5-2.5h5"/>',
    gear:'<path d="M3 7h4m4 0h10M3 17h10m4 0h4"/><circle cx="9" cy="7" r="2.4"/><circle cx="15" cy="17" r="2.4"/>',
    bell:'<path d="M18 9a6 6 0 0 0-12 0c0 4-1 6-3 8h18c-2-2-3-4-3-8M10 21a3 3 0 0 0 4 0"/>',
    user:'<circle cx="9" cy="8" r="4"/><path d="M2 21v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2m3-14v6m-3-3h6"/>',
    draw:'<path d="M3 21l5-1L21 7l-4-4L4 16l-1 5zm11-15 4 4"/>',
    full:'<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
    shrink:'<path d="M9 3v6H3m18 0h-6V3m0 18v-6h6M3 15h6v6"/>',
    close:'<path d="M6 6l12 12M18 6 6 18"/>',
    time:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M5 16H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v1"/>'
  };
  const icon = key => '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">'+paths[key]+'</svg>';
  function decorate(node,key,text,visible=false) {
    node.innerHTML = icon(key);
    if(visible) {
      const label = document.createElement('span');
      label.textContent = text;
      node.append(label);
    }
    node.title = text;
    node.setAttribute('aria-label',text);
    return node;
  }
  function button(id,key,text,visible=false) {
    const node=document.createElement('button');
    node.id=id;
    node.type='button';
    return decorate(node,key,text,visible);
  }

  // Retain the original controls and handlers, including permission checks.
  const mark=document.querySelector('.app-header .brand').cloneNode(true);
  mark.removeAttribute('href');
  mark.removeAttribute('aria-label');
  mark.className='essential-brand';
  header.prepend(mark);
  header.querySelector('.room-title').after(room.querySelector('.meeting-time'));
  const settings=decorate(get('panelToggle'),'gear','Configurações');
  const actions=settings.parentElement;
  actions.insertBefore(invite,settings);
  decorate(invite.querySelector('summary'),'user','Convidar',true);
  decorate(get('copyLink'),'copy','Copiar convite',true);
  // Keep the same buttons and decision for each member between room updates.
  const requests=get('waitingRequests'), requestList=get('requestList');
  const review=button('reviewRequests','bell','Pedidos de entrada');
  const badge=document.createElement('span');
  badge.id='pendingCount';
  review.append(badge);
  review.setAttribute('aria-describedby',badge.id);
  review.setAttribute('aria-haspopup','dialog');
  review.setAttribute('aria-controls',requests.id);
  review.hidden=true;
  actions.insertBefore(review,invite);
  const defer=decorate(get('deferRequests'),'close','Ver depois');
  const waiting=new Map(), resolved=new Set();
  let promptPending=false, requestSequence=0;
  function updateRequests(){
    const count=waiting.size;
    if(!count){
      promptPending=false;
      if(requests.open)requests.close();
    }else{
      if(badge.textContent!==String(count)){
        badge.textContent=String(count);
        get('requestTitle').textContent=count===1?'Pedido de entrada':'Pedidos de entrada';
      }
      // Don't interrupt a confirmation or device dialog. The next poll retries.
      if(promptPending&&!requests.open&&!document.querySelector('dialog[open]')){
        invite.open=false;
        requests.showModal();
        promptPending=false;
      }
    }
    review.hidden=!count||requests.open;
    window.roomSupport?.waiting(count);
  }
  defer.onclick=()=>requests.close();
  requests.addEventListener('close',updateRequests);
  review.onclick=()=>{promptPending=true;updateRequests()};
  function removeRequest(id){
    waiting.get(id)?.remove();
    waiting.delete(id);
  }
  function addRequest(member,admit){
    const {id,name}=member;
    const row=get('requestTemplate').content.firstElementChild.cloneNode(true);
    const label=row.querySelector('strong'),error=row.querySelector('.request-error');
    const accept=row.querySelector('.primary'),decline=row.querySelector('.decline');
    label.textContent=name;
    label.id='applicant-'+(++requestSequence);
    row.setAttribute('aria-labelledby',label.id);
    row.querySelector('.request-avatar').textContent=Array.from(name.trim())[0]?.toUpperCase()||'?';
    async function decide(allow){
      if(waiting.get(id)!==row||accept.disabled)return;
      accept.disabled=decline.disabled=true;
      row.setAttribute('aria-busy','true');
      error.hidden=true;
      try{
        await admit(id,allow);
      }catch(e){
        // A second teacher tab may already have handled this request.
        if(e.status!==404){
          accept.disabled=decline.disabled=false;
          row.removeAttribute('aria-busy');
          error.hidden=false;
          return;
        }
      }
      resolved.add(id);
      removeRequest(id);
      updateRequests();
    }
    accept.onclick=()=>decide(true);
    decline.onclick=()=>decide(false);
    waiting.set(id,row);
    requestList.append(row);
    if(!requests.open)promptPending=true;
  }
  function syncRequests(members,admit){
    const pending=new Map();
    for(const m of members){
      if(m.role==='student'&&m.status==='pending'&&m.online&&!resolved.has(m.id))pending.set(m.id,m);
    }
    for(const id of waiting.keys())if(!pending.has(id))removeRequest(id);
    for(const [id,m] of pending)if(!waiting.has(id))addRequest(m,admit);
    updateRequests();
  }
  const closePanel=decorate(panel.querySelector('.panel-close'),'close','Fechar configurações');
  function settingsGroup(id,title,...controls){
    const section=document.createElement('section'),heading=document.createElement('h3');
    section.className='essential-options';
    heading.id=id;heading.textContent=title;
    section.setAttribute('aria-labelledby',id);
    section.append(heading,...controls);
    return section;
  }
  const fx=decorate(get('beautyButton'),'fx','Filtros',true);
  const cameraFilters=button('settingsFilters','fx','Filtros da câmera',true);
  const reconnect=button('reconnectRoom','reconnect','Reconectar chamada',true);
  reconnect.hidden=true;
  const testMic=button('testMic','testMic','Testar microfone',true);
  const reportAudio=button('reportAudio','report','Marcar falha de áudio',true);
  testMic.hidden=reportAudio.hidden=true;
  const reconnectStatus=document.createElement('p');
  reconnectStatus.id='reconnectStatus';
  reconnectStatus.setAttribute('role','status');
  reconnect.setAttribute('aria-describedby',reconnectStatus.id);
  const materials=button('settingsMaterials','present','Materiais',true);
  const present=button('settingsPresent','present','Compartilhar tela',true);
  const guides=button('settingsHelp','help','Central de suporte',true);
  const goTo=control=>{if(control&&!control.disabled&&!control.hidden){closePanel.click();control.click();}};
  materials.onclick=()=>goTo(get('activitiesButton'));
  present.onclick=()=>goTo(get('share'));
  guides.onclick=()=>goTo(get('supportButton'));
  const top=panel.querySelector('.asidehead');
  top.querySelector('h2').textContent='Configurações';
  top.querySelector('.icon').innerHTML=icon('gear');
  const devices=settingsGroup('settingsDevicesTitle','Áudio e câmera',get('meetingDevices'),testMic,get('cameraPicker'));
  const appearance=settingsGroup('settingsAppearanceTitle','Aparência e filtros',cameraFilters);
  const captions=settingsGroup('settingsCaptionsTitle','Idiomas e tradução',get('lessonVoiceToggle'),get('download'));
  const presentation=settingsGroup('settingsPresentTitle','Apresentação',materials,present);
  const privacy=settingsGroup('settingsPrivacyTitle','Privacidade',panel.querySelector('.translation-privacy'));
  const connection=settingsGroup('settingsConnectionTitle','Suporte',guides,reconnect,reportAudio,reconnectStatus);
  top.after(devices,appearance,captions,presentation,privacy,connection);
  const live=panel.querySelector('.livebox');
  live.classList.add('room-diagnostics');
  captions.append(live);
  connection.append(get('mediaStatus'));
  const oldLabel=panel.querySelector('label[for=message]');
  if(oldLabel)oldLabel.hidden=true;
  cameraFilters.onclick=()=>{
    closePanel.click();
    if(!meeting.classList.contains('filters-open'))fx.click();
  };
  const shade=document.createElement('div');
  shade.className='essential-backdrop';
  meeting.insertBefore(shade,panel);
  shade.onclick=()=>closePanel.click();
  settings.addEventListener('click',()=>{
    if(!panel.hidden)closePanel.focus();
  });
  closePanel.addEventListener('click',()=>settings.focus());
  const cc=button('essentialCC','cc','Legendas');
  const chat=button('essentialChat','chat','Conversa');
  const translation=button('studentTranslation','cc','Mostrar tradução',true);
  translation.hidden=true;
  translation.setAttribute('aria-controls','essentialConversation');
  actions.prepend(translation);
  const ccLabel=document.createElement('span');
  ccLabel.className='student-cc-label';cc.append(ccLabel);
  let lastTranslationState,restricted=false,priorLayout;
  function restrictCaptions(lock){
    if(lock===restricted)return;
    restricted=lock;
    meeting.classList.toggle('chat-only',lock);
    cc.hidden=lock;
    if(lock){
      priorLayout={chat:!meeting.classList.contains('chat-closed'),hidden:meeting.classList.contains('captions-hidden')};
      window.lessonCompanion?.close();
      meeting.classList.add('captions-hidden');
      setChat(false);
    }else{
      meeting.classList.toggle('captions-hidden',priorLayout.hidden);
      setChat(priorLayout.chat);
    }
    get('finalDownload').hidden=lock;
    get('endDialog').querySelector('p').hidden=lock;
    column.querySelector('.captions-paused').textContent=lock?'Escreva uma mensagem para começar.':'Legendas ocultas. Você ainda pode escrever.';
  }
  const column=room.querySelector('.caption');
  column.id='essentialConversation';
  chat.setAttribute('aria-controls',column.id);
  cc.setAttribute('aria-pressed','true');
  const draw=decorate(get('essentialDraw'),'draw','Desenhar',true);
  const rule=()=>{const line=document.createElement('i');line.className='control-divider';line.setAttribute('aria-hidden','true');return line;};
  controls.append(get('mic'),get('camera'),rule(),get('share'),draw,fx,rule(),cc,chat,rule(),get('leave'));
  const retry=room.querySelector('#retryCaptions');
  const retryBar=document.createElement('div');
  retryBar.className='essential-retry';
  retry.textContent='Tentar novamente';
  const retryLabel=document.createElement('span');
  retryLabel.setAttribute('role','status');
  retryLabel.textContent='Legendas interrompidas. O áudio da chamada continua.';
  const retryHelp=button('captionSupport','help','Suporte',true);
  retryHelp.hidden=true;retryHelp.onclick=()=>window.roomSupport?.translationHelp();
  retryBar.append(retryLabel,get('quickTranslate'),retry,retryHelp);
  room.append(retryBar);
  function isCompact(){return narrow.matches||short.matches}
  function setChat(open){
    meeting.classList.toggle('chat-closed',!open);
    updateChatState();
  }
  function updateChatState(){
    const open=!meeting.classList.contains('chat-closed')&&!meeting.classList.contains('filters-open');
    chat.setAttribute('aria-expanded',String(open));
    chat.setAttribute('aria-pressed',String(open));
    if(meeting.dataset.role!=='student')return;
    const visible=open&&!meeting.classList.contains('captions-hidden');
    if(lastTranslationState===visible)return;
    lastTranslationState=visible;
    const label=visible?'Ocultar tradução':'Mostrar tradução';
    translation.querySelector('span').textContent=label;
    ccLabel.textContent=label;
    translation.setAttribute('aria-expanded',String(visible));
    for(const target of [cc,translation]){
      target.title=label;target.setAttribute('aria-label',label);
    }
    cc.setAttribute('aria-pressed',String(visible));
  }
  function resizeLayout(){if(!meeting.classList.contains('material-full'))setChat(!isCompact()&&!meeting.classList.contains('captions-hidden'))}
  narrow.addEventListener('change',resizeLayout);
  short.addEventListener('change',resizeLayout);
  resizeLayout();
  new MutationObserver(updateChatState).observe(meeting,{attributes:true,attributeFilter:['class']});
  const closeChat=button('closeConversation','close','Fechar conversa');
  column.prepend(closeChat);
  closeChat.onclick=()=>{setChat(false);chat.focus()};
  chat.onclick=()=>{
    if(meeting.classList.contains('filters-open')){
      window.beautyCamera?.closePanel();
      setChat(true);
    }else setChat(meeting.classList.contains('chat-closed'));
  };
  // Both controls change only the student's layout. The microphone and shared captions stay live.
  translation.onclick=()=>cc.click();
  cc.onclick=()=>{
    if(restricted)return;
    if(meeting.dataset.role==='student'){
      const show=meeting.classList.contains('chat-closed')||meeting.classList.contains('captions-hidden')||meeting.classList.contains('filters-open');
      if(show)window.beautyCamera?.closePanel();
      meeting.classList.toggle('captions-hidden',!show);
      setChat(show);
      return;
    }
    if(meeting.classList.contains('material-full')&&meeting.classList.contains('chat-closed')&&!meeting.classList.contains('captions-hidden')){
      setChat(true);return;
    }
    const visible=!meeting.classList.toggle('captions-hidden');
    cc.setAttribute('aria-pressed',String(visible));
    if(!visible&&meeting.classList.contains('presenting'))setChat(false);
    if(visible){
      window.beautyCamera?.closePanel();
      setChat(true);
    }
  };

  const empty=get('emptyRoom');
  empty.innerHTML='<div class="invitation-card"><div class="invitation-symbol">'+icon('user')+'</div><h2>Convide seu aluno</h2><p>Ele pode entrar pelo link, sem criar uma conta.</p></div>';
  const copy=button('copyEmptyInvite','copy','Copiar convite',true);
  empty.firstElementChild.append(copy);
  copy.onclick=()=>get('copyLink').click();
  // If the clipboard is unavailable, keep the input accessible for manual copying.
  const link=get('inviteLink');
  link.addEventListener('select',()=>{invite.open=true});
  const emptyTitle=empty.querySelector('h2'),emptyHint=empty.querySelector('p');
  let initialState='',focusedTile=null;
  function focusTile(tile){
    const newTile=tile===focusedTile?null:tile;
    for(const item of [focusedTile,newTile]){
      if(!item)continue;
      const on=item===newTile;
      item.classList.toggle('video-focus',on);
      const b=item.querySelector('.video-zoom');
      if(b){
        decorate(b,on?'shrink':'full',on?'Restaurar vídeos':'Ampliar vídeo');
        b.setAttribute('aria-pressed',String(on));
      }
    }
    focusedTile=newTile;
    get('tiles').classList.toggle('focused-tile',!!newTile);
  }
  function addZoom(tile){
    if(!tile.matches('.tile:not(.empty)')||tile.querySelector('.video-zoom'))return;
    const zoom=button('','full','Ampliar vídeo');
    zoom.removeAttribute('id');
    zoom.className='video-zoom';
    zoom.setAttribute('aria-pressed','false');
    zoom.onclick=()=>focusTile(tile);
    tile.append(zoom);
  }
  addZoom(get('selfTile'));
  new MutationObserver(records=>{
    for(const record of records)for(const node of record.addedNodes)if(node.nodeType===1)addZoom(node);
    if(focusedTile&&!focusedTile.isConnected)focusTile(null);
  }).observe(get('tiles'),{childList:true});
  new MutationObserver(()=>{
    if(!get('screenStage').hidden&&focusedTile)focusTile(null);
  }).observe(get('screenStage'),{attributes:true,attributeFilter:['hidden']});
  document.addEventListener('click',e=>{
    if(!invite.contains(e.target))invite.open=false;
    if(clock&&!clock.contains(e.target))clock.open=false;
  });
  document.addEventListener('keydown',e=>{
    if(e.key!=='Escape'||meeting.hidden||document.querySelector('dialog[open]'))return;
    if(invite.open)invite.open=false;
    else if(clock?.open)clock.open=false;
    else if(!panel.hidden)closePanel.click();
    else if(meeting.classList.contains('filters-open'))window.beautyCamera?.closePanel();
    else if(focusedTile)focusTile(null);
    else if(isCompact())setChat(false);
  });
  window.essentialRoom={
    setChat,
    sync(state,admit){
      const me=state.you;
      const teacher=me.role==='teacher';
      const accepted=me.status==='accepted'&&!state.ended&&!state.ending;
      devices.hidden=presentation.hidden=privacy.hidden=connection.hidden=!accepted;
      appearance.hidden=!accepted||fx.hidden;
      guides.hidden=retryHelp.hidden=materials.hidden=!accepted||!teacher;
      present.disabled=get('share').disabled;
      const shareLabel=state.you.media?.screen?'Parar apresentação':'Compartilhar tela';
      if(present.dataset.label!==shareLabel){
        present.dataset.label=shareLabel;present.querySelector('span').textContent=shareLabel;
        present.title=shareLabel;present.setAttribute('aria-label',shareLabel);
      }
      captions.hidden=!accepted||(!teacher&&state.lesson?.captionsAudience==='teacher');
      window.roomSupport?.sync(teacher&&accepted);
      reconnect.hidden=!accepted;
      testMic.hidden=!accepted;
      reportAudio.hidden=!accepted||!state.incremental;
      reconnectStatus.hidden=!accepted;
      syncRequests(teacher&&accepted&&admit?state.members:[],admit);
      restrictCaptions(!teacher&&state.lesson?.captionsAudience==='teacher');
      translation.hidden=teacher||!accepted||restricted;
      const next=me.role+':'+me.status;
      if(initialState!==next){
        initialState=next;
        get('selfTile').dataset.role=me.role;
        meeting.dataset.role=me.role;
        updateChatState();
        const pending=me.status==='pending',rejected=me.status==='rejected';
        emptyTitle.textContent=teacher?'Convide seu aluno':pending?'Aguardando aprovação':rejected?'Entrada recusada':'Aguardando a professora';
        emptyHint.textContent=teacher?'Ele pode entrar pelo link, sem criar uma conta.':pending?'Você entra assim que a professora aceitar.':rejected?'A professora recusou sua entrada.':'A chamada continuará quando ela voltar.';
        copy.hidden=!teacher;
      }
      if(!accepted&&!state.ended)empty.hidden=false;
      meeting.classList.toggle('ready',accepted);
      const participants=state.members.filter(m=>m.online&&m.status==='accepted').length;
      get('tiles').classList.toggle('group-call',participants>2);
      cameraFilters.hidden=fx.hidden;
      for(const control of [cameraFilters,chat,cc,copy])control.disabled=!accepted;
      get('camera').disabled=!accepted||!!cameraOperation;
    },
    close(){
      window.roomSupport?.sync(false);
      syncRequests([]);
      if(focusedTile)focusTile(null);
      panel.hidden=true;meeting.classList.remove('panel-open');invite.open=false;
      if(clock)clock.open=false;
    }
  };
})();
