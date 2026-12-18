// Sound effects and a short music loop, synthesized with Web Audio. No files, no network.
const Sound = (() => {
  let context, output, music = null, enabled = true;
  const hz = key => 440 * 2 ** ((key - 69) / 12);
  const NAMES = {C:0, D:2, E:4, F:5, G:7, A:9, B:11};
  const midi = note => 12 * (Number(note.slice(1)) + 1) + NAMES[note[0]];

  function unlock() {
    if (!window.AudioContext) return;
    if (!context) {
      context = new AudioContext();
      output = context.createDynamicsCompressor();
      output.connect(context.destination);
    }
    if (context.state === 'suspended') context.resume().catch(() => {});
  }

  function tone(bus, start, key, length, wave = 'triangle', volume = .09, slide = 0) {
    const osc = context.createOscillator(), gain = context.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(hz(key), start);
    if (slide) osc.frequency.exponentialRampToValueAtTime(hz(key + slide), start + length);
    gain.gain.setValueAtTime(.0001, start);
    gain.gain.linearRampToValueAtTime(volume, start + .008);
    gain.gain.exponentialRampToValueAtTime(.0001, start + length);
    osc.connect(gain).connect(bus);
    osc.start(start);
    osc.stop(start + length + .02);
  }

  // [delay in seconds, MIDI key, length, wave, volume, pitch slide in semitones]
  const STEPS = [0, 2, 4, 7, 9, 12, 14, 16, 19];
  const effects = {
    pop: n => {
      const notes = Math.min(6, 1 + Math.floor(n / 3)), root = 67 + Math.min(10, n);
      return Array.from({length: notes}, (_,k) => [k * .045, root + STEPS[k], .12, 'triangle', .1])
        .concat([[0, 96, .04, 'square', .02, -24]]);
    },
    blast: () => [[0, 50, .35, 'sawtooth', .07, -20], [.03, 86, .2, 'square', .03, -30]],
    place: () => [[0, 72, .12, 'sine', .12, 12]],
    earn: () => [72, 76, 79, 84].map((k,i) => [i * .07, k, .16, 'sine', .11]),
    tick: () => [[0, 76, .08, 'square', .045]],
    go: () => [[0, 84, .25, 'square', .05], [0, 79, .25, 'triangle', .08]],
    alarm: () => [[0, 81, .09, 'square', .05], [.14, 81, .09, 'square', .05]],
    hurry: () => [[0, 88, .05, 'square', .04]],
    toggle: () => [[0, 79, .09, 'sine', .1]],
    start: () => [60, 64, 67, 72].map((k,i) => [i * .06, k, .14, 'triangle', .1]),
    level: () => [72, 76, 79].map((k,i) => [i * .1, k, .22, 'triangle', .1]),
    perfect: () => [72, 76, 79, 84, 88, 91, 96].map((k,i) => [i * .07, k, .2, 'triangle', .1])
      .concat([[.5, 84, .6, 'sine', .08], [.5, 91, .6, 'sine', .06]]),
    over: () => [72, 67, 63, 60].map((k,i) => [i * .16, k, .3, 'triangle', .1, i === 3 ? -5 : 0])
  };

  function play(name, arg) {
    if (!enabled || !context || !effects[name]) return;
    const now = context.currentTime + .01;
    for (const [delay, key, length, wave, volume, slide] of effects[name](arg)) {
      tone(output, now + delay, key, length, wave, volume, slide);
    }
  }

  // An eight-bar loop over C - Am - F - G. "-" holds the previous note for another eighth.
  const LEAD = [
    'E5 G5 A5 G5 E5 D5 C5 D5', 'E5 - A5 - C6 B5 A5 E5', 'F5 A5 C6 A5 G5 F5 E5 F5', 'G5 - D5 - G5 A5 B5 D6',
    'E5 G5 A5 G5 E5 D5 C5 D5', 'E5 - A5 - C6 B5 A5 E5', 'F5 A5 C6 A5 G5 F5 E5 D5', 'C5 - G4 - C5 - - -'
  ];
  const ROOTS = ['C3', 'A2', 'F2', 'G2', 'C3', 'A2', 'F2', 'C3'];
  const EIGHTH = .26, LOOP = LEAD.length * 8 * EIGHTH;
  const theme = (() => {
    const events = [];
    LEAD.forEach((bar, b) => {
      bar.split(' ').forEach((note, k) => {
        const t = (b * 8 + k) * EIGHTH;
        if (note === '-') { if (events.length) events[events.length - 1][2] += EIGHTH; return; }
        events.push([t, midi(note), EIGHTH * .9, 'triangle', .07]);
      });
      const root = midi(ROOTS[b]);
      [0, 7, 12, 7].forEach((step, q) =>
        events.push([(b * 8 + q * 2) * EIGHTH, root + step, EIGHTH * 1.6, 'square', .025]));
    });
    return events.sort((a, b) => a[0] - b[0]);
  })();

  function startMusic() {
    const bus = context.createGain();
    bus.gain.value = .5;
    bus.connect(output);
    const track = {bus, base: context.currentTime + .05, next: 0};
    const schedule = () => {
      const horizon = context.currentTime + .2;
      while (track.base + theme[track.next][0] < horizon) {
        const [t, key, length, wave, volume] = theme[track.next];
        tone(bus, Math.max(context.currentTime, track.base + t), key, length, wave, volume);
        if (++track.next === theme.length) { track.next = 0; track.base += LOOP; }
      }
    };
    track.id = setInterval(schedule, 80);
    schedule();
    return track;
  }
  function background(wanted) {
    if (wanted && !music && enabled && context) music = startMusic();
    if (!wanted && music) {
      clearInterval(music.id);
      music.bus.disconnect();
      music = null;
    }
  }
  function mute(value) {
    enabled = !value;
    if (value) background(false);
  }
  return {play, unlock, mute, background};
})();
