// Один тихий фон и короткие жесты. Контекст создаётся только после действия ведущего.
const atmosphere = (() => {
  let ctx, master, loop, noise, unlocked = false;
  let settings = { room: 0, enabled: false, volume: 0, busy: false };
  function init() {
    if (!window.AudioContext) return;
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
      const channel = noise.getChannelData(0);
      for (let i = 0; i < channel.length; i++) channel[i] = Math.random() * 2 - 1;
    }
    unlocked = true;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    sync();
  }
  function sync(next = {}) {
    Object.assign(settings, next);
    if (!ctx || !unlocked) return;

    if (loop) {
        loop.stop();
        loop.disconnect();
        loop = null;
    }

    master.gain.setTargetAtTime(
        settings.enabled && !settings.busy
            ? settings.volume
            : 0,
        ctx.currentTime,
        .08
    );
}

  function cue(kind) {
    if (!ctx || !settings.enabled) return;
    const source = ctx.createBufferSource(), gain = ctx.createGain(), filter = ctx.createBiquadFilter();
    const duration = {paper:.17, page:.31, light:.055, tv:.13}[kind] || .1;
    source.buffer = noise;
    filter.type = 'bandpass';
    filter.frequency.value = {paper:2100,page:1500,light:830,tv:390}[kind];
    gain.gain.setValueAtTime(.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(.15, ctx.currentTime + .009);
    gain.gain.exponentialRampToValueAtTime(.001, ctx.currentTime + duration);
    source.connect(filter).connect(gain).connect(master);
    source.start(); source.stop(ctx.currentTime + duration);
    source.onended = () => {source.disconnect(); filter.disconnect(); gain.disconnect();};
  }
  return {init, sync, cue};
})();