import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('./dist/screen-zoom.js',import.meta.url),'utf8');
function player(){
  const nodes={};
  function node(id){
    const events={};
    return nodes[id]={events,clientWidth:1000,clientHeight:600,videoWidth:1000,videoHeight:600,
      classList:{toggle(){}},style:{},setAttribute(){},append(){},after(){},setPointerCapture(){},
      before(v){nodes.screenViewport=v;},querySelector(q){return q==='.screenhead'?node('heading'):null;},
      closest(){return null;},getBoundingClientRect(){return {left:10,top:15,width:this.clientWidth,height:this.clientHeight};},
      addEventListener(k,fn){events[k]=fn;},dispatchEvent(e){this.view=e.detail;},
      emit(k,data={}){events[k]({button:0,target:this,preventDefault(){},...data});}};
  }
  const document={createElement:()=>node('div'),getElementById:id=>nodes[id]||node(id)};
  node('stopScreen').hidden=true;
  const observer=class{observe(){}};
  vm.runInNewContext(source,{document,MutationObserver:observer,ResizeObserver:observer,performance,
    CustomEvent:class{constructor(_,opts){this.detail=opts.detail;}}});
  return {nodes,v:nodes.screenViewport};
}
test('wheel stays anchored, stops at 400%, reset aligns video and annotations',()=>{
  const {v,nodes}=player();
  const wheel=()=>v.emit('wheel',{clientX:710,clientY:215,deltaY:-100});
  wheel();
  assert.ok(v.view.scale>1);
  assert.equal((200-v.view.x)/v.view.scale,200);
  assert.equal((-100-v.view.y)/v.view.scale,-100);
  for(let i=0;i<10;i++)wheel();
  assert.equal(v.view.scale,4);
  nodes.zoomReset.onclick();
  assert.equal(nodes.screenVideo.style.transform,'translate(0px,0px) scale(1)');
  assert.equal(v.view.scale,1);
});
test('pinch and pan stay local, stop at the edge and suppress the click after dragging',()=>{
  const {v}=player();
  const touch=(type,id,x)=>v.emit(type,{pointerType:'touch',pointerId:id,clientX:x,clientY:315});
  touch('pointerdown',1,410);touch('pointerdown',2,610);
  touch('pointermove',1,310);touch('pointermove',2,710);
  assert.equal(v.view.scale,2);assert.equal(v.view.x,0);
  touch('pointerup',2,710);touch('pointermove',1,1400);
  assert.equal(v.view.x,500);
  touch('pointerup',1,1400);
  let blocked=false;
  v.emit('click',{detail:1,stopImmediatePropagation(){blocked=true;}});
  assert.ok(blocked);
});
test('double click zooms and annotation strokes never pan the shared image',()=>{
  const {v}=player();
  v.emit('dblclick',{clientX:510,clientY:315});
  assert.equal(v.view.scale,2);
  v.querySelector=()=>({});
  v.emit('pointerdown',{pointerId:1,clientX:510,clientY:315});
  v.emit('pointermove',{pointerId:1,clientX:610,clientY:315});
  assert.equal(v.view.x,0);
});
