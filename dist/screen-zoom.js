(() => {
  const stage=document.getElementById('screenStage'),video=document.getElementById('screenVideo'),stop=document.getElementById('stopScreen');
  const viewport=document.createElement('div');viewport.id='screenViewport';viewport.tabIndex=0;viewport.setAttribute('role','group');viewport.setAttribute('aria-label','Conteúdo compartilhado. Use a roda, dois toques ou dois dedos para ampliar. Arraste para mover. Use zero para ajustar.');
  video.before(viewport);viewport.append(video);
  const toolbar=document.createElement('div');toolbar.id='screenZoom';toolbar.hidden=true;toolbar.setAttribute('role','group');toolbar.setAttribute('aria-label','Zoom do conteúdo compartilhado');
  toolbar.innerHTML='<span class="zoom-title">Zoom do conteúdo</span><button type="button" id="zoomOut" aria-label="Diminuir zoom" title="Diminuir zoom">−</button><output id="zoomLevel" aria-live="polite" aria-atomic="true">100%</output><button type="button" id="zoomIn" aria-label="Aumentar zoom" title="Aumentar zoom">+</button><button type="button" id="zoomReset" title="Mostrar todo o conteúdo">Ajustar à tela</button><small id="zoomHint">Só muda a sua visualização.</small>';
  stage.querySelector('.screenhead').after(toolbar);
  const el=id=>document.getElementById(id);
  let scale=1,x=0,y=0,source,gesture,lastTap,blockClick=false;
  const pointers=new Map();
  const editing=()=>!!viewport.querySelector('.lesson-annotations-surface[data-editing=true]');
  const point=e=>{
    const b=viewport.getBoundingClientRect();
    return {x:e.clientX-b.left-b.width/2,y:e.clientY-b.top-b.height/2};
  };
  const midpoint=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  function draw(){
    const w=viewport.clientWidth,h=viewport.clientHeight,sw=video.videoWidth,sh=video.videoHeight;
    const fit=sw&&sh?Math.min(w/sw,h/sh):0;
    const mx=Math.max(0,(sw*fit*scale-w)/2),my=Math.max(0,(sh*fit*scale-h)/2);
    x=Math.min(mx,Math.max(-mx,x));y=Math.min(my,Math.max(-my,y));
    video.style.transform='translate('+x+'px,'+y+'px) scale('+scale+')';
    viewport.classList.toggle('zoomed',scale>1);
    viewport.classList.toggle('dragging',!!gesture?.moving);
    viewport.dispatchEvent(new CustomEvent('screenviewchange',{detail:{scale,x,y}}));
    const percent=Math.round(scale*100)+'%';
    if(el('zoomLevel').textContent!==percent)el('zoomLevel').textContent=percent;
    el('zoomOut').disabled=scale<=1;el('zoomIn').disabled=scale>=4;
  }
  // Keep the source point under the cursor (or the moving pinch centre).
  function zoom(value,at={x:0,y:0},base={scale,x,y,at}){
    const next=Math.max(1,Math.min(4,Math.round(value*100)/100));
    x=at.x-(base.at.x-base.x)*next/base.scale;
    y=at.y-(base.at.y-base.y)*next/base.scale;
    scale=next;draw();
  }
  function reset(){
    pointers.clear();gesture=lastTap=null;blockClick=false;
    scale=1;x=0;y=0;draw();
  }
  function sync(){
    const receiving=!stage.hidden&&stop.hidden;
    toolbar.hidden=!receiving;viewport.classList.toggle('zoom-enabled',receiving);
    if(!receiving){source=null;reset();}
  }
  el('zoomIn').onclick=()=>zoom(scale+.25);
  el('zoomOut').onclick=()=>zoom(scale-.25);
  el('zoomReset').onclick=reset;
  function begin(){
    const [a,b]=pointers.values();
    gesture=a?{x,y,scale,at:b?midpoint(a,b):a,d:b?Math.max(1,distance(a,b)):0,moving:false}:null;
  }
  viewport.addEventListener('pointerdown',e=>{
    if(!pointers.size)blockClick=false;
    if(toolbar.hidden||e.button!==0||editing()||pointers.size>=2||e.target.closest('input,textarea,select,.lesson-annotations-text'))return;
    pointers.set(e.pointerId,point(e));begin();
    if(pointers.size===2){blockClick=true;lastTap=null;}
    if(!e.target.closest('button'))viewport.setPointerCapture(e.pointerId);
  });
  viewport.addEventListener('pointermove',e=>{
    if(!gesture||!pointers.has(e.pointerId))return;
    pointers.set(e.pointerId,point(e));
    const [a,b]=pointers.values();
    if(b){gesture.moving=true;zoom(gesture.scale*distance(a,b)/gesture.d,midpoint(a,b),gesture);return;}
    if(scale===1||(!gesture.moving&&distance(a,gesture.at)<5))return;
    if(!gesture.moving)viewport.setPointerCapture(e.pointerId);
    gesture.moving=blockClick=true;
    x=gesture.x+a.x-gesture.at.x;y=gesture.y+a.y-gesture.at.y;draw();
  });
  function release(e){
    if(!pointers.has(e.pointerId))return;
    if(e.type==='pointerup'&&e.pointerType==='touch'&&!blockClick&&!e.target.closest('button')&&distance(point(e),gesture.at)<8){
      const now=performance.now(),at=point(e);
      if(lastTap&&now-lastTap.time<330&&distance(lastTap.at,at)<24){
        zoom(scale>1?1:2,at);blockClick=true;lastTap=null;
      }else lastTap={at,time:now};
    }
    pointers.delete(e.pointerId);begin();draw();
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture'])viewport.addEventListener(type,release);
  viewport.addEventListener('click',e=>{
    if(blockClick&&e.detail){e.stopImmediatePropagation();e.preventDefault();}
  },true);
  viewport.addEventListener('dblclick',e=>{
    if(toolbar.hidden||editing()||e.target.closest('button,textarea,input,select')||e.sourceCapabilities?.firesTouchEvents||blockClick)return;
    e.preventDefault();zoom(scale>1?1:2,point(e));
  });
  viewport.addEventListener('keydown',e=>{
    if(toolbar.hidden||e.target!==viewport)return;
    const keys={ArrowLeft:[40,0],ArrowRight:[-40,0],ArrowUp:[0,40],ArrowDown:[0,-40]};
    if(['+','=','-','0'].includes(e.key)){
      e.preventDefault();if(e.key==='0')reset();else zoom(scale+(e.key==='-'?-.25:.25));
    }else if(scale>1&&keys[e.key]){e.preventDefault();x+=keys[e.key][0];y+=keys[e.key][1];draw();}
  });
  viewport.addEventListener('wheel',e=>{
    if(toolbar.hidden||!e.deltaY||e.target.closest('textarea,input,select'))return;
    e.preventDefault();
    const delta=e.deltaMode?Math.sign(e.deltaY)*100:e.deltaY;
    zoom(scale*Math.exp(-Math.max(-.24,Math.min(.24,delta*(e.ctrlKey ? .009 : .0023)))),point(e));
  },{passive:false});
  video.addEventListener('loadedmetadata',()=>{if(source!==video.srcObject){source=video.srcObject;reset();}else draw();});
  video.addEventListener('emptied',reset);
  video.addEventListener('resize',draw);
  new ResizeObserver(draw).observe(viewport);
  const observer=new MutationObserver(sync);
  for(const node of [stage,stop])observer.observe(node,{attributes:true,attributeFilter:['hidden']});
  sync();reset();
})();
