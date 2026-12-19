// Boot and main loop: canvas sizing, input routing between screens,
// the fixed-step simulation, and composing each frame back to front.
(function () {
  'use strict';
  var EP = window.EP;
  var C = EP.CONFIG;

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var audio = EP.makeAudio();
  var input = EP.makeInput(canvas);
  var game = EP.makeGame(audio);
  var scenery = EP.buildScenery();
  var cam = EP.makeCamera();

  var sceneName = EP.sceneFromQuery(window.location.search);
  var sceneMode = false;
  if (sceneName && EP.applyScene(game, sceneName)) {
    sceneMode = true;
  }
  EP.updateCamera(cam, game.plane, 0, true);

  function resize() {
    var w = window.innerWidth;
    var h = window.innerHeight;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    cam.width = w;
    cam.height = h;
    cam.cx = w / 2;
    cam.cy = h / 2;
    // Focal length from a ~62 degree horizontal field of view.
    cam.focal = (w / 2) / Math.tan(EP.radians(31));
    cam.dpr = dpr;
  }
  window.addEventListener('resize', resize);
  resize();

  // ---- Screen routing ------------------------------------------------------
  function handleEvents() {
    var events = input.drainEvents();
    for (var i = 0; i < events.length; i++) {
      var ev = events[i];
      if (sceneMode) continue;
      var key = ev.type === 'key' ? ev.code : null;
      if (key === 'KeyM') {
        audio.setMuted(!audio.isMuted());
        continue;
      }
      switch (game.screen) {
        case 'title':
          if (key === 'Enter' || ev.type === 'click') {
            audio.unlock();
            audio.uiClick();
            game.screen = 'briefing';
          } else if (key === 'KeyH') {
            game.helpReturn = 'title';
            game.screen = 'help';
          }
          break;
        case 'briefing':
          if (key === 'Enter' || ev.type === 'click') {
            game.startRun();
            EP.updateCamera(cam, game.plane, 0, true);
          } else if (key === 'Escape') {
            game.screen = 'title';
          }
          break;
        case 'flying':
          if (key === 'KeyP' || key === 'Escape') game.screen = 'paused';
          else if (key === 'KeyH') {
            game.helpReturn = 'flying';
            game.screen = 'help';
          }
          break;
        case 'paused':
          if (key === 'KeyP' || key === 'Escape' || key === 'Enter') {
            game.screen = 'flying';
          } else if (key === 'KeyR') {
            game.startRun();
            EP.updateCamera(cam, game.plane, 0, true);
          } else if (key === 'KeyH') {
            game.helpReturn = 'paused';
            game.screen = 'help';
          }
          break;
        case 'help':
          if (key === 'KeyH' || key === 'Escape' || key === 'Enter') {
            game.screen = game.helpReturn;
          }
          break;
        case 'over':
        case 'victory':
          if (key === 'Enter' || key === 'KeyR' || ev.type === 'click') {
            game.startRun();
            EP.updateCamera(cam, game.plane, 0, true);
          }
          break;
      }
    }
  }

  // ---- Simulation ----------------------------------------------------------
  var STEP = 1 / 120;
  var accumulator = 0;
  var lastStamp = null;

  function simulate(dt) {
    game.time += dt;
    if (game.screen === 'title' || game.screen === 'briefing') {
      // Attract mode: the Moth circles the home bay on her own.
      var plane = game.plane;
      plane.heading = EP.wrapAngle(plane.heading + dt * 0.11);
      plane.roll = EP.lerp(plane.roll, -0.34, dt * 1.5);
      plane.pitch = EP.lerp(plane.pitch, 0.015, dt);
      plane.x += Math.sin(plane.heading) * plane.speed * dt;
      plane.z += Math.cos(plane.heading) * plane.speed * dt;
      plane.y += (240 - plane.y) * dt * 0.4;
      plane.verticalSpeed = 0;
      game.wind = EP.windAt(game.time, plane.x, plane.z);
      EP.updateCamera(cam, plane, dt, false);
      return;
    }
    if (game.screen !== 'flying') {
      audio.updateFlight(0, 0, false);
      return;
    }
    var axes = input.axes();
    var prev = { x: game.plane.x, y: game.plane.y, z: game.plane.z };
    game.stepFlight(dt, axes);
    game.checkRings(prev);
    game.checkGround();
    game.checkFuel();
    game.stepParticles(dt);
    EP.updateCamera(cam, game.plane, dt, false);
    audio.updateFlight(game.plane.throttle, game.plane.speed, game.screen === 'flying');

    // Stall warning beeper, throttled so it nags rather than screams.
    game.warningTimer -= dt;
    var agl = game.plane.y - EP.terrainHeight(game.plane.x, game.plane.z);
    var danger =
      game.plane.speed < C.stallSpeed + 2 ||
      (agl < 42 && game.plane.verticalSpeed < -4 && game.phase === 'flying');
    if (danger && game.warningTimer <= 0 && game.screen === 'flying') {
      audio.warning();
      game.warningTimer = 0.85;
    }
  }

  // ---- Rendering -----------------------------------------------------------
  function render() {
    ctx.setTransform(cam.dpr, 0, 0, cam.dpr, 0, 0);
    var plane = game.plane;
    var time = game.time;

    EP.drawSky(ctx, cam, time);
    EP.drawClouds(ctx, cam, scenery.clouds, time, true);
    EP.drawTerrain(ctx, cam, time);
    EP.drawRunway(ctx, cam, time, game.phase === 'landing' || game.screen === 'title');
    EP.drawScenery(ctx, cam, scenery, time);
    if (game.screen !== 'title') {
      EP.drawRings(ctx, cam, game.rings, game.nextRing, time);
    } else {
      EP.drawRings(ctx, cam, game.rings, -1, time);
    }
    EP.drawClouds(ctx, cam, scenery.clouds, time, false);
    game.drawParticles(ctx, cam);
    EP.drawEmberTrail(ctx, cam, plane, time);

    // The aircraft herself, large in frame below centre.
    var size = Math.min(cam.width * 0.34, 460);
    var planeY = cam.cy + cam.height * 0.185 - plane.pitch * 90;
    // Ground shadow when low, so height above the strip can be judged.
    drawGroundShadow(plane);
    EP.drawAircraft(ctx, cam.cx, planeY, size, plane.roll, plane.pitch, {
      time: time,
      throttle: plane.throttle,
      damageFlash: game.damageFlash,
      spray: game.spray,
      landingLamp: game.phase === 'landing' || plane.y < 130,
    });

    EP.drawVignette(ctx, cam, plane.speed / C.maxSpeed, time);

    if (game.screen === 'flying' || game.screen === 'paused' ||
        (sceneMode && game.screen === 'flying')) {
      EP.drawHud(ctx, cam, {
        plane: plane,
        rings: game.rings,
        nextRing: game.nextRing,
        phase: game.phase,
        score: game.score,
        combo: game.combo,
        fuel: game.fuel,
        elapsed: game.elapsed,
        wind: game.wind,
        target: game.currentTarget(),
        popups: game.popups,
        time: time,
      });
      if (game.screen === 'flying') EP.drawControlsStrip(ctx, cam);
    }

    switch (game.screen) {
      case 'title': EP.drawTitle(ctx, cam, game, time); break;
      case 'briefing': EP.drawBriefing(ctx, cam, game, time); break;
      case 'help': EP.drawHelp(ctx, cam, game, time); break;
      case 'paused': EP.drawPaused(ctx, cam, game, time); break;
      case 'over': EP.drawGameOver(ctx, cam, game, time); break;
      case 'victory': EP.drawVictory(ctx, cam, game, time); break;
    }
  }

  function drawGroundShadow(plane) {
    var groundY = Math.max(EP.terrainHeight(plane.x, plane.z), 0);
    var height = plane.y - groundY;
    if (height > 320) return;
    var p = EP.project(cam, plane.x, groundY + 1, plane.z);
    if (!p) return;
    var r = EP.clamp(p.scale * 13, 4, 90);
    ctx.fillStyle = 'rgba(10,16,26,' + EP.clamp(0.34 - height / 1100, 0.05, 0.34) + ')';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r, r * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function frame(stamp) {
    requestAnimationFrame(frame);
    if (lastStamp === null) lastStamp = stamp;
    var dt = Math.min((stamp - lastStamp) / 1000, 0.1);
    lastStamp = stamp;
    handleEvents();
    if (sceneMode) {
      // Frozen moment: render the same frame forever.
      EP.updateCamera(cam, game.plane, 0, true);
      render();
      return;
    }
    accumulator += dt;
    var guard = 0;
    while (accumulator >= STEP && guard < 24) {
      simulate(STEP);
      accumulator -= STEP;
      guard++;
    }
    if (guard >= 24) accumulator = 0;
    render();
  }
  requestAnimationFrame(frame);

  // Exposed for headless checks and curious pilots in the console.
  window.EmberPost = { game: game, camera: cam, scenery: scenery };
})();
