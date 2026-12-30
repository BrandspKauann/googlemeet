import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const sandbox = {window: {}};
vm.runInNewContext(fs.readFileSync(new URL('./dist/lesson-deck.js', import.meta.url), 'utf8'), sandbox);
const deck = sandbox.window.lessonDeck;
const file = (name, size = 100) => ({name, size, arrayBuffer() {}});

test('presentation import validates local files, total bytes and formats before parsing', () => {
  assert.equal(deck.inspect(file('aula.pptx')).format, 'pptx');
  assert.equal(deck.inspect(file('aula.PDF')).format, 'pdf');
  assert.equal(deck.inspect([file('1.png'), file('2.jpg')]).format, 'image');
  assert.throws(() => deck.inspect(file('aula.ppt')), /PPT antigos/);
  assert.throws(() => deck.inspect(file('aula.svg')), /Use PPTX/);
  assert.throws(() => deck.inspect([file('a.pdf'), file('b.pdf')]), /vários arquivos/);
  const mb = 1024 * 1024;
  for (const type of ['pdf','pptx']) {
    assert.equal(deck.inspect(file('large.'+type, 200 * mb)).format,type);
    assert.throws(() => deck.inspect(file('large.'+type, 200 * mb + 1)), /200 MB/);
  }
  assert.equal(deck.inspect([file('a.png', 20 * mb),file('b.png', 20 * mb)]).format,'image');
  assert.throws(() => deck.inspect([file('a.png', 101 * mb), file('b.png', 100 * mb)]), /200 MB/);
  assert.throws(() => deck.inspect(Array.from({length: 101}, () => file('a.png'))), /100 imagens/);
});

test('slide fit preserves 4:3, widescreen and portrait without cropping', () => {
  const wide = deck.fit(1920, 1080);
  assert.equal(wide.width, 1280); assert.equal(wide.height, 720);
  const classic = deck.fit(1024, 768);
  assert.equal(classic.width, 960); assert.equal(classic.height, 720); assert.equal(classic.x, 160);
  const portrait = deck.fit(600, 800);
  assert.equal(portrait.width, 540); assert.equal(portrait.height, 720); assert.equal(portrait.x, 370);
  assert.throws(() => deck.fit(0, 1), /Dimensões/);
  assert.throws(() => deck.fit(Infinity, 1), /Dimensões/);
});

const sample = (name, hex = '000000106674797069736f6d00000000') =>
  Object.assign(new Blob([Buffer.from(hex, 'hex')], {type:'application/octet-stream'}), {name});
function videoReader({event = 'loadeddata', width = 1920, height = 1080, lang = 'pt'} = {}) {
  const urls = new Set(), canvas = {getContext: () => ({fillRect(){}, drawImage(){}})};
  const probe = {
    videoWidth: width, videoHeight: height, duration: 20,
    set src(url) { assert(urls.has(url)); queueMicrotask(() => this['on'+event]?.()); },
    removeAttribute(){}, load(){},
  };
  const env = {window:{}, setTimeout, clearTimeout,
    document:{documentElement:{lang}, createElement:tag => tag === 'video' ? probe : canvas},
    URL:{createObjectURL(){urls.add('blob:probe');return 'blob:probe';},revokeObjectURL:url=>urls.delete(url)},
  };
  vm.runInNewContext(fs.readFileSync(new URL('./dist/lesson-deck.js', import.meta.url), 'utf8'), env);
  return {api:env.window.lessonDeck, urls, canvas};
}

test('standalone MP4, M4V and WebM use original bytes and one full-size player without importing a presentation runtime', async () => {
  const {api, urls, canvas} = videoReader(), deck = api.create({canvas});
  for (const input of [sample('demo.mp4'),sample('demo.M4V'),sample('demo.webm','1a45dfa34282847765626d0000')]) {
    const clip = await api.prepareVideo(input);
    assert.equal(urls.size,0);
    assert.equal(clip.blob.type,input.name.endsWith('webm')?'video/webm':'video/mp4');
    assert.deepEqual(await clip.blob.arrayBuffer(),await input.arrayBuffer());
    assert.equal(await deck.loadVideo(clip),true);
    assert.equal(deck.format,'video');
    assert.equal(deck.index,0);
    assert.equal(deck.count,1);
    assert.equal(deck.links.length,0);
    assert.equal(deck.videoPages[0][0].blob,clip.blob);
    const {x,y,width,height} = deck.videos[0];
    assert.deepEqual([x,y,width,height],[0,0,1,1]);
    await deck.close();
    assert.equal(deck.videoPages.length,0);
  }
});

test('portrait video fits the classroom and closing it restores the regular slide ratio', async () => {
  const {api, canvas} = videoReader({width:1080,height:1920}), deck = api.create({canvas});
  assert.equal(await deck.loadVideo(await api.prepareVideo(sample('phone.mp4'))),true);
  assert.equal(await deck.next(),false);
  assert.deepEqual([canvas.width,canvas.height],[720,1280]);
  await deck.close();
  assert.deepEqual([canvas.width,canvas.height],[1280,720]);
});

test('standalone import checks file size before reading and rejects renamed or unreadable media', async () => {
  const {api, urls} = videoReader({lang:'zh-CN'});
  await assert.rejects(api.prepareVideo(file('big.mp4',200*1024*1024+1)),/200 MB/);
  await assert.rejects(api.prepareVideo(sample('audio.mp3')),/请选择/);
  await assert.rejects(api.prepareVideo(sample('renamed.webm')),/无法播放/);
  await assert.rejects(api.prepareVideo(sample('renamed.mp4','ff'.repeat(24))),/无法播放/);
  await assert.rejects(api.prepareVideo(sample('matroska.webm','1a45dfa34282886d6174726f736b61')),/无法播放/);
  assert.equal(urls.size,0);
});

test('a trial decode rejects audio-only and unsupported codecs, and releases the probe on failure or cancellation', async () => {
  for (const options of [{event:'error'}, {width:0}]) {
    const {api, urls} = videoReader(options);
    await assert.rejects(api.prepareVideo(sample('demo.mp4')),/H\.264/);
    assert.equal(urls.size,0);
  }
  const {api, urls} = videoReader({event:'none'}), ac = new AbortController();
  const pending = api.prepareVideo(sample('demo.mp4'),ac.signal);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(urls.size,1);
  ac.abort();
  assert.equal(await pending,null);
  assert.equal(urls.size,0);
});
