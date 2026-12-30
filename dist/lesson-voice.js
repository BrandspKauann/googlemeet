(() => {
 const field=document.createElement('label');
 field.id='lessonVoiceToggle';field.hidden=true;
 field.innerHTML='<span>Quem pode ver a tradução?</span><select id="captionsAudience"><option value="all">Todos os participantes</option><option value="teacher">Somente a professora</option><option value="off">Ninguém (desativar)</option></select><small role="status"></small>';
 const audience=field.querySelector('select'),notice=field.querySelector('small');
 document.querySelector('.room-actions').append(field);
 const hint=document.createElement('p');hint.id='lessonVoicePolicy';hint.className='settings-help';hint.setAttribute('role','status');document.querySelector('.livebox').prepend(hint);
 let hooks={},current,busy=false;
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
   if(current)display();
  }catch{
   if(!current)return;
   audience.value=selection();
   notice.textContent='Não foi possível alterar a tradução. Tente novamente.';
  }finally{busy=false;audience.disabled=!current||!!current.ending;}
 };
 window.lessonVoice={configure:value=>hooks=value,sync(state){
  const old=current&&selection();current=state;
  const teacher=state.you.role==='teacher';
  field.hidden=!teacher||state.you.status!=='accepted'||state.ended;
  audience.disabled=busy||state.ending;
  if(!busy&&teacher&&old!==selection())display();
  hint.textContent=selection()!=='off'?'Ligue o microfone para transcrever e traduzir.':'A professora desligou a transcrição e a tradução. O microfone continua disponível para conversar.';
 },close(){current=null;}};
})();
