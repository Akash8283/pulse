/**
 * Ringtone and ringback generated with the Web Audio API (no audio files to load).
 */
let ctx: AudioContext | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let nodes: OscillatorNode[] = [];

function audio(): AudioContext | null {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function beep(freqs: number[], start: number, length: number, volume: number) {
  const a = audio();
  if (!a) return;
  const gain = a.createGain();
  gain.gain.setValueAtTime(0, a.currentTime + start);
  gain.gain.linearRampToValueAtTime(volume, a.currentTime + start + 0.03);
  gain.gain.setValueAtTime(volume, a.currentTime + start + length - 0.05);
  gain.gain.linearRampToValueAtTime(0, a.currentTime + start + length);
  gain.connect(a.destination);
  for (const f of freqs) {
    const osc = a.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = f;
    osc.connect(gain);
    osc.start(a.currentTime + start);
    osc.stop(a.currentTime + start + length);
    nodes.push(osc);
  }
}

export function stopTone() {
  if (timer) clearInterval(timer);
  timer = null;
  nodes.forEach((n) => {
    try {
      n.stop();
    } catch {
      /* already stopped */
    }
  });
  nodes = [];
  try {
    navigator.vibrate?.(0);
  } catch {
    /* not supported */
  }
}

/** Incoming call: a bright two-note ring every 2.5 s, plus vibration on phones */
export function playRingtone() {
  stopTone();
  const ring = () => {
    beep([880, 1320], 0, 0.35, 0.12);
    beep([988, 1480], 0.45, 0.35, 0.12);
    try {
      navigator.vibrate?.([400, 200, 400]);
    } catch {
      /* not supported */
    }
  };
  ring();
  timer = setInterval(ring, 2500);
}

/** Outgoing call: the classic ringback (on 1 s, off 2 s) */
export function playRingback() {
  stopTone();
  const ring = () => beep([425], 0, 1, 0.06);
  ring();
  timer = setInterval(ring, 3000);
}

/** Short falling tone when a call ends or is declined */
export function playEndTone() {
  stopTone();
  beep([620], 0, 0.18, 0.08);
  beep([460], 0.22, 0.25, 0.08);
}

/**
 * One bell-like note: a sine plus a few quiet overtones, a fast soft attack and a
 * natural fade, through a gentle low-pass filter so it never sounds harsh.
 */
function chimeNote(a: AudioContext, out: AudioNode, freq: number, start: number, volume: number, decay: number) {
  const t = a.currentTime + start;
  const gain = a.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + decay);
  gain.connect(out);
  // Overtones of a small bell / marimba bar: [ratio, loudness, how fast it fades]
  const partials: [number, number, number][] = [
    [1, 1, 1],
    [2, 0.28, 0.55],
    [3, 0.08, 0.35],
    [4.2, 0.04, 0.2],
  ];
  for (const [ratio, level, fade] of partials) {
    const osc = a.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq * ratio;
    const g = a.createGain();
    g.gain.setValueAtTime(level, t);
    g.gain.exponentialRampToValueAtTime(level * 0.001 + 0.0001, t + decay * fade);
    osc.connect(g).connect(gain);
    osc.start(t);
    osc.stop(t + decay + 0.05);
  }
}

/** New message: a soft, rising two-note chime (doesn't stop a ringtone that is playing) */
let lastMessageTone = 0;
export function playMessageTone() {
  const now = Date.now();
  if (now - lastMessageTone < 800) return; // several messages at once: one sound
  lastMessageTone = now;
  const a = audio();
  if (!a) return;
  const filter = a.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 3800;
  filter.Q.value = 0.5;
  const master = a.createGain();
  master.gain.value = 0.22;
  filter.connect(master).connect(a.destination);
  chimeNote(a, filter, 783.99, 0, 0.55, 0.55); // G5
  chimeNote(a, filter, 1174.66, 0.11, 0.6, 0.9); // D6, rings a little longer
}
