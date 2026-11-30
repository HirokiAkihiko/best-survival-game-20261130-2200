// Procedural sound: every effect is synthesized with WebAudio, no files.
export function createAudio() {
  let ctx = null;
  let master = null;
  let fireNoise = null;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.32;
      master.connect(ctx.destination);
    } catch {
      return false;
    }
    return true;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure() || ctx.state === 'suspended') return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noiseBurst(dur, vol, lowpass) {
    if (!ensure() || ctx.state === 'suspended') return;
    const t0 = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(t0);
  }

  return {
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume();
    },
    chop() {
      noiseBurst(0.09, 0.5, 900);
      tone(140, 0.08, 'triangle', 0.25, 70);
    },
    pickup() {
      tone(660, 0.09, 'sine', 0.22, 990);
    },
    craft() {
      tone(392, 0.12, 'triangle', 0.22);
      setTimeout(() => tone(523, 0.14, 'triangle', 0.22), 90);
    },
    eat() {
      tone(300, 0.07, 'sine', 0.2, 420);
      setTimeout(() => tone(340, 0.07, 'sine', 0.18, 460), 80);
    },
    hurt() {
      tone(220, 0.18, 'sawtooth', 0.25, 90);
    },
    wolfDie() {
      tone(320, 0.35, 'sawtooth', 0.2, 60);
    },
    growl() {
      tone(75, 0.5, 'sawtooth', 0.16, 55);
    },
    nightfall() {
      tone(196, 0.5, 'sine', 0.2, 130);
      setTimeout(() => tone(147, 0.7, 'sine', 0.18, 98), 220);
    },
    dawn() {
      tone(262, 0.3, 'sine', 0.2, 392);
      setTimeout(() => tone(392, 0.4, 'sine', 0.18, 523), 180);
    },
    win() {
      [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.22), i * 140));
    },
    // Looping fire crackle while a campfire burns nearby; call with 0 to stop.
    setFire(level) {
      if (!ensure()) return;
      if (level <= 0) {
        if (fireNoise) {
          try { fireNoise.stop(); } catch { /* already stopped */ }
          fireNoise = null;
        }
        return;
      }
      if (fireNoise) return;
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 420;
      filter.Q.value = 0.6;
      const g = ctx.createGain();
      g.gain.value = 0.05 * level;
      src.connect(filter);
      filter.connect(g);
      g.connect(master);
      src.start();
      fireNoise = src;
    },
  };
}
