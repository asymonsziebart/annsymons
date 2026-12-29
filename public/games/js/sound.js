// Web Audio API synthesized 90s Windows PC sounds (iPhone Safari user-gesture safe)
window.TT99Sound = (function () {
  let ctx = null;
  let muted = false;

  function getCtx() {
    if (muted) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(function () {});
    }
    return ctx;
  }

  function tone(freq, startOffset, duration, type, gainVal) {
    const c = getCtx();
    if (!c) return;
    const now = c.currentTime + startOffset;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(gainVal || 0.08, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  function playStartup() {
    const notes = [
      [392.0, 0.0, 0.65],
      [493.88, 0.14, 0.7],
      [587.33, 0.28, 0.75],
      [783.99, 0.44, 1.15],
      [659.25, 0.62, 1.05],
      [987.77, 0.80, 1.2]
    ];
    notes.forEach(function (n) { tone(n[0], n[1], n[2], "triangle", 0.075); });
  }

  function playClick() { tone(880, 0, 0.04, "square", 0.025); }
  function playDing() { tone(740, 0, 0.18, "sine", 0.07); tone(554.37, 0.12, 0.28, "sine", 0.06); }
  function playError() { tone(220, 0, 0.18, "sawtooth", 0.06); tone(165, 0.14, 0.25, "sawtooth", 0.06); }
  function playCard() { tone(520, 0, 0.045, "triangle", 0.04); }
  function playWin() {
    [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) {
      tone(f, i * 0.11, 0.35, "triangle", 0.07);
    });
  }

  return {
    playStartup, playClick, playDing, playError, playCard, playWin,
    isMuted: function () { return muted; },
    toggleMute: function () { muted = !muted; return muted; }
  };
})();
