// Fireplace sound, generated live with the Web Audio API:
// a low, breathing roar (filtered brown noise) plus random crackles and pops.
window.FireAudio = (() => {
  let ctx, master, running = false, timer = null, volume = 0.5;

  function noiseBuffer(seconds, brown) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
    }
    // fade the loop seam
    const f = Math.min(2000, len / 4);
    for (let i = 0; i < f; i++) { const g = i / f; d[i] *= g; d[len - 1 - i] *= g; }
    return buf;
  }

  function init() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);

    // Roar: two overlapping brown-noise loops through a low-pass, slowly modulated.
    const roarBuf = noiseBuffer(7, true);
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass"; lp.frequency.value = 420; lp.Q.value = 0.5;
    const roarGain = ctx.createGain(); roarGain.gain.value = 0.55;
    [0, 3.3].forEach((offset) => {
      const s = ctx.createBufferSource();
      s.buffer = roarBuf; s.loop = true; s.connect(lp); s.start(0, offset);
    });
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.13;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.18;
    lfo.connect(lfoGain).connect(roarGain.gain); lfo.start();
    lp.connect(roarGain).connect(master);

    // Soft hiss of burning gas
    const hiss = ctx.createBufferSource(); hiss.buffer = noiseBuffer(5, false); hiss.loop = true;
    const hp = ctx.createBiquadFilter(); hp.type = "bandpass"; hp.frequency.value = 3500; hp.Q.value = 0.7;
    const hissGain = ctx.createGain(); hissGain.gain.value = 0.012;
    hiss.connect(hp).connect(hissGain).connect(master); hiss.start();

    ctx.crackleBuf = noiseBuffer(0.25, false);
  }

  function crackle(t, strength) {
    const src = ctx.createBufferSource(); src.buffer = ctx.crackleBuf;
    const bp = ctx.createBiquadFilter(); bp.type = "bandpass";
    bp.frequency.value = 1200 + Math.random() * 4500; bp.Q.value = 0.8 + Math.random() * 3;
    const g = ctx.createGain();
    const dur = 0.008 + Math.random() * 0.04 * strength;
    const peak = (0.15 + Math.random() * 0.6) * strength;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.001);
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    let node = src.connect(bp).connect(g);
    if (pan) { pan.pan.value = Math.random() * 1.2 - 0.6; node = node.connect(pan); }
    node.connect(master);
    src.start(t, Math.random() * 0.15, dur + 0.02);
  }

  function schedule() {
    if (!running) return;
    const now = ctx.currentTime;
    // bursts: sometimes a lone tick, sometimes a cluster of snaps
    const burst = Math.random() < 0.25 ? 3 + Math.floor(Math.random() * 6) : 1;
    let t = now + 0.02;
    for (let i = 0; i < burst; i++) {
      crackle(t, Math.random() < 0.08 ? 1.6 : 1);
      t += 0.01 + Math.random() * 0.07;
    }
    timer = setTimeout(schedule, 60 + Math.random() * 420);
  }

  return {
    get on() { return running; },
    start() {
      if (!ctx) init();
      ctx.resume();
      running = true;
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(volume, ctx.currentTime, 0.6);
      clearTimeout(timer); schedule();
    },
    stop() {
      running = false; clearTimeout(timer);
      if (ctx) master.gain.setTargetAtTime(0, ctx.currentTime, 0.4);
    },
    setVolume(v) {
      volume = v;
      if (ctx && running) master.gain.setTargetAtTime(v, ctx.currentTime, 0.1);
    },
  };
})();
