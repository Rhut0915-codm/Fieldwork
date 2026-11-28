// Minimal procedural WebAudio cues (muted by default).

window.Sfx = (() => {
  let ctx = null;
  let on = false;

  const ensure = () => {
    if (!ctx && (window.AudioContext || window.webkitAudioContext)) {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
    }
    if (ctx && ctx.state === "suspended") ctx.resume();
  };

  const beep = (freq, dur = 0.1, vol = 0.03, type = "sine", delay = 0) => {
    if (!on) return;
    ensure();
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(ctx.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  };

  return {
    setEnabled(flag) {
      on = Boolean(flag);
      if (on) {
        ensure();
        beep(440, 0.12, 0.03, "triangle");
      }
    },
    isEnabled: () => on,
    tick: (f = 520) => beep(f, 0.06, 0.018, "sine"),
    pulse: (step) => beep([261.6, 329.6, 392, 493.9, 587.3][step % 5], 0.09, 0.022, "sine"),
    fault: () => { beep(140, 0.14, 0.04, "sawtooth"); beep(105, 0.15, 0.03, "triangle", 0.04); },
    chord: () => { beep(392, 0.22, 0.028, "triangle", 0); beep(493.9, 0.24, 0.025, "sine", 0.05); beep(587.3, 0.3, 0.028, "sine", 0.1); },
  };
})();
