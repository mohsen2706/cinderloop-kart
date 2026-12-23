// Lightweight procedural Web Audio synthesizer (no external files).

export function createAudioEngine() {
  let ctx = null;
  let muted = false;

  function ensureContext() {
    if (muted || typeof window === "undefined") return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) ctx = new AudioCtx();
    }
    if (ctx && ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, duration, type = "triangle", volume = 0.08, endFreq = null) {
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  return {
    unlock: ensureContext,
    isMuted: () => muted,
    toggleMute: () => {
      muted = !muted;
      return muted;
    },
    countdown: (finalGo = false) => tone(finalGo ? 784 : 440, finalGo ? 0.28 : 0.14, "square", 0.06),
    boost: (tier = "pad") =>
      tone(tier === "mini2" ? 360 : 280, 0.26, "sawtooth", 0.07, tier === "item" ? 760 : 620),
    pickup: () => {
      tone(523, 0.09, "triangle", 0.08, 659);
      setTimeout(() => tone(784, 0.12, "triangle", 0.07), 70);
    },
    itemUse: () => tone(310, 0.16, "sawtooth", 0.06, 520),
    hit: (blocked = false) =>
      blocked ? tone(660, 0.18, "sine", 0.08, 880) : tone(190, 0.3, "square", 0.09, 75),
    lap: () => {
      tone(587, 0.1, "triangle", 0.08);
      setTimeout(() => tone(880, 0.18, "triangle", 0.08), 95);
    },
    finish: () => {
      [523, 659, 784, 1046].forEach((f, i) => {
        setTimeout(() => tone(f, 0.2, "triangle", 0.09), i * 110);
      });
    },
  };
}
