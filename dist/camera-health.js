(() => {
 // Compare the actual processed pixels with the original camera. A live track
 // alone does not prove that a canvas/GPU effect is producing usable video.
 function judge(state, sample, now) {
  if (sample.rawLight < 12 || !sample.rawReady) { state.bad = 0; state.stalledAt = now; return null; }
  if (sample.outputLight !== null && sample.outputLight < 2) state.bad++;
  else state.bad = 0;
  if (sample.outputReady && sample.outputTime !== state.outputTime) state.stalledAt = now;
  state.outputTime = sample.outputTime;
  if (state.bad >= 3) return 'O efeito produziu uma imagem preta.';
  if (now - state.stalledAt >= 6000) return 'O efeito parou de fornecer imagens.';
  return null;
 }
 window.cameraHealth = { judge, watch(raw, processed, failed) {
  if (!raw || raw === processed) return () => {};
  let stopped = false, timer, busy = false;
  const started = performance.now(), state = {bad:0, stalledAt:started, outputTime:-1};
  const probes = [raw, processed].map(stream => {
   const video = document.createElement('video'); video.muted = true; video.autoplay = true; video.playsInline = true;
   video.style.cssText = 'position:fixed;left:0;bottom:0;width:1px;height:1px;opacity:.001;pointer-events:none';
   video.srcObject = stream; document.body.append(video); video.play().catch(() => {}); return video;
  });
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 12;
  const ctx = canvas.getContext('2d', {willReadFrequently:true});
  function light(video) {
   if (video.readyState < 2 || !video.videoWidth) return null;
   ctx.drawImage(video, 0, 0, 12, 12); const data = ctx.getImageData(0,0,12,12).data;
   let sum = 0; for (let i=0;i<data.length;i+=4) sum += Math.max(data[i],data[i+1],data[i+2]);
   return sum / 144;
  }
  function stop() {
   if (stopped) return; stopped = true; clearInterval(timer);
   for (const video of probes) { video.pause(); video.srcObject = null; video.remove(); }
   // The watcher never owns or stops camera tracks.
  }
  timer = setInterval(() => {
   if (stopped || busy || performance.now()-started < 3000) return;
   try {
    const rawLight=light(probes[0]), outputLight=light(probes[1]);
    const reason=judge(state,{rawReady:rawLight!==null,rawLight:rawLight||0,outputLight,outputReady:outputLight!==null,outputTime:probes[1].currentTime},performance.now());
    const track=processed.getVideoTracks()[0];
    if (reason || !track || track.readyState==='ended') {
     busy=true; stop(); Promise.resolve(failed(Error(reason||'O efeito encerrou a imagem da câmera.'))).catch(()=>{});
    }
   } catch { /* A restricted pixel read must not interrupt the camera. */ }
  },1000);
  return stop;
 }};
})();
