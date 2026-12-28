(() => {
 const field=document.createElement('label');
 field.id='lessonVoiceToggle';field.hidden=true;
 field.innerHTML='<span>Quem pode ver a tradução?</span><select id="captionsAudience"><option value="all">Todos os participantes</option><option value="teacher">Somente a professora</option><option value="off">Ninguém (desativar)</option></select><small role="status"></small>';
 const audience=field.querySelector('select'),notice=field.querySelector('small');
 document.querySelector('.room-actions').append(field);
 const hint=document.createElement('p');hint.id='lessonVoicePolicy';hint.className='settings-help';hint.setAttribute('role','status');document.querySelector('.livebox').prepend(hint);
 const usage=document.createElement('details');usage.id='lessonUsage';usage.hidden=true;usage.innerHTML='<summary>Consumo da tradução</summary><p id="lessonUsageStatus" role="status">O valor aparece após a conclusão das sessões de voz.</p><button type="button" id="refreshLessonUsage">Atualizar consumo</button><small>Valores em dólar, informados pela Soniox para sessões finalizadas desta sala. Sessões em andamento ainda não entram no total. Silêncio com o serviço conectado pode ser cobrado.</small>';document.querySelector('.livebox').append(usage);
 let hooks={},current,busy=false,timer;
 async function refresh(){if(!current||current.you.role!=='teacher'||!usage.open)return;const control=document.getElementById('refreshLessonUsage');control.disabled=true;try{const data=await hooks.usage();if(data.available===false)throw Error(data.message||'Consumo indisponível no momento.');const amount=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'USD',minimumFractionDigits:4,maximumFractionDigits:6}).format(data.costUsd);document.getElementById('lessonUsageStatus').textContent='Total confirmado: '+amount+' · '+data.sessions+' sessão(ões) · '+Math.round(data.audioMs/60000)+' min de áudio.'+(data.partial?' Consulta parcial; confira o painel Soniox.':'');}catch(error){document.getElementById('lessonUsageStatus').textContent=error.message||'Não foi possível consultar o consumo.';}finally{control.disabled=false;}}
 usage.addEventListener('toggle',()=>{clearInterval(timer);if(usage.open){refresh();timer=setInterval(refresh,30000);}});document.getElementById('refreshLessonUsage').onclick=refresh;
 function selection(){
  return current.lesson?.captionsEnabled===false?'off':current.lesson?.captionsAudience||'all';
 }
 function display(){
  const value=selection();
  audience.value=value;
  notice.textContent=value==='teacher'?'Só você vê as falas e traduções. Os alunos podem usar o chat.':
    value==='off'?'Transcrição e tradução desligadas para todos.':'Todos podem acompanhar a conversa traduzida.';
 }
 audience.onchange=async()=>{
  if(busy||current?.you.role!=='teacher')return;
  const value=audience.value;
  busy=true;audience.disabled=true;notice.textContent='Salvando…';
  try{
   await hooks.save(value==='off'?{captionsEnabled:false}:{captionsEnabled:true,captionsAudience:value});
   display();
  }catch(error){
   audience.value=selection();
   notice.textContent=error.message||'Não foi possível alterar a tradução.';
  }finally{busy=false;audience.disabled=!!current.ending;}
 };
 window.lessonVoice={configure:value=>hooks=value,sync(state){
  const old=current&&selection();current=state;
  const teacher=state.you.role==='teacher';
  field.hidden=!teacher||state.you.status!=='accepted'||state.ended;
  audience.disabled=busy||state.ending;
  if(!busy&&teacher&&old!==selection())display();
  usage.hidden=!teacher;
  hint.textContent=selection()!=='off'?'Ligue o microfone para transcrever e traduzir.':'A professora desligou a transcrição e a tradução. O microfone continua disponível para conversar.';
 },close(){clearInterval(timer);usage.open=false;}};
})();
