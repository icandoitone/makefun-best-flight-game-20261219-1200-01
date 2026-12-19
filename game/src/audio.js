// Synthesized sound: engine hum, wind rush, ring chimes, warnings and the
// landing thump — all WebAudio oscillators and filtered noise, no files.
(function () {
  'use strict';
  var EP = (window.EP = window.EP || {});

  EP.makeAudio = function () {
    var ctx = null;
    var master = null;
    var engineOsc = null;
    var engineOsc2 = null;
    var engineGain = null;
    var windSource = null;
    var windGain = null;
    var windFilter = null;
    var muted = false;

    function ensure() {
      if (ctx) {
        if (ctx.state === 'suspended') ctx.resume();
        return true;
      }
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.85;
      master.connect(ctx.destination);

      // Engine: two detuned saws through a low-pass, pitch follows throttle.
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc2 = ctx.createOscillator();
      engineOsc2.type = 'square';
      var engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 420;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(engineFilter);
      engineOsc2.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(master);
      engineOsc.start();
      engineOsc2.start();

      // Wind: looping white noise, band-passed, level follows airspeed.
      var buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      var data = buffer.getChannelData(0);
      var last = 0;
      for (var i = 0; i < data.length; i++) {
        var white = Math.random() * 2 - 1;
        last = last * 0.72 + white * 0.28; // soften into a rush
        data[i] = last * 1.6;
      }
      windSource = ctx.createBufferSource();
      windSource.buffer = buffer;
      windSource.loop = true;
      windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 620;
      windFilter.Q.value = 0.55;
      windGain = ctx.createGain();
      windGain.gain.value = 0;
      windSource.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(master);
      windSource.start();
      return true;
    }

    function tone(freq, dur, type, gain, when, slideTo) {
      if (!ensure()) return;
      var t = ctx.currentTime + (when || 0);
      var osc = ctx.createOscillator();
      var g = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(gain || 0.18, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g);
      g.connect(master);
      osc.start(t);
      osc.stop(t + dur + 0.05);
    }

    function noiseBurst(dur, gain, freq) {
      if (!ensure()) return;
      var t = ctx.currentTime;
      var buffer = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
      var data = buffer.getChannelData(0);
      for (var i = 0; i < data.length; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
      }
      var src = ctx.createBufferSource();
      src.buffer = buffer;
      var filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = freq || 500;
      var g = ctx.createGain();
      g.gain.value = gain;
      src.connect(filter);
      filter.connect(g);
      g.connect(master);
      src.start(t);
    }

    return {
      unlock: ensure,
      setMuted: function (value) {
        muted = value;
        if (master) master.gain.value = muted ? 0 : 0.85;
      },
      isMuted: function () { return muted; },
      // Continuous engine and wind, called every frame while flying.
      updateFlight: function (throttle, speed, flying) {
        if (!ctx) return;
        var t = ctx.currentTime;
        var rpm = flying ? 52 + throttle * 88 : 0;
        engineOsc.frequency.setTargetAtTime(rpm, t, 0.08);
        engineOsc2.frequency.setTargetAtTime(rpm * 1.5 + 3, t, 0.08);
        engineGain.gain.setTargetAtTime(flying ? 0.045 + throttle * 0.075 : 0, t, 0.12);
        windGain.gain.setTargetAtTime(flying ? Math.min(0.16, speed / 620) : 0, t, 0.2);
        windFilter.frequency.setTargetAtTime(420 + speed * 9, t, 0.2);
      },
      ringChime: function (combo) {
        // A little bell arpeggio that climbs with the combo.
        var base = 660 * Math.pow(1.122, Math.min(combo, 8));
        tone(base, 0.5, 'sine', 0.20, 0);
        tone(base * 1.5, 0.55, 'sine', 0.16, 0.07);
        tone(base * 2, 0.7, 'triangle', 0.14, 0.14);
      },
      centreBonus: function () {
        tone(1318, 0.35, 'triangle', 0.16, 0);
        tone(1760, 0.5, 'triangle', 0.14, 0.09);
      },
      missed: function () {
        tone(330, 0.4, 'triangle', 0.14, 0, 220);
      },
      warning: function () {
        tone(880, 0.14, 'square', 0.055, 0);
        tone(880, 0.14, 'square', 0.055, 0.19);
      },
      touchdown: function (gentle) {
        noiseBurst(0.35, gentle ? 0.22 : 0.4, 320);
        tone(gentle ? 196 : 130, 0.5, 'sine', 0.22, 0, 90);
        if (gentle) {
          tone(523, 0.6, 'triangle', 0.15, 0.18);
          tone(659, 0.6, 'triangle', 0.15, 0.32);
          tone(784, 0.9, 'triangle', 0.17, 0.46);
        }
      },
      crash: function () {
        noiseBurst(0.9, 0.55, 700);
        tone(160, 1.0, 'sawtooth', 0.2, 0, 40);
      },
      splash: function () {
        noiseBurst(0.7, 0.35, 1400);
        tone(420, 0.5, 'sine', 0.1, 0, 140);
      },
      uiClick: function () {
        tone(740, 0.09, 'triangle', 0.1, 0);
      },
      fanfare: function () {
        var notes = [523, 659, 784, 1046, 784, 1046];
        for (var i = 0; i < notes.length; i++) {
          tone(notes[i], 0.55, 'triangle', 0.16, i * 0.16);
        }
      },
    };
  };
})();
