// Starlight Cartographer — tiny synthesized sound effects (WebAudio, no audio files).
// Every sound is an oscillator built at play time, so the game ships zero audio assets.
export function createAudio() {
  let ctx = null;
  function ensure() {
    try {
      if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') void ctx.resume();
      return ctx;
    } catch { return null; }
  }
  function blip(freq, dur, type, gain) {
    const ac = ensure(); if (!ac) return;
    try {
      const o = ac.createOscillator(); const g = ac.createGain();
      o.type = type || 'sine'; o.frequency.value = freq;
      g.gain.setValueAtTime(gain || 0.08, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
      o.connect(g); g.connect(ac.destination);
      o.start(); o.stop(ac.currentTime + dur);
    } catch { /* sound is decoration, never fatal */ }
  }
  return {
    unlock() { ensure(); },
    charted() { blip(660, 0.18, 'sine', 0.09); setTimeout(() => blip(990, 0.28, 'sine', 0.09), 120); },
    hit() { blip(110, 0.25, 'sawtooth', 0.12); },
    scan() { blip(440, 0.08, 'triangle', 0.05); },
    win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, 0.3, 'sine', 0.09), i * 140)); },
    lose() { blip(220, 0.5, 'sawtooth', 0.08); },
  };
}
