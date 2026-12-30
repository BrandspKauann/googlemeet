import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const window = {};
runInNewContext(readFileSync(new URL('./dist/screen-motion.js', import.meta.url),'utf8'), {window});
const {captureOptions, isDisplay, preferMotion, tune} = window.screenMotion;

test('tab, window and desktop capture request 30 fps without filtering or muting the shared sound', () => {
  const {video,audio,systemAudio,windowAudio} = captureOptions();
  assert.equal(video.frameRate.ideal, 30);
  assert.equal(video.frameRate.max, 30);
  assert.equal(video.width.ideal, 1920);
  assert.equal(video.height.ideal, 1080);
  assert.equal(audio.echoCancellation, false);
  assert.equal(audio.noiseSuppression, false);
  assert.equal(audio.autoGainControl, false);
  assert.equal(audio.suppressLocalAudioPlayback, false);
  assert.equal(audio.restrictOwnAudio, true);
  assert.equal(systemAudio, 'include');
  assert.equal(windowAudio, 'system');
});
test('each peer prefers motion and can switch back to text without replacing tracks or changing bitrate', async () => {
  const track = {contentHint: 'detail'};
  const senders = Array.from({length:2}, () => ({
    track, changes: [],
    getParameters(){return {encodings:[{active:true,maxBitrate:2300000}]};},
    async setParameters(p){this.changes.push(p);}
  }));
  preferMotion(track,true);
  assert.equal(track.contentHint, '');
  assert.ok(isDisplay(track));
  for (const sender of senders) {
    await tune(sender, track);
    await tune(sender, track);
    assert.equal(sender.changes.length,1);
    assert.equal(sender.changes[0].degradationPreference, 'maintain-framerate');
    assert.deepEqual(sender.changes[0].encodings,[{active:true,maxBitrate:2300000}]);
  }
  preferMotion(track,false);
  assert.equal(track.contentHint, 'detail');
  for (const sender of senders) {
    await tune(sender, track);
    assert.equal(sender.changes[1].degradationPreference, 'maintain-resolution');
  }
});
test('a new deck on the same sender restores detail and stale screen updates are ignored', async () => {
  const track = {}, canvas = {contentHint: 'detail'};
  const args = [];
  const sender = {track, getParameters: () => ({encodings:[{}]}),setParameters: async p => args.push(p.degradationPreference)};
  preferMotion(track,true);
  await tune(sender, track);
  sender.track = canvas;
  await tune(sender, canvas);
  await tune(sender, track);
  assert.ok(!isDisplay(canvas));
  assert.deepEqual(args, ['maintain-framerate','maintain-resolution']);
});
test('unsupported settings are optional and a rejected sender can recover after negotiation', async () => {
  const track = {set contentHint(value){throw Error(value);}};
  assert.doesNotThrow(()=>preferMotion(track,true));
  await tune({track}, track);
  let attempts=0;
  const sender={track, getParameters:()=>({encodings:[{}]}),async setParameters(){if(++attempts===1)throw Error('NotSupportedError');}};
  await tune(sender,track);
  await tune(sender,track);
  await tune(sender,track);
  assert.equal(attempts,2);
});
