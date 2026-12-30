import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addBlankSlide, addSlideMedia, createPresentation, getSlideSize, getSlides, groupShapes,
  loadPresentation, savePresentation, setShapeBounds, setShapeHidden,
} from '@office-kit/pptx';
import {strFromU8, strToU8, unzipSync, zipSync} from 'fflate';
import {readVideoPages} from './browser-presentation/videos.js';

// Container headers only. Playback/codec support is checked by the browser.
const mp4 = Buffer.from('000000186674797069736f6d0000020069736f6d61766331', 'hex');
const webm = Buffer.from('1a45dfa3874282847765626d', 'hex');
const box = {x: 0, y: 0, w: 9144000, h: 6858000};
const addClip = (slide, bounds = box) => addSlideMedia(slide, {kind: 'video', format: 'mp4', data: mp4, ...bounds});

async function readDeck(presentation, edit) {
  let bytes = await savePresentation(presentation);
  if (edit) {
    const zip = unzipSync(bytes);
    edit((name, change) => {zip[name] = strToU8(change(strFromU8(zip[name])));}, zip);
    bytes = zipSync(zip);
  }
  const loaded = await loadPresentation(bytes);
  return readVideoPages(loaded, getSlides(loaded), getSlideSize(loaded));
}

test('PPTX reads videoFile and p14:media alone, shares the local clip and centers 4:3 on the canvas', async () => {
  const pres = createPresentation({size: '4:3'});
  addClip(addBlankSlide(pres));
  addBlankSlide(pres);
  addClip(addBlankSlide(pres));
  const pages = await readDeck(pres, update => {
    update('ppt/slides/slide1.xml', xml => xml.replace(/<p14:media[^>]*\/>/, ''));
    update('ppt/slides/slide3.xml', xml => xml.replace(/<a:videoFile[^>]*\/>/, ''));
  });
  assert.deepEqual(pages.map(page => page.length), [1, 0, 1]);
  const {blob, ...video} = pages[0][0];
  assert.deepEqual(video, {id: 'v0', x: 0.125, y: 0, width: 0.75, height: 1});
  assert.equal(blob.type, 'video/mp4');
  assert.deepEqual(Buffer.from(await blob.arrayBuffer()), mp4);
  assert.equal(pages[2][0].blob, blob);
  assert.equal(pages[2][0].id, video.id);
});

test('PPTX maps grouped clips, clips off-canvas bounds and ignores hidden and audio-only shapes', async () => {
  const pres = createPresentation({size: '4:3'});
  const slide = addBlankSlide(pres);
  const first = addClip(slide, {...box, w: box.w / 2});
  const second = addClip(slide, {...box, x: box.w / 2, w: box.w / 2});
  setShapeBounds(groupShapes([first, second]), {...box, y: box.h / 2, h: box.h / 2});
  setShapeHidden(addClip(slide), true);
  addSlideMedia(slide, {kind: 'audio', data: Buffer.from('49443304000000000000', 'hex'), format: 'mp3', ...box});
  addClip(slide, {...box, y: -box.h / 2});
  const [page] = await readDeck(pres);
  assert.deepEqual(page.map(({x, y, width, height}) => [x, y, width, height]), [
    [0.125, 0.5, 0.375, 0.5], [0.5, 0.5, 0.375, 0.5], [0.125, 0, 0.75, 0.5],
  ]);
});

test('PPTX accepts a WebM header but leaves broken, external and out-of-folder media unavailable', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', () => {throw Error('unexpected network request');});
  const pres = createPresentation();
  addSlideMedia(addBlankSlide(pres), {kind: 'video', format: 'webm', data: webm, ...box});
  addSlideMedia(addBlankSlide(pres), {kind: 'online', url: 'https://example.invalid/external.mp4', ...box});
  const targets = ['../private/clip.mp4', '../media/%2e%2e%2fprivate%2fclip.mp4', '../media/missing.mp4', '../media/fake.mp4'];
  for (const _ of targets) addClip(addBlankSlide(pres));
  const pages = await readDeck(pres, (update, zip) => {
    zip['ppt/private/clip.mp4'] = mp4;
    zip['ppt/media/fake.mp4'] = strToU8('<script>alert(1)</script>');
    targets.forEach((target, i) => update('ppt/slides/_rels/slide' + (i + 3) + '.xml.rels',
      xml => xml.replace(/\.\.\/media\/media\d+\.mp4/g, target)));
  });
  assert.equal(pages[0][0].blob.type, 'video/webm');
  assert.deepEqual(Buffer.from(await pages[0][0].blob.arrayBuffer()), webm);
  for (const page of pages.slice(1)) {
    assert.equal(page.length, 1);
    assert.equal(page[0].blob, null);
    assert.match(page[0].id, /^v\d+$/);
    assert.doesNotMatch(JSON.stringify(page), /example\.invalid|private|fake|missing/);
  }
  assert.equal(fetch.mock.callCount(), 0);
});
