(() => {
  'use strict';
  const el = id => document.getElementById(id);
  const meeting = el('meeting');
  const caption = meeting.querySelector('.caption');
  const heading = caption.querySelector('.caption-heading');
  const tools = caption.querySelector('.caption-tools');
  const identity = heading.querySelector('.caption-identity');
  const title = identity.querySelector('strong');
  const phase = el('captionPhase');
  const paths = {
    bubble: '<path d="M20 16a4 4 0 0 1-4 3H9l-6 3 1.5-6C.5 7 5 3 12 3c6 0 10 5 8 13zM8 9h8m-8 4h5"/>',
    save: '<path d="M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16l-7-5z"/>',
    font: '<path d="M2 18 7.5 5l5 13m-8.5-5h6.5m11 5v-7a3 3 0 0 0-5-2m5 4c-8-3-8 7-2 5l2-1"/>',
    wave: '<path d="M2 10v4m5-8v12m5-15v18m5-14v10m5-7v4"/>',
    swap: '<path d="M3 8h18l-4-4M21 16H3l4 4"/>',
    smile: '<circle cx="12" cy="12" r="9.5"/><path d="M8.5 14q3.5 5 7 0M9 9h.2m5.6 0h.2"/>',
    send: '<path d="m3 3 18 9-18 9 3-9-3-9zm3 9h14"/>'
  };
  function make(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }
  function icon(key) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('aria-hidden','true');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.classList.add('chat-icon','chat-'+key);
    svg.innerHTML = paths[key];
    return svg;
  }
  function describe(button,label) {
    button.setAttribute('aria-label',label);
    button.title = label;
  }
  function action(name, label, glyph) {
    const btn = make('button','chat-action '+name);
    btn.type = 'button';
    if (glyph) btn.append(icon(glyph));
    describe(btn,label);
    return btn;
  }
  caption.querySelector('.caption-bubbles').hidden = true;
  title.textContent = 'Conversa';
  phase.textContent = '';
  phase.setAttribute('role','status');
  identity.prepend(icon('bubble'));
  const savedBtn = action('saved-messages','Ver mensagens salvas','save');
  savedBtn.setAttribute('aria-pressed','false');
  const reading = action('reading-options','Opções de leitura','font');
  heading.append(savedBtn,reading);
  tools.id = 'conversationOptions';
  tools.append(el('chineseScriptControl'));
  caption.append(tools,phase);
  const pair = make('div','chat-languages');
  pair.setAttribute('role','group');
  pair.setAttribute('aria-label','Idiomas da conversa');
  const from = make('span'), to = make('span');
  pair.append(icon('wave'),from,icon('swap'),to);
  pair.hidden = true;
  const actions = make('div');
  actions.id = 'conversationHistoryActions';
  const voice = make('p');
  voice.id = 'conversationVoiceStatus';
  voice.setAttribute('role','status');
  const media = el('mediaStatus');
  const showVoice = () => {
    voice.textContent = media.textContent;
    voice.hidden = !voice.textContent;
  };
  new MutationObserver(showVoice).observe(media,{childList:true,subtree:true,characterData:true});
  showVoice();

  const list = make('div','conversation-log');
  list.id = 'conversationLog';
  list.setAttribute('role','log');
  list.setAttribute('aria-label','Histórico da conversa');
  list.setAttribute('aria-live','polite');
  list.setAttribute('aria-relevant','additions text');
  const empty = make('p','conversation-empty','As mensagens e as legendas aparecem aqui.');
  const paused = make('p','conversation-empty captions-paused','Legendas ocultas. Você ainda pode escrever.');
  const noSaved = make('p','conversation-empty no-saved','Nenhuma mensagem salva nesta reunião.');
  list.append(empty,paused,noSaved);
  const newer = make('button',null,'Novas mensagens ↓');
  newer.id = 'conversationLatest';
  newer.type = 'button';
  newer.hidden = true;
  caption.append(pair,actions,voice,list,newer);

  // Retain the room's single send handler and its permission checks.
  const input = el('message'), send = el('sendMessage');
  const inputLabel = document.querySelector('label[for="message"]');
  inputLabel.textContent = 'Mensagem';
  inputLabel.className = 'chat-sr';
  input.rows = 1;
  // The global interface translator intentionally skips editable fields.
  function inputLanguage() {
    input.placeholder = document.documentElement.lang.startsWith('zh')?'输入消息…':'Escreva sua mensagem…';
  }
  new MutationObserver(inputLanguage).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  inputLanguage();
  send.type = 'button';
  send.replaceChildren(icon('send'));
  describe(send,'Enviar mensagem');
  const emoji = action('chat-emoji','Inserir emoji','smile');
  const picker = make('div','chat-emoji-list');
  picker.id = 'conversationEmoji';
  const composer = make('div','chat-composer');
  composer.append(inputLabel,emoji,input,send);
  caption.append(picker,composer);

  function popup(toggle,content) {
    const show = value => {
      content.hidden = !value;
      toggle.setAttribute('aria-expanded',String(value));
    };
    toggle.setAttribute('aria-controls',content.id);
    toggle.onclick = () => show(content.hidden);
    document.addEventListener('click', e => {
      if (!content.hidden && !content.contains(e.target) && !toggle.contains(e.target)) show(false);
    });
    caption.addEventListener('keydown', e => {
      if(e.key==='Escape' && !content.hidden) {
        show(false);
        toggle.focus();
        e.stopPropagation();
      }
    });
    content.addEventListener('focusout', e => {
      if (e.relatedTarget && !content.contains(e.relatedTarget) && e.relatedTarget!==toggle) show(false);
    });
    show(false);
    return show;
  }
  const openReading = popup(reading, tools);
  const openEmoji = popup(emoji,picker);
  for (const symbol of ['😊','👏','👍','🙌','❤️','🎉','🤔','👋','✅','🙏','😄','✨']) {
    const choice = make('button',null,symbol);
    choice.type = 'button';
    choice.onclick = () => {
      const length = input.value.length - (input.selectionEnd-input.selectionStart);
      if (length + symbol.length <= input.maxLength) {
        input.setRangeText(symbol,input.selectionStart,input.selectionEnd,'end');
        input.dispatchEvent(new Event('input',{bubbles:true}));
      }
      openEmoji(false);
      input.focus();
    };
    picker.append(choice);
  }
  input.addEventListener('keydown', e => {
    if (e.key==='Enter' && !e.shiftKey && !e.isComposing && e.keyCode!==229) {
      e.preventDefault();
      if(input.value.trim() && !send.disabled && !e.repeat) send.click();
    }
  });

  const entries = new Map(), drafts = new Map();
  let languageKey, follow = true, savedOnly = false;
  function configure(state) {
    const languages = [state.teacherLanguage,state.studentLanguage];
    const key = languages.join('/');
    if (key===languageKey) return;
    languageKey = key;
    pair.hidden = !languages.every(code=>window.languageRouting?.labels[code]);
    if (pair.hidden) return;
    from.textContent = window.languageRouting.recognition(languages[0]).name;
    to.textContent = window.languageRouting.recognition(languages[1]).name;
  }
  function latest() {
    follow = true;
    list.scrollTop = list.scrollHeight;
    newer.hidden = true;
  }
  list.addEventListener('scroll',()=>{
    if (!list.clientHeight) return;
    follow = list.scrollHeight-list.clientHeight-list.scrollTop<55;
    if(follow) newer.hidden = true;
  });
  newer.onclick = latest;
  new ResizeObserver(()=>{
    if (!list.clientHeight) { openReading(false); openEmoji(false); }
    else if (follow) latest();
  }).observe(list);
  let captionsHidden = meeting.classList.contains('captions-hidden');
  new MutationObserver(()=>{
    const next = meeting.classList.contains('captions-hidden');
    if (captionsHidden!==next) { captionsHidden=next; latest(); }
  }).observe(meeting,{attributes:true,attributeFilter:['class']});
  savedBtn.onclick = () => {
    savedOnly = !savedOnly;
    list.classList.toggle('saved-only',savedOnly);
    title.textContent = savedOnly ? 'Mensagens salvas' : 'Conversa';
    savedBtn.setAttribute('aria-pressed',String(savedOnly));
    describe(savedBtn,savedOnly?'Voltar à conversa':'Ver mensagens salvas');
    latest();
  };
  send.addEventListener('click',()=>{
    if(!input.value.trim()) return;
    if(savedOnly) savedBtn.click();
    latest();
  });
  function scroll(n) {
    if (follow) latest();
    else if(n?.article.getClientRects().length && n.article.getBoundingClientRect().bottom>list.getBoundingClientRect().bottom) newer.hidden = false;
  }
  function messageNode(role,name) {
    const article = make('article','conversation-message '+(role==='teacher'?'from-teacher':'from-student'));
    const head = make('div','conversation-author');
    const author = make('strong',null,name);
    const avatar = make('span','chat-avatar',Array.from(name||'?')[0].toUpperCase());
    avatar.setAttribute('aria-hidden','true');
    const badge = make('span','chat-sr',role==='teacher'?'Professora':'Aluno');
    const time = make('time');
    const save = action('save-entry','Salvar mensagem','save');
    save.setAttribute('aria-pressed','false');
    save.onclick = () => {
      const saved = article.classList.toggle('chat-saved');
      save.setAttribute('aria-pressed',String(saved));
      describe(save,saved?'Remover dos salvos':'Salvar mensagem');
      if(savedOnly&&!saved) savedBtn.focus();
    };
    head.append(avatar,author,badge,time,icon('wave'),save);
    const text = make('p','conversation-primary');
    const original = make('p','conversation-original');
    const status = make('small');
    for(const content of [avatar,author,text,original]) content.dataset.userContent='true';
    article.append(head,text,original,status);
    return {article,author,time,text,original,status};
  }
  function paint(n,{text,original,status,at,primaryLanguage,secondaryLanguage}) {
    for(const line of [n.text,n.original]){
      line.translate=false;
      line.classList.add('notranslate');
    }
    n.text.lang = primaryLanguage||'';
    n.original.lang = secondaryLanguage||'';
    n.text.textContent = text||'';
    n.original.textContent = original&&original!==text?original:'';
    window.chineseScript?.bind(n.text,n.text.textContent,primaryLanguage);
    window.chineseScript?.bind(n.original,n.original.textContent,secondaryLanguage);
    n.original.hidden = !n.original.textContent;
    n.status.textContent = status||'';
    n.status.hidden = !status || ['Fala original','Original e tradução','Mensagem digitada · original preservado'].includes(status);
    if(at) {
      n.time.dateTime = at;
      n.time.textContent = new Date(at).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
    }
  }
  function confirmed(memberId,turnId) {
    for(const [id,d] of drafts) if(d.memberId===memberId&&(!turnId||d.turnId===turnId)) {
      d.article.remove();
      drafts.delete(id);
    }
  }
  function record(data,role,display) {
    const top = !follow && list.getBoundingClientRect().top;
    const anchor = !follow && [...list.children].find(e=>e.getBoundingClientRect().bottom>top);
    const anchorTop = anchor ? anchor.getBoundingClientRect().top : 0;
    const id = data.memberId+':'+(data.clientId||data.id);
    let n = entries.get(id);
    if(!n) {
      n = {...messageNode(role,data.name),at:Date.parse(data.at)};
      entries.set(id,n);
      // Most turns arrive in order. Walk back only when older history arrives.
      const draft = drafts.values().next().value?.article;
      let next = draft || null;
      let row = next ? next.previousElementSibling : list.lastElementChild;
      while (row?.classList.contains('conversation-message') && Date.parse(row.querySelector('time').dateTime)>n.at) {
        next=row;
        row=row.previousElementSibling;
      }
      list.insertBefore(n.article,next);
    }
    n.article.classList.toggle('conversation-gap',data.kind==='gap');
    n.article.classList.toggle('chat-typed',data.kind==='typed');
    n.author.textContent = data.name;
    paint(n,{...display,at:data.at});
    if(data.liveTurnId) confirmed(data.memberId,data.liveTurnId);
    if(anchor?.isConnected&&!follow) list.scrollTop+=anchor.getBoundingClientRect().top-anchorTop;
    scroll(n);
  }
  function preview(member,draft,display) {
    const id = member.id+':'+draft.turnId;
    let n = drafts.get(id);
    if (!n) {
      confirmed(member.id);
      n = {...messageNode(member.role,member.name),memberId:member.id,turnId:draft.turnId};
      n.article.classList.add('conversation-provisional');
      drafts.set(id,n);
      list.append(n.article);
    }
    paint(n,display);
    scroll(n);
  }
  window.conversationUI={record,preview,confirmed,configure,removePreview:member=>{confirmed(member.id);scroll();}};
})();
