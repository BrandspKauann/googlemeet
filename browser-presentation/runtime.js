import {readActions} from './actions.js';
import {readVideoPages} from './videos.js';
import {loadPresentation, getSlides, getSlideSize, getSlideTitle} from '@office-kit/pptx';
import {renderSlideToSvg} from '@office-kit/pptx-preview';
import {getDocument, GlobalWorkerOptions, PDFDataRangeTransport} from 'pdfjs-dist/build/pdf.mjs';

const ROOT = '/lesson-runtime/v1/';
GlobalWorkerOptions.workerSrc = ROOT + 'pdf.worker.min.mjs';

export async function openPptx(bytes, limits) {
  const presentation = await loadPresentation(bytes, {limits});
  const slides = getSlides(presentation);
  const size = getSlideSize(presentation) || {width: 1280, height: 720};
  return {
    actions: (()=>{try{return readActions(bytes);}catch{return [];}})(),
    videoPages: readVideoPages(presentation, slides, size),
    count: slides.length,
    width: size.cx ?? size.width ?? size.w,
    height: size.cy ?? size.height ?? size.h,
    render(index, measureText) {
      return {
        svg: renderSlideToSvg(presentation, slides[index], {
          textLayout: 'svg', measureText,
          resolveFamily: family => family || 'Arial',
          eastAsianFamily: 'Microsoft YaHei',
        }),
        title: getSlideTitle(slides[index]) || '',
      };
    },
  };
}

// Read only the requested local ranges. PDF.js owns the transferred buffers.
export function openPdf(file) {
  let stopped = false;
  const range = new PDFDataRangeTransport(file.size, new Uint8Array(), true);
  range.abort = () => { stopped = true; };
  range.requestDataRange = async (begin, end) => {
    try {
      const bytes = new Uint8Array(await file.slice(begin, end).arrayBuffer());
      if (bytes.length !== end - begin) throw Error('Incomplete file');
      if (!stopped) range.onDataRange(begin, bytes);
    } catch {
      if (!stopped) await task.destroy().catch(() => {});
    }
  };
  const task = getDocument({
    range, rangeChunkSize: 1024 * 1024, disableAutoFetch: true, disableStream: true,
    cMapUrl: ROOT + 'cmaps/', cMapPacked: true,
    standardFontDataUrl: ROOT + 'standard_fonts/', wasmUrl: ROOT + 'wasm/',
    enableXfa: false, isEvalSupported: false, useSystemFonts: true,
    maxImageSize: 16_777_216, canvasMaxAreaInBytes: 33_554_432,
    stopAtErrors: true,
  });
  return task;
}
