(() => {
  'use strict';
  const CHUNK = 16 * 1024, MAX_SIZE = 200 * 1024 * 1024, IDLE_MS = 60_000;
  const validId = id => typeof id === 'string' && /^[A-Za-z0-9_-]{1,96}$/.test(id);
  const validFile = (id, size, mime) => validId(id) && Number.isSafeInteger(size) &&
    size > 0 && size <= MAX_SIZE && (mime === 'video/mp4' || mime === 'video/webm');
  const small = text => text.length <= CHUNK && new Blob([text]).size <= CHUNK;

  // One reliable ordered channel. Objects are application controls, arrays are
  // transport frames. Raw binary belongs to the one accepted offer in flight.
  function create(channel, {sender, valid, allowFile, onControl, onFile, onProgress, onError, onOpen, onClose}) {
    let current = null, serial = 0, opened = false, closed = false;
    const reliable = channel.ordered !== false && channel.maxRetransmits == null && channel.maxPacketLifeTime == null;
    channel.binaryType = 'arraybuffer';
    channel.bufferedAmountLowThreshold = CHUNK;

    function active() {
      try { return reliable && !closed && channel.readyState === 'open' && !!valid(); }
      catch { return false; }
    }
    function write(data) {
      if (!active()) return false;
      try { channel.send(data); return true; }
      catch { return false; }
    }
    function control(obj) {
      try {
        const text = JSON.stringify(obj);
        return text[0] === '{' && small(text) && write(text);
      } catch { return false; }
    }
    function start(job) {
      current = job;
      job.bytes = 0;
      job.last = Date.now();
      function checkIdle() {
        if (current !== job) return;
        const remaining = IDLE_MS - (Date.now() - job.last);
        if (remaining <= 0) stop(true);
        else job.timer = setTimeout(checkIdle, remaining);
      }
      job.timer = setTimeout(checkIdle, IDLE_MS);
    }
    function finish(success) {
      const job = current;
      current = null;
      clearTimeout(job.timer);
      job.resolve?.(success);
    }
    function stop(error = false, notify = true) {
      const job = current;
      if (!job) return;
      finish(false);
      if (notify) write(JSON.stringify(['stop', job.serial, error]));
      if (error) onError?.(job.id);
    }
    async function send(id, blob) {
      if (sender !== true || current || !active()) return false;
      if (!(blob instanceof Blob) || !validFile(id, blob.size, blob.type)) {
        onError?.(id);
        return false;
      }
      return new Promise(resolve => {
        start({id, serial: ++serial, blob, resolve});
        if (!write(JSON.stringify(['offer', serial, id, blob.size, blob.type]))) stop(true, false);
      });
    }
    async function pump() {
      const job = current;
      if (!sender || !job?.accepted || job.reading) return;
      job.reading = true;
      try {
        // Leave room for controls. Resume on bufferedamountlow, never poll.
        while (current === job && channel.bufferedAmount < 4 * CHUNK) {
          if (!active()) return stop();
          const data = await job.blob.slice(job.bytes, job.bytes + CHUNK).arrayBuffer();
          if (current !== job) return;
          if (!write(data)) return stop(true);
          job.bytes += data.byteLength;
          job.last = Date.now();
          if (job.bytes === job.blob.size) return finish(true);
        }
      } catch {
        if (current === job) stop(true);
      } finally { job.reading = false; }
    }
    function frame(packet) {
      const [kind, number] = packet;
      if (!Number.isSafeInteger(number) || number <= 0) return;
      if (kind === 'stop' && number === current?.serial) {
        stop(packet[2] === true, false);
      } else if (kind === 'accept' && sender && number === current?.serial) {
        current.accepted = true;
        pump();
      } else if (kind === 'offer' && sender === false && number > serial) {
        const [, , id, size, mime] = packet;
        // An eligibility change can prevent delivery of a prior stop frame.
        // Ordering guarantees no old bytes can follow the newer offer.
        stop(false, false);
        serial = number;
        let allowed = false;
        try { allowed = validFile(id, size, mime) && allowFile?.(id, size, mime) === true; }
        catch {}
        if (!allowed) {
          write(JSON.stringify(['stop', number, true]));
          if (validId(id)) onError?.(id);
          return;
        }
        start({id, serial, size, mime, parts: [], batch: []});
        if (!write(JSON.stringify(['accept', serial]))) stop(true, false);
      }
    }
    function receive(data) {
      const job = current;
      if (sender !== false || !job) return;
      if (!(data instanceof ArrayBuffer) || data.byteLength !== Math.min(CHUNK, job.size - job.bytes)) return stop(true);
      job.batch.push(data);
      job.bytes += data.byteLength;
      job.last = Date.now();
      // Fold each MiB into an immutable Blob to avoid keeping all raw buffers
      // and making another full-sized copy on the last chunk.
      if (job.batch.length === 64 || job.bytes === job.size) {
        job.parts.push(new Blob(job.batch));
        job.batch.length = 0;
      }
      onProgress?.(job.id, job.bytes, job.size);
      if (current !== job || job.bytes !== job.size) return;
      if (!active()) return stop();
      const blob = new Blob(job.parts, {type: job.mime});
      finish(true);
      onFile?.(job.id, blob);
    }
    function message({data}) {
      if (!active()) return stop(false, false);
      if (typeof data !== 'string') return receive(data);
      if (!small(data)) return;
      let obj;
      try { obj = JSON.parse(data); } catch { return; }
      if (Array.isArray(obj)) frame(obj);
      else if (obj && typeof obj === 'object') onControl?.(obj);
    }
    function open() {
      if (closed || opened || channel.readyState !== 'open') return;
      opened = true;
      onOpen?.();
    }
    function close() {
      if (closed) return;
      closed = true;
      stop(false, false);
      for (const [event, listener] of Object.entries(listeners)) channel.removeEventListener(event, listener);
      if (channel.readyState !== 'closed') channel.close();
      onClose?.();
    }
    const listeners = {open, message, bufferedamountlow: pump, close, error: () => stop(true)};
    for (const [event, listener] of Object.entries(listeners)) channel.addEventListener(event, listener);
    if (!reliable || channel.readyState === 'closed') queueMicrotask(close);
    else if (channel.readyState === 'open') queueMicrotask(open);
    return {control, send, cancel: () => stop(), close};
  }
  window.slideTransfer = Object.freeze({create});
})();
