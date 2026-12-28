// Local presentation preferences. Never change the shared stream or another participant's view.
(() => {
  'use strict';
  const el=id=>document.getElementById(id),meeting=el('meeting'),stage=el('screenStage');
  const caption=el('essentialConversation'),heading=caption.querySelector('.caption-heading');
  const full=el('screenFullscreen'),camera=el('focusScreen'),cc=el('essentialCC');
  const external=el('floatingCaption'),chat=el('essentialChat');
  const has=name=>meeting.classList.contains(name);
  const set=(name,value)=>meeting.classList.toggle(name,!!value);
  const setChat=value=>window.essentialRoom.setChat(value);
  const name=(button,value)=>{button.title=value;button.setAttribute('aria-label',value);};
  const makeButton=(id,label,icon)=>{
    const b=document.createElement('button');b.type='button';b.id=id;b.className='chat-action';
    b.innerHTML='<svg class="chat-icon" viewBox="0 0 24 24" aria-hidden="true">'+icon+'</svg>';
    name(b,label);return b;
  };
  const float=makeButton('floatTranslation','Flutuar tradução','<rect x="2" y="4" width="20" height="16" rx="3"/><rect x="11" y="11" width="8" height="6" rx="1" fill="currentColor"/>');
  const grip=makeButton('resizeTranslation','Redimensionar tradução','<path d="M5 19 19 5m-7 14 7-7"/>');
  heading.append(float);caption.append(grip);
  let before=null,native=false,idle,box,drag,companionCollapsed=false,manualBox=false;
  const clamp=(n,min,max)=>Math.max(min,Math.min(n,max));
  function position(){
    if(!has('caption-float')||has('chat-closed')||stage.hidden)return;
    const w=meeting.clientWidth,h=meeting.clientHeight;
    if(!w||!h)return;
    const gap=10;
    if(!manualBox){
      const bottomGap=before?68:94;
      const portrait=h>w;
      const height=portrait?Math.min(300,Math.max(220,(h-w*9/16)/2-bottomGap-5)):310;
      box={x:16,y:h-height-bottomGap,w:portrait?w-20:Math.min(w*.36,380),h:height};
    }
    box.w=clamp(box.w,Math.min(300,w-2*gap),w-2*gap);
    box.h=clamp(box.h,Math.min(220,h-2*gap),h-2*gap);
    box.x=clamp(box.x,gap,w-box.w-gap);box.y=clamp(box.y,gap,h-box.h-gap);
    for(const key of ['x','y','w','h'])caption.style.setProperty('--float-'+key,Math.round(box[key])+'px');
  }
  function floatMode(on){
    set('caption-float',on);
    float.setAttribute('aria-pressed',String(on));
    name(float,on?'Fixar na lateral':'Flutuar tradução');
    if(on){heading.title='Mover tradução';position();}
    else heading.removeAttribute('title');
  }
  float.onclick=()=>floatMode(!has('caption-float'));
  function adjust(start,resize,dx,dy){
    const w=meeting.clientWidth,h=meeting.clientHeight;
    manualBox=true;
    if(resize){
      box.w=Math.min(w-start.x-10,start.w+dx);box.h=Math.min(h-start.y-10,start.h+dy);
    }else{box.x=start.x+dx;box.y=start.y+dy;}
    position();
  }
  for(const handle of [heading,grip]){
    handle.addEventListener('pointerdown',e=>{
      if(!has('caption-float')||!box||e.button!==0||(handle===heading&&e.target.closest('button,select,input')))return;
      e.preventDefault();handle.setPointerCapture(e.pointerId);
      drag={id:e.pointerId,box:{...box},x:e.clientX,y:e.clientY};
    });
    handle.addEventListener('pointermove',e=>{
      if(drag?.id===e.pointerId)adjust(drag.box,handle===grip,e.clientX-drag.x,e.clientY-drag.y);
    });
    handle.addEventListener('lostpointercapture',()=>{drag=null;});
  }
  grip.onkeydown=e=>{
    const delta={ArrowLeft:[-20,0],ArrowRight:[20,0],ArrowUp:[0,-20],ArrowDown:[0,20]}[e.key];
    if(!delta||!box)return;
    e.preventDefault();adjust({...box},!e.shiftKey,...delta);
  };
  function cameraMode(hide){
    set('screen-focused',hide);
    const text=hide?'Mostrar câmeras':before?'Ocultar câmeras':'Expandir tela';
    camera.textContent=text;name(camera,text);camera.setAttribute('aria-pressed',String(hide));
  }
  function updateFull(){
    const text=before?'Sair da tela cheia':'Tela cheia';
    full.textContent=text;name(full,before?text:'Tela cheia do material');
    full.setAttribute('aria-pressed',String(!!before));
  }
  function wake(){
    if(!before)return;
    set('material-idle',false);clearTimeout(idle);
    idle=setTimeout(()=>{if(before)set('material-idle',true);},3000);
  }
  function exit(){
    if(!before)return;
    const prev=before;before=null;native=false;
    clearTimeout(idle);set('material-full',false);set('material-idle',false);
    cameraMode(!stage.hidden&&prev.focus);
    floatMode(!stage.hidden&&prev.float);
    setChat(prev.chat&&!has('captions-hidden')&&!companionCollapsed);position();
    updateFull();
    if(document.fullscreenElement===meeting)document.exitFullscreen().catch(()=>{});
    if(!stage.hidden)full.focus({preventScroll:true});
  }
  async function toggleFullscreen(){
    if(before){exit();return;}
    if(stage.hidden)return;
    window.beautyCamera?.closePanel();
    const ticket=before={focus:has('screen-focused'),float:has('caption-float'),chat:!has('chat-closed')};
    set('material-full',true);cameraMode(true);
    floatMode(true);setChat(ticket.float&&ticket.chat);position();
    updateFull();wake();
    // CSS also fills the available viewport on browsers without element fullscreen.
    try{
      if(meeting.requestFullscreen){
        await meeting.requestFullscreen();
        if(ticket===before)native=document.fullscreenElement===meeting;
        else if(!before&&document.fullscreenElement===meeting)await document.exitFullscreen();
      }
    }catch{ /* Keep the in-page view and its exit button available. */ }
  }
  document.addEventListener('fullscreenchange',()=>{
    if(!before)return;
    if(document.fullscreenElement===meeting)native=true;
    else if(native)exit();
  });
  document.addEventListener('keydown',e=>{
    if(!before)return;
    if(e.key==='Escape'&&!document.querySelector('dialog[open]'))exit();else wake();
  },true);
  for(const type of ['pointermove','pointerdown','focusin','wheel'])meeting.addEventListener(type,wake,{passive:true,capture:true});
  const resize=()=>{position();wake();};
  new ResizeObserver(resize).observe(meeting);
  cc.addEventListener('click',()=>{if(!has('captions-hidden'))position();});
  chat.addEventListener('click',position);
  function companion(){
    const active=!stage.hidden&&window.lessonCompanion?.active;
    if(active&&!has('chat-closed')){companionCollapsed=true;setChat(false);}
    if(!active&&companionCollapsed){
      companionCollapsed=false;
      if(!has('captions-hidden')){setChat(true);position();}
    }
  }
  new MutationObserver(companion).observe(external,{attributes:true,attributeFilter:['aria-pressed']});
  new MutationObserver(()=>{
    if(stage.hidden){exit();floatMode(false);cameraMode(false);}
    else if(has('captions-hidden'))setChat(false);
    companion();
  }).observe(stage,{attributes:true,attributeFilter:['hidden']});
  updateFull();
  window.materialView={toggleFullscreen,toggleCameras:()=>cameraMode(!has('screen-focused'))};
})();
