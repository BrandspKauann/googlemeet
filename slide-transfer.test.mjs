import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {setImmediate as tick} from 'node:timers/promises';

const sandbox = {window: {}, Blob, ArrayBuffer, queueMicrotask, setTimeout, clearTimeout};
vm.runInNewContext(fs.readFileSync(new URL('./dist/slide-transfer.js', import.meta.url), 'utf8'), sandbox);
const {create} = sandbox.window.slideTransfer;
const chunk = 16 * 1024;
const video = (size, type = 'video/mp4') => new Blob([new Uint8Array(size)], {type});

class Channel extends EventTarget {
  readyState = 'open';
  bufferedAmount = 0;
  sent = [];
  send(data) {
    this.sent.push(data);
    this.bufferedAmount += typeof data === 'string' ? Buffer.byteLength(data) : data.byteLength;
    queueMicrotask(() => {
      this.peer.dispatchEvent(new MessageEvent('message', {data}));
      if (!this.hold) this.drain();
    });
  }
  drain() {
    const low = this.bufferedAmount > this.bufferedAmountLowThreshold;
    this.bufferedAmount = 0;
    if (low) this.dispatchEvent(new Event('bufferedamountlow'));
  }
  close() {
    this.readyState = 'closed';
    this.dispatchEvent(new Event('close'));
  }
}
function pair(t, teacherOptions = {}, studentOptions = {}) {
  const a = new Channel(), b = new Channel();
  a.peer = b;
  b.peer = a;
  const files = [], progress = [], errors = [], controls = [];
  const shared = {valid: () => true, onError: id => errors.push(id), onControl: obj => controls.push(obj.type)};
  const teacher = create(a, {...shared, sender: true, ...teacherOptions});
  const student = create(b, {
    ...shared, sender: false, allowFile: () => true, onFile: (...args) => files.push(args),
    onProgress: (...args) => progress.push(args), ...studentOptions
  });
  t.after(() => {teacher.close(); student.close();});
  return {teacher, student, a, b, files, progress, errors, controls};
}

test('teacher transfers exact bytes over ordered 16 KiB chunks after student acceptance', async t => {
  const bytes = Uint8Array.from({length: 65 * chunk + 9}, (_, i) => i % 251);
  const blob = new Blob([bytes], {type: 'video/webm'});
  const offers = [];
  const {teacher, a, files, progress, errors} = pair(t, {}, {
    allowFile(...args) {offers.push(args); return true;}
  });
  assert.equal(await teacher.send('deck_2-clip', blob), true);
  await tick();
  assert.deepEqual(offers, [['deck_2-clip', bytes.length, 'video/webm']]);
  assert.equal(a.binaryType, 'arraybuffer');
  assert.equal(a.sent.filter(data => data instanceof ArrayBuffer).length, 66);
  assert.ok(a.sent.every(data => typeof data === 'string' || data.byteLength <= chunk));
  assert.equal(files.length, 1);
  assert.equal(files[0][0], 'deck_2-clip');
  assert.equal(files[0][1].type, blob.type);
  assert.deepEqual(new Uint8Array(await files[0][1].arrayBuffer()), bytes);
  assert.deepEqual(progress.at(-1), ['deck_2-clip', bytes.length, bytes.length]);
  assert.deepEqual(errors, []);
});

test('no bytes flow on refusal, missing authorization, invalid metadata or reverse transfer', async t => {
  for (const allowFile of [() => false, undefined]) {
    const {a, teacher, student, files, errors} = pair(t, {}, {allowFile});
    assert.equal(await student.send('video', video(12)), false);
    assert.equal(await teacher.send('video', video(12)), false);
    assert.deepEqual(errors, ['video', 'video']);
    assert.equal(await teacher.send('video', video(12, 'text/html')), false);
    assert.equal(await teacher.send('video', video(0)), false);
    assert.equal(await teacher.send('a'.repeat(97), video(12)), false);
    assert.equal(await teacher.send('bad/id', video(12)), false);
    assert.equal(a.sent.length, 1);
    assert.equal(typeof a.sent[0], 'string');
    assert.deepEqual(files, []);
  }
});

test('backpressure pauses binary data while small controls pass in both directions', async t => {
  const {a, teacher, student, files, progress, controls} = pair(t);
  a.hold = true;
  const sent = teacher.send('video', video(10 * chunk));
  await tick();
  assert.equal(progress.length, 4);
  assert.ok(a.bufferedAmount < 5 * chunk);
  assert.equal(await teacher.send('busy', video(12)), false);
  assert.equal(teacher.control({type: 'pause'}), true);
  assert.equal(student.control({type: 'request'}), true);
  assert.equal(teacher.control({type: 'ç'.repeat(chunk / 2)}), false);
  assert.equal(student.control(['accept', 1]), false);
  await tick();
  assert.deepEqual(controls, ['pause', 'request']);
  assert.equal(progress.length, 4);
  assert.equal(files.length, 0);
  a.hold = false;
  a.drain();
  assert.equal(await sent, true);
  await tick();
  assert.equal(files.length, 1);
});

