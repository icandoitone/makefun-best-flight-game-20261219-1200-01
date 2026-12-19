// Deterministic screenshot scenes, selected with ?scene=cover|bank|landing|title
// (the kit's ?shot=start|play|end spellings map onto the same states).
// Each scene parks the Moth in a rich, stable moment: no input, frozen
// clock, so the four entry screenshots render identically every time.
(function () {
  'use strict';
  var EP = (window.EP = window.EP || {});

  EP.sceneFromQuery = function (search) {
    var params = new URLSearchParams(search || '');
    var scene = params.get('scene');
    if (scene) return scene;
    var shot = params.get('shot');
    if (shot === 'start') return 'title';
    if (shot === 'play') return 'cover';
    if (shot === 'end') return 'victory';
    return null;
  };

  // Position the aircraft and game state for a named scene.
  // Returns true when the scene exists.
  EP.applyScene = function (game, scene) {
    var plane = game.plane;
    game.time = 42.5;
    game.popups = [];
    game.particles = [];

    if (scene === 'title') {
      // Gentle bank over the home bay, title over the live scene.
      place(plane, 150, 240, -1450, 0.32, 0.03, -0.30, 48, 0.62);
      game.screen = 'title';
      game.score = 0;
      return true;
    }
    if (scene === 'cover') {
      // The money shot: straight at the first golden ring, coast and
      // Brineford beyond, full instruments lit.
      var ring = game.rings[0];
      place(plane, ring.x - 235, ring.y + 14, ring.z - 330, 0.62, 0.01, -0.16, 52, 0.68);
      game.screen = 'flying';
      game.score = 1250;
      game.combo = 2;
      game.elapsed = 74;
      game.fuel = 238;
      return true;
    }
    if (scene === 'bank') {
      // Hard bank through the Brineford ring with a combo popup up.
      game.rings[0].state = 'done';
      game.rings[0].quality = 0.9;
      game.rings[1].state = 'done';
      game.rings[1].quality = 0.86;
      game.nextRing = 2;
      game.delivered = 2;
      game.centred = 2;
      game.combo = 3;
      game.bestCombo = 3;
      game.score = 3480;
      game.elapsed = 168;
      game.fuel = 191;
      var target = game.rings[2];
      place(plane, target.x - 520, target.y + 26, target.z - 560, 0.72, 0.06, 0.62, 58, 0.78);
      game.screen = 'flying';
      game.popups.push({
        text: 'Dead centre!  +1,140',
        sub: 'Brineford post  ·  combo ×3',
        colour: '#8dffb0',
        big: true,
        born: game.time - 0.55,
        slot: 0,
      });
      game.burst(game.rings[1].x, game.rings[1].y, game.rings[1].z, '#ffd23e', 30, 20);
      return true;
    }
    if (scene === 'landing') {
      // Final approach: low over the lamplit runway, flaring.
      for (var i = 0; i < game.rings.length; i++) {
        game.rings[i].state = 'done';
        game.rings[i].quality = 0.8;
      }
      game.nextRing = game.rings.length;
      game.phase = 'landing';
      game.delivered = 8;
      game.centred = 5;
      game.combo = 8;
      game.bestCombo = 8;
      game.score = 9640;
      game.elapsed = 356;
      game.fuel = 96;
      var rw = EP.runway();
      place(plane, rw.x - 88, rw.elevation + 58, rw.zStart - 560, 0.13, 0.08, -0.10, 31, 0.34);
      plane.verticalSpeed = -2.8;
      game.screen = 'flying';
      game.popups.push({
        text: 'Post delivered!',
        sub: 'Land gently on the Homewick runway',
        colour: '#8fe3ff',
        big: true,
        born: game.time - 0.8,
        slot: 0,
      });
      return true;
    }
    if (scene === 'victory') {
      for (var j = 0; j < game.rings.length; j++) {
        game.rings[j].state = 'done';
        game.rings[j].quality = 0.85;
      }
      game.nextRing = game.rings.length;
      game.phase = 'landed';
      game.delivered = 8;
      game.centred = 5;
      game.bestCombo = 8;
      game.score = 11240;
      game.finalScore = 11240;
      game.elapsed = 389;
      game.fuel = 88;
      game.grade = 'S';
      game.gradeNote = 'Every lamp lit, every ring centred. The isles glow because of you.';
      var strip = EP.runway();
      place(plane, strip.x, strip.elevation + 14, -180, 0.12, 0, 0, 12, 0.1);
      game.screen = 'victory';
      return true;
    }
    return false;
  };

  function place(plane, x, y, z, heading, pitch, roll, speed, throttle) {
    plane.x = x;
    plane.y = y;
    plane.z = z;
    plane.heading = heading;
    plane.pitch = pitch;
    plane.roll = roll;
    plane.speed = speed;
    plane.throttle = throttle;
    plane.verticalSpeed = Math.sin(pitch) * 30;
  }
})();
