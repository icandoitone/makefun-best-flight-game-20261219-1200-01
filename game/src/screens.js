// Overlay screens drawn over the live dusk scene: title, briefing, pause,
// help, crash report and the victory grade card.
(function () {
  'use strict';
  var EP = (window.EP = window.EP || {});
  var C = EP.CONFIG;
  var P = EP.PALETTE;

  function dim(ctx, cam, alpha) {
    ctx.fillStyle = 'rgba(14,18,34,' + alpha + ')';
    ctx.fillRect(0, 0, cam.width, cam.height);
  }

  function centred(ctx, text, x, y, size, colour, weight) {
    ctx.font = (weight || 700) + ' ' + size + 'px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = colour || P.ink;
    ctx.fillText(text, x, y);
  }

  function card(ctx, x, y, w, h) {
    ctx.fillStyle = 'rgba(18,26,42,0.88)';
    EP.roundRect(ctx, x, y, w, h, 18);
    ctx.fill();
    ctx.strokeStyle = P.hudPanelEdge;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  // A row of little glowing lanterns, the Ember Post signature.
  function lanternRow(ctx, cx, y, count, time) {
    for (var i = 0; i < count; i++) {
      var x = cx + (i - (count - 1) / 2) * 54;
      var bob = Math.sin(time * 1.8 + i * 1.3) * 3;
      var g = ctx.createRadialGradient(x, y + bob, 0, x, y + bob, 26);
      g.addColorStop(0, 'rgba(255,205,110,0.75)');
      g.addColorStop(1, 'rgba(255,180,80,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - 26, y + bob - 26, 52, 52);
      ctx.fillStyle = '#ffd98a';
      ctx.beginPath();
      ctx.ellipse(x, y + bob, 7, 9.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#a86a30';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(x - 6, y + bob - 10, 12, 20);
      ctx.beginPath();
      ctx.moveTo(x - 6, y + bob - 3);
      ctx.lineTo(x + 6, y + bob - 3);
      ctx.moveTo(x - 6, y + bob + 4);
      ctx.lineTo(x + 6, y + bob + 4);
      ctx.stroke();
    }
  }

  EP.drawTitle = function (ctx, cam, game, time) {
    dim(ctx, cam, 0.18);
    lanternRow(ctx, cam.cx, 92, 7, time);
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 4;
    centred(ctx, 'EMBER POST', cam.cx, 196, 88, '#fff3d6', 900);
    centred(ctx, '—  L A N T E R N   R U N  —', cam.cx, 244, 30, P.hudAmber, 800);
    ctx.restore();
    centred(ctx, 'Fly the mail seaplane Moth through eight ember rings', cam.cx, 292, 21, P.ink, 600);
    centred(ctx, 'and light the island villages before the lamps go out.', cam.cx, 320, 21, P.ink, 600);

    var pulse = 0.75 + 0.25 * Math.sin(time * 3);
    ctx.globalAlpha = pulse;
    centred(ctx, 'Press ENTER or click to fly', cam.cx, cam.height - 118, 26, P.hudGreen, 800);
    ctx.globalAlpha = 1;
    centred(ctx, 'H — how to fly      M — sound on/off', cam.cx, cam.height - 80, 16, P.inkDim, 600);
    centred(ctx, 'Best with keyboard and mouse · sound on for the engine hum', cam.cx, cam.height - 52, 14, P.inkDim, 500);
  };

  EP.drawBriefing = function (ctx, cam, game, time) {
    dim(ctx, cam, 0.42);
    var w = 720;
    var h = 470;
    var x = cam.cx - w / 2;
    var y = cam.cy - h / 2;
    card(ctx, x, y, w, h);
    lanternRow(ctx, cam.cx, y + 44, 5, time);
    centred(ctx, 'TONIGHT’S ROUND', cam.cx, y + 102, 34, '#fff3d6', 900);
    var lines = [
      'Eight villages are waiting for their ember post.',
      'Thread each golden ring in order — centred passes and',
      'unbroken combos pay the most. Mind the gusts off Mount Cinder,',
      'watch your lamp oil, then bring the Moth home and land',
      'gently on the lamplit Homewick runway.',
    ];
    lines.forEach(function (line, i) {
      centred(ctx, line, cam.cx, y + 146 + i * 30, 19, P.ink, 500);
    });
    drawControlTable(ctx, cam.cx, y + 322);
    var pulse = 0.75 + 0.25 * Math.sin(time * 3);
    ctx.globalAlpha = pulse;
    centred(ctx, 'ENTER / click — take off', cam.cx, y + h - 26, 21, P.hudGreen, 800);
    ctx.globalAlpha = 1;
  };

  function drawControlTable(ctx, cx, top) {
    var rows = [
      ['Bank / turn', '← →  or  A D  or  mouse'],
      ['Climb / descend', '↑ ↓  or  W S  or  mouse'],
      ['Throttle', 'Shift / Ctrl  or  R / F'],
      ['Air brake', 'Space'],
      ['Pause · Help · Sound', 'P  ·  H  ·  M'],
    ];
    rows.forEach(function (row, i) {
      var y = top + i * 27;
      ctx.font = '600 16px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillStyle = P.inkDim;
      ctx.fillText(row[0], cx - 18, y);
      ctx.textAlign = 'left';
      ctx.fillStyle = P.hudAmber;
      ctx.fillText(row[1], cx + 18, y);
    });
  }

  EP.drawHelp = function (ctx, cam, game, time) {
    dim(ctx, cam, 0.5);
    var w = 760;
    var h = 540;
    var x = cam.cx - w / 2;
    var y = cam.cy - h / 2;
    card(ctx, x, y, w, h);
    centred(ctx, 'HOW TO FLY THE MOTH', cam.cx, y + 56, 30, '#fff3d6', 900);
    var tips = [
      'Bank with ← → to turn; the compass tape up top shows your heading.',
      'Pitch with ↑ ↓. Climbing bleeds speed — keep the airspeed tape',
      'out of the red or she will stall and drop her nose.',
      'The golden ring is next. The arrow and distance tag point the way;',
      'fly through the middle for centre bonuses and combo multipliers.',
      'Gusts near Mount Cinder shove the wings — small, calm corrections.',
      'Lamp oil is your clock. When the round is done, line up with the',
      'runway lamps, slow down with Space, flare, and touch down gently:',
      'wings level, sinking slowly, slower than 160 km/h.',
      'She floats, so a gentle splashdown is survivable — but the post',
      'only counts when it reaches the runway.',
    ];
    tips.forEach(function (line, i) {
      centred(ctx, line, cam.cx, y + 102 + i * 27, 17.5, P.ink, 500);
    });
    drawControlTable(ctx, cam.cx, y + 102 + tips.length * 27 + 26);
    centred(ctx, 'H or ESC — back', cam.cx, y + h - 24, 18, P.hudGreen, 800);
  };

  EP.drawPaused = function (ctx, cam, game, time) {
    dim(ctx, cam, 0.45);
    card(ctx, cam.cx - 250, cam.cy - 150, 500, 300);
    lanternRow(ctx, cam.cx, cam.cy - 104, 3, time);
    centred(ctx, 'PAUSED', cam.cx, cam.cy - 44, 44, '#fff3d6', 900);
    centred(ctx, 'The lamps hold their breath.', cam.cx, cam.cy - 8, 17, P.inkDim, 500);
    centred(ctx, 'P / ESC — keep flying', cam.cx, cam.cy + 44, 19, P.hudGreen, 700);
    centred(ctx, 'R — restart the round      H — help', cam.cx, cam.cy + 78, 17, P.ink, 600);
    centred(ctx, 'Score ' + EP.formatScore(game.score) + '  ·  Ring ' +
      Math.min(game.nextRing + 1, C.ringCount) + ' of ' + C.ringCount,
      cam.cx, cam.cy + 118, 16, P.hudCyan, 600);
  };

  function statRows(ctx, cam, game, top) {
    var rows = [
      ['Post delivered', game.delivered + ' of ' + C.ringCount + ' rings'],
      ['Dead-centre passes', String(game.centred)],
      ['Best combo', '×' + Math.max(game.bestCombo, 1)],
      ['Time aloft', EP.formatClock(game.elapsed)],
      ['Lamp oil left', EP.formatClock(game.fuel)],
    ];
    rows.forEach(function (row, i) {
      var y = top + i * 30;
      ctx.font = '600 17px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillStyle = P.inkDim;
      ctx.fillText(row[0], cam.cx - 16, y);
      ctx.textAlign = 'left';
      ctx.fillStyle = P.ink;
      ctx.fillText(row[1], cam.cx + 16, y);
    });
  }

  EP.drawGameOver = function (ctx, cam, game, time) {
    dim(ctx, cam, 0.52);
    var w = 680;
    var h = 500;
    var x = cam.cx - w / 2;
    var y = cam.cy - h / 2;
    card(ctx, x, y, w, h);
    centred(ctx, 'THE ROUND ENDS EARLY', cam.cx, y + 64, 36, '#ffb0a0', 900);
    // Word-wrap the crash reason by hand-sized chunks.
    var words = game.crashReason.split(' ');
    var lines = [];
    var line = '';
    words.forEach(function (word) {
      if ((line + ' ' + word).length > 52) {
        lines.push(line);
        line = word;
      } else {
        line = line ? line + ' ' + word : word;
      }
    });
    if (line) lines.push(line);
    lines.forEach(function (text, i) {
      centred(ctx, text, cam.cx, y + 108 + i * 28, 18, P.ink, 500);
    });
    statRows(ctx, cam, game, y + 108 + lines.length * 28 + 34);
    centred(ctx, 'SCORE  ' + EP.formatScore(game.finalScore), cam.cx, y + h - 84, 30, P.hudAmber, 900);
    var pulse = 0.75 + 0.25 * Math.sin(time * 3);
    ctx.globalAlpha = pulse;
    centred(ctx, 'ENTER / click — fly the round again', cam.cx, y + h - 38, 20, P.hudGreen, 800);
    ctx.globalAlpha = 1;
  };

  EP.drawVictory = function (ctx, cam, game, time) {
    dim(ctx, cam, 0.34);
    var w = 700;
    var h = 540;
    var x = cam.cx - w / 2;
    var y = cam.cy - h / 2;
    card(ctx, x, y, w, h);
    lanternRow(ctx, cam.cx, y + 46, 7, time);
    centred(ctx, 'HOME BEFORE DARK', cam.cx, y + 116, 40, '#fff3d6', 900);
    centred(ctx, game.gradeNote, cam.cx, y + 152, 17.5, P.ink, 500);
    // Grade seal.
    var gx = cam.cx;
    var gy = y + 232;
    var seal = ctx.createRadialGradient(gx, gy, 6, gx, gy, 58);
    seal.addColorStop(0, '#ffe9a8');
    seal.addColorStop(0.75, '#f0b84e');
    seal.addColorStop(1, '#c98a2e');
    ctx.fillStyle = seal;
    ctx.beginPath();
    ctx.arc(gx, gy, 54, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8a5f1e';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(gx, gy, 45, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(138,95,30,0.6)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    centred(ctx, game.grade, gx, gy + 26, 68, '#5a3c10', 900);
    statRows(ctx, cam, game, y + 330);
    centred(ctx, 'SCORE  ' + EP.formatScore(game.finalScore), cam.cx, y + h - 78, 32, P.hudAmber, 900);
    var pulse = 0.75 + 0.25 * Math.sin(time * 3);
    ctx.globalAlpha = pulse;
    centred(ctx, 'ENTER / click — another round', cam.cx, y + h - 34, 20, P.hudGreen, 800);
    ctx.globalAlpha = 1;
  };
})();
