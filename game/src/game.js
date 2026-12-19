// Game state and rules: the flight model, the eight-ring delivery course,
// scoring and combos, wind gusts, the final landing and every screen state
// (title, briefing, flying, paused, help, crashed, victory).
(function () {
  'use strict';
  var EP = (window.EP = window.EP || {});
  var C = EP.CONFIG;

  EP.makeGame = function (audio) {
    var game = {
      screen: 'title', // title | briefing | flying | paused | help | over | victory
      phase: 'flying', // flying | landing | landed
      plane: null,
      rings: [],
      nextRing: 0,
      score: 0,
      combo: 0,
      bestCombo: 0,
      centred: 0,
      delivered: 0,
      fuel: C.fuelSeconds,
      elapsed: 0,
      time: 0,
      popups: [],
      particles: [],
      wind: { speed: 3, gust: 0, direction: 0.7 },
      message: '',
      grade: '',
      gradeNote: '',
      crashReason: '',
      warningTimer: 0,
      damageFlash: 0,
      spray: 0,
      helpReturn: 'title',
      finalScore: 0,
    };

    function freshPlane() {
      return {
        x: EP.runway().x,
        y: C.startAltitude,
        z: -1150,
        heading: 0,
        pitch: 0.02,
        roll: 0,
        speed: C.startSpeed,
        throttle: C.cruiseThrottle,
        verticalSpeed: 0,
      };
    }

    game.reset = function () {
      game.plane = freshPlane();
      game.rings = EP.buildCourse();
      game.nextRing = 0;
      game.phase = 'flying';
      game.score = 0;
      game.combo = 0;
      game.bestCombo = 0;
      game.centred = 0;
      game.delivered = 0;
      game.fuel = C.fuelSeconds;
      game.elapsed = 0;
      game.popups = [];
      game.particles = [];
      game.message = '';
      game.crashReason = '';
      game.damageFlash = 0;
      game.spray = 0;
    };
    game.reset();

    game.startRun = function () {
      game.reset();
      game.screen = 'flying';
      audio.unlock();
      addPopup('Deliver the ember post!', 'Fly through the golden ring', '#ffd23e', true);
    };

    function addPopup(text, sub, colour, big) {
      game.popups.push({
        text: text,
        sub: sub || '',
        colour: colour || '#ffd23e',
        big: !!big,
        born: game.time,
        slot: game.popups.length % 2,
      });
      if (game.popups.length > 4) game.popups.shift();
    }
    game.addPopup = addPopup;

    function burst(x, y, z, colour, count, spread) {
      for (var i = 0; i < count; i++) {
        var a = Math.random() * Math.PI * 2;
        var b = Math.random() * Math.PI - Math.PI / 2;
        var v = (0.35 + Math.random() * 0.65) * (spread || 16);
        game.particles.push({
          x: x, y: y, z: z,
          vx: Math.cos(a) * Math.cos(b) * v,
          vy: Math.sin(b) * v + 4,
          vz: Math.sin(a) * Math.cos(b) * v,
          born: game.time,
          life: 1.1 + Math.random() * 0.9,
          colour: colour,
          size: 1.6 + Math.random() * 2.6,
        });
      }
    }
    game.burst = burst;

    // ---- Flight model ----------------------------------------------------
    // Arcade-stable: bank turns the aircraft, pitch trades speed for climb,
    // throttle sets the energy, gusts push the wings around.
    game.stepFlight = function (dt, axes) {
      var plane = game.plane;
      var wind = EP.windAt(game.time, plane.x, plane.z);
      game.wind = wind;

      // Roll toward the stick, easing back to level when released.
      var targetRoll = axes.roll * C.maxRoll;
      var rollStep = C.rollRate * dt;
      plane.roll += EP.clamp(targetRoll - plane.roll, -rollStep, rollStep);
      if (axes.roll === 0) plane.roll *= Math.exp(-dt * 1.6);

      // Pitch toward the stick with a gentle return to level.
      var targetPitch = axes.pitch * C.maxPitch;
      var pitchStep = C.pitchRate * dt;
      plane.pitch += EP.clamp(targetPitch - plane.pitch, -pitchStep, pitchStep);
      if (axes.pitch === 0) plane.pitch *= Math.exp(-dt * 1.1);

      // Gusts buffet the bank; a steady hand (or a centred stick) rides it.
      plane.roll += Math.sin(game.time * 2.3) * wind.gust * 0.0035;
      plane.pitch += Math.sin(game.time * 1.9 + 2) * wind.gust * 0.0016;

      // Heading follows bank, more eagerly at low speed.
      var turnAuthority = EP.clamp(46 / Math.max(plane.speed, 18), 0.72, 1.5);
      plane.heading = EP.wrapAngle(
        plane.heading + Math.sin(plane.roll) * C.turnFromRoll * turnAuthority * dt
      );

      // Throttle and energy.
      plane.throttle = EP.clamp(
        plane.throttle + axes.throttle * C.throttleRate * dt, 0, 1
      );
      if (game.fuel <= 0) plane.throttle = Math.max(0, plane.throttle - dt * 0.25);
      var targetSpeed =
        C.minSpeed + plane.throttle * (C.maxSpeed - C.minSpeed) -
        Math.sin(plane.pitch) * 30 - Math.abs(Math.sin(plane.roll)) * 4;
      if (axes.brake) targetSpeed = Math.min(targetSpeed, 24);
      plane.speed += (targetSpeed - plane.speed) * (1 - Math.exp(-dt * 0.55));
      plane.speed = EP.clamp(plane.speed, 9, C.maxSpeed + 8);

      // Stall: below flying speed the nose drops and lift fades.
      var stalled = plane.speed < C.stallSpeed;
      if (stalled) {
        plane.pitch -= dt * 0.55;
        plane.pitch = Math.max(plane.pitch, -0.42);
      }

      var lift = stalled ? 0.35 : 1;
      plane.verticalSpeed =
        Math.sin(plane.pitch) * C.climbFromPitch * lift -
        C.gravitySink * (1 - plane.throttle * 0.55) -
        Math.abs(Math.sin(plane.roll)) * 3.2;
      if (axes.brake && plane.pitch > -0.05) plane.verticalSpeed -= 1.6;

      // Move, with the wind drifting the whole aircraft sideways.
      var dirX = Math.sin(plane.heading);
      var dirZ = Math.cos(plane.heading);
      plane.x += (dirX * plane.speed + Math.sin(wind.direction) * wind.speed * 0.35) * dt;
      plane.z += (dirZ * plane.speed + Math.cos(wind.direction) * wind.speed * 0.35) * dt;
      plane.y += plane.verticalSpeed * dt;
      if (plane.y > 900) {
        plane.y = 900;
        plane.pitch = Math.min(plane.pitch, 0);
      }

      game.fuel = Math.max(0, game.fuel - dt * (0.55 + plane.throttle * 0.8));
      game.elapsed += dt;
      game.damageFlash = Math.max(0, game.damageFlash - dt * 2.2);
      game.spray = Math.max(0, game.spray - dt * 1.4);
    };

    // ---- Course logic ----------------------------------------------------
    // A ring counts when the aircraft crosses its plane inside the rim.
    // Centred passes pay more and feed the combo; flying wide past the
    // ring marks it missed and the post for that village is lost.
    game.checkRings = function (prev) {
      if (game.phase !== 'flying' || game.nextRing >= game.rings.length) return;
      var ring = game.rings[game.nextRing];
      var plane = game.plane;
      var nx = Math.sin(ring.heading);
      var nz = Math.cos(ring.heading);
      var before = (prev.x - ring.x) * nx + (prev.z - ring.z) * nz;
      var after = (plane.x - ring.x) * nx + (plane.z - ring.z) * nz;
      if (before === after) return;
      if (!((before < 0 && after >= 0) || (before > 0 && after <= 0))) {
        // Still approaching: if we have flown well past the village without
        // crossing, call it missed so the run can continue.
        var dist = Math.hypot(plane.x - ring.x, plane.z - ring.z);
        if (dist > 1500 && after > 0) missRing(ring, 'You flew past ' + ring.label);
        return;
      }
      // Interpolate the crossing point and measure from the ring centre.
      var t = before / (before - after);
      var cx = prev.x + (plane.x - prev.x) * t;
      var cy = prev.y + (plane.y - prev.y) * t;
      var cz = prev.z + (plane.z - prev.z) * t;
      var offset = Math.hypot(cx - ring.x, cy - ring.y, cz - ring.z);
      if (offset <= ring.radius) {
        scoreRing(ring, offset);
      } else if (offset <= ring.radius * 2.6) {
        missRing(ring, 'Wide of the ring — ' + ring.label + ' missed');
      }
    };

    function scoreRing(ring, offset) {
      var quality = 1 - offset / ring.radius; // 1 = dead centre
      ring.state = 'done';
      ring.quality = quality;
      game.delivered++;
      game.combo++;
      game.bestCombo = Math.max(game.bestCombo, game.combo);
      var base = 400;
      var centreBonus = Math.round(quality * quality * 600);
      var comboBonus = (game.combo - 1) * 120;
      var points = base + centreBonus + comboBonus;
      game.score += points;
      var verdict = quality > 0.82 ? 'Dead centre!' :
        quality > 0.55 ? 'Clean through' : 'Scraped through';
      if (quality > 0.82) game.centred++;
      addPopup(verdict + '  +' + points,
        ring.label + (game.combo > 1 ? '  ·  combo ×' + game.combo : ''),
        quality > 0.82 ? '#8dffb0' : '#ffd23e', quality > 0.82);
      audio.ringChime(game.combo);
      if (quality > 0.82) audio.centreBonus();
      burst(ring.x, ring.y, ring.z, '#ffd23e', 46, 22);
      burst(ring.x, ring.y, ring.z, '#8dffb0', 22, 15);
      advanceRing();
    }

    function missRing(ring, why) {
      ring.state = 'missed';
      game.combo = 0;
      addPopup('Missed', why, '#ff7a6e', false);
      audio.missed();
      advanceRing();
    }

    function advanceRing() {
      game.nextRing++;
      if (game.nextRing >= game.rings.length) {
        game.phase = 'landing';
        addPopup('Post delivered!', 'Land gently on the Homewick runway', '#8fe3ff', true);
        audio.fanfare();
      }
    }

    game.currentTarget = function () {
      if (game.phase === 'landing') {
        var rw = EP.runway();
        return { x: rw.x, y: rw.elevation + 30, z: 0, label: 'Homewick runway' };
      }
      var ring = game.rings[game.nextRing];
      if (!ring) return null;
      return { x: ring.x, y: ring.y, z: ring.z, label: ring.label };
    };

    // ---- Ground contact: landing, splash or crash ------------------------
    game.checkGround = function () {
      var plane = game.plane;
      var ground = EP.terrainHeight(plane.x, plane.z);
      var rw = EP.runway();
      var onRunway =
        Math.abs(plane.x - rw.x) < rw.width / 2 + 6 &&
        plane.z > rw.zStart - 30 && plane.z < rw.zEnd + 30;
      var floor = onRunway ? rw.elevation : Math.max(ground, 0);
      if (plane.y > floor + 2.2) return;

      var headingError = Math.min(
        Math.abs(EP.wrapAngle(plane.heading)),
        Math.abs(EP.wrapAngle(plane.heading - Math.PI))
      );
      var gentle =
        plane.verticalSpeed > -C.landingMaxSink &&
        Math.abs(plane.roll) < C.landingMaxRoll &&
        plane.speed < C.landingMaxSpeed + 14;

      if (onRunway && gentle && headingError < 0.5) {
        landSuccessfully();
      } else if (onRunway) {
        crash(plane.verticalSpeed <= -C.landingMaxSink
          ? 'You slammed onto the runway. Flare earlier and sink gently.'
          : Math.abs(plane.roll) >= C.landingMaxRoll
            ? 'A wingtip dug in on touchdown. Land wings-level.'
            : 'You came in across the runway. Line up with the lamps.');
      } else if (ground <= 0.5) {
        // She is a seaplane: a gentle water touchdown is survivable, but
        // the run ends there unless every ring is already delivered.
        if (gentle) {
          game.spray = 1;
          audio.splash();
          if (game.phase === 'landing') {
            crash('A safe splashdown — but the post must reach the runway.');
          } else {
            crash('You ditched in the bay with post still aboard.');
          }
        } else {
          crash('You hit the water hard and the Moth broke up.');
        }
      } else {
        crash('You flew into the hillside. Watch the AGL readout near high ground.');
      }
    };

    function landSuccessfully() {
      var plane = game.plane;
      plane.y = EP.runway().elevation + 2.2;
      plane.pitch = 0;
      plane.roll = 0;
      game.phase = 'landed';
      var sinkBonus = Math.round(EP.clamp(1 + plane.verticalSpeed / C.landingMaxSink, 0, 1) * 500);
      var fuelBonus = Math.round(game.fuel * 2);
      var timeBonus = Math.max(0, Math.round((420 - game.elapsed) * 2));
      game.score += 800 + sinkBonus + fuelBonus + timeBonus;
      game.finalScore = game.score;
      gradeRun();
      game.screen = 'victory';
      audio.touchdown(true);
      burst(plane.x, plane.y + 8, plane.z, '#ffd23e', 60, 20);
      burst(plane.x, plane.y + 8, plane.z, '#ff9a3e', 40, 26);
    }

    function gradeRun() {
      var delivered = game.delivered;
      if (delivered === C.ringCount && game.centred >= 4) {
        game.grade = 'S';
        game.gradeNote = 'Every lamp lit, every ring centred. The isles glow because of you.';
      } else if (delivered === C.ringCount) {
        game.grade = 'A';
        game.gradeNote = 'A full round, delivered before dark. Fine flying.';
      } else if (delivered >= 6) {
        game.grade = 'B';
        game.gradeNote = 'Most villages got their post. The rest will keep till morning.';
      } else if (delivered >= 4) {
        game.grade = 'C';
        game.gradeNote = 'Half the round done — the Moth and her pilot are home safe.';
      } else {
        game.grade = 'D';
        game.gradeNote = 'A short round, but any landing you walk away from counts.';
      }
    }

    function crash(reason) {
      game.crashReason = reason;
      game.damageFlash = 1;
      game.screen = 'over';
      game.finalScore = game.score;
      audio.crash();
      burst(game.plane.x, game.plane.y + 4, game.plane.z, '#ff7a3e', 70, 26);
      burst(game.plane.x, game.plane.y + 4, game.plane.z, '#5a5a66', 40, 16);
    }
    game.crash = crash;

    // Out of lamp oil with no way home ends the run where it glides to.
    game.checkFuel = function () {
      if (game.fuel <= 0 && game.plane.speed < C.stallSpeed - 4 && game.phase !== 'landed') {
        crash('The lamp oil ran dry and the engine coughed to a stop.');
      }
    };

    game.stepParticles = function (dt) {
      for (var i = game.particles.length - 1; i >= 0; i--) {
        var p = game.particles[i];
        if (game.time - p.born > p.life) {
          game.particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.vy -= 7 * dt;
        p.vx *= Math.exp(-dt * 0.8);
        p.vz *= Math.exp(-dt * 0.8);
      }
    };

    game.drawParticles = function (ctx, cam) {
      for (var i = 0; i < game.particles.length; i++) {
        var p = game.particles[i];
        var age = (game.time - p.born) / p.life;
        var sp = EP.project(cam, p.x, p.y, p.z);
        if (!sp) continue;
        ctx.globalAlpha = 1 - age;
        ctx.fillStyle = p.colour;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, EP.clamp(sp.scale * p.size * 0.28, 1, 7), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    return game;
  };
})();
