(() => {
  'use strict';
  const MAX_FILE_BYTES = 200 * 1024 * 1024, MAX_FILES = 100, MAX_PAGES = 200;
  const PPTX_WARNING = 'Animações do PPTX ficam estáticas e alguns elementos podem diferir. Confira a prévia.';
  const LIMITS = Object.freeze({maxEntries: 4000, maxTotalUncompressedBytes: 320 * 1024 * 1024, maxXmlPartBytes: 8 * 1024 * 1024, maxTotalXmlBytes: 32 * 1024 * 1024});
  let runtime;
  const loadRuntime = () => runtime ||= import('/lesson-runtime/v1/runtime.js?range=4').catch(error => { runtime = null; throw error; });
  const imageTypes = new Set(['png', 'jpg', 'jpeg', 'webp']);
  const extension = file => String(file?.name || '').split('.').pop().toLowerCase();
  const tr = (pt, zh) => document.documentElement.lang.startsWith('zh') ? zh : pt;
  // Only display messages written for the classroom. Never pass through parser errors.
  class MaterialError extends Error {}
  function messageFor(error, fallback) {
    if (error instanceof MaterialError) return error.message;
    if (error?.name === 'PasswordException') return tr('PDF protegido por senha. Exporte uma cópia sem senha para apresentar.', '此 PDF 受密码保护，请导出无密码的副本再演示。');
    return fallback || tr('Não foi possível abrir a apresentação. Confira o arquivo ou exporte uma cópia em PDF.', '无法打开演示文稿，请检查文件或导出 PDF 副本。');
  }
  // Probe a local file before replacing a running presentation. Never trust a file
  // chooser's extension or MIME alone. The browser must decode an actual frame.
  async function prepareVideo(file, signal) {
    const ext = extension(file);
    if (!['mp4', 'm4v', 'webm'].includes(ext) || !Number.isSafeInteger(file?.size) || file.size < 12)
      throw new MaterialError(tr('Escolha um vídeo MP4, M4V ou WebM válido.', '请选择有效的 MP4、M4V 或 WebM 视频。'));
    if (file.size > MAX_FILE_BYTES) throw new MaterialError(tr('Escolha um vídeo de até 200 MB.', '请选择不超过 200 MB 的视频。'));
    const invalid = tr('Não foi possível reproduzir este vídeo. Confira o arquivo ou use MP4 com vídeo H.264 e áudio AAC.', '无法播放此视频。请检查文件，或使用 H.264 视频和 AAC 音频的 MP4 文件。');
    let bytes;
    try { bytes = new DataView(await file.slice(0, 4096).arrayBuffer()); }
    catch { throw new MaterialError(tr('Não foi possível ler o vídeo. Salve uma cópia no dispositivo e tente de novo.', '无法读取视频。请将文件保存到本机并重试。')); }
    if (signal?.aborted) return null;
    if (bytes.byteLength < 12) throw new MaterialError(invalid);
    if (ext === 'webm') {
      if (bytes.getUint32(0) !== 0x1a45dfa3) throw new MaterialError(invalid);
      let webm = false;
      for (let i = 4; i + 7 <= bytes.byteLength; i++) {
        if (bytes.getUint16(i) === 0x4282 && bytes.getUint8(i+2) === 0x84 && bytes.getUint32(i+3) === 0x7765626d) { webm = true; break; }
      }
      if (!webm) throw new MaterialError(invalid);
    } else if (bytes.getUint32(4) !== 0x66747970 || bytes.getUint32(0) < 16 || bytes.getUint32(0) > file.size) throw new MaterialError(invalid);
    const blob = file.slice(0, file.size, ext === 'webm' ? 'video/webm' : 'video/mp4');
    return new Promise((resolve, reject) => {
      const probe = document.createElement('video'), url = URL.createObjectURL(blob);
      const timeout = setTimeout(() => finish(false), 15000);
      const abort = () => finish(false);
      function finish(ok) {
        const {videoWidth:width,videoHeight:height} = probe;
        clearTimeout(timeout);
        signal?.removeEventListener('abort', abort);
        probe.onloadeddata = probe.onerror = null;
        probe.removeAttribute('src'); probe.load(); URL.revokeObjectURL(url);
        if (signal?.aborted) resolve(null);
        else if (ok) resolve({blob,width,height});
        else reject(new MaterialError(invalid));
      }
      signal?.addEventListener('abort', abort, {once:true});
      probe.muted = true; probe.preload = 'auto'; probe.playsInline = true;
      probe.onloadeddata = () => finish(probe.videoWidth > 0 && probe.videoHeight > 0 && Number.isFinite(probe.duration) && probe.duration > 0);
      probe.onerror = () => finish(false);
      probe.src = url;
    });
  }
  function inspect(input) {
    const files = Array.isArray(input) ? input : [input];
    if (!files.length || files.length > MAX_FILES) throw new MaterialError('Selecione entre 1 e 100 imagens, ou um PDF/PPTX.');
    let total = 0;
    for (const file of files) {
      if (!file || typeof file.arrayBuffer !== 'function' || !Number.isFinite(file.size) || file.size <= 0) throw new MaterialError('Selecione um arquivo válido.');
      total += file.size;
      if (file.size > MAX_FILE_BYTES || total > MAX_FILE_BYTES) throw new MaterialError('A apresentação deve ter no máximo 200 MB no total.');
    }
    const type = extension(files[0]);
    if (files.length > 1 && files.some(file => !imageTypes.has(extension(file)))) throw new MaterialError('Para selecionar vários arquivos, use apenas imagens PNG, JPG ou WebP.');
    if (!imageTypes.has(type) && !['pdf', 'pptx'].includes(type)) throw new MaterialError('Use PPTX, PDF, PNG, JPG ou WebP. Arquivos PPT antigos devem ser exportados como PDF.');
    return {files, format: imageTypes.has(type) ? 'image' : type};
  }
  function fit(width, height, targetWidth = 1280, targetHeight = 720) {
    if (![width, height].every(value => Number.isFinite(value) && value > 0 && value <= 1e9)) throw new MaterialError('Dimensões inválidas na apresentação.');
    const scale = Math.min(targetWidth / width, targetHeight / height);
    return {x: (targetWidth - width * scale) / 2, y: (targetHeight - height * scale) / 2, width: width * scale, height: height * scale, scale};
  }
  // SVG stays an image; no deck markup ever enters the page's HTML tree.
  // The allowlist also removes links and external assets before rasterization.
  function safeSvg(source) {
    if (source.length > 20 * 1024 * 1024 || /<!DOCTYPE|<!ENTITY/i.test(source)) throw new MaterialError('Slide complexo demais para abrir com segurança. Exporte como PDF.');
    const doc = new DOMParser().parseFromString(source, 'image/svg+xml');
    if (doc.querySelector('parsererror') || doc.documentElement.localName !== 'svg') throw new MaterialError('Não foi possível desenhar este slide. Exporte como PDF.');
    const viewBox = String(doc.documentElement.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
    const intrinsicWidth = viewBox.length === 4 ? viewBox[2] : Number(doc.documentElement.getAttribute('width'));
    const intrinsicHeight = viewBox.length === 4 ? viewBox[3] : Number(doc.documentElement.getAttribute('height'));
    const raster = fit(intrinsicWidth, intrinsicHeight);
    doc.documentElement.setAttribute('width', String(Math.round(raster.width)));
    doc.documentElement.setAttribute('height', String(Math.round(raster.height)));
    const allowed = new Set('svg g defs path rect circle ellipse line polygon polyline text tspan image use linearGradient radialGradient stop clipPath mask pattern filter feGaussianBlur feColorMatrix feComponentTransfer feFuncR feFuncG feFuncB feFuncA feMerge feMergeNode feOffset feFlood feComposite feBlend feDropShadow title desc'.split(' '));
    let omitted = 0;
    const nodes = [...doc.querySelectorAll('*')];
    if (nodes.length > 80_000) throw new MaterialError('Slide complexo demais. Exporte como PDF.');
    for (const element of nodes) {
      // The renderer wraps a linked shape in <a>. Keep its artwork only.
      // Its descendants are still checked individually in the nodes snapshot.
      if (element.localName === 'a' && element.namespaceURI === 'http://www.w3.org/2000/svg') {
        const group = doc.createElementNS(element.namespaceURI, 'g');
        while (element.firstChild) group.appendChild(element.firstChild);
        element.replaceWith(group);
        continue;
      }
      if (!allowed.has(element.localName) || element.namespaceURI !== 'http://www.w3.org/2000/svg') {element.remove(); omitted++; continue;}
      for (const attr of [...element.attributes]) {
        const name = attr.localName.toLowerCase(), value = attr.value;
        if (name.startsWith('on') || name === 'src' || name === 'base' || /javascript:|@import|expression\s*\(/i.test(value)) {element.removeAttributeNode(attr); continue;}
        if (name === 'href') {
          const internal = /^#[\w:.-]+$/.test(value);
          const raster = element.localName === 'image' && /^data:image\/(?:png|jpeg|jpg|webp|gif|bmp);base64,[a-z\d+/=\s]+$/i.test(value);
          if (!internal && !raster) {element.removeAttributeNode(attr); omitted++;}
        }
        if ([...value.matchAll(/url\s*\(([^)]*)\)/gi)].some(match => !/^\s*['"]?#[\w:.-]+['"]?\s*$/.test(match[1]))) {element.removeAttributeNode(attr); omitted++;}
      }
    }
    return {svg: new XMLSerializer().serializeToString(doc), omitted};
  }
  function imageFromBlob(blob) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(blob), image = new Image();
      const finish = () => {image.onload = image.onerror = null; URL.revokeObjectURL(url);};
      image.onload = () => {finish(); resolve(image);};
      image.onerror = () => {finish(); reject(new MaterialError('Não foi possível abrir a imagem do slide. Use PDF, PNG, JPG ou WebP.'));};
      image.src = url;
    });
  }
  function create({canvas, onStatus = () => {}, onPage = () => {}} = {}) {
    if (!canvas?.getContext) throw new MaterialError('A área da apresentação não está disponível. Tente abrir o material novamente.');
    const context = canvas.getContext('2d', {alpha: false});
    const metrics = document.createElement('canvas').getContext('2d');
    canvas.width = 1280; canvas.height = 720;
    let documentState = null, generation = 0, renderTicket = 0, renderTask = null, requested = -1, lastPage = -1;
    let pdfLoading = null, loading = false;
    const status = (state, message) => onStatus({state, message});
    function measureText(text, spec) {
      // A family is a value, never a CSS rule or a URL.
      const family = String(spec.family || 'Arial').replace(/["\\\r\n]/g, '');
      metrics.font = `${spec.italic ? 'italic ' : ''}${spec.bold ? 'bold ' : ''}${spec.sizePx}px "${family}", Arial, "Microsoft YaHei", sans-serif`;
      const measured = metrics.measureText(text);
      return {widthPx: measured.width + Math.max(0, [...text].length - 1) * (spec.letterSpacingPx || 0), ascentPx: measured.fontBoundingBoxAscent || measured.actualBoundingBoxAscent, descentPx: measured.fontBoundingBoxDescent || measured.actualBoundingBoxDescent};
    }
    async function release(state) {
      if (state?.pdf) {try {await state.pdf.destroy();} catch {}}
      if (state?.images) state.images.length = 0;
    }
    async function clear(version) {
      renderTicket++; loading = false; requested = lastPage = -1;
      renderTask?.cancel(); renderTask = null;
      const oldLoading = pdfLoading; pdfLoading = null;
      const old = documentState; documentState = null;
      if (oldLoading) {try {await oldLoading.destroy();} catch {}}
      await release(old);
      if (version === generation) {
        if (canvas.width !== 1280 || canvas.height !== 720) { canvas.width = 1280; canvas.height = 720; }
        context.fillStyle = '#ffffff'; context.fillRect(0, 0, canvas.width, canvas.height);
        status('idle', 'Abra um PPTX, PDF ou imagens para apresentar.');
      }
    }
    const close = () => clear(++generation);
    async function go(index) {
      const state = documentState;
      if (!state || loading || state.format === 'video') return false;
      index = Math.max(0, Math.min(state.count - 1, Math.trunc(Number(index))));
      if (!Number.isFinite(index)) return false;
      requested = index;
      const ticket = ++renderTicket, version = generation;
      renderTask?.cancel(); renderTask = null;
      status('rendering', `Abrindo slide ${index + 1} de ${state.count}…`);
      try {
        // Each render owns its own pixels. Fast navigation cannot paint stale content.
        const pageCanvas = document.createElement('canvas'); pageCanvas.width = 1280; pageCanvas.height = 720;
        const pageContext = pageCanvas.getContext('2d', {alpha: false});
        pageContext.fillStyle = '#ffffff'; pageContext.fillRect(0, 0, 1280, 720);
        let title = state.name, warning = state.format === 'pptx' ? PPTX_WARNING : '', sourceWidth = 1280, sourceHeight = 720;
        if (state.format === 'pdf') {
          const page = await state.pdf.getPage(index + 1);
          try {
            if (ticket !== renderTicket || version !== generation) return false;
            const natural = page.getViewport({scale: 1}); sourceWidth = natural.width; sourceHeight = natural.height;
            const box = fit(sourceWidth, sourceHeight), viewport = page.getViewport({scale: box.scale});
            const task = page.render({canvasContext: pageContext, viewport, transform: [1, 0, 0, 1, box.x, box.y], background: '#ffffff'});
            renderTask = task;
            await task.promise;
          } finally {page.cleanup();}
        } else {
          let image;
          if (state.format === 'pptx') {
            const result = state.pptx.render(index, measureText); title = result.title || title;
            const safe = safeSvg(result.svg);
            if (safe.omitted || /data-pptx-fallback=/.test(result.svg)) warning += ' Alguns elementos deste slide foram omitidos.';
            if (state.pptx.videoPages?.[index]?.some(video => !video.blob)) warning += ' Há vídeo externo ou incompatível. Use MP4 ou WebM incorporado.';
            image = await imageFromBlob(new Blob([safe.svg], {type: 'image/svg+xml'}));
          } else {
            image = await imageFromBlob(state.images[index]); title = state.images[index].name || title;
          }
          sourceWidth = image.naturalWidth; sourceHeight = image.naturalHeight;
          if (state.format === 'image' && sourceWidth * sourceHeight > 32_000_000) throw new MaterialError('Imagem muito grande. Reduza para até 32 megapixels.');
          const box = fit(sourceWidth, sourceHeight);
          pageContext.drawImage(image, box.x, box.y, box.width, box.height);
          image.src = '';
        }
        if (ticket !== renderTicket || version !== generation || state !== documentState) return false;
        context.drawImage(pageCanvas, 0, 0); pageCanvas.width = pageCanvas.height = 1;
        lastPage = index;
        onPage({index, count: state.count, title, name: state.name, format: state.format, warning, width: sourceWidth, height: sourceHeight});
        status('ready', warning || `Slide ${index + 1} de ${state.count}. O arquivo permanece neste dispositivo.`);
        return true;
      } catch (error) {
        if (ticket !== renderTicket || version !== generation || error?.name === 'RenderingCancelledException') return false;
        status('error', messageFor(error));
        throw error;
      } finally {if (ticket === renderTicket) renderTask = null;}
    }
    async function load(input) {
      const inspected = inspect(input);
      const version = ++generation;
      await clear(version);
      if (version !== generation) return false;
      loading = true;
      status('loading', 'Abrindo apresentação no dispositivo…');
      let candidate = null;
      try {
        const {files, format} = inspected;
        candidate = {format, name: files[0].name, count: files.length};
        if (format === 'image') candidate.images = files.slice();
        else {
          const module = await loadRuntime();
          if (version !== generation) return false;
          if (format === 'pptx') {
            const bytes = new Uint8Array(await files[0].arrayBuffer());
            if (version !== generation) return false;
            candidate.pptx = await module.openPptx(bytes, LIMITS);
            candidate.count = candidate.pptx.count;
          } else {
            const task = module.openPdf(files[0]); pdfLoading = task;
            task.onPassword = () => {task.destroy();};
            candidate.pdf = await task.promise;
            if (pdfLoading === task) pdfLoading = null;
            candidate.count = candidate.pdf.numPages;
          }
        }
        if (candidate.count < 1 || candidate.count > MAX_PAGES) throw new MaterialError('A apresentação deve ter entre 1 e 200 slides.');
        if (version !== generation) {await release(candidate); return false;}
        documentState = candidate; loading = false;
        return await go(0);
      } catch (error) {
        await release(candidate);
        if (version !== generation) return false;
        documentState = null; loading = false; pdfLoading = null;
        status('error', messageFor(error));
        throw error;
      }
    }
    async function loadVideo({blob,width,height}) {
      // Match the placeholder's aspect ratio to the source, including portrait
      // videos. Each participant's native player decodes the original bytes.
      const box = width >= height ? fit(width,height) : fit(width,height,720,1280);
      const version = ++generation;
      await clear(version);
      if (version !== generation) return false;
      canvas.width = Math.max(16,Math.round(box.width/2)*2);
      canvas.height = Math.max(16,Math.round(box.height/2)*2);
      context.fillStyle = '#121127'; context.fillRect(0,0,canvas.width,canvas.height);
      const clip = {id: 'v1', x: 0, y: 0, width: 1, height: 1, blob};
      documentState = {format: 'video', count: 1, videoPages: [[clip]]};
      requested = lastPage = 0;
      onPage({index:0,count:1,format:'video',width,height});
      return true;
    }
    return {
      load, loadVideo, go, close, next: () => go(requested + 1), previous: () => go(requested - 1),
      get links() {return documentState?.pptx?.actions?.[lastPage] || [];},
      get videos() {return this.videoPages[lastPage] || [];},
      get videoPages() {return documentState?.videoPages || documentState?.pptx?.videoPages || [];},
      get index() {return lastPage;},
      get count() {return documentState?.count || 0;},
      get active() {return !!documentState;},
      get format() {return documentState?.format || null;},
    };
  }
  window.lessonDeck = Object.freeze({create, inspect, prepareVideo, messageFor, fit, limits: Object.freeze({maxBytes: MAX_FILE_BYTES, maxFiles: MAX_FILES, maxPages: MAX_PAGES})});
})();
