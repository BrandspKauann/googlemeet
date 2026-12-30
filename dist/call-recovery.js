(() => {
  // Only the original offerer negotiates. Both sides can request recovery.
  function attach({pc,tile,info,audio,initiator,playCamera,valid,announce,restart,peer}) {
    let alert='',timer,attempts=0,lastAttempt=-Infinity,closed=false,busy=false,playing=false;
    const note=code=>window.classDiagnostics?.note(code,{peer});
    async function failedRoute(){
      const facts={peer,iceFailed:Number(pc.iceConnectionState==='failed')};
      try{
        const stats=await pc.getStats(),seen=new Set();
        for(const item of stats.values()){
          if(item.type==='transport'&&item.dtlsState==='failed')facts.dtlsFailed=1;
          if(item.type==='candidate-pair'&&item.state==='failed')facts.failedPairs=(facts.failedPairs||0)+1;
          if(item.type==='local-candidate'||item.type==='remote-candidate'){
            const side=item.type==='local-candidate'?'localRelay':'remoteRelay';
            seen.add(side);if(item.candidateType==='relay')facts[side]=1;
          }
        }
        for(const key of seen)facts[key]??=0;
      }catch{}
      if(alive())window.classDiagnostics?.fault?.('rtc_path_failed',facts);
    }
    const alive=()=>!closed&&pc.connectionState!=='closed'&&valid();
    function action(text) {
      const button=document.createElement('button');
      button.type='button';button.textContent=text;button.hidden=true;
      button.className='call-retry';tile.append(button);
      return button;
    }
    const reconnect=action('Reconectar chamada'),unlock=action('Ativar som da chamada');
    function play(){
      if(!alive()||!audio.srcObject||playing||(!audio.paused&&!audio.ended))return;
      playing=true;
      audio.play().then(()=>{
        if(!alive())return;
        unlock.hidden=true;note('audio_playing');
      }).catch(error=>{
        if(!alive()||error.name==='AbortError')return;
        if(unlock.hidden)note('audio_blocked');
        unlock.hidden=false;
      }).finally(()=>{playing=false});
    }
    unlock.onclick=play;
    function schedule(ms){
      if(timer||busy||!initiator||attempts>=2||!alive())return;
      timer=setTimeout(()=>{timer=null;void request(false)},ms);
    }
    async function request(manual=true){
      if(!alive()||busy||Date.now()-lastAttempt<4000)return false;
      if(!manual&&pc.connectionState==='connected')return false;
      clearTimeout(timer);timer=null;
      lastAttempt=Date.now();busy=true;attempts++;
      reconnect.disabled=true;
      if(pc.connectionState!=='connected')info.textContent='Reconectando…';
      note('rtc_restart');
      try{return (await restart())!==false}
      catch{if(alive()){note('rtc_signal_error');reconnect.hidden=false;}return false}
      finally{
        busy=false;reconnect.disabled=false;
        if(alive()&&pc.connectionState==='connected'){
          attempts=0;
          info.textContent='Conectado';
        }else if(alive()){
          reconnect.hidden=false;
          schedule(12000);
        }
      }
    }
    reconnect.onclick=()=>request();
    async function checkRoute(){
      try{
        const stats=await pc.getStats();
        for(const item of stats.values()){
          if(item.type!=='transport'||!item.selectedCandidatePairId)continue;
          const pair=stats.get(item.selectedCandidatePairId);
          if(pair&&[pair.localCandidateId,pair.remoteCandidateId].some(id=>stats.get(id)?.candidateType==='relay')){
            note('rtc_relay');return;
          }
        }
      }catch{}
    }
    function changed(){
      if(!alive())return;
      const state=pc.connectionState;
      tile.classList.toggle('connected',state==='connected');
      if(state==='connected'){
        clearTimeout(timer);timer=null;attempts=0;
        if(alert){announce('',alert);alert='';}
        reconnect.hidden=true;info.textContent='Conectado';note('rtc_connected');
        play();playCamera();void checkRoute();
      }else if(state==='failed'||state==='disconnected'){
        if(state==='disconnected')note('rtc_disconnected');
        info.textContent=state==='failed'?'Falha de conexão':'Reconectando…';
        if(state==='failed'){
          note('rtc_failed');reconnect.hidden=false;
          void failedRoute();
          alert=document.documentElement.lang.startsWith('zh')?
            '通话连接失败。请点击“重新连接通话”。':'Falha no áudio e vídeo. Use “Reconectar chamada”.';
          announce(alert);
        }
        schedule(state==='failed'?1000:5000);
      }else info.textContent='Conectando…';
    }
    pc.onconnectionstatechange=changed;
    return {play,request,close(){closed=true;clearTimeout(timer);pc.onconnectionstatechange=null;}};
  }
  window.callRecovery={attach};
})();
