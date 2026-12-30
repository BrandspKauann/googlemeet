(() => {
 const $=id=>document.getElementById(id);
 const zh=localStorage.getItem('aulaInterfaceLanguage')==='zh';
 const tr=(pt,cn)=>zh?cn:pt;
 document.documentElement.lang=zh?'zh-CN':'pt-BR';
 const date=at=>new Date(at).toLocaleString(zh?'zh-CN':'pt-BR');
 let offset=0,room,items=[],version=0;
 const set=(id,pt,cn)=>$(id).textContent=tr(pt,cn);
 set('heading','Histórico de aulas','课堂记录');set('back','← Voltar','← 返回');set('lessons','Minhas aulas','我的课堂');
 $('refresh').title=tr('Atualizar','刷新');$('query').placeholder=tr('Buscar neste histórico','搜索课堂记录');
 const node=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n;};
 async function get(path){
  const r=await fetch('/api/history'+path,{cache:'no-store'});
  if(!r.ok)throw Error(r.status===401?tr('Entre novamente pela página inicial.','请返回首页重新登录。'):tr('Não foi possível consultar o histórico.','无法读取课堂记录。'));
  return r.json();
 }
 function render(){
  const q=$('query').value.trim().toLowerCase(),frag=document.createDocumentFragment();
  let shown=0;
  for(const data of items){
   const lines=[data.text,...Object.entries(data.translations||{}).filter(([,v])=>typeof v==='string').map(([lang,v])=>lang+' · '+v)];
   const when=date(data.at);
   if(q&&![when,data.name,data.language,...lines].join(' ').toLowerCase().includes(q))continue;
   const a=node('article','');
   a.append(node('small',when+' · '+data.language),node('strong',data.name));
   for(const value of lines)a.append(node('div',value));
   frag.append(a);shown++;
  }
  $('rows').replaceChildren(frag);
  $('summary').textContent=items.length?shown+' / '+items.length:'';
 }
 async function open(){
  if(!room)return;
  const request=++version,selected=room;
  items=[];$('query').value='';render();
  $('label').textContent=date(room.started_at)+' · '+room.id.slice(0,10)+' · '+[room.teacher_language,room.student_language].join(' ⇄ ');
  $('title').textContent=room.title;
  for(const a of $('list').children)a.setAttribute('aria-pressed',String(a.dataset.id===room.id));
  set('note','Carregando…','加载中…');
  try{
   const decrypt=await window.roomSecurity.openHistory(selected.id).catch(()=>null);
   if(request!==version)return;
   if(!decrypt)return set('note','A chave da aula não está neste navegador. Abra no perfil usado para criar a sala.','此浏览器没有课堂密钥。请在创建课堂时使用的浏览器中打开。');
   let cursor='0',more=true,unreadable=0;
   const rows=[];
   while(more){
    const page=await get('/'+selected.id+'/texts?after='+cursor);
    if(request!==version)return;
    for(const row of page.rows){
     try{rows.push(await decrypt(row));}catch{unreadable++;}
     cursor=row.cursor;
    }
    more=page.more;
   }
   if(request!==version)return;
   items=rows.sort((a,b)=>new Date(a.at)-new Date(b.at));
   if(unreadable)$('note').textContent=unreadable+tr(' registros não puderam ser abertos.',' 条记录无法打开。');
   else set('note','Falas e mensagens salvas. A busca acontece neste navegador.','已保存的发言和消息。搜索仅在本地进行。');
   render();$('rows').scrollTop=0;
  }catch(e){if(request===version)$('note').textContent=e.message;}
 }
 async function list(start){
  $('prev').disabled=$('next').disabled=true;
  try{
   const data=await get('?offset='+start);
   offset=start;$('list').replaceChildren();
   for(const r of data.rooms){
    const btn=node('button',r.title);btn.dataset.id=r.id;btn.translate=false;
    btn.append(node('small',date(r.started_at)+' · '+r.total+tr(' registros',' 条记录')));
    btn.onclick=()=>{room=r;open();};$('list').append(btn);
   }
   $('prev').disabled=!offset;$('next').disabled=!data.more;
   room=data.rooms[0];if(room)open();else set('note','Nenhuma aula encontrada.','暂无课堂。');
  }catch(e){$('note').textContent=e.message;}
 }
 $('prev').onclick=()=>list(Math.max(0,offset-20));$('next').onclick=()=>list(offset+20);
 $('refresh').onclick=()=>room?open():list(offset);
 $('query').oninput=render;
 list(0);
})();
