/* audio.js — synthesized SFX via the Web Audio API. No asset files.
 * Toggleable; respects a muted preference in localStorage. */
(function (global) {
  'use strict';
  var ctx = null, muted = false;

  try { muted = global.localStorage.getItem('secplus.muted') === '1'; } catch (e) {}

  function ac() {
    if (!ctx) {
      var AC = global.AudioContext || global.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  // One oscillator note with an ADSR-ish envelope.
  function tone(freq, start, dur, type, gain) {
    var c = ac(); if (!c) return;
    var t0 = c.currentTime + start;
    var osc = c.createOscillator();
    var g = c.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain || 0.18, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(c.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  function sweep(f1, f2, start, dur, type, gain) {
    var c = ac(); if (!c) return;
    var t0 = c.currentTime + start;
    var osc = c.createOscillator();
    var g = c.createGain();
    osc.type = type || 'sawtooth';
    osc.frequency.setValueAtTime(f1, t0);
    osc.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain || 0.16, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(c.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  var S = {
    correct: function () { if (muted) return; tone(660, 0, 0.12, 'sine', 0.16); tone(990, 0.08, 0.16, 'sine', 0.16); },
    wrong:   function () { if (muted) return; tone(196, 0, 0.18, 'square', 0.12); tone(146, 0.10, 0.22, 'square', 0.12); },
    click:   function () { if (muted) return; tone(440, 0, 0.04, 'triangle', 0.08); },
    combo:   function (n) { if (muted) return; var base = 520 + Math.min(n, 8) * 60; tone(base, 0, 0.08, 'triangle', 0.14); tone(base * 1.5, 0.06, 0.1, 'triangle', 0.12); },
    levelup: function () { if (muted) return; [523, 659, 784, 1047].forEach(function (f, i) { tone(f, i * 0.09, 0.16, 'triangle', 0.16); }); },
    alarm:   function () { if (muted) return; sweep(880, 440, 0, 0.3, 'sawtooth', 0.12); sweep(880, 440, 0.32, 0.3, 'sawtooth', 0.12); },
    start:   function () { if (muted) return; sweep(220, 660, 0, 0.4, 'sawtooth', 0.12); },
    victory: function () { if (muted) return; [523, 659, 784, 1047, 1319].forEach(function (f, i) { tone(f, i * 0.12, 0.3, 'triangle', 0.16); }); },
    fail:    function () { if (muted) return; [392, 330, 262].forEach(function (f, i) { tone(f, i * 0.16, 0.3, 'sawtooth', 0.14); }); }
  };

  function toggleMute() {
    muted = !muted;
    try { global.localStorage.setItem('secplus.muted', muted ? '1' : '0'); } catch (e) {}
    if (!muted) S.click();
    return muted;
  }
  function isMuted() { return muted; }

  global.SFX = { play: S, toggleMute: toggleMute, isMuted: isMuted, resume: ac };
})(window);
