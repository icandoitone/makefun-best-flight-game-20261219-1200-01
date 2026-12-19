// The mail seaplane "Moth": drawn as layered vector shapes from the chase
// camera — cream fuselage, teal wings, twin floats, a spinning propeller
// disc, ember lanterns on the wingtips and sacks of post in the back.
(function () {
  'use strict';
  var EP = (window.EP = window.EP || {});

  // Draw the aircraft centred at (cx, cy), roughly `size` pixels wingtip to
  // wingtip, banked by `roll`, pitched by `pitch`. `state` carries throttle,
  // time, damage flash and whether the landing lamp is on.
  EP.drawAircraft = function (ctx, cx, cy, size, roll, pitch, state) {
    var s = size / 340; // design space is 340 units wide
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(roll);
    ctx.scale(s, s * (1 - Math.abs(pitch) * 0.18));
    ctx.translate(0, pitch * 26);

    drawFloats(ctx, state);
    drawTail(ctx);
    drawWings(ctx, state);
    drawFuselage(ctx, state);
    drawCanopy(ctx);
    drawPropeller(ctx, state);
    drawLanterns(ctx, state);
    drawExhaust(ctx, state);

    ctx.restore();
  };

  function drawFloats(ctx, state) {
    // Struts first, then the two pontoons with their step and spray rails.
    ctx.strokeStyle = '#4a4238';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    var struts = [
      [-52, 26, -64, 62], [-18, 34, -58, 62],
      [52, 26, 64, 62], [18, 34, 58, 62],
    ];
    for (var i = 0; i < struts.length; i++) {
      ctx.beginPath();
      ctx.moveTo(struts[i][0], struts[i][1]);
      ctx.lineTo(struts[i][2], struts[i][3]);
      ctx.stroke();
    }
    [-64, 64].forEach(function (fx) {
      var grad = ctx.createLinearGradient(fx - 13, 0, fx + 13, 0);
      grad.addColorStop(0, '#8a4a34');
      grad.addColorStop(0.45, '#c46a3a');
      grad.addColorStop(1, '#7a3e2a');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(fx - 12, 58);
      ctx.quadraticCurveTo(fx - 13, 84, fx - 5, 92);
      ctx.lineTo(fx + 5, 92);
      ctx.quadraticCurveTo(fx + 13, 84, fx + 12, 58);
      ctx.quadraticCurveTo(fx, 50, fx - 12, 58);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,230,190,0.5)';
      ctx.fillRect(fx - 3, 56, 5, 30);
    });
    if (state.spray > 0) {
      ctx.fillStyle = 'rgba(230,248,255,' + Math.min(0.8, state.spray) + ')';
      for (var p = 0; p < 16; p++) {
        var side = p % 2 ? 1 : -1;
        var px = side * (58 + EP.cellHash(p, 31) * 46);
        var py = 86 + EP.cellHash(p, 32) * 26 - state.spray * 14;
        ctx.beginPath();
        ctx.arc(px, py, 2 + EP.cellHash(p, 33) * 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawTail(ctx) {
    // Horizontal stabiliser and the tall rudder with its ember stripe.
    ctx.fillStyle = '#1f6a72';
    ctx.beginPath();
    ctx.moveTo(-72, 16);
    ctx.quadraticCurveTo(-76, 2, -60, 0);
    ctx.lineTo(-14, 8);
    ctx.lineTo(-14, 22);
    ctx.lineTo(-58, 26);
    ctx.quadraticCurveTo(-70, 26, -72, 16);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(72, 16);
    ctx.quadraticCurveTo(76, 2, 60, 0);
    ctx.lineTo(14, 8);
    ctx.lineTo(14, 22);
    ctx.lineTo(58, 26);
    ctx.quadraticCurveTo(70, 26, 72, 16);
    ctx.closePath();
    ctx.fill();
    // Rudder.
    var grad = ctx.createLinearGradient(-16, 0, 16, 0);
    grad.addColorStop(0, '#17555e');
    grad.addColorStop(0.5, '#2a8a94');
    grad.addColorStop(1, '#17555e');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-13, 22);
    ctx.quadraticCurveTo(-15, -34, -4, -52);
    ctx.quadraticCurveTo(6, -58, 11, -46);
    ctx.quadraticCurveTo(15, -20, 13, 22);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ff9a3e';
    ctx.beginPath();
    ctx.moveTo(-12, -16);
    ctx.lineTo(13, -24);
    ctx.lineTo(13, -12);
    ctx.lineTo(-12, -4);
    ctx.closePath();
    ctx.fill();
    // A tiny painted lantern on the rudder: the Ember Post mark.
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath();
    ctx.arc(0, -38, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7a4a22';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(-4.4, -44, 8.8, 12);
  }

  function drawWings(ctx, state) {
    // High wing seen from behind-above, slight dihedral, teal with cream
    // tips and a warm sun-kissed leading edge.
    [-1, 1].forEach(function (side) {
      var grad = ctx.createLinearGradient(0, -46, 0, -6);
      grad.addColorStop(0, '#2a8a94');
      grad.addColorStop(0.55, '#1f6a72');
      grad.addColorStop(1, '#17555e');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(side * 16, -34);
      ctx.lineTo(side * 158, -52);
      ctx.quadraticCurveTo(side * 172, -52, side * 170, -38);
      ctx.lineTo(side * 162, -24);
      ctx.lineTo(side * 18, -8);
      ctx.closePath();
      ctx.fill();
      // Cream tip.
      ctx.fillStyle = '#f2e3c2';
      ctx.beginPath();
      ctx.moveTo(side * 138, -49);
      ctx.lineTo(side * 158, -52);
      ctx.quadraticCurveTo(side * 172, -52, side * 170, -38);
      ctx.lineTo(side * 162, -24);
      ctx.lineTo(side * 140, -27);
      ctx.closePath();
      ctx.fill();
      // Rib lines.
      ctx.strokeStyle = 'rgba(10,40,46,0.35)';
      ctx.lineWidth = 2;
      for (var rib = 1; rib <= 4; rib++) {
        var rx = side * (34 + rib * 27);
        ctx.beginPath();
        ctx.moveTo(rx, -36 - rib * 3.4);
        ctx.lineTo(rx + side * 3, -13 - rib * 2.6);
        ctx.stroke();
      }
      // Aileron hinge.
      ctx.strokeStyle = 'rgba(10,40,46,0.5)';
      ctx.beginPath();
      ctx.moveTo(side * 66, -17);
      ctx.lineTo(side * 160, -29);
      ctx.stroke();
      // Wing strut down to the float.
      ctx.strokeStyle = '#4a4238';
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(side * 92, -22);
      ctx.lineTo(side * 62, 52);
      ctx.stroke();
    });
    // Centre section over the cabin.
    ctx.fillStyle = '#22707a';
    ctx.beginPath();
    ctx.moveTo(-30, -40);
    ctx.lineTo(30, -40);
    ctx.lineTo(34, -12);
    ctx.lineTo(-34, -12);
    ctx.closePath();
    ctx.fill();
    if (state.damageFlash > 0) {
      ctx.fillStyle = 'rgba(255,90,60,' + state.damageFlash * 0.35 + ')';
      ctx.fillRect(-172, -56, 344, 52);
    }
  }

  function drawFuselage(ctx, state) {
    var grad = ctx.createLinearGradient(-34, 0, 34, 0);
    grad.addColorStop(0, '#d9c49a');
    grad.addColorStop(0.32, '#f6ead0');
    grad.addColorStop(0.62, '#efe0c0');
    grad.addColorStop(1, '#c9ae7e');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-26, -38);
    ctx.quadraticCurveTo(-36, 4, -24, 40);
    ctx.quadraticCurveTo(-12, 58, 0, 58);
    ctx.quadraticCurveTo(12, 58, 24, 40);
    ctx.quadraticCurveTo(36, 4, 26, -38);
    ctx.quadraticCurveTo(0, -48, -26, -38);
    ctx.closePath();
    ctx.fill();
    // Ember cheatline.
    ctx.strokeStyle = '#e8763a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-31, 8);
    ctx.quadraticCurveTo(0, 18, 31, 8);
    ctx.stroke();
    // Cabin windows glowing from the instrument lamps inside.
    [-1, 1].forEach(function (side) {
      ctx.fillStyle = '#ffd98a';
      ctx.beginPath();
      ctx.ellipse(side * 21, -22, 7.5, 10, side * 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#8a6a42';
      ctx.lineWidth = 2;
      ctx.stroke();
    });
    // Mail sacks lashed behind the cabin.
    ctx.fillStyle = '#a87c4f';
    ctx.beginPath();
    ctx.ellipse(-13, 34, 13, 11, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#bc8c5c';
    ctx.beginPath();
    ctx.ellipse(12, 36, 12, 10, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6a4a2a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-24, 28);
    ctx.lineTo(24, 44);
    ctx.moveTo(-24, 44);
    ctx.lineTo(24, 28);
    ctx.stroke();
    // Registration letters on the rear fuselage.
    ctx.fillStyle = '#5a4a34';
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('EP-MOTH', 0, 24);
    if (state.damageFlash > 0) {
      ctx.fillStyle = 'rgba(255,90,60,' + state.damageFlash * 0.3 + ')';
      ctx.beginPath();
      ctx.ellipse(0, 6, 34, 52, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawCanopy(ctx) {
    var grad = ctx.createLinearGradient(0, -52, 0, -18);
    grad.addColorStop(0, '#bfe6f2');
    grad.addColorStop(0.5, '#5a8aa8');
    grad.addColorStop(1, '#2c4a63');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-19, -18);
    ctx.quadraticCurveTo(-20, -46, 0, -50);
    ctx.quadraticCurveTo(20, -46, 19, -18);
    ctx.quadraticCurveTo(0, -12, -19, -18);
    ctx.closePath();
    ctx.fill();
    // Pilot silhouette and scarf.
    ctx.fillStyle = '#24303e';
    ctx.beginPath();
    ctx.arc(0, -30, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, -16, 11, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8763a';
    ctx.beginPath();
    ctx.moveTo(6, -24);
    ctx.quadraticCurveTo(22, -20, 26, -8);
    ctx.quadraticCurveTo(16, -12, 7, -15);
    ctx.closePath();
    ctx.fill();
    // Glass shine.
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.beginPath();
    ctx.ellipse(-8, -40, 4.5, 9, 0.35, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPropeller(ctx, state) {
    // The prop sits ahead of the nose; from the chase view it is a
    // translucent disc peeking around the fuselage, blades strobing.
    var spin = state.time * (6 + state.throttle * 46);
    ctx.save();
    ctx.translate(0, -30);
    var disc = ctx.createRadialGradient(0, 0, 8, 0, 0, 58);
    disc.addColorStop(0, 'rgba(240,230,210,0)');
    disc.addColorStop(0.78, 'rgba(240,230,210,0.10)');
    disc.addColorStop(0.96, 'rgba(240,230,210,0.28)');
    disc.addColorStop(1, 'rgba(240,230,210,0)');
    ctx.fillStyle = disc;
    ctx.beginPath();
    ctx.arc(0, 0, 58, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(spin);
    ctx.fillStyle = 'rgba(58,44,34,0.38)';
    for (var blade = 0; blade < 2; blade++) {
      ctx.save();
      ctx.rotate(blade * Math.PI);
      ctx.beginPath();
      ctx.ellipse(0, -36, 5.2, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,205,110,0.8)';
      ctx.beginPath();
      ctx.ellipse(0, -54, 5.4, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(58,44,34,0.55)';
      ctx.restore();
    }
    ctx.restore();
  }

  function drawLanterns(ctx, state) {
    // Wingtip ember lanterns: red port, green starboard, both glowing.
    var tips = [
      { x: -166, colour: '#ff6a5e', glow: 'rgba(255,90,70,' },
      { x: 166, colour: '#69e58a', glow: 'rgba(90,230,140,' },
    ];
    tips.forEach(function (tip) {
      var flicker = 0.82 + 0.18 * Math.sin(state.time * 9 + tip.x);
      var g = ctx.createRadialGradient(tip.x, -38, 0, tip.x, -38, 30);
      g.addColorStop(0, tip.glow + 0.55 * flicker + ')');
      g.addColorStop(1, tip.glow + '0)');
      ctx.fillStyle = g;
      ctx.fillRect(tip.x - 30, -68, 60, 60);
      ctx.fillStyle = tip.colour;
      ctx.beginPath();
      ctx.arc(tip.x, -38, 4.6, 0, Math.PI * 2);
      ctx.fill();
    });
    // Tail lamp.
    ctx.fillStyle = '#fff2c8';
    ctx.beginPath();
    ctx.arc(0, 20, 3.4, 0, Math.PI * 2);
    ctx.fill();
    if (state.landingLamp) {
      var beam = ctx.createLinearGradient(0, 0, 0, 150);
      beam.addColorStop(0, 'rgba(255,240,190,0.30)');
      beam.addColorStop(1, 'rgba(255,240,190,0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(-16, 26);
      ctx.lineTo(16, 26);
      ctx.lineTo(72, 158);
      ctx.lineTo(-72, 158);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawExhaust(ctx, state) {
    // Warm exhaust puffs curling from the cowling at high throttle.
    if (state.throttle < 0.35) return;
    for (var i = 0; i < 7; i++) {
      var phase = (state.time * 1.6 + i / 7) % 1;
      var x = -30 - phase * 46;
      var y = -6 + phase * 30;
      var r = 3 + phase * 11;
      ctx.fillStyle = 'rgba(235,225,215,' + (1 - phase) * 0.30 + ')';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Ember motes streaming past the wings: speed you can see.
  EP.drawEmberTrail = function (ctx, cam, plane, time) {
    for (var i = 0; i < 42; i++) {
      var seedA = EP.cellHash(i, 41);
      var seedB = EP.cellHash(i, 42);
      var cycle = (time * (0.35 + plane.speed / 130) + seedA) % 1;
      var back = cycle * 130;
      var side = (seedB - 0.5) * 46;
      var x = plane.x - Math.sin(plane.heading) * back + Math.cos(plane.heading) * side;
      var z = plane.z - Math.cos(plane.heading) * back - Math.sin(plane.heading) * side;
      var y = plane.y - 1 - cycle * 9 + Math.sin(time * 2 + i) * 1.6;
      var p = EP.project(cam, x, y, z);
      if (!p) continue;
      var r = EP.clamp(p.scale * 0.85, 0.8, 4.2) * (1 - cycle * 0.6);
      ctx.fillStyle = 'rgba(255,' + Math.round(170 + seedB * 60) + ',80,' + (1 - cycle) * 0.75 + ')';
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  };
})();
