import {
  _internalPackageOf, getMediaParts, getSlidePartName, getSlideShapes, getShapeKind,
  getShapeXmlString, getShapeBounds, getShapeRotation, isShapeHidden, getShapeId,
  getGroupChildren, getGroupTransform,
} from '@office-kit/pptx';

const MAX_VIDEO_BYTES = 200 * 1024 * 1024;
const MAX_VIDEOS = 4000;

// The package is already open and subject to the deck's ZIP and XML limits.
// Only resolve slide-local video/media relationships into /ppt/media.
function localPart(rel, parts) {
  if (rel?.targetMode !== 'Internal' || !/\/(?:video|media)$/.test(rel.type)) return null;
  const match = /^(?:\.\.\/media|\/ppt\/media)\/([^/\\?#:\x00-\x1f]{1,255})$/i.exec(rel.target);
  if (!match) return null;
  let file;
  try {file = decodeURIComponent(match[1]);} catch {return null;}
  if (/[/\\?#:%\x00-\x1f]/.test(file) || !/\.(?:mp4|m4v|webm)$/i.test(file)) return null;
  return parts.get('/ppt/media/' + match[1].toLowerCase()) || parts.get('/ppt/media/' + file.toLowerCase());
}

// Never use the package's arbitrary Content-Type to create a playable URL.
// The browser's media decoder makes the final codec/playability check.
function videoType({name, data}) {
  if (data.length < 12) return null;
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  if (/\.webm$/i.test(name)) {
    if (view.getUint32(0) !== 0x1a45dfa3) return null;
    // EBML DocType element (0x4282) distinguishes WebM from Matroska.
    for (let i = 4; i + 7 <= Math.min(data.length, 4096); i++) {
      if (view.getUint16(i) === 0x4282 && data[i + 2] === 0x84 && view.getUint32(i + 3) === 0x7765626d) return 'video/webm';
    }
    return null;
  }
  const size = view.getUint32(0);
  return size >= 16 && size <= data.length && view.getUint32(4) === 0x66747970 ? 'video/mp4' : null;
}

// Office Kit has already parsed the picture. Read just its serialized media
// markers, including WPS pictures which may lack the legacy videoFile element.
function videoRefs(shape) {
  const xml = getShapeXmlString(shape);
  const markers = /<(?:[\w.-]+:)?(videoFile|quickTimeFile|media|webVideoPr|audioFile|wavAudioFile)(?=[\s/>])[^<>]*>/g;
  let embed, link, video = false;
  for (const [tag, kind] of xml.matchAll(markers)) {
    if (kind === 'audioFile' || kind === 'wavAudioFile') return null;
    video = true;
    const id = /\s[\w.-]+:(?:embed|link)="([\w.-]+)"/.exec(tag)?.[1];
    if (kind === 'media') embed ||= id;
    else link ||= id;
  }
  return video ? [embed, link] : null;
}

// getSlideShapes flattens groups. Track child coordinates as we walk in
// document order so a hidden group cannot expose its clips.
function pictures(slide, size, visit) {
  const {width, height} = size;
  const scale = Math.min(1280 / width, 720 / height);
  const frame = {x: (1280 - width * scale) / 2, y: (720 - height * scale) / 2, sx: scale, sy: scale};
  const parents = new Map();
  for (const shape of getSlideShapes(slide)) {
    const kind = getShapeKind(shape);
    if (kind !== 'picture' && kind !== 'group') continue;
    const id = getShapeId(shape);
    const parent = parents.has(id) ? parents.get(id) : frame;
    const visible = parent && !isShapeHidden(shape) && !getShapeRotation(shape);
    if (kind === 'group') {
      const transform = visible && getGroupTransform(shape);
      let next = null;
      if (transform && transform.inner.w > 0 && transform.inner.h > 0) {
        const {inner, outer} = transform;
        const sx = parent.sx * outer.w / inner.w, sy = parent.sy * outer.h / inner.h;
        next = {x: parent.x + outer.x * parent.sx - inner.x * sx, y: parent.y + outer.y * parent.sy - inner.y * sy, sx, sy};
      }
      for (const child of getGroupChildren(shape)) parents.set(getShapeId(child), next);
      continue;
    }
    if (!visible) continue;
    const refs = videoRefs(shape);
    const box = refs && getShapeBounds(shape);
    if (!box) continue;
    const left = (parent.x + box.x * parent.sx) / 1280, top = (parent.y + box.y * parent.sy) / 720;
    const x = Math.max(0, left), y = Math.max(0, top);
    const w = Math.min(1, left + box.w * parent.sx / 1280) - x;
    const h = Math.min(1, top + box.h * parent.sy / 720) - y;
    if ([x, y, w, h].every(Number.isFinite) && w > 0 && h > 0) visit(refs, {x, y, width: w, height: h});
  }
}

export function readVideoPages(presentation, slides, size) {
  if (!size?.width || !size.height || slides.length > 200) return [];
  const pkg = _internalPackageOf(presentation);
  const parts = new Map(getMediaParts(presentation).map(part => [part.name.toLowerCase(), part]));
  const cache = new Map();
  let remaining = MAX_VIDEO_BYTES, count = 0;
  return slides.map(slide => {
    const result = [];
    if (count >= MAX_VIDEOS) return result;
    try {
      let rels;
      pictures(slide, size, (refs, box) => {
        if (count >= MAX_VIDEOS) return;
        rels ||= new Map((pkg.getRels(getSlidePartName(slide))?.items || []).map(rel => [rel.id, rel]));
        const part = localPart(rels.get(refs[0]), parts) || localPart(rels.get(refs[1]), parts);
        let resource = cache.get(part);
        if (!resource) {
          resource = {id: 'v' + count, blob: null};
          if (part) {
            const type = videoType(part);
            if (type && part.data.byteLength <= remaining) {
              resource.blob = new Blob([part.data], {type});
              remaining -= part.data.byteLength;
            }
            cache.set(part, resource);
          }
        }
        result.push({...resource, ...box});
        count++;
      });
    } catch { /* A malformed media relationship must not break slide navigation. */ }
    return result;
  });
}
