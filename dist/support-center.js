// Teacher help is local to this tab. Fetch the two static guides once on admission,
// so looking up a problem never sends queries, room data or messages to a service.
(() => {
 'use strict';
 const $=id=>document.getElementById(id);
 const settings=$('panelToggle'), meeting=$('meeting');
 const paths={
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9.3 9a2.75 2.75 0 1 1 4.4 2.25C12.8 12 12 12.2 12 14 M12 17h.01',
  logo:'M3 14v-2a9 9 0 0 1 18 0v6a3 3 0 0 1-3 3h-4 M3 13a2 2 0 0 1 2-2h1a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z M16 13a2 2 0 0 1 2-2h1a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2z',
  close:'M6 6l12 12M18 6 6 18', search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0 M16 16l5 5',
  features:'M3 5Q7 3 12 6q5-3 9-1v14q-5-2-9 0-4-2-9 0z M12 6v13',
  errors:'M21.3 6.7a6.4 6.4 0 0 1-8.1 8.1l-6.5 6.4a2.8 2.8 0 0 1-3.9-4l6.4-6.4A6.4 6.4 0 0 1 17.3 2.7L13 7l4 4z',
  start:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M16 8l-2.5 5.5L8 16l2.5-5.5z',
  mic:'M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0z M5 10v1a7 7 0 0 0 14 0v-1 M12 18v4 M9 22h6',
  audio:'M3 9h4l5-4v14l-5-4H3z M16 8a6 6 0 0 1 0 8 M19 5a10 10 0 0 1 0 14',
  camera:'M4 5h10q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2z M16 10l6-4v12l-6-4',
  screen:'M4 4h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V6q0-2 2-2z M12 18v3 M8 21h8',
  share:'M8 16H4q-2 0-2-2V6q0-2 2-2h16q2 0 2 2v8q0 2-2 2h-4 M8 21h8 M12 21V9m-4 4 4-4 4 4',
  file:'M3 6a2 2 0 0 1 2-2h5l3 3h6a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z M3 10h18',
  draw:'M15 5l4 4M4 16 17 3a2 2 0 0 1 3 0l1 1a2 2 0 0 1 0 3L8 20l-5 1z',
  translation:'M3 5h12 M9 2v3 M13 5c-1 6-4 10-10 12 M5 9c1.5 3 3 5 6 6 M12 21l5-12 5 12 M14 17h6',
  exercise:'M9 4H6q-2 0-2 2v14q0 2 2 2h12q2 0 2-2V6q0-2-2-2h-3 M9 2h6v4H9z M8 13l3 3 5-6',
  network:'M2 8a16 16 0 0 1 20 0 M5 12a11 11 0 0 1 14 0 M8 16a6 6 0 0 1 8 0 M12 20h.01',
  arrow:'M4 12h16m-6-6 6 6-6 6',down:'M6 9l6 6 6-6'
 };
 const icon=name=>{
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  for(const [k,v] of Object.entries({viewBox:'0 0 24 24',width:20,height:20,fill:'none',stroke:'currentColor','stroke-width':1.85,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':true}))svg.setAttribute(k,v);
  const path=document.createElementNS(svg.namespaceURI,'path');
  path.setAttribute('d',paths[name]||paths.help);svg.append(path);return svg;
 };
 function node(tag,cls='',text){
  const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;
 }
 function button(cls,label,glyph,visible=true){
  const b=node('button',cls);b.type='button';b.setAttribute('aria-label',label);
  if(glyph)b.append(icon(glyph));if(visible)b.append(node('span','',label));return b;
 }
 const language=()=>document.documentElement.lang.startsWith('zh')?1:0;
 const labels=[['Encontrar funcionalidade','查找功能'],['Como resolver erros','故障排查']];
 const shortcuts={
  settings:['Abrir configurações','打开设置'],devices:['Abrir áudio e vídeo','打开音频和视频'],
  materials:['Abrir materiais','打开教学材料'],filters:['Abrir filtros','打开美颜'],
  invite:['Abrir convite','打开邀请菜单'],chat:['Abrir conversa','打开对话']
 };
 let allowed=false,trigger,dialog,lang,tab=0,section,content,categories,search,clear,tabs;
 let catalog,loading,failed=false,waitingCount=0;
 const tr=(pt,zh)=>lang?zh:pt;
 function loadGuide(key,file){
  if(window[key])return Promise.resolve(window[key]);
  return new Promise((resolve,reject)=>{
   const script=node('script');script.src=file+'?v=pro7';
   script.onload=()=>{script.remove();window[key]?.length?resolve(window[key]):reject(Error('guide'))};
   script.onerror=()=>{script.remove();reject(Error('load'))};
   document.head.append(script);
  });
 }
 function prepare(){
  if(catalog||loading)return;
  failed=false;
  loading=Promise.all([loadGuide('supportFeatures','support-features.js'),loadGuide('supportTroubleshooting','support-troubleshooting.js')])
   .then(groups=>{
    for(const list of groups)for(const g of list)for(const a of g.articles){
     index.set(a,{title:fold(a.title.join(' ')),keywords:fold(a.keywords||''),
      topic:fold(g.title.join(' ')),body:fold([...a.steps.flat(),...(a.tip||[])].join(' '))});
    }
    catalog=groups;
   })
   .catch(()=>{failed=true;})
   .finally(()=>{loading=null;if(dialog)search.value.trim()?find():render();});
 }
 function labelTrigger(){
  if(!trigger)return;
  const text=language()?'帮助':'Suporte';
  trigger.querySelector('span').textContent=text;
  trigger.title=text;trigger.setAttribute('aria-label',text);
 }
 function sync(value){
  if(allowed===value)return;
  allowed=value;
  if(!value){
   dialog?.close();dialog?.remove();trigger?.remove();dialog=trigger=null;
   tab=0;waitingCount=0;section=null;search=content=categories=clear=tabs=null;return;
  }
  trigger=button('','','help');trigger.id='supportButton';trigger.dataset.userContent='true';
  trigger.setAttribute('aria-haspopup','dialog');trigger.setAttribute('aria-expanded','false');
  trigger.onclick=open;labelTrigger();settings.before(trigger);prepare();
 }
 function waiting(count){
  waitingCount=count;
  const link=dialog?.querySelector('.sc-waiting');
  if(!link)return;
  link.hidden=!count;
  if(!count)return;
  const label=tr('Ver pedidos de entrada ('+count+')','查看加入申请（'+count+'）');
  if(link.textContent!==label){
   link.querySelector('span').textContent=label;link.setAttribute('aria-label',label);
  }
 }
 function updateMaterials(){
  const active=['Exercício','练习'].includes($('activitiesButton')?.title);
  const label=active?tr('Voltar ao exercício','返回练习'):shortcuts.materials[lang];
  for(const b of dialog.querySelectorAll('[data-action="materials"]')){
   b.querySelector('span').textContent=label;b.setAttribute('aria-label',label);
  }
 }
 function open(){
  if(!allowed||dialog?.open)return;
  if(!dialog||lang!==language())build();
  updateMaterials();
  trigger.setAttribute('aria-expanded','true');
  dialog.showModal();
  // Avoid bringing up a phone keyboard before the teacher chooses to search.
  if(matchMedia('(pointer:fine) and (min-width:681px)').matches)search.focus({preventScroll:true});
  else dialog.querySelector('.sc-close').focus({preventScroll:true});
  revealCategory();
 }
 function build(){
  const previous=search?.value||'';
  const expanded=content?.querySelector('details[open]')?.dataset.article;
  dialog?.remove();lang=language();
  dialog=node('dialog');dialog.id='supportCenter';dialog.dataset.userContent='true';
  dialog.setAttribute('aria-labelledby','supportTitle');dialog.lang=lang?'zh-CN':'pt-BR';
  const shell=node('div','sc-shell'),head=node('header','sc-head'),heading=node('div','sc-heading');
  const logo=node('span','sc-logo'),title=node('div'),name=node('h2','',tr('Central de suporte','帮助中心'));
  name.id='supportTitle';logo.append(icon('logo'));
  title.append(name,node('p','',tr('Consulte o passo a passo sem sair da aula.','无需离开课堂，即可查看操作步骤。')));
  const notice=node('div'),review=button('sc-waiting','');
  notice.setAttribute('aria-live','polite');notice.append(review);title.append(notice);
  review.onclick=()=>{dialog.close();$('reviewRequests').click();};
  heading.append(logo,title);
  const close=button('sc-close',tr('Fechar suporte','关闭帮助'),'close',false);
  close.onclick=()=>dialog.close();head.append(heading,close);
  const bar=node('div','sc-search');
  search=node('input');search.type='search';search.autocomplete='off';search.maxLength=100;search.spellcheck=false;
  placeholder();
  search.setAttribute('aria-label',tr('Pesquisar em todos os guias','搜索所有指南'));search.value=previous;
  clear=button('sc-clear',tr('Limpar busca','清除搜索'),'close',false);
  clear.onclick=()=>{search.value='';section=null;render();search.focus();};
  bar.append(icon('search'),search,clear);
  const options=node('div','sc-tabs');
  options.setAttribute('role','group');options.setAttribute('aria-label',tr('Tipo de ajuda','帮助类型'));
  tabs=labels.map((pair,i)=>{
   const b=button('',pair[lang],i?'errors':'features');
   b.onclick=()=>{tab=i;section=null;render();};options.append(b);return b;
  });
  const main=node('div','sc-main');
  categories=node('nav','sc-categories');categories.setAttribute('aria-label',tr('Categorias','分类'));
  content=node('section','sc-content');content.id='supportArticles';content.setAttribute('aria-labelledby','supportSection');
  content.tabIndex=0;main.append(categories,content);
  shell.append(head,bar,options,main);dialog.append(shell);document.body.append(dialog);
  waiting(waitingCount);
  trigger.setAttribute('aria-controls',dialog.id);
  search.oninput=e=>{if(!e.isComposing)find();};
  search.oncompositionend=find;
  // Isolate shortcuts from slide navigation and annotation tools behind the dialog.
  dialog.onkeydown=e=>{
   e.stopPropagation();
   if(e.isComposing)return;
   if(e.key==='Escape'){e.preventDefault();dialog.close();}
   else if(e.key==='Enter'&&e.target===search){
    e.preventDefault();
    const first=content.querySelector('details');if(first){first.open=true;first.querySelector('summary').focus();}
   }
  };
  dialog.onclick=e=>{e.stopPropagation();if(e.target===dialog)dialog.close();};
  dialog.onclose=()=>{if(trigger&&!dialog?.open)trigger.setAttribute('aria-expanded','false');};
  render();
  if(expanded)content.querySelector(`details[data-article="${expanded}"]`)?.setAttribute('open','');
 }
 const compact=matchMedia('(max-width:480px), (max-height:530px) and (max-width:850px)');
 function placeholder(){
  if(search)search.placeholder=compact.matches?tr('Buscar por assunto…','搜索问题…'):
   tr('Buscar por microfone, tela preta, PowerPoint…','搜索麦克风、黑屏、幻灯片等问题…');
 }
 compact.addEventListener('change',placeholder);
 const index=new WeakMap();
 function find(){
  section=null;
  const hits=catalog?.map(filtered);
  if(hits&&search.value.trim()){
   if((hits[1-tab][0]?.score||0)>(hits[tab][0]?.score||0))tab=1-tab;
  }
  render(hits);
 }
 const fold=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 const omit=new Set('a ao aonde as com como da das de do dos e em eu meu minha na nas no nos o os para por pra que se um uma'.split(' '));
 function filtered(list){
  const query=fold(search.value);if(!query)return list;
  const words=query.split(' ').filter(w=>!omit.has(w));
  if(!words.length)words.push(query);
  const groups=[];
  for(const g of list){
   const matches=[];
   for(const a of g.articles){
    const {title,keywords,topic,body}=index.get(a);
    let score=title.includes(query)?15:keywords.includes(query)?12:topic.includes(query)?8:0;
    for(const word of words){
     const weight=title.split(' ').includes(word)?8:title.includes(word)?5:
      keywords.includes(word)?4:topic.includes(word)?3:body.includes(word)?1:0;
     if(!weight){score=0;break;}score+=weight;
    }
    if(score)matches.push({article:a,score});
   }
   if(matches.length){
    matches.sort((a,b)=>b.score-a.score);
    groups.push({...g,articles:matches.map(m=>m.article),score:matches[0].score});
   }
  }
  return groups.sort((a,b)=>b.score-a.score);
 }
 function revealCategory(){
  if(dialog?.open)categories.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'});
 }
 function render(hits=catalog?.map(filtered)){
  clear.hidden=!search.value;
  const groups=hits?.[tab]||[];
  for(const [i,b] of tabs.entries()){
   b.setAttribute('aria-pressed',String(i===tab));
   const n=search.value.trim()&&hits?hits[i].reduce((sum,g)=>sum+g.articles.length,0):null;
   const text=labels[i][lang]+(n===null?'':' ('+n+')');
   b.querySelector('span').textContent=text;b.setAttribute('aria-label',text);
  }
  const group=groups.find(g=>g.id===section)||groups[0];
  section=group?.id;categories.replaceChildren();
  for(const g of groups){
   const b=button('',g.title[lang],g.id);
   b.dataset.topic=g.id;b.append(node('small','',g.articles.length));
   b.setAttribute('aria-controls',content.id);b.setAttribute('aria-pressed',String(g===group));
   b.onclick=()=>{
    if(section===g.id)return;
    section=g.id;for(const btn of categories.children)btn.setAttribute('aria-pressed',String(btn===b));
    renderArticles(g);revealCategory();
   };
   categories.append(b);
  }
  categories.hidden=!groups.length;
  categories.parentElement.classList.toggle('sc-no-results',!groups.length);
  if(group){renderArticles(group);revealCategory();return;}
  const empty=node('div','sc-empty'),heading=node('h3','',!catalog?
    failed?tr('Não foi possível carregar os guias','指南加载失败'):tr('Carregando guias…','正在加载指南…'):
    tr('Nenhum guia encontrado','未找到相关指南'));
  heading.id='supportSection';heading.setAttribute('role','status');
  empty.append(icon(failed?'network':'search'),heading);
  if(catalog||failed){
   const alternative=hits?.[1-tab].length;
   empty.append(node('p','',failed?tr('Verifique a conexão e tente novamente.','请检查网络后重试。'):
    alternative?tr('Há resultados na outra seção.','另一个分类中有相关内容。'):tr('Tente uma palavra como “som”, “câmera” ou “slides”.','试试“声音”、“摄像头”或“幻灯片”。')));
   const retry=button('sc-action',failed?tr('Tentar novamente','重试'):alternative?labels[1-tab][lang]:tr('Limpar busca','清除搜索'));
   retry.onclick=()=>{if(failed){prepare();render();}else if(alternative)tabs[1-tab].click();else clear.click();};
   empty.append(retry);
  }
  content.replaceChildren(empty);
 }
 function rich(tag,cls,text){
  const n=node(tag,cls);text.split('**').forEach((piece,i)=>n.append(i%2?node('strong','',piece):piece));return n;
 }
 function renderArticles(group){
  const header=node('div','sc-section'),title=node('h3','',group.title[lang]);
  const n=group.articles.length;
  title.id='supportSection';header.setAttribute('role','status');
  header.append(title,node('span','sc-count',tr(n+(n===1?' guia':' guias'),n+' 篇指南')));
  const list=document.createDocumentFragment();
  list.append(header,node('p','sc-description',group.description[lang]));
  for(const [position,a] of group.articles.entries()){
   const row=node('details','sc-article'),summary=node('summary'),body=node('div','sc-body'),steps=node('ol');
   row.dataset.article=String(position);
   if(a.id)row.dataset.guide=a.id;
   summary.append(node('span','',a.title[lang]),icon('down'));
   for(const step of a.steps)steps.append(rich('li','',step[lang]));
   body.append(steps);
   if(a.tip)body.append(rich('p','sc-tip',a.tip[lang]));
   if(Object.hasOwn(shortcuts,a.action)){
    const link=button('sc-action',shortcuts[a.action][lang]);link.append(icon('arrow'));
    link.dataset.action=a.action;
    link.onclick=()=>navigate(a.action);body.append(link);
   }
   row.append(summary,body);
   row.ontoggle=()=>{
    if(!row.open||!row.isConnected||!dialog.open)return;
    for(const other of content.querySelectorAll('details[open]'))if(other!==row)other.open=false;
    const box=content.getBoundingClientRect(),article=row.getBoundingClientRect();
    if(article.bottom>box.bottom-8||article.top<box.top)content.scrollTop+=article.top-box.top-12;
   };
   list.append(row);
  }
  content.replaceChildren(list);content.scrollTop=0;updateMaterials();
 }
 function navigate(action){
  if(!allowed)return;
  dialog.close();
  const panel=$('lessonPanel');
  if(action==='settings'){
   if(panel.hidden)settings.click();
   panel.querySelector('.panel-close').focus();panel.scrollTop=0;return;
  }
  if(!panel.hidden)panel.querySelector('.panel-close').click();
  if(action==='invite'){
   const invite=meeting.querySelector('.invite-details');
   invite.open=true;invite.querySelector('summary').focus();return;
  }
  if(action==='chat'){
   if($('essentialChat').getAttribute('aria-pressed')!=='true')$('essentialChat').click();
   $('message').focus();return;
  }
  if(action==='devices')$('meetingDevices').click();
  if(action==='materials')$('activitiesButton').click();
  if(action==='filters'&&!meeting.classList.contains('filters-open'))$('beautyButton').click();
 }
 new MutationObserver(()=>{
  labelTrigger();
  if(dialog?.open&&lang!==language())openTranslated();
 }).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 function openTranslated(){dialog.close();open();}
 async function translationHelp(){
  if(!allowed)return;
  open();
  if(!catalog){prepare();await loading;}
  if(!allowed||!dialog?.open||!catalog)return;
  search.value='';tab=1;section='translation';render();
  const guide=content.querySelector('[data-guide="restoreCaptions"]');
  if(guide){guide.open=true;guide.querySelector('summary').focus();}
 }
 window.roomSupport={sync,waiting,translationHelp};
})();