test('cancellation on either side drops partial data and permits a new transfer of the same id', async t => {
  for (const side of ['teacher', 'student']) {
    const p = pair(t);
    p.a.hold = true;
    const sent = p.teacher.send('same', video(10 * chunk));
    await tick();
    p[side].cancel();
    assert.equal(await sent, false);
    p.a.hold = false;
    p.a.drain();
    assert.equal(await p.teacher.send('same', video(3)), true);
    await tick();
    assert.equal(p.files.length, 1);
    assert.equal(p.files[0][1].size, 3);
    assert.deepEqual(p.errors, []);
  }
});

test('a read completing after cancellation cannot write into the next transfer', async t => {
  const {teacher, a, files} = pair(t);
  const late = Promise.withResolvers();
  const blob = video(4);
  blob.slice = () => ({arrayBuffer: () => late.promise});
  const first = teacher.send('one', blob);
  await tick();
  teacher.cancel();
  const next = teacher.send('two', video(5));
  late.resolve(new ArrayBuffer(4));
  assert.equal(await first, false);
  assert.equal(await next, true);
  await tick();
  assert.deepEqual(files.map(([id]) => id), ['two']);
  assert.deepEqual(a.sent.filter(data => data instanceof ArrayBuffer).map(data => data.byteLength), [5]);
});

test('receiver validates caps and exact block length before delivery and ignores unsolicited bytes', async t => {
  const offered = [];
  const {a, files, progress, controls, errors} = pair(t, {}, {
    allowFile(id) {offered.push(id); return true;}
  });
  a.send(new ArrayBuffer(2));
  a.send(JSON.stringify(['offer', 1, 'oversize', 200 * 1024 * 1024 + 1, 'video/mp4']));
  a.send(JSON.stringify(['offer', 2, 'html', 2, 'text/html']));
  a.send(JSON.stringify(['offer', 3, 'clip', 2, 'video/mp4']));
  a.send(new ArrayBuffer(3));
  a.send(JSON.stringify({type: 'a'.repeat(chunk)}));
  a.send('invalid JSON');
  await tick();
  assert.deepEqual(offered, ['clip']);
  assert.deepEqual(errors, ['oversize', 'html', 'clip']);
  assert.deepEqual(files, []);
  assert.deepEqual(progress, []);
  assert.deepEqual(controls, []);
});

test('eligibility is checked during transfer and close settles pending work once', async t => {
  let allowed = true, opened = 0, closed = 0;
  const {teacher, a, files} = pair(t, {
    valid: () => allowed, onOpen: () => opened++, onClose: () => closed++
  });
  assert.equal(opened, 0);
  await tick();
  assert.equal(opened, 1);
  a.hold = true;
  const first = teacher.send('first', video(10 * chunk));
  await tick();
  allowed = false;
  a.drain();
  assert.equal(await first, false);
  assert.equal(teacher.control({type: 'pause'}), false);
  assert.equal(await teacher.send('forbidden', video(2)), false);
  allowed = true;
  assert.equal(await teacher.send('recovered', video(3)), true);
  await tick();
  assert.deepEqual(files.map(([id]) => id), ['recovered']);
  const last = teacher.send('last', video(3));
  teacher.close();
  teacher.close();
  assert.equal(await last, false);
  assert.equal(closed, 1);
  assert.equal(teacher.control({type: 'pause'}), false);
  assert.deepEqual(files.map(([id]) => id), ['recovered']);
});

test('a cancelled offer cannot authorize a later offer even with the same id', async t => {
  let offers = 0;
  const {teacher, a, files} = pair(t, {}, {allowFile: () => ++offers === 1});
  const first = teacher.send('clip', video(8));
  teacher.cancel();
  const second = teacher.send('clip', video(8));
  assert.equal(await first, false);
  assert.equal(await second, false);
  assert.equal(offers, 2);
  assert.equal(a.sent.some(data => data instanceof ArrayBuffer), false);
  assert.deepEqual(files, []);
});

test('a failed local read aborts both sides without poisoning the next file', async t => {
  const {teacher, files, errors} = pair(t);
  const blob = video(4);
  blob.slice = () => {throw new Error('read failed');};
  assert.equal(await teacher.send('unreadable', blob), false);
  assert.equal(await teacher.send('ok', video(5)), true);
  await tick();
  assert.deepEqual(errors, ['unreadable', 'unreadable']);
  assert.deepEqual(files.map(([id]) => id), ['ok']);
});
