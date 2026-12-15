// Each cue is [onset in milliseconds, relative strength in percent].
window.analyzeRhythm = async function (file) {
  const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const context = new Offline(1, 1, 11025);
  const buffer = await context.decodeAudioData(await file.arrayBuffer());
  const left = buffer.getChannelData(0);
  const right = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : left;
  const hop = Math.round(buffer.sampleRate / 100);
  const flux = new Float32Array(Math.ceil(left.length / hop));
  let low = 0, mid = 0, prevBass = 0, prevMid = 0, prevHigh = 0;

  // Measure attacks in three frequency bands so vocals and soft piano also register.
  for (let frame = 0; frame < flux.length; frame++) {
    let a = 0, b = 0, c = 0;
    const end = Math.min(left.length, (frame + 1) * hop);
    for (let i = frame * hop; i < end; i++) {
      const x = (left[i] + right[i]) * 0.5;
      low += 0.08 * (x - low);
      mid += 0.55 * (x - mid);
      a += low * low;
      b += (mid - low) ** 2;
      c += (x - mid) ** 2;
    }
    const bass = Math.sqrt(a / hop), voice = Math.sqrt(b / hop), high = Math.sqrt(c / hop);
    flux[frame] = 1.5 * Math.max(0, bass - prevBass) +
      Math.max(0, voice - prevMid) + 2 * Math.max(0, high - prevHigh);
    prevBass += (bass - prevBass) * 0.4;
    prevMid += (voice - prevMid) * 0.4;
    prevHigh += (high - prevHigh) * 0.4;
    if (frame % 3000 === 2999) await new Promise(resolve => setTimeout(resolve, 0));
  }

  // Compare against the local average, leaving time to land between jumps.
  const cues = [];
  let total = 0;
  for (let i = 0; i < flux.length + 100; i++) {
    total += (flux[i] || 0) - (flux[i - 201] || 0);
    const j = i - 100;
    const peak = flux[j];
    if (j < 0 || peak < 0.009 + 2.4 * total / 201) continue;
    let strongest = true;
    for (let k = Math.max(0, j - 18); k <= j + 18; k++) {
      if (flux[k] > peak) { strongest = false; break; }
    }
    if (!strongest) continue;
    const time = Math.round(j * hop * 1000 / buffer.sampleRate);
    const strength = Math.min(130, Math.round(45 + 390 * peak));
    const last = cues[cues.length - 1];
    if (last && time - last[0] < 430) {
      if (strength <= last[1] * 1.25) continue;
      cues.pop();
    }
    cues.push([time, strength]);
  }
  return cues;
};
