// Deterministic seeded random numbers.
// The archipelago, its villages and every screenshot scene must look the
// same on every load, so nothing in world generation may call Math.random.
(function () {
  'use strict';
  var EP = (window.EP = window.EP || {});

  // mulberry32: tiny, fast, good enough for scattering trees and houses.
  EP.makeRng = function (seed) {
    var state = seed >>> 0;
    function next() {
      state = (state + 0x6d2b79f5) >>> 0;
      var t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    return {
      next: next,
      range: function (lo, hi) {
        return lo + next() * (hi - lo);
      },
      int: function (lo, hi) {
        return lo + Math.floor(next() * (hi - lo + 1));
      },
      pick: function (list) {
        return list[Math.floor(next() * list.length)];
      },
      chance: function (p) {
        return next() < p;
      },
    };
  };

  // Hash a pair of integers into [0,1): stable per-cell sparkle and jitter
  // without keeping any state between frames.
  EP.cellHash = function (a, b) {
    var h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
})();
