import {FilesetResolver,ImageSegmenter} from '@mediapipe/tasks-vision';

let stopped=false,reader,writer,segmenter,intensity=50;
function dispose(){stopped=true;reader?.cancel().catch(()=>{});writer?.abort().catch(()=>{});segmenter?.close();}
function setIntensity(value){if(Number.isFinite(value))intensity=Math.max(1,Math.min(100,value));}
self.onmessage=({data})=>{if(data.type==='intensity'){setIntensity(data.value);return;}if(data.type==='start')run(data).catch(error=>{if(!stopped)self.postMessage({type:'error',message:error.message||'Desfoque indisponível.'});dispose();});};

async function run({readable,writable,intensity:initialIntensity}){
 setIntensity(initialIntensity);
 reader=readable.getReader();writer=writable.getWriter();
 let personIndex=0,loaded=false,failed=false;
 function fallback(){
  if(!failed)self.postMessage({type:'fallback'});
  failed=true;loaded=false;
 }
 // Keep a live privacy layer while MediaPipe downloads or initializes.
 async function prepare(){
 const vision=await FilesetResolver.forVisionTasks('/background-runtime/v1/wasm');
 const options={baseOptions:{modelAssetPath:'/background-runtime/v1/selfie-segmenter.tflite',delegate:'GPU'},runningMode:'VIDEO',outputCategoryMask:false,outputConfidenceMasks:true};
 try{segmenter=await ImageSegmenter.createFromOptions(vision,options);}catch{options.baseOptions.delegate='CPU';segmenter=await ImageSegmenter.createFromOptions(vision,options);}
 if(stopped){segmenter.close();return;}
 const labels=segmenter.getLabels();personIndex=Math.max(0,labels.findIndex(label=>/person|selfie|foreground/i.test(label)));
  loaded=true;
  self.postMessage({type:'segmented'});
 }
 prepare().catch(fallback);
 const tiny=new OffscreenCanvas(12,8),tinyCtx=tiny.getContext('2d',{alpha:false});
 let input,source,output,ctx,person,personCtx,mask,maskCtx,maskSmall,maskSmallCtx,maskPixels,previous;
 let width,height,lastDetection=-Infinity,ready=false;
 while(!stopped){
  const {done,value:frame}=await reader.read();if(done)break;
  try{
   // Only segmentation and the blurred background need a smaller image.
   // Keep the foreground at capture resolution, even after a camera format change.
   if(width!==frame.displayWidth||height!==frame.displayHeight){
    width=frame.displayWidth;height=frame.displayHeight;
    const scale=Math.min(1,960/width,720/height);
    input=new OffscreenCanvas(Math.round(width*scale),Math.round(height*scale));
    source=input.getContext('2d',{alpha:false});
    output=new OffscreenCanvas(width,height);ctx=output.getContext('2d',{alpha:false});
    person=new OffscreenCanvas(width,height);personCtx=person.getContext('2d');
    mask=new OffscreenCanvas(width,height);maskCtx=mask.getContext('2d');
    lastDetection=-Infinity;
   }
   if(loaded)try{
   source.drawImage(frame,0,0,input.width,input.height);const now=performance.now();
   if(now-lastDetection>=100){
    segmenter.segmentForVideo(input,now,result=>{
     const confidence=result.confidenceMasks?.[personIndex]||result.confidenceMasks?.[0];if(!confidence)throw Error('O modelo não retornou a separação do fundo.');
     const probabilities=confidence.getAsFloat32Array();
     if(!maskSmall||maskSmall.width!==confidence.width||maskSmall.height!==confidence.height){maskSmall=new OffscreenCanvas(confidence.width,confidence.height);maskSmallCtx=maskSmall.getContext('2d');maskPixels=maskSmallCtx.createImageData(confidence.width,confidence.height);previous=new Float32Array(probabilities.length);previous.fill(-1);}
     for(let i=0;i<probabilities.length;i++){const value=Math.max(0,Math.min(1,(probabilities[i]-.25)/.5));const alpha=value*value*(3-2*value),smooth=previous[i]<0?alpha:alpha*.8+previous[i]*.2;previous[i]=smooth;const at=i*4;maskPixels.data[at]=255;maskPixels.data[at+1]=255;maskPixels.data[at+2]=255;maskPixels.data[at+3]=Math.round(smooth*255);}
     maskSmallCtx.putImageData(maskPixels,0,0);maskCtx.clearRect(0,0,width,height);maskCtx.filter='blur(1.5px)';maskCtx.drawImage(maskSmall,0,0,width,height);maskCtx.filter='none';
    });lastDetection=now;
   }
   if(!maskSmall)throw Error('Não foi possível preparar o fundo.');
   personCtx.clearRect(0,0,width,height);personCtx.globalCompositeOperation='source-over';personCtx.drawImage(frame,0,0,width,height);personCtx.globalCompositeOperation='destination-in';personCtx.drawImage(mask,0,0);personCtx.globalCompositeOperation='source-over';
   const radius=Math.max(1,Math.round(width*(.001+.048*intensity/100)));ctx.filter=`blur(${radius}px)`;ctx.drawImage(input,-radius*2,-radius*2,width+radius*4,height+radius*4);ctx.filter='none';ctx.drawImage(person,0,0);
   }catch{fallback();}
   if(!loaded){
    // Never draw the original to the output on this path, even without canvas filters.
    tinyCtx.drawImage(frame,0,0,12,8);
    const margin=Math.ceil(width*.09);
    ctx.filter='none';ctx.fillStyle='#282c40';ctx.fillRect(0,0,width,height);
    ctx.filter='blur('+Math.ceil(width*.04)+'px)';
    ctx.drawImage(tiny,-margin,-margin,width+2*margin,height+2*margin);ctx.filter='none';
   }
   const processed=new VideoFrame(output,{timestamp:frame.timestamp});try{await writer.write(processed);}finally{processed.close();}
   if(!ready){ready=true;self.postMessage({type:'ready'});}
  }finally{frame.close();}
 }
 if(!stopped)self.postMessage({type:'error',message:'Entrada de vídeo encerrada.'});
 dispose();
}
