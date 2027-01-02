// WebRTC VAD via @echogarden/fvad-wasm 0.2.0 (BSD, see fvad-0.2.0/LICENSE).
import load from './fvad-0.2.0/fvad.js';
let runtime;
export async function createGate(){
 const m=await (runtime??=load().catch(e=>{runtime=null;throw e;}));
 const vad=m._fvad_new(),ptr=m._malloc(640);
 function close(){m._free(ptr);m._fvad_free(vad);pending=[];frame=null;}
 if(!vad||!ptr||m._fvad_set_sample_rate(vad,16000)||m._fvad_set_mode(vad,2)){
  if(ptr)m._free(ptr);if(vad)m._fvad_free(vad);throw Error('VAD init');
 }
 // 20 ms frames. Keep 240 ms of onset and enough trailing audio for
 // the relay's 1000 ms endpoint detector. Nothing goes to the call track.
 let pending=[],frame=new Int16Array(320),size=0,remaining=0,hits=0,quietMs=0,voiced=false;
 function push(input,finish=false){
  const output=[];
  function process(){
   m.HEAP16.set(frame,ptr>>1);
   const result=m._fvad_process(vad,ptr,320);
   if(result<0)throw Error('VAD frame');
   hits=result===1?hits+1:0;
   if(hits>=2){voiced=true;quietMs=0;}
   else if(voiced&&!hits)quietMs=Math.min(30000,quietMs+20);
   if(hits>=2||(finish&&hits))remaining=60;
   if(remaining){
    output.push(...pending,frame);pending=[];remaining--;
   }else{
    pending.push(frame);if(pending.length>12)pending.shift();
   }
   frame=new Int16Array(320);size=0;
  }
  for(const sample of input){
   frame[size++]=Math.round(Math.max(-1,Math.min(1,sample))*32767);
   if(size===320)process();
  }
  if(finish&&size)process();
  if(finish&&hits&&pending.length){output.push(...pending);pending=[];}
  const samples=new Float32Array(output.length*320);
  let pos=0;
  for(const chunk of output)for(const v of chunk)samples[pos++]=v/32767;
  return samples;
 }
 return {push,close,get quietMs(){return quietMs;}};
}
