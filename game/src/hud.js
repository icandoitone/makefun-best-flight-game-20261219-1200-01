// Flight instruments: compass tape, altitude and speed tapes, artificial
// horizon, throttle and lamp-oil gauges, score, target arrow and warnings.
// Everything is drawn in amber-on-dark so it stays readable over bright sky.
(function () {
  'use strict';
  var EP = (window.EP = window.EP || {});
  var C = EP.CONFIG;
  var P = EP.PALETTE;

  function panel(ctx, x, y, w, h) {
    ctx.fillStyle = P.hudPanel;
    EP.roundRect(ctx, x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = P.hudPanelEdge;
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  function label(ctx, text, x, y, align, size, colour) {
    ctx.font = '700 ' + (size || 12) + 'px system-ui, sans-serif';
    ctx.textAlign = align || 'left';
    ctx.fillStyle = colour || P.inkDim;
    ctx.fillText(text, x, y);
  }

  // Main HUD entry point. `view` bundles everything the instruments need.
  EP.drawHud = function (ctx, cam, view) {
    drawCompassTape(ctx, cam, view);
    drawAltitudeTape(ctx, cam, view);
    drawSpeedTape(ctx, cam, view);
    drawHorizon(ctx, cam, view);
    drawPitchLadder(ctx, cam, view);
    drawGauges(ctx, cam, view);
    drawScoreBoard(ctx, cam, view);
    drawTargetArrow(ctx, cam, view);
    drawWarnings(ctx, cam, view);
    drawPopups(ctx, cam, view);
  };

  function drawCompassTape(ctx, cam, view) {
    var w = 430;
    var x = cam.cx - w / 2;
    var y = 14;
    panel(ctx, x, y, w, 46);
    var heading = EP.headingDegrees(view.plane.heading);
    var pxPerDeg = 3.4;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x + 6, y + 4, w - 12, 38);
    ctx.clip();
    for (var d = -70; d <= 70; d += 5) {
      var deg = Math.round((heading + d) / 5) * 5;
      var offset = EP.wrapAngle(EP.radians(deg - heading));
      var tx = cam.cx + EP.degrees(offset) * pxPerDeg;
      var norm = ((deg % 360) + 360) % 360;
      var major = norm % 45 === 0;
      ctx.strokeStyle = major ? P.hudAmber : 'rgba(255,247,230,0.55)';
      ctx.lineWidth = major ? 2.2 : 1.2;
      ctx.beginPath();
      ctx.moveTo(tx, y + (major ? 24 : 30));
      ctx.lineTo(tx, y + 40);
      ctx.stroke();
      if (major) {
        label(ctx, EP.compassPoint(norm), tx, y + 19, 'center', 15, P.hudAmber);
      } else if (norm % 30 === 0) {
        label(ctx, String(norm / 10).padStart(2, '0'), tx, y + 19, 'center', 11, P.inkDim);
      }
    }
    ctx.restore();
    // Centre caret and digital heading.
    ctx.fillStyle = P.hudGreen;
    ctx.beginPath();
    ctx.moveTo(cam.cx - 8, y + 46);
    ctx.lineTo(cam.cx + 8, y + 46);
    ctx.lineTo(cam.cx, y + 56);
    ctx.closePath();
    ctx.fill();
    label(ctx, 'HDG ' + String(Math.round(heading)).padStart(3, '0') + '° ' + EP.compassPoint(heading),
      cam.cx, y + 76, 'center', 14, P.hudGreen);
  }

  function tape(ctx, x, y, w, h, value, step, pxPerUnit, format, title, unit, colour, warnBelow) {
    panel(ctx, x, y, w, h);
    label(ctx, title, x + w / 2, y + 17, 'center', 11, P.inkDim);
    var cy = y + h / 2 + 8;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x + 4, y + 22, w - 8, h - 58);
    ctx.clip();
    var first = Math.floor((value - (h / 2) / pxPerUnit) / step) * step;
    for (var v = first; v < value + (h / 2) / pxPerUnit + step; v += step) {
      if (v < 0) continue;
      var ty = cy - (v - value) * pxPerUnit;
      var major = Math.round(v / step) % 2 === 0;
      ctx.strokeStyle = warnBelow !== null && v < warnBelow ? P.hudRed : 'rgba(255,247,230,0.6)';
      ctx.lineWidth = major ? 2 : 1.1;
      ctx.beginPath();
      ctx.moveTo(x + w - (major ? 26 : 17), ty);
      ctx.lineTo(x + w - 8, ty);
      ctx.stroke();
      if (major) label(ctx, format(v), x + w - 30, ty + 4, 'right', 12, P.ink);
    }
    ctx.restore();
    // Current value window.
    ctx.fillStyle = 'rgba(8,14,24,0.92)';
    EP.roundRect(ctx, x + 7, cy - 17, w - 14, 34, 7);
    ctx.fill();
    ctx.strokeStyle = colour;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    label(ctx, format(Math.round(value)), x + w / 2, cy + 7, 'center', 21, colour);
    label(ctx, unit, x + w / 2, y + h - 9, 'center', 11, P.inkDim);
  }

  function drawAltitudeTape(ctx, cam, view) {
    var alt = Math.max(0, view.plane.y);
    tape(ctx, cam.width - 118, cam.cy - 138, 96, 276, alt, 25, 1.15,
      function (v) { return String(v); }, 'ALTITUDE', 'metres', P.hudAmber, null);
    // Height above ground, the number that matters near hills.
    var agl = Math.max(0, view.plane.y - EP.terrainHeight(view.plane.x, view.plane.z));
    var colour = agl < 35 ? P.hudRed : agl < 80 ? P.hudAmber : P.hudGreen;
    label(ctx, 'AGL ' + Math.round(agl) + ' m', cam.width - 70, cam.cy + 162, 'center', 14, colour);
    // Vertical speed arrow.
    var vs = view.plane.verticalSpeed;
    var arrow = vs > 0.8 ? '▲' : vs < -0.8 ? '▼' : '●';
    label(ctx, arrow + ' ' + Math.abs(vs).toFixed(1) + ' m/s', cam.width - 70, cam.cy + 184, 'center', 13, P.inkDim);
  }

  function drawSpeedTape(ctx, cam, view) {
    var kmh = view.plane.speed * 3.6;
    var stallKmh = C.stallSpeed * 3.6;
    tape(ctx, 22, cam.cy - 138, 96, 276, kmh, 20, 1.55,
      function (v) { return String(v); }, 'AIRSPEED', 'km/h',
      kmh < stallKmh + 12 ? P.hudRed : P.hudCyan, stallKmh);
    label(ctx, 'stall ' + Math.round(stallKmh), 70, cam.cy + 162, 'center', 12, P.hudRed);
  }

  function drawHorizon(ctx, cam, view) {
    // Small artificial horizon, bottom centre-left of the score cluster.
    var cx = 196;
    var cy = cam.height - 92;
    var r = 52;
    panel(ctx, cx - r - 12, cy - r - 12, (r + 12) * 2, (r + 12) * 2);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.translate(cx, cy);
    ctx.rotate(-view.plane.roll);
    var pitchPx = EP.degrees(view.plane.pitch) * 1.7;
    ctx.fillStyle = '#3a6a9e';
    ctx.fillRect(-r - 8, -r - 8 + pitchPx, (r + 8) * 2, r + 8);
    ctx.fillStyle = '#8a5f3a';
    ctx.fillRect(-r - 8, pitchPx, (r + 8) * 2, r + 8);
    ctx.strokeStyle = '#fff7e6';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-r, pitchPx);
    ctx.lineTo(r, pitchPx);
    ctx.stroke();
    // Pitch ticks.
    ctx.lineWidth = 1.4;
    [-20, -10, 10, 20].forEach(function (deg) {
      var ty = pitchPx - deg * 1.7;
      var half = deg % 20 === 0 ? 20 : 13;
      ctx.beginPath();
      ctx.moveTo(-half, ty);
      ctx.lineTo(half, ty);
      ctx.stroke();
    });
    ctx.restore();
    // Fixed aircraft symbol.
    ctx.strokeStyle = P.hudAmber;
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 34, cy);
    ctx.lineTo(cx - 11, cy);
    ctx.lineTo(cx - 11, cy + 7);
    ctx.moveTo(cx + 34, cy);
    ctx.lineTo(cx + 11, cy);
    ctx.lineTo(cx + 11, cy + 7);
    ctx.stroke();
    ctx.fillStyle = P.hudAmber;
    ctx.beginPath();
    ctx.arc(cx, cy, 3.4, 0, Math.PI * 2);
    ctx.fill();
    label(ctx, 'ATTITUDE', cx, cy + r + 26, 'center', 11, P.inkDim);
  }

  function drawPitchLadder(ctx, cam, view) {
    // Flight-path marker and pitch ladder around the screen centre.
    var cx = cam.cx;
    var cy = cam.cy - 26;
    ctx.strokeStyle = 'rgba(141,255,176,0.9)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(cx, cy, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 30, cy);
    ctx.lineTo(cx - 14, cy);
    ctx.moveTo(cx + 14, cy);
    ctx.lineTo(cx + 30, cy);
    ctx.moveTo(cx, cy - 24);
    ctx.lineTo(cx, cy - 14);
    ctx.stroke();
    // Ladder lines tilt with roll, offset by pitch.
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-view.plane.roll * 0.85);
    ctx.strokeStyle = 'rgba(255,247,230,0.55)';
    ctx.lineWidth = 1.6;
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,247,230,0.75)';
    [-15, -10, -5, 5, 10, 15].forEach(function (deg) {
      var ty = (EP.degrees(view.plane.pitch) - deg) * 5.2;
      if (Math.abs(ty) > 120) return;
      var half = deg % 10 === 0 ? 56 : 38;
      ctx.beginPath();
      if (deg > 0) {
        ctx.moveTo(-half, ty);
        ctx.lineTo(-18, ty);
        ctx.moveTo(18, ty);
        ctx.lineTo(half, ty);
      } else {
        ctx.setLineDash([7, 6]);
        ctx.moveTo(-half, ty);
        ctx.lineTo(-18, ty);
        ctx.moveTo(18, ty);
        ctx.lineTo(half, ty);
        ctx.setLineDash([]);
      }
      ctx.stroke();
      ctx.textAlign = 'right';
      ctx.fillText(String(Math.abs(deg)), -half - 6, ty + 4);
      ctx.textAlign = 'left';
      ctx.fillText(String(Math.abs(deg)), half + 6, ty + 4);
    });
    ctx.restore();
  }

  function gaugeBar(ctx, x, y, w, fraction, colour, title, valueText) {
    label(ctx, title, x, y - 6, 'left', 11, P.inkDim);
    label(ctx, valueText, x + w, y - 6, 'right', 12, colour);
    ctx.fillStyle = 'rgba(8,14,24,0.85)';
    EP.roundRect(ctx, x, y, w, 13, 6);
    ctx.fill();
    var fill = EP.clamp(fraction, 0, 1);
    if (fill > 0.01) {
      var grad = ctx.createLinearGradient(x, 0, x + w, 0);
      grad.addColorStop(0, colour);
      grad.addColorStop(1, '#ffe9a8');
      ctx.fillStyle = grad;
      EP.roundRect(ctx, x + 1.5, y + 1.5, (w - 3) * fill, 10, 5);
      ctx.fill();
    }
    ctx.strokeStyle = P.hudPanelEdge;
    ctx.lineWidth = 1;
    EP.roundRect(ctx, x, y, w, 13, 6);
    ctx.stroke();
  }

  function drawGauges(ctx, cam, view) {
    var x = cam.width - 292;
    var y = cam.height - 118;
    panel(ctx, x - 14, y - 34, 278, 112);
    gaugeBar(ctx, x, y, 250, view.plane.throttle, P.hudAmber,
      'THROTTLE', Math.round(view.plane.throttle * 100) + '%');
    var fuelFrac = view.fuel / C.fuelSeconds;
    gaugeBar(ctx, x, y + 42, 250, fuelFrac,
      fuelFrac < 0.18 ? P.hudRed : P.hudGreen,
      'LAMP OIL', EP.formatClock(view.fuel));
  }

  function drawScoreBoard(ctx, cam, view) {
    var x = 22;
    var y = 14;
    panel(ctx, x, y, 252, 104);
    label(ctx, 'EMBER POST', x + 16, y + 26, 'left', 13, P.hudAmber);
    label(ctx, EP.formatScore(view.score), x + 16, y + 58, 'left', 30, P.ink);
    var ringText = view.phase === 'landing'
      ? 'All post delivered — land at Homewick'
      : 'Ring ' + Math.min(view.nextRing + 1, C.ringCount) + ' of ' + C.ringCount;
    label(ctx, ringText, x + 16, y + 82, 'left', 13.5, P.hudCyan);
    // Ring progress pips.
    for (var i = 0; i < C.ringCount; i++) {
      var ring = view.rings[i];
      var px = x + 168 + (i % 4) * 20;
      var py = y + 24 + Math.floor(i / 4) * 22;
      ctx.beginPath();
      ctx.arc(px, py, 7, 0, Math.PI * 2);
      if (ring.state === 'done') {
        ctx.fillStyle = P.hudGreen;
        ctx.fill();
      } else if (ring.state === 'missed') {
        ctx.fillStyle = P.hudRed;
        ctx.fill();
      } else if (i === view.nextRing) {
        ctx.strokeStyle = P.ringNext;
        ctx.lineWidth = 2.6;
        ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(255,247,230,0.45)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    }
    if (view.combo > 1) {
      label(ctx, 'COMBO ×' + view.combo, x + 16, y + 128, 'left', 17, P.ringNext);
    }
    // Elapsed time and wind, top right.
    var wx = cam.width - 252;
    panel(ctx, wx, 14, 230, 64);
    label(ctx, 'TIME ' + EP.formatClock(view.elapsed), wx + 16, 42, 'left', 16, P.ink);
    var wind = view.wind;
    var windDeg = Math.round(EP.headingDegrees(wind.direction));
    label(ctx, 'WIND ' + wind.speed.toFixed(0) + ' m/s from ' + windDeg + '°' +
      (wind.gust > 2.4 ? '  GUSTS' : ''), wx + 16, 66, 'left', 13,
      wind.gust > 2.4 ? P.hudAmber : P.inkDim);
  }

  function drawTargetArrow(ctx, cam, view) {
    if (!view.target) return;
    var target = view.target;
    var p = EP.project(cam, target.x, target.y, target.z);
    var dist = Math.hypot(target.x - view.plane.x, target.z - view.plane.z);
    var bearing = Math.atan2(target.x - view.plane.x, target.z - view.plane.z);
    var rel = EP.wrapAngle(bearing - view.plane.heading);
    var onScreen = p && p.x > 70 && p.x < cam.width - 70 && p.y > 90 && p.y < cam.height - 70;
    if (onScreen && Math.abs(rel) < 0.9) {
      // Diamond marker around the target itself.
      ctx.strokeStyle = P.ringNext;
      ctx.lineWidth = 2.4;
      var r = 17 + 3 * Math.sin(view.time * 4);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - r);
      ctx.lineTo(p.x + r, p.y);
      ctx.lineTo(p.x, p.y + r);
      ctx.lineTo(p.x - r, p.y);
      ctx.closePath();
      ctx.stroke();
      label(ctx, Math.round(dist) + ' m', p.x, p.y + r + 20, 'center', 14, P.ringNext);
      return;
    }
    // Edge arrow pointing the way to turn.
    var ax = cam.cx + Math.sin(rel) * (cam.width * 0.36);
    var ay = cam.cy - 120 + Math.cos(rel) * -40 + (Math.abs(rel) > 2.2 ? 130 : 0);
    ax = EP.clamp(ax, 90, cam.width - 90);
    ay = EP.clamp(ay, 120, cam.height - 150);
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(rel);
    ctx.fillStyle = P.ringNext;
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(15, 12);
    ctx.lineTo(0, 4);
    ctx.lineTo(-15, 12);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    label(ctx, target.label, ax, ay + 40, 'center', 14, P.ringNext);
    label(ctx, Math.round(dist) + ' m', ax, ay + 60, 'center', 13, P.ink);
  }

  function drawWarnings(ctx, cam, view) {
    var warnings = [];
    var agl = view.plane.y - EP.terrainHeight(view.plane.x, view.plane.z);
    if (view.plane.speed < C.stallSpeed + 3 && view.phase !== 'landed') {
      warnings.push({ text: 'STALL — nose down, add throttle', colour: P.hudRed });
    }
    if (agl < 42 && view.plane.verticalSpeed < -4 && view.phase === 'flying') {
      warnings.push({ text: 'TERRAIN — pull up', colour: P.hudRed });
    }
    if (view.fuel < 45 && view.phase !== 'landed') {
      warnings.push({ text: 'LAMP OIL LOW — head home', colour: P.hudAmber });
    }
    if (view.wind.gust > 3.4) {
      warnings.push({ text: 'GUST — hold her steady', colour: P.hudAmber });
    }
    warnings.forEach(function (warning, i) {
      var y = 104 + i * 34;
      var blink = 0.72 + 0.28 * Math.sin(view.time * 7);
      ctx.globalAlpha = blink;
      ctx.font = '800 19px system-ui, sans-serif';
      var w = ctx.measureText(warning.text).width + 34;
      ctx.fillStyle = 'rgba(40,14,12,0.72)';
      EP.roundRect(ctx, cam.cx - w / 2, y - 23, w, 32, 9);
      ctx.fill();
      ctx.strokeStyle = warning.colour;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      label(ctx, warning.text, cam.cx, y, 'center', 19, warning.colour);
      ctx.globalAlpha = 1;
    });
  }

  function drawPopups(ctx, cam, view) {
    view.popups.forEach(function (popup) {
      var age = view.time - popup.born;
      if (age < 0 || age > 2.4) return;
      var rise = age * 46;
      var alpha = age < 1.7 ? 1 : 1 - (age - 1.7) / 0.7;
      ctx.globalAlpha = alpha;
      ctx.font = '800 ' + (popup.big ? 40 : 28) + 'px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(24,16,8,0.75)';
      var y = cam.cy - 128 - rise + (popup.slot || 0) * 44;
      ctx.strokeText(popup.text, cam.cx, y);
      ctx.fillStyle = popup.colour || P.ringNext;
      ctx.fillText(popup.text, cam.cx, y);
      if (popup.sub) {
        ctx.font = '700 17px system-ui, sans-serif';
        ctx.strokeText(popup.sub, cam.cx, y + 26);
        ctx.fillStyle = P.ink;
        ctx.fillText(popup.sub, cam.cx, y + 26);
      }
      ctx.globalAlpha = 1;
    });
  }

  // Controls reminder strip along the bottom edge during play.
  EP.drawControlsStrip = function (ctx, cam) {
    var text = '←→ / A D bank   ·   ↑↓ / W S pitch   ·   Shift/Ctrl or R/F throttle   ·   Space brake   ·   mouse steers   ·   P pause   ·   H help';
    ctx.font = '600 13.5px system-ui, sans-serif';
    var w = ctx.measureText(text).width + 30;
    ctx.fillStyle = 'rgba(16,24,38,0.55)';
    EP.roundRect(ctx, cam.cx - w / 2, cam.height - 34, w, 25, 8);
    ctx.fill();
    label(ctx, text, cam.cx, cam.height - 17, 'center', 13.5, P.inkDim);
  };
})();
