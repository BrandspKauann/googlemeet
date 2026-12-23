(() => {
  const el=id=>document.getElementById(id);
  const icon=(path,size=18)=>`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
  const sparkle=icon('M10 3c1 7 2 8 9 9-7 1-8 2-9 9-1-7-2-8-9-9 7-1 8-2 9-9zM19 2v5m-2.5-2.5h5',22);
  const button=document.createElement('button');
  button.id='beautyButton';button.type='button';button.hidden=true;button.textContent='Filtros';
  button.setAttribute('aria-controls','beautyDialog');
  button.setAttribute('aria-expanded','false');
  button.setAttribute('aria-pressed','false');
  document.querySelector('.room-actions').prepend(button);

  const dialog=document.createElement('section');
  dialog.id='beautyDialog';dialog.hidden=true;dialog.setAttribute('aria-labelledby','beautyTitle');
  dialog.innerHTML=`
    <div class="filter-heading">
      ${sparkle}<h2 id="beautyTitle">Filtros da câmera</h2>
      <button type="button" aria-label="Recursos e diagnóstico" title="Recursos e diagnóstico" id="beautySupport" aria-expanded="false" aria-controls="beautyTools">${icon('M5 12h.1M12 12h.1M19 12h.1',22)}</button>
      <button type="button" aria-label="Fechar ajustes de beleza" id="closeBeauty">${icon('m6 6 12 12M18 6 6 18')}</button>
    </div>
    <div class="filter-scroll" id="beautyScroll">
      <div id="beautyTools" hidden>
        <p class="beauty-privacy">O filtro é processado neste dispositivo. A outra pessoa vê o efeito, inclusive quando você compara com o original.</p>
        <p id="beautyStatus" role="status">Porcelana ativado. Ligue a câmera para aplicar o filtro.</p>
        <button type="button" id="beautyDownload">Baixar recursos do filtro</button>
        <button type="button" id="beautyRetry" hidden>Tentar ativar novamente</button>
        <button type="button" id="beautyReinstall">Reinstalar filtro</button>
        <button type="button" id="beautyDiagnostics">Copiar diagnóstico</button>
      </div>
      <div class="filter-preview" id="beautyInset" hidden>
        <video id="beautyInsetVideo" autoplay muted playsinline></video>
        <span id="beautyInsetLabel">Original</span>
      </div>
      <div id="beautyPlaceholder">Ligue a câmera para ver a prévia.</div>
      <label class="filter-heading-line" for="beautyEnabled"><span>Filtro de beleza</span><input id="beautyEnabled" type="checkbox" role="switch"></label>
      <div class="filter-presets" role="group" aria-label="Estilos de beleza">
        <button type="button" data-beauty-preset="porcelain">Porcelana</button>
        <button type="button" data-beauty-preset="natural">Natural</button>
        <button type="button" data-beauty-preset="douyin">Douyin</button>
      </div>
      <div id="beautySliders"></div>
      <div id="beautyBlur"></div>
    </div>
    <div class="filter-actions">
      <button id="resetBeauty" type="button">${icon('m8 4-5 5 5 5m-5-5h12a5.5 5.5 0 010 11h-4',16)}<span>Restaurar</span></button>
      <button id="beautyCompare" type="button" aria-pressed="false">${icon('M12 2v20M9 4H5a2 2 0 00-2 2v12a2 2 0 002 2h4M15 4h4a2 2 0 012 2v12a2 2 0 01-2 2h-4',16)}<span id="beautyCompareLabel">Ver original</span></button>
      <button id="beautyDone" type="button">${icon('m4 12 5 5L20 6',16)}<span>Pronto</span></button>
    </div>`;
  document.querySelector('.room').prepend(dialog);
  const blurButton=el('backgroundBlur');
  if(blurButton)el('beautyBlur').append(blurButton,el('backgroundBlurControls'));

  // A segunda prévia pertence só ao vídeo local. Comparar nunca troca a faixa publicada.
  const tag=document.createElement('button');
  tag.id='beautyPresetTag';tag.type='button';tag.hidden=true;
  tag.innerHTML=sparkle+'<span id="beautyPresetLabel"></span>';
  tag.setAttribute('aria-controls','beautyDialog');tag.title='Filtros da câmera';
  const original=document.createElement('div');
  original.id='beautyOriginal';original.hidden=true;
  original.innerHTML='<video id="beautyPreview" autoplay muted playsinline></video><span id="beautyPreviewLabel">Somente você vê o original.</span>';
  el('selfTile').append(original,tag);
  const controls=[['smooth','Suavizar pele'],['bright','Luminosidade'],['slim','Contorno do rosto'],['eyes','Realçar olhos'],['blush','Tom rosado'],['lipstick','Batom suave'],['nose','Contorno do nariz']];
  const labels={porcelain:'Porcelana',natural:'Natural',douyin:'Douyin',custom:'Personalizado'};
  const base={texture:72,even:12,radius:35,sharpen:16,eyeBright:8,underEye:8,warmth:2,vibrance:3,contrast:0,glow:0,vignette:0,grain:0,slim:0,eyes:0,nose:0,chin:0,lips:0};
  const presets={natural:{...base,smooth:22,bright:5,blush:6,lipstick:0},douyin:{...base,smooth:40,bright:12,blush:16,lipstick:14},porcelain:{...base,smooth:45,bright:10,blush:12,lipstick:10,slim:12,eyes:10}};
  let values={...presets.porcelain},preset='porcelain',enabled=true,teacher=false,raw=null,onStream=null,pipeline=null,generation=0,comparing=false,preparation,configuredRoom,reinstalling=false,applying=0;
  let preferenceKey='';
  function safeValues(saved){const next={...presets.porcelain};for(const key of Object.keys(next)){const number=Number(saved?.[key]);if(Number.isFinite(number))next[key]=Math.max(0,Math.min(100,number));}for(const key of ['slim','eyes','nose','chin','lips'])next[key]=0;return next;}
  function remember(){if(!preferenceKey)return;try{sessionStorage.setItem(preferenceKey,JSON.stringify({enabled,preset,values:safeValues(values)}));}catch{}}
  function restore(state){preferenceKey='aula-beauty-v3:'+state.id+':'+state.you.id;enabled=true;preset='porcelain';values={...presets.porcelain};}

  let staged=false;
  for(const [key,label]of controls){
    const row=document.createElement('label');
    row.className='filter-range';row.htmlFor='beauty-'+key;row.textContent=label;
    const out=document.createElement('output');out.id='beauty-value-'+key;out.setAttribute('for',row.htmlFor);row.append(out);
    const input=document.createElement('input');
    input.type='range';input.id='beauty-'+key;input.min='0';input.max='100';input.step='1';
    input.oninput=()=>{values[key]=Number(input.value);preset='custom';comparing=false;staged=!raw;remember();sync()};
    row.append(input);el('beautySliders').append(row);
  }
  function sync(){
    el('beautyEnabled').disabled=reinstalling||applying>0;
    el('beautyReinstall').disabled=reinstalling;
    el('beautyRetry').hidden=enabled||!raw;
    pipeline?.setValues?.({...values});
    el('beautyEnabled').checked=enabled;
    button.setAttribute('aria-pressed',String(enabled));
    for(const [key]of controls){
      const input=el('beauty-'+key);
      input.value=values[key];input.disabled=!enabled;
      input.style.setProperty?.('--percent',values[key]+'%');
      el('beauty-value-'+key).value=values[key]+'%';
    }
    for(const b of dialog.querySelectorAll('[data-beauty-preset]')){
      b.disabled=reinstalling;
      b.setAttribute('aria-pressed',String(enabled&&b.dataset.beautyPreset===preset));
    }
    preview();
  }
  function localVideo(video,stream){
    if(video.srcObject===stream)return;
    video.srcObject=stream;
    if(stream)video.play().catch(()=>{});
  }
  function preview(){
    const open=!dialog.hidden;
    const blurred=window.backgroundBlur?.enabled?.();
    const visible=el('selfVideo').srcObject;
    const needInset=open&&raw&&(el('meeting').classList?.contains('presenting')||!el('selfTile').getClientRects?.().length||window.matchMedia?.('(max-width:800px)').matches);
    if(!enabled&&!blurred)comparing=false;
    original.hidden=!(open&&comparing&&raw&&!needInset);
    localVideo(el('beautyPreview'),original.hidden?null:raw);
    const inset=needInset?(comparing?raw:visible):null;
    el('beautyInset').hidden=!inset;
    localVideo(el('beautyInsetVideo'),inset);
    el('beautyInsetLabel').textContent=comparing?'Original':enabled?labels[preset]:'Sem filtro';
    el('beautyPlaceholder').hidden=!!raw;
    el('beautyCompare').disabled=!raw||(!enabled&&!blurred);
    el('beautyCompareLabel').textContent=comparing?'Ver efeito':'Ver original';
    el('beautyCompare').setAttribute('aria-pressed',String(comparing));
    tag.hidden=!raw||button.hidden||button.disabled;
    tag.disabled=button.disabled;
    el('beautyPresetLabel').textContent=comparing?'Original':enabled&&pipeline?labels[preset]:'Sem filtro';
  }
  function support(open){
    el('beautyTools').hidden=!open;
    el('beautySupport').setAttribute('aria-expanded',String(open));
    if(open)el('beautyScroll').scrollTop=0;
  }
  function setPanel(open){
    if(open&&(!teacher||button.disabled))return;
    const wasOpen=!dialog.hidden;
    dialog.hidden=!open;
    el('meeting').classList?.toggle('filters-open',open);
    button.setAttribute('aria-expanded',String(open));
    tag.setAttribute('aria-expanded',String(open));
    comparing=false;
    preview();
    if(open){
      el('beautyScroll').scrollTop=0;
      el('closeBeauty').focus?.({preventScroll:true});
    }else if(wasOpen)button.focus?.({preventScroll:true});
  }
  function selectStyle(next){
    const restart=!enabled;
    enabled=true;comparing=false;staged=!raw;
    preset=next;values={...presets[next]};remember();sync();
    if(restart)apply();
  }
  window.addEventListener?.('resize',()=>{if(!dialog.hidden)preview()});
  el('selfVideo').addEventListener?.('playing',()=>{if(!dialog.hidden)preview()});
  if(window.MutationObserver)new MutationObserver(()=>{
    if(!dialog.hidden)preview();
  }).observe(el('meeting'),{attributes:true,attributeFilter:['class']});
  const status=text=>{const clean=text.replaceAll('OpenMakeupSDK','filtro de beleza').replaceAll('GPUPixel','filtro de beleza');if(el('beautyStatus').textContent!==clean)el('beautyStatus').textContent=clean;};
  el('beautyReinstall').onclick=async()=>{
    if(reinstalling)return;reinstalling=true;enabled=false;comparing=false;sync();
    try{await apply();status('Limpando os recursos antigos do filtro…');const {resetBeautyResources,downloadBeauty}=await import('/beauty-cache.js?v=20261118-face1');await resetBeautyResources();await downloadBeauty(percent=>status('Reinstalando filtro: '+percent+'%'));enabled=true;await apply();}
    catch(error){status(error.message+' Sua câmera continua sem efeito.');}
    finally{reinstalling=false;sync();}
  };
  el('beautyDiagnostics').onclick=async()=>{const b=el('beautyDiagnostics');try{await navigator.clipboard.writeText(JSON.stringify(window.beautyDiagnostics?.()||{status:el('beautyStatus').textContent},null,2));b.textContent='Diagnóstico copiado';setTimeout(()=>b.textContent='Copiar diagnóstico',1800);}catch{status('Não foi possível copiar o diagnóstico.');}};
  el('beautyRetry').onclick=()=>{enabled=true;comparing=false;apply()};
  el('beautyDownload').onclick=async()=>{const b=el('beautyDownload');b.disabled=true;try{status('Baixando recursos do filtro…');const {downloadBeauty}=await import('/beauty-cache.js?v=20261118-face1');await downloadBeauty(percent=>status('Baixando recursos do filtro: '+percent+'%'));status('Recursos baixados. Ligue a câmera ou clique em Tentar ativar novamente.');}catch(error){status(error.message)}finally{b.disabled=false}};
  tag.onclick=button.onclick=()=>setPanel(dialog.hidden);
  el('beautyDone').onclick=el('closeBeauty').onclick=()=>setPanel(false);
  el('beautySupport').onclick=()=>support(el('beautyTools').hidden);
  el('beautyCompare').onclick=()=>{
    comparing=!comparing;preview();
    if(!el('beautyInset').hidden)el('beautyScroll').scrollTop=0;
  };
  for(const b of dialog.querySelectorAll('[data-beauty-preset]'))b.onclick=()=>selectStyle(b.dataset.beautyPreset);
  el('resetBeauty').onclick=()=>{
    selectStyle('porcelain');
    window.backgroundBlur?.reset?.();
    preview();
  };
  el('beautyEnabled').onchange=()=>{
    enabled=el('beautyEnabled').checked;comparing=false;staged=!raw;
    remember();sync();apply();
  };
  async function createPipeline(input,ticket){
    preparation?.abort();const controller=new AbortController();preparation=controller;
    return window.createBeauty(input,{...values},status,error=>{if(ticket===generation)recover(error)},()=>ticket!==generation,controller.signal);
  }
  async function recover(error){const original=raw,old=pipeline;pipeline=null;generation++;enabled=false;try{if(original&&onStream)await onStream(original)}catch{}finally{preparation?.abort();old?.stop();comparing=false;sync();support(true);status((error.message||'Filtro indisponível.')+' Sua câmera continua sem efeito.')}}
  async function apply(){if(pipeline&&enabled&&raw&&teacher)return;const ticket=++generation;applying++;el('beautyEnabled').disabled=true;try{
    if(!enabled||!raw||!teacher){preparation?.abort();const old=pipeline;pipeline=null;if(old&&raw&&onStream)await onStream(raw);old?.stop();if(ticket===generation)status(enabled?'Efeito selecionado. Ligue a câmera para aplicar.':'Desligado. Sua câmera continua original.');return}
    if(pipeline)return;
    status('Preparando efeito de beleza… Sua câmera original continua na chamada.');const next=await createPipeline(raw,ticket);if(!next)return;if(ticket!==generation){next.stop();return}pipeline=next;if(onStream)await onStream(next.stream);
  }catch(error){if(ticket===generation)await recover(error)}finally{applying--;sync()}}
  window.beautyCamera={
    configure(state){
      teacher=state.you.status==='accepted';
      const roomKey=state.id+':'+state.you.id;
      const disabled=!!state.ended||!!state.ending||!teacher;
      button.hidden=!teacher;
      button.disabled=disabled;
      if(teacher&&configuredRoom!==roomKey){configuredRoom=roomKey;staged=false;restore(state);sync()}
      if(disabled&&!dialog.hidden)setPanel(false);
      tag.hidden=disabled||!raw;
    },
    async attach(stream,callback){
      if(raw!==stream&&!staged){enabled=true;preset='porcelain';values={...presets.porcelain}}
      staged=false;
      if(raw&&raw!==stream){generation++;preparation?.abort();pipeline?.stop();pipeline=null;}
      raw=stream;onStream=callback;comparing=false;sync();
      if(teacher)await apply();preview();
    },
    detach(){
      generation++;preparation?.abort();preparation=null;pipeline?.stop();pipeline=null;
      raw=null;onStream=null;comparing=false;el('beautyEnabled').disabled=false;
      preview();status(enabled?'Efeito selecionado. Ligue a câmera para aplicar.':'Desligado. Sua câmera continua original.');
    },
    refreshPreview:preview,
    closePanel(){setPanel(false)},
    close(){this.detach();setPanel(false)}
  };
  sync();
})();
