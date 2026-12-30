// Only display capture tracks are registered here. A deck canvas is always
// a detail source, even after replacing a movie on the same RTP sender.
(() => {
  'use strict';
  const displays = new WeakMap(), configured = new WeakMap();
  const captureOptions = () => ({
    video: {width: {ideal: 1920}, height: {ideal: 1080}, frameRate: {ideal: 30, max: 30}},
    audio: {echoCancellation: false, noiseSuppression: false, autoGainControl: false, suppressLocalAudioPlayback: false, restrictOwnAudio: true},
    systemAudio: 'include', windowAudio: 'system', surfaceSwitching: 'include', selfBrowserSurface: 'exclude'
  });
  function preferMotion(track, enabled) {
    displays.set(track, !!enabled);
    try {
      // Keep the native screen encoder for live display. Forcing 'motion'
      // made Chrome downscale even a local tab to 480 px in our playback test.
      if ('contentHint' in track) track.contentHint = enabled ? '' : 'detail';
    } catch { /* Display capture remains usable without encoder hints. */ }
  }
  async function tune(sender, track) {
    if (!track) { configured.delete(sender); return; }
    if (sender.track !== track || typeof sender.setParameters !== 'function') return;
    const preference = displays.get(track) ? 'maintain-framerate' : 'maintain-resolution';
    const prior = configured.get(sender);
    if (prior?.track === track && prior.preference === preference) return;
    try {
      const params = sender.getParameters();
      if (!params.encodings?.length) return;
      // Let congestion control pick the bitrate. On slow connections the
      // encoder can lower resolution first when sharing moving content.
      if (params.degradationPreference !== preference) {
        params.degradationPreference = preference;
        await sender.setParameters(params);
      }
      configured.set(sender, {track, preference});
    } catch {
      // Old browsers and renegotiation may reject optional RTP parameters.
      configured.delete(sender);
    }
  }
  window.screenMotion = {captureOptions, preferMotion, tune, isDisplay: track => displays.has(track)};
})();
