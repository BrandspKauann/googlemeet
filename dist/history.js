(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  let zh = true;
  try { zh = localStorage.getItem('aulaInterfaceLanguage') !== 'pt'; } catch {}
  const tr = (pt, cn) => zh ? cn : pt;
  const labels = {
    pt:['Português','葡萄牙语'], zh:['Mandarim','普通话'], en:['Inglês','英语'], es:['Espanhol','西班牙语'],
    th:['Tailandês','泰语'], ru:['Russo','俄语'], ja:['Japonês','日语'], fr:['Francês','法语'],
    ko:['Coreano','韩语'], yue:['Cantonês','粤语'], hi:['Hindi','印地语'], ar:['Árabe','阿拉伯语'],
    bn:['Bengali','孟加拉语'], de:['Alemão','德语'], it:['Italiano','意大利语'], id:['Indonésio','印度尼西亚语'],
    vi:['Vietnamita','越南语'], tr:['Turco','土耳其语'], ur:['Urdu','乌尔都语']
  };
  const language = code => Object.hasOwn(labels, code) ? tr(...labels[code]) : '';
  const node = (tag, text, className) => {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text) el.textContent = text;
    return el;
  };
  const pair = room => [language(room.teacher_language), language(room.student_language)].filter(Boolean).join(' ⇄ ');
  const roster = room => {
    const names = (room?.students || []).filter(name => typeof name === 'string' && name.trim());
    return names.length ? tr(names.length === 1 ? 'Aluno · ' : 'Alunos · ', '学生 · ') + names.join(tr(', ','、')) : '';
  };
  const duration = room => {
    if (!room.ended_at || !room.started_at) return '';
    const minutes = (Date.parse(room.ended_at) - Date.parse(room.started_at)) / 60000;
    if (!Number.isFinite(minutes) || minutes < 0) return '';
    if (minutes < 1) return tr('Menos de 1 min','不足 1 分钟');
    return Math.round(minutes) + tr(' min',' 分钟');
  };
  let dates, times;
  const format = (date, formatter) => date && Number.isFinite(Date.parse(date)) ? formatter.format(new Date(date)) : '';
  const metadata = room => [format(room.started_at, dates), duration(room)].filter(Boolean).join(' · ');
  let rooms = [], selected = null, items = [], offset = 0, more = false;
  let version = 0, status = 'loading', unreadable = 0;
  function localize() {
    const locale = document.documentElement.lang = tr('pt-BR','zh-CN');
    dates = new Intl.DateTimeFormat(locale,{dateStyle:'short',timeStyle:'short',hour12:false});
    times = new Intl.DateTimeFormat(locale,{timeStyle:'medium',hour12:false});
    $('heading').textContent = tr('Minhas aulas','我的课堂');
    document.title = 'Aula Global · ' + $('heading').textContent;
    $('language').textContent = tr('中文','PT');
    $('language').title = tr('切换到中文','Mudar para português');
    $('language').setAttribute('aria-label', $('language').title);
    $('backText').textContent = tr('Voltar','返回');
    $('lessons').textContent = tr('Histórico','课堂记录');
    $('repeatLabel').textContent = tr('Repetir configuração','沿用设置开新课');
    $('repeat').title = tr('Preparar uma nova aula com este título e estes idiomas','使用本课标题和语言设置准备新课');
    $('refresh').title = tr('Atualizar','刷新');
    $('refresh').setAttribute('aria-label', $('refresh').title);
    $('downloadLabel').textContent = tr('Baixar transcrição','下载课堂记录');
    $('download').title = tr('Baixar toda a conversa disponível','下载全部可用的课堂对话');
    $('prev').textContent = tr('Anterior','上一页');
    $('next').textContent = tr('Próxima','下一页');
    $('query').placeholder = tr('Buscar nesta aula','搜索本次课堂');
    $('query').setAttribute('aria-label', $('query').placeholder);
    $('empty').textContent = tr('Nenhuma aula por enquanto.','暂无课堂。');
  }
  // Normalize only after decryption. A past interruption can contain a raw
  // provider error and must never be presented as a participant's speech.
  function normalize(row) {
    if (row.kind === 'gap') return {at:row.at, kind:'gap'};
    if (!['speech','typed',undefined].includes(row.kind) || typeof row.text !== 'string' || !row.text.trim()) return null;
    const translations = Object.entries(row.translations || {})
      .filter(([code,value]) => Object.hasOwn(labels, code) && typeof value === 'string' && value.trim());
    return {at:row.at, name:row.name, text:row.text, kind:row.kind, language:row.language, translations};
  }
  function display(item) {
    const time = format(item.at,times);
    if (item.kind === 'gap') return {time, text:tr('Trecho sem transcrição.','此段没有文字记录。'), translations:[]};
    return {
      time, text:item.text, name:item.name,
      label:item.kind === 'typed' ? tr('Mensagem','文字消息') : language(item.language),
      translations:item.translations.map(([code,text]) => [language(code),text])
    };
  }
  function renderList() {
    const frag = document.createDocumentFragment();
    for (const room of rooms) {
      const button = node('button');
      button.translate = false;
      button.setAttribute('aria-pressed', String(room === selected));
      button.append(node('small', metadata(room)), node('strong', room.title));
      const names = roster(room);
      if (names) button.append(node('small',names,'roster'));
      button.append(node('small', pair(room)));
      button.onclick = () => openRoom(room);
      frag.append(button);
    }
    $('list').replaceChildren(frag);
    $('empty').hidden = rooms.length > 0 || status !== 'empty';
    $('pages').hidden = !offset && !more;
    $('prev').disabled = !offset;
    $('next').disabled = !more;
  }
  function render() {
    $('details').hidden = !selected;
    $('label').textContent = selected ? pair(selected) : '';
    $('when').textContent = selected ? metadata(selected) : '';
    $('title').textContent = selected?.title || '';
    $('participants').textContent = roster(selected);
    $('repeat').disabled = !selected || !language(selected.teacher_language) || !language(selected.student_language);
    $('repeatNote').textContent = '';
    $('download').disabled = $('query').disabled = !items.length || status !== 'ready';
    const messages = {
      loading:tr('Carregando…','正在加载…'),
      empty:tr('Suas aulas aparecerão aqui depois que você criar uma sala.','创建课堂后，可在这里查看记录。'),
      expired:tr('Sua sessão terminou. Volte à página inicial e entre novamente.','登录已过期，请返回首页重新登录。'),
      locked:tr('Abra o histórico no mesmo dispositivo e perfil do navegador em que você criou esta aula.','请在创建课堂时所用的设备及浏览器个人资料中打开课堂记录。'),
      failed:tr('Não foi possível abrir o histórico. Confira sua conexão e clique em Atualizar.','无法读取课堂记录，请检查网络并点击刷新。'),
      ready:unreadable ? tr('Alguns trechos não puderam ser abertos.','部分记录暂时无法打开。') :
        !items.length ? tr('Esta aula ainda não tem falas ou mensagens salvas.','本次课堂暂无已保存的发言或消息。') : ''
    };
    const query = $('query').value.trim().toLowerCase(), frag = document.createDocumentFragment();
    let shown = 0;
    for (const item of items) {
      const {time, name, label, text, translations} = display(item);
      if (query && ![time,name,label,text,...translations.flat()].join(' ').toLowerCase().includes(query)) continue;
      const article = node('article', '', item.kind === 'gap' ? 'gap' : '');
      const author = node('div', '', 'author');
      if (name) author.append(node('strong',name));
      if (label) author.append(node('span',label));
      author.append(node('time',time));
      const line = node('p',text);
      line.dir = 'auto';
      article.append(author, line);
      for (const [lang,value] of translations) {
        const translation = node('p','','translation'), phrase = node('bdi',value);
        translation.append(node('b',lang),phrase);
        article.append(translation);
      }
      frag.append(article);
      shown++;
    }
    $('summary').textContent = query && items.length ? shown + ' / ' + items.length : '';
    $('note').textContent = query && !shown ? tr('Nenhum resultado nesta aula.','本次课堂中没有匹配的内容。') : messages[status];
    $('rows').replaceChildren(frag);
  }
  function download() {
    if (!selected || !items.length || status !== 'ready') return;
    const lines = [selected.title,metadata(selected),pair(selected),tr('Transcrição automática. Pode conter erros ou omissões.','自动转写内容可能存在错误或遗漏。')];
    if (unreadable) lines.push(tr('Alguns trechos não puderam ser abertos.','部分记录暂时无法打开。'));
    for (const item of items) {
      const {time,name,label,text,translations} = display(item);
      lines.push('',[time,name,label].filter(Boolean).join(' · '),text);
      for (const [lang,value] of translations) lines.push(lang + ' · ' + value);
    }
    const link = node('a');
    const blob = new Blob(['\uFEFF',lines.join('\r\n')],{type:'text/plain;charset=utf-8'});
    const stamp = format(selected.started_at,dates).replace(/[^0-9]+/g,'-').replace(/-$/,'');
    link.href = URL.createObjectURL(blob);
    link.download = ['Aula-Global',tr('transcricao','课堂记录'),stamp].filter(Boolean).join('-') + '.txt';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 2000);
  }
  async function get(path) {
    const res = await fetch('/api/history' + path, {cache:'no-store'});
    if (!res.ok) throw Object.assign(new Error(),{status:res.status});
    return res.json();
  }
  function reset(room) {
    selected = room;
    items = []; unreadable = 0;
    $('query').value = '';
    $('rows').scrollTop = 0;
    status = 'loading';
    render();
    return ++version;
  }
  function failed(error, request) {
    if (request !== version) return;
    status = error.status === 401 ? 'expired' : 'failed';
    if (!selected || status === 'expired') {
      selected = null; rooms = []; more = false; offset = 0;
      renderList();
    }
    render();
  }
  async function openRoom(room) {
    const request = reset(room);
    [...$('list').children].forEach((btn,i) => btn.setAttribute('aria-pressed', String(rooms[i] === room)));
    try {
      const decrypt = await window.roomSecurity.openHistory(room.id).catch(() => null);
      if (request !== version) return;
      if (!decrypt) { status = 'locked'; render(); return; }
      let cursor = '0', next = true, skipped = 0;
      const result = [];
      while (next) {
        const page = await get('/' + room.id + '/texts?after=' + cursor);
        if (request !== version) return;
        for (const row of page.rows) {
          try {
            if (!row.payload) throw new Error();
            const item = normalize(await decrypt(row));
            if (item) result.push(item);
          } catch { skipped++; }
          if (request !== version) return;
          cursor = row.cursor;
        }
        next = page.more && page.rows.length > 0;
      }
      items = result.sort((a,b) => Date.parse(a.at) - Date.parse(b.at));
      unreadable = skipped;
      status = 'ready';
      render();
    } catch (error) { failed(error,request); }
  }
  async function list(start, keep) {
    const request = reset(null);
    $('refresh').disabled = $('prev').disabled = $('next').disabled = true;
    try {
      const data = await get('?offset=' + start);
      if (request !== version) return;
      offset = start;
      rooms = data.rooms;
      more = data.more;
      const room = rooms.find(r => r.id === keep) || rooms[0];
      if (!room) status = 'empty';
      renderList();
      if (room) await openRoom(room);
      else render();
    } catch (error) { failed(error,request); }
    finally { $('refresh').disabled = false; }
  }
  $('language').onclick = () => {
    zh = !zh;
    try { localStorage.setItem('aulaInterfaceLanguage', zh ? 'zh' : 'pt'); } catch {}
    localize(); renderList(); render();
  };
  $('prev').onclick = () => list(Math.max(0,offset - 20));
  $('next').onclick = () => list(offset + 20);
  $('refresh').onclick = () => list(offset,selected?.id);
  $('query').oninput = render;
  $('download').onclick = download;
  $('repeat').onclick = () => {
    if (!selected || $('repeat').disabled || !/^[a-f0-9]{48}$/.test(selected.id)) return;
    try {
      // One-shot lookup on the home page. No title, student or invitation in the URL.
      window.sessionStorage.setItem('aula:setup',selected.id);
      window.location.assign('/');
    } catch {
      $('repeatNote').textContent = tr('Permita o armazenamento temporário neste navegador para repetir a configuração.','请允许浏览器临时存储，以便沿用本课设置。');
    }
  };
  window.addEventListener('pagehide', () => { rooms = []; reset(null); renderList(); });
  window.addEventListener('pageshow', event => { if (event.persisted) list(0); });
  localize();
  list(0);
})();
