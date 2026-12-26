(() => {
 const $=id=>document.getElementById(id);
 const zh=localStorage.getItem('aulaInterfaceLanguage')==='zh';
 const tr=(pt,cn)=>zh?cn:pt;
 document.documentElement.lang=zh?'zh-CN':'pt-BR';
 const date=at=>new Date(at).toLocaleString(zh?'zh-CN':'pt-BR');
 const messages={
  camera_busy:['Câmera ocupada ou indisponível','摄像头被占用或不可用'],camera_permission:['Acesso à câmera negado','摄像头访问被拒绝'],screen_requested:['Captura de tela iniciada', '开始捕获屏幕'],
  screen_waiting:['Aguardando imagem compartilhada', '等待共享画面'],
  screen_received:['Primeiro quadro da tela exibido', '已显示共享屏幕首帧'],
  screen_sending:['Envio de tela ativado', '开始发送屏幕'],
  screen_declined:['Compartilhamento recusado', '已拒绝共享'],
  screen_selected:['Apresentação selecionada', '已选择演示'],
  screen_timeout:['Nenhuma imagem da tela em 8 s', '8 秒内未收到共享画面'],
  screen_stopped:['Captura de tela encerrada', '已停止捕获屏幕'],
  blur_start:['Desfoque iniciando', '背景虚化启动中'],
  blur_ready:['Desfoque preparado', '背景虚化已就绪'],
  blur_error:['Falha no desfoque', '背景虚化失败'],
  blur_fallback:['Desfoque integral de proteção', '全画面模糊保护'],
  server_share:['Servidor recebeu pedido de tela', '服务器收到屏幕共享请求'],
  server_stop:['Servidor recebeu fim da tela', '服务器收到停止共享请求'],
  server_teacher:['Sala criada pela professora', '老师已创建课堂'],
  join:['Entrou na sala','进入课堂'],leave:['Saiu da sala','离开课堂'],mic_on:['Microfone ligado','麦克风已开启'],mic_off:['Microfone desligado','麦克风已关闭'],mic_error:['Falha no microfone','麦克风错误'],
  asr_unavailable:['Serviço de voz indisponível','语音服务不可用'],asr_start:['Iniciando reconhecimento','开始识别'],asr_ready:['Reconhecimento ativo','识别中'],asr_error:['Falha no reconhecimento','识别错误'],asr_timeout:['Soniox demorou a responder','Soniox 超时'],asr_network:['Conexão de voz interrompida','语音连接中断'],asr_balance:['Saldo ou limite da Soniox','Soniox 余额或额度不足'],asr_retry:['Reconectando legendas','正在重新连接字幕'],asr_dropped:['Trecho filtrado','已过滤片段'],vad_unavailable:['Detector de voz indisponível','语音检测不可用'],
  audio:['Atividade de voz','语音活动'],no_audio:['Captura de áudio interrompida','音频采集中断'],no_tokens:['Áudio enviado sem texto no intervalo','本时段发送了音频但未收到文本'],speech:['Fala reconhecida','已识别发言'],missing_translation:['Fala sem tradução final','发言缺少最终翻译'],
  preview_in:['Prévia recebida sem tradução','收到原文预览'],preview_pair:['Prévia bilíngue recebida','收到双语预览'],preview_error:['Falha na prévia','预览失败'],displayed:['Legenda bilíngue exibida','已显示双语字幕'],displayed_single:['Legenda exibida em uma língua','仅显示一种语言'],save_failed:['Falha ao salvar a fala','发言保存失败'],saved:['Registro salvo','记录已保存'],network_down:['Conexão interrompida','网络中断'],network_up:['Conexão retomada','网络已恢复'],rtc_failed:['Falha na chamada','通话连接失败'],rtc_connected:['Chamada conectada','通话已连接'],camera_error:['Falha na câmera','摄像头错误'],share_error:['Falha no compartilhamento','屏幕共享失败'],client_error:['Erro no navegador','浏览器错误']
 };
 const alertCode=code=>/camera_busy|camera_permission|error|failed|timeout|fallback|network_down|asr_network|balance|missing|unavailable|no_audio|no_tokens|displayed_single/.test(code);
 let offset=0,room,mode='texts',items=[],version=0,alerts=false;
 const set=(id,pt,cn)=>$(id).textContent=tr(pt,cn);
 set('heading','Histórico e diagnóstico','课堂记录与诊断');set('back','← Voltar','← 返回');set('lessons','Minhas aulas','我的课堂');
 set('text','Transcrição','课堂发言');set('log','Diagnóstico','技术诊断');set('errors','Só alertas','只看提醒');set('out','Baixar relatório','下载诊断报告');
 $('refresh').title=tr('Atualizar','刷新');$('query').placeholder=tr('Buscar neste histórico','搜索课堂记录');
 const node=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n;};
 async function get(path){
  const r=await fetch('/api/history'+path,{cache:'no-store'});
  if(!r.ok)throw Error(r.status===401?tr('Entre novamente pela página inicial.','请返回首页重新登录。'):tr('Não foi possível consultar o histórico.','无法读取课堂记录。'));
  return r.json();
 }
 function render(){
  const q=$('query').value.trim().toLowerCase(),frag=document.createDocumentFragment();
  let shown=0,errors=0;
  for(const data of items){
   const diag=mode==='logs',warn=diag&&alertCode(data.code);
   if(warn)errors++;
   if(diag&&alerts&&!warn)continue;
   const title=diag?(messages[data.code]?.[+zh]||data.code):data.name;
   const details=diag?[data.role==='teacher'?tr('Professora','老师'):tr('Aluno','学生'),data.actor,data.source||data.language,data.target?'→ '+data.target:'',data.seq?'#'+data.seq:'',data.count?'×'+data.count:''].filter(Boolean).join(' · '):data.language;
   const lines=diag?[
    data.code==='audio'?tr('Captado / enviado','采集 / 发送')+' '+data.inputMs+' / '+data.sentMs+' ms · '+tr('Tokens de fala / tradução','原文 / 翻译词元')+' '+data.tokens+' / '+data.translations:'',
    data.http?'HTTP '+data.http:''
   ].filter(Boolean):[data.text,...Object.entries(data.translations||{}).filter(([,v])=>typeof v==='string').map(([lang,v])=>lang+' · '+v)];
   const when=date(data.at);
   if(q&&![when,title,details,...lines].join(' ').toLowerCase().includes(q))continue;
   const a=node('article','');if(warn)a.className='warning';
   a.append(node('small',when+' · '+details),node('strong',title));
   for(const value of lines)a.append(node('div',value));
   frag.append(a);shown++;
  }
  $('rows').replaceChildren(frag);
  $('summary').textContent=items.length?shown+' / '+items.length+(mode==='logs'?' · '+errors+tr(errors===1?' alerta':' alertas',' 条提醒'):''):'';
 }
 async function open(next=mode){
  if(!room)return;
  const request=++version,selected=room,logs=next==='logs';
  mode=next;items=[];alerts=false;$('query').value='';render();
  $('out').hidden=$('errors').hidden=!logs;$('out').disabled=true;$('errors').setAttribute('aria-pressed','false');
  $('log').setAttribute('aria-pressed',String(logs));$('text').setAttribute('aria-pressed',String(!logs));
  $('label').textContent=date(room.started_at)+' · '+room.id.slice(0,10)+' · '+[room.teacher_language,room.student_language].join(' ⇄ ');
  $('title').textContent=room.title;
  for(const a of $('list').children)a.setAttribute('aria-pressed',String(a.dataset.id===room.id));
  set('note','Carregando…','加载中…');
  try{
   const decrypt=logs?null:await window.roomSecurity.openHistory(selected.id);
   if(request!==version)return;
   if(!logs&&!decrypt)return set('note','A chave da aula não está neste navegador. Abra no perfil usado para criar a sala. O diagnóstico continua disponível.','此浏览器没有课堂密钥。请在创建课堂时使用的浏览器中打开。技术诊断仍然可用。');
   let cursor='0',more=true,unreadable=0;
   const rows=[];
   while(more){
    const page=await get('/'+selected.id+'/'+next+'?after='+cursor);
    if(request!==version)return;
    for(const row of page.rows){
     if(logs){for(const e of row.events)rows.push({...e,actor:row.actor,role:row.role,language:row.language,receivedAt:row.received_at});}
     else try{rows.push(await decrypt(row));}catch{unreadable++;}
     cursor=row.cursor;
    }
    more=page.more;
   }
   if(request!==version)return;
   items=rows.sort((a,b)=>new Date(a.at)-new Date(b.at));
   if(logs){
    $('out').disabled=!items.length;
    if(items.length)set('note','Últimos 30 dias. Eventos por dispositivo. O relatório não contém falas nem áudio.','最近30天的设备事件。报告不含音频或对话内容。');
    else set('note','Nenhum evento recebido nos últimos 30 dias. Aulas anteriores à atualização não têm diagnóstico.','最近30天没有技术记录。更新前的课堂没有诊断数据。');
   }else if(unreadable)$('note').textContent=unreadable+tr(' registros não puderam ser abertos.',' 条记录无法打开。');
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
 $('out').onclick=()=>{
  if(mode!=='logs'||!items.length)return;
  const link=document.createElement('a'),code=room.id.slice(0,10);
  link.href=URL.createObjectURL(new Blob([JSON.stringify({room:code,startedAt:room.started_at,events:items},null,2)],{type:'application/json'}));
  link.download='aula-diagnostico-'+code+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
 };
 $('prev').onclick=()=>list(Math.max(0,offset-20));$('next').onclick=()=>list(offset+20);
 $('text').onclick=()=>open('texts');$('log').onclick=()=>open('logs');$('refresh').onclick=()=>room?open():list(offset);
 $('query').oninput=render;$('errors').onclick=()=>{alerts=!alerts;$('errors').setAttribute('aria-pressed',String(alerts));render();};
 list(0);
})();