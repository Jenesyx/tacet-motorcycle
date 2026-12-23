// Optional sound, off until asked for. No audio files: a soft motor tone and filtered noise for wind,
// both driven by the bike's speed.

export function createSound() {
  let ctx = null;
  let master;
  let motorGain;
  let windGain;
  let windFilter;
  let a;
  let b;
  let on = false;

  function build() {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);

    const low = ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 900;
    motorGain = ctx.createGain();
    motorGain.gain.value = 0;
    low.connect(motorGain).connect(master);
    a = ctx.createOscillator();
    a.type = 'triangle';
    b = ctx.createOscillator();
    b.type = 'sine';
    a.connect(low);
    b.connect(low);
    a.start();
    b.start();

    const len = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = last * 0.96 + (Math.random() * 2 - 1) * 0.04;
      d[i] = last * 6;
    }
    // crossfade the tail into the head so the loop has no click
    const fade = 4000;
    for (let i = 0; i < fade; i++) d[len - fade + i] = d[len - fade + i] * (1 - i / fade) + d[i] * (i / fade);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.loopStart = fade / ctx.sampleRate;
    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.Q.value = 0.5;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    src.connect(windFilter).connect(windGain).connect(master);
    src.start();
  }

  return {
    get on() {
      return on;
    },
    async toggle() {
      if (!ctx) build();
      on = !on;
      if (on) await ctx.resume();
      master.gain.setTargetAtTime(on ? 0.5 : 0, ctx.currentTime, 0.25);
      return on;
    },
    update(speed, visible) {
      if (!ctx || !on) return;
      const t = ctx.currentTime;
      const s = Math.min(speed / 30, 1);
      a.frequency.setTargetAtTime(58 + s * 150, t, 0.12);
      b.frequency.setTargetAtTime(117 + s * 330, t, 0.12);
      motorGain.gain.setTargetAtTime(visible ? 0.03 + s * 0.07 : 0, t, 0.2);
      windFilter.frequency.setTargetAtTime(240 + s * 900, t, 0.2);
      windGain.gain.setTargetAtTime(visible ? s * 0.55 : 0, t, 0.25);
    },
  };
}
