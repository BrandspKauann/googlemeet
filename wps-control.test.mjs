import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';

const source=readFileSync('dist/wps-control.js','utf8');
function fixture(student=false){
 const nodes=new Map(),wire=[],packets=[];
 function make(){
   return {value:'',dataset:{},setAttribute(){},add(){},classList:{toggle(){},remove(){},contains(){return false;}},
     set id(id){nodes.set(id,this);},append(...children){this.children=children;},after(){},prepend(){},replaceChildren(){},addEventListener(){},
     querySelector:el,showModal(){this.open=true;},close(){this.open=false;this.onclose?.();}};
 }
 function el(id){if(!nodes.has(id))nodes.set(id,make());return nodes.get(id);}
 let socket;
 class WebSocket{
   constructor(){this.readyState=1;this.bufferedAmount=0;socket=this;}
   send(msg){wire.push(msg);}
   close(){this.readyState=3;}
 }
 const window={};
 vm.runInNewContext(source,{window,crypto:webcrypto,WebSocket,Option:class{dataset={}},clearInterval(){},setInterval(){},
   document:{createElement:make,getElementById:el,documentElement:{lang:'pt-BR'}}});
 const teacher={id:'t',role:'teacher',status:'accepted',media:{shareKey:'share'}};
 const pupil={id:'a',name:'Aluno',role:'student',status:'accepted',generation:1};
 const other={...pupil,id:'b',name:'Outro'};
 const settings={width:1280,height:720,displaySurface:'window'};
 const track={readyState:'live',getSettings:()=>settings};
 const room={you:student?pupil:teacher,teacher,presenter:teacher,stream:{getVideoTracks:()=>[track]},
  toast(){},online:[teacher,pupil,other],connected:()=>true,send:async(p,to)=>packets.push({p,to})};
 const ctrl=window.wpsControl;ctrl.sync(room);
 return {wire,packets,el,room,ctrl,pupil,other,settings,get socket(){return socket;}};
}
test('WPS student cannot receive commands from another student or resurrect a returned grant',()=>{
 const f=fixture(true);
 const p={v:1,kind:'wps',op:'grant',key:'share',grant:webcrypto.randomUUID(),page:256,position:1,count:4};
 f.ctrl.receive(f.other,p);assert.equal(f.el('wpsBar').hidden,true);
 f.ctrl.receive(f.room.teacher,p);assert.equal(f.el('wpsBar').hidden,false);
 f.ctrl.stop();assert.equal(f.packets.at(-1).p.op,'return');
 f.ctrl.receive(f.room.teacher,p);assert.equal(f.el('wpsBar').hidden,true);
});
test('teacher requires local approval and accepts only the selected student and current slide',()=>{
 const f=fixture();
 f.el('wpsStart').onclick();
 f.el('wpsPupil').value='a';
 f.el('footer').children.at(-1).onclick();
 f.socket.onopen();f.socket.onmessage({data:'pair:AABBCC'});
 assert.deepEqual(f.wire,['hello:Aluno']);assert.equal(f.packets.length,0);
 f.socket.onmessage({data:'ready:256:1:4'});
 const {p,to}=f.packets[0];assert.equal(to,'a');
 const click={...p,op:'move',x:.5,y:.5,seq:1};
 for(const invalid of [{page:258},{key:'old'},{grant:'wrong'},{x:-1},{y:1.1},{x:NaN},{seq:0}]){
  f.ctrl.receive(f.pupil,{...click,...invalid});
 }
 f.ctrl.receive(f.other,click);
 assert.equal(f.wire.length,1);
 f.ctrl.receive(f.pupil,click);
 assert.equal(f.wire[1],'click:256:0.5:0.5:'+(1280/720));
 f.room.online=[f.room.teacher,f.other];f.ctrl.sync(f.room);
 assert.equal(f.socket.readyState,3);assert.equal(f.packets.at(-1).p.op,'stop');
 f.ctrl.receive(f.pupil,{...click,seq:2});assert.equal(f.wire.length,2);
});
test('desktop and browser shares never connect the WPS helper',()=>{
 for(const displaySurface of ['browser','monitor']){
  const f=fixture();f.settings.displaySurface=displaySurface;
  f.el('wpsStart').onclick();f.el('wpsPupil').value='a';f.el('footer').children.at(-1).onclick();
  assert.equal(f.socket,undefined);
 }
});

test('PowerPoint and WPS share one pairing flow and changing the shared window revokes access',()=>{
 const f=fixture();
 f.el('wpsStart').onclick();
 assert.match(f.el('wpsTitle').textContent,/PowerPoint.*WPS/);
 assert.match(f.el('wpsSetup').innerHTML,/AulaGlobal-Slides\.zip/);
 f.el('wpsPupil').value='a';
 f.el('footer').children.at(-1).onclick();
 f.socket.onopen();f.socket.onmessage({data:'pair:123ABC'});
 f.socket.onmessage({data:'waiting'});assert.equal(f.packets.length,0);
 f.socket.onmessage({data:'ready:256:1:4'});
 const {p}=f.packets[0];
 f.ctrl.receive(f.pupil,{...p,op:'move',step:1,seq:1});
 assert.equal(f.wire[1],'step:256:1');
 f.room.presenter.media.shareKey='replacement';f.ctrl.sync(f.room);
 assert.equal(f.socket.readyState,3);
 assert.equal(f.packets.at(-1).p.op,'stop');
});
