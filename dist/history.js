(() => {
 const $=id=>document.getElementById(id);
 const zh=localStorage.getItem('aulaInterfaceLanguage')==='zh';
 const tr=(pt,cn)=>zh?cn:pt;
 document.documentElement.lang=zh?'zh-CN':'pt-BR';
 const date=at=>new Date(at).toLocaleString(zh?'zh-CN':'pt-BR');
 const messages={
  mic_device:['Microfone identificado','已识别麦克风'],
  mic_ended:['O navegador encerrou a captura do microfone','浏览器已停止采集麦克风'],
  mic_permission:['Acesso ao microfone negado','麦克风权限被拒绝'],
  mic_missing:['Microfone não encontrado ou incompatível','找不到麦克风或设备不兼容'],
  mic_busy:['O sistema não conseguiu abrir o microfone. Verifique se está ocupado.','系统无法打开麦克风，请检查设备是否被占用。'],
  mic_muted:['Captura suspensa pelo dispositivo ou navegador','设备或浏览器暂停了采集'],
  mic_resumed:['Captura retomada','采集已恢复'],
  mic_test_quiet:['Teste sem som claro. Confira se a pessoa falou.','测试未检测到明显声音，请确认是否说话。'],
  mic_test_error:['Teste do microfone indisponível','麦克风测试不可用'],
  mic_test_ok:['Teste local detectou som','本地测试检测到声音'],
  audio_path:['Amostra da chamada','通话采样'],
  audio_report:['Participante marcou falha de áudio','参与者标记了音频故障'],
  audio_retry:['Reconexão solicitada no painel','已在设置中请求重新连接'],
  send_stall:['Som captado sem avanço dos pacotes enviados','检测到声音但发送包数未增加'],
  send_resumed:['Envio de áudio retomado','音频发送已恢复'],
  receive_stall:['Sem novos pacotes de áudio com microfone remoto ligado','对方麦克风已开启，但未收到新音频包'],
  receive_resumed:['Recebimento de áudio retomado','音频接收已恢复'],
  playback_stall:['Pacotes recebidos com reprodução parada ou sem volume','收到音频包，但未播放或音量为零'],
  playback_resumed:['Reprodução retomada','已恢复播放'],
  audio_loss:['Perda persistente de pacotes de áudio recebidos (≥ 10%)','接收音频持续丢包（≥ 10%）'],
  loss_cleared:['Perda de pacotes abaixo de 10%','丢包率下降至10%以下'],
  rtc_restart:['Tentativa de reconexão','尝试重新连接'],
  rtc_disconnected:['Conexão da chamada interrompida','通话连接中断'],
  rtc_signal_error:['Erro ao negociar ou atualizar a conexão','协商或更新连接失败'],
  rtc_path_failed:['Rotas de rede no momento da falha','故障时的网络路径'],
  rtc_turn_error:['Não foi possível obter o servidor de retransmissão','无法获取中继服务器'],
  rtc_relay:['Conexão via retransmissor TURN','通过 TURN 中继连接'],
  audio_blocked:['O navegador não iniciou a reprodução do áudio','浏览器未能播放音频'],
  audio_playing:['Reprodutor de áudio iniciado','音频播放器已启动'],
  stats_error:['Medições da chamada indisponíveis','无法读取通话统计'],
  deck_loaded:['Material aberto','课件已打开'],deck_failed:['Erro ao abrir material','课件打开失败'],deck_limit:['Limite do material excedido','课件超出限制'],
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
 const people=new Map(),devices=new Map();
 const yesNo=n=>n===1?tr('sim','是'):n===0?tr('não','否'):'—';
 function evidence(d){
  const lines=[];
  if(d.peer)lines.push(tr('Outra ponta','对方')+' · '+(people.get(d.peer)||d.peer));
  if(d.remoteMic)lines.push(tr('Microfone remoto','对方麦克风')+' · '+(devices.get(d.peer+d.remoteMic)||'#'+d.remoteMic));
  if(d.mic)lines.push(tr('Microfone local','本地麦克风')+' · '+(devices.get(d.actor+d.mic)||'#'+d.mic));
  if(d.elapsedMs)lines.push(tr('Duração observada','观察时长')+' · '+Math.round(d.elapsedMs/1000)+' s');
  if(d.code==='rtc_path_failed'){
   if(d.iceFailed)lines.push(tr('ICE não conseguiu estabelecer a rota de mídia.','ICE 无法建立媒体路径。'));
   if(d.dtlsFailed)lines.push(tr('A conexão segura de mídia (DTLS) falhou.','媒体安全连接（DTLS）失败。'));
   if(d.failedPairs)lines.push(tr('Pares de rotas que falharam','失败的候选路径对')+' · '+d.failedPairs);
   lines.push(tr('Opção TURN local / remota nas estatísticas','统计中的本地 / 远端 TURN 候选')+' · '+yesNo(d.localRelay)+' / '+yesNo(d.remoteRelay));
  }
  if(d.intervalMs){
   lines.push(tr('Pacotes enviados / recebidos / perdidos','已发送 / 已接收 / 已丢失的数据包')+' ('+Math.round(d.intervalMs/1000)+' s) · '+[d.tx,d.rx,d.lost].map(n=>n??'—').join(' / '));
   lines.push(tr('Microfone local / remoto ligado','本地 / 对方麦克风开启')+' · '+yesNo(d.micEnabled)+' / '+yesNo(d.remoteEnabled));
   lines.push(tr('Sinal captado / recebido','采集 / 接收信号')+' · '+yesNo(d.captureSignal)+' / '+yesNo(d.receivedSignal));
   lines.push(tr('Reprodutor ativo','播放器运行中')+' · '+yesNo(d.playing)+' · TURN · '+yesNo(d.relay));
  }
  return lines;
 }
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
   const diag=mode==='logs',warn=diag&&data.alert;
   if(warn)errors++;
   if(diag&&alerts&&!warn)continue;
   const title=diag?(messages[data.code]?.[+zh]||data.code):data.name;
   const details=diag?[data.role==='teacher'?tr('Professora','老师'):tr('Aluno','学生'),people.get(data.actor)||data.actor,data.source||data.language,data.target?'→ '+data.target:'',data.seq?'#'+data.seq:'',data.count?'×'+data.count:''].filter(Boolean).join(' · '):data.language;
   const lines=diag?[
    ...evidence(data),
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
   const decrypt=await window.roomSecurity.openHistory(selected.id).catch(()=>null);
   const names=new Map(),labels=new Map();
   if(request!==version)return;
   if(!logs&&!decrypt)return set('note','A chave da aula não está neste navegador. Abra no perfil usado para criar a sala. O diagnóstico continua disponível.','此浏览器没有课堂密钥。请在创建课堂时使用的浏览器中打开。技术诊断仍然可用。');
   let cursor='0',more=true,unreadable=0;
   const rows=[];
   while(more){
    const page=await get('/'+selected.id+'/'+next+'?after='+cursor);
    if(request!==version)return;
    for(const row of page.rows){
     if(logs){
      names.set(row.actor,row.name);
      for(const {device,...e} of row.events){
       if(decrypt&&device&&e.code==='mic_device')try{
        const value=await decrypt({memberId:row.member,clientId:'mic-'+e.mic,payload:device});
        if(value.kind==='device')labels.set(row.actor+e.mic,value.text.slice(0,96));
       }catch{}
       rows.push({...e,actor:row.actor,role:row.role,language:row.language,receivedAt:row.received_at});
      }
     }
     else try{rows.push(await decrypt(row));}catch{unreadable++;}
     cursor=row.cursor;
    }
    more=page.more;
   }
   if(request!==version)return;
   items=rows.sort((a,b)=>new Date(a.at)-new Date(b.at));
   people.clear();devices.clear();
   for(const [id,name] of names)people.set(id,name);
   for(const [id,name] of labels)devices.set(id,name);
   if(logs){
    // A peer's microphone belongs to the sender. Correlate only within an active interval.
    const on=new Map();
    for(const e of items){
     if(e.code==='mic_on'&&e.mic)on.set(e.actor,e.mic);
     if(['join','leave','mic_off','mic_ended'].includes(e.code))on.delete(e.actor);
     if(e.peer&&on.has(e.peer)&&e.remoteEnabled!==0)e.remoteMic=on.get(e.peer);
    }
    $('out').disabled=!items.length;
    if(items.length)$('note').textContent=tr('Últimos 30 dias. Horário local','最近30天。当地时间')+' ('+Intl.DateTimeFormat().resolvedOptions().timeZone+'). '+tr('Traço indica dado indisponível. O relatório omite nomes, falas e áudio.','横线表示无数据。报告不含姓名、发言或音频。')+(decrypt?'':tr(' Sem a chave da aula, os microfones aparecem por código.',' 没有课堂密钥时仅显示麦克风编号。'));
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
    if(r.has_alerts)btn.className='has-alerts';
    btn.append(node('small',date(r.started_at)+' · '+r.total+tr(' registros',' 条记录')+(r.has_alerts?tr(' · ⚠ Com alertas',' · ⚠ 有提醒'):'')));
    btn.onclick=()=>{room=r;open(r.has_alerts?'logs':'texts');};$('list').append(btn);
   }
   $('prev').disabled=!offset;$('next').disabled=!data.more;
   room=data.rooms[0];if(room)open(room.has_alerts?'logs':'texts');else set('note','Nenhuma aula encontrada.','暂无课堂。');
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
