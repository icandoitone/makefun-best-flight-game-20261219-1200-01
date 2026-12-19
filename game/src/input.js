// Keyboard and mouse steering. Held keys are polled each frame; one-shot
// actions (pause, help, restart, mute) are queued as events for the game.
(function () {
  'use strict';
  var EP = (window.EP = window.EP || {});

  EP.makeInput = function (canvas) {
    var held = {};
    var events = [];
    var mouse = { x: 0, y: 0, active: false, down: false };

    var GAME_KEYS = [
      'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space',
      'KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyR', 'KeyF', 'KeyP', 'KeyH',
      'KeyM', 'Enter', 'Escape', 'ShiftLeft', 'ShiftRight',
      'ControlLeft', 'ControlRight',
    ];

    window.addEventListener('keydown', function (e) {
      if (GAME_KEYS.indexOf(e.code) !== -1) e.preventDefault();
      if (e.repeat) return;
      held[e.code] = true;
      events.push({ type: 'key', code: e.code });
    });
    window.addEventListener('keyup', function (e) {
      held[e.code] = false;
    });
    window.addEventListener('blur', function () {
      held = {};
      mouse.down = false;
    });

    canvas.addEventListener('mousemove', function (e) {
      var rect = canvas.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      mouse.active = true;
    });
    canvas.addEventListener('mousedown', function () {
      mouse.down = true;
      events.push({ type: 'click' });
    });
    window.addEventListener('mouseup', function () {
      mouse.down = false;
    });
    canvas.addEventListener('mouseleave', function () {
      mouse.active = false;
    });
    // Touch: drag to steer, tap for one-shot actions.
    canvas.addEventListener('touchstart', function (e) {
      e.preventDefault();
      events.push({ type: 'click' });
      updateTouch(e);
    }, { passive: false });
    canvas.addEventListener('touchmove', function (e) {
      e.preventDefault();
      updateTouch(e);
    }, { passive: false });
    canvas.addEventListener('touchend', function () {
      mouse.active = false;
    });
    function updateTouch(e) {
      if (!e.touches.length) return;
      var rect = canvas.getBoundingClientRect();
      var t = e.touches[0];
      mouse.x = ((t.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = ((t.clientY - rect.top) / rect.height) * 2 - 1;
      mouse.active = true;
    }

    function any() {
      for (var i = 0; i < arguments.length; i++) {
        if (held[arguments[i]]) return true;
      }
      return false;
    }

    return {
      // Continuous control axes in [-1, 1]. Keyboard wins over mouse when
      // both are used; mouse has a dead zone around the screen centre.
      axes: function () {
        var roll = 0;
        var pitch = 0;
        if (any('ArrowLeft', 'KeyA')) roll -= 1;
        if (any('ArrowRight', 'KeyD')) roll += 1;
        if (any('ArrowUp', 'KeyW')) pitch += 1; // up arrow climbs
        if (any('ArrowDown', 'KeyS')) pitch -= 1;
        if (roll === 0 && mouse.active && Math.abs(mouse.x) > 0.07) {
          roll = EP.clamp(mouse.x * 1.5, -1, 1);
        }
        if (pitch === 0 && mouse.active && Math.abs(mouse.y) > 0.07) {
          pitch = EP.clamp(-mouse.y * 1.4, -1, 1);
        }
        var throttle = 0;
        if (any('ShiftLeft', 'ShiftRight', 'KeyR')) throttle += 1;
        if (any('ControlLeft', 'ControlRight', 'KeyF')) throttle -= 1;
        return {
          roll: roll,
          pitch: pitch,
          throttle: throttle,
          brake: any('Space'),
        };
      },
      drainEvents: function () {
        var out = events;
        events = [];
        return out;
      },
      mouse: mouse,
    };
  };
})();
