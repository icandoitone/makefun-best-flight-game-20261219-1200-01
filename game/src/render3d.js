// Chase-camera renderer: a small hand-rolled perspective projector over
// Canvas 2D. Terrain is a heightfield mesh, dressed with villages, pines,
// boats, clouds, the lighthouse and the glowing delivery rings.
(function () {
  'use strict';
  var EP = (window.EP = window.EP || {});
  var C = EP.CONFIG;
  var P = EP.PALETTE;

  // ---- Camera ------------------------------------------------------------
  // The camera rides behind and above the seaplane, easing toward the
  // aircraft heading so banks feel weighty rather than twitchy.
  EP.makeCamera = function () {
    return {
      x: 0, y: 0, z: 0,
      heading: 0, pitch: 0, roll: 0,
      focal: 900, cx: 640, cy: 360, width: 1280, height: 720,
    };
  };

  EP.updateCamera = function (cam, plane, dt, snap) {
    var back = C.cameraDistance;
    var dirX = Math.sin(plane.heading);
    var dirZ = Math.cos(plane.heading);
    var targetX = plane.x - dirX * back;
    var targetZ = plane.z - dirZ * back;
    var targetY = plane.y + C.cameraHeight - plane.pitch * 10;
    var k = snap ? 1 : 1 - Math.exp(-dt * 5.5);
    cam.x = EP.lerp(cam.x, targetX, k);
    cam.y = EP.lerp(cam.y, targetY, k);
    cam.z = EP.lerp(cam.z, targetZ, k);
    var dh = EP.wrapAngle(plane.heading - cam.heading);
    cam.heading += dh * (snap ? 1 : 1 - Math.exp(-dt * 6.5));
    cam.pitch = EP.lerp(cam.pitch, plane.pitch * 0.55 - 0.045, snap ? 1 : k);
    cam.roll = EP.lerp(cam.roll, plane.roll * 0.38, snap ? 1 : k);
    // Never let the camera dip under the hills it is flying over.
    var floor = EP.terrainHeight(cam.x, cam.z) + 6;
    if (cam.y < floor) cam.y = floor;
    if (cam.y < 8) cam.y = 8;
  };

  // Project a world point. Returns null behind the camera, else
  // {x, y, depth, scale} where scale converts metres to pixels there.
  EP.project = function (cam, wx, wy, wz) {
    var rx = wx - cam.x;
    var ry = wy - cam.y;
    var rz = wz - cam.z;
    var sinH = Math.sin(cam.heading);
    var cosH = Math.cos(cam.heading);
    var forward = rx * sinH + rz * cosH;
    var right = rx * cosH - rz * sinH;
    var sinP = Math.sin(cam.pitch);
    var cosP = Math.cos(cam.pitch);
    var depth = forward * cosP + ry * sinP;
    if (depth < 2) return null;
    var up = ry * cosP - forward * sinP;
    var sx = cam.cx + (right / depth) * cam.focal;
    var sy = cam.cy - (up / depth) * cam.focal;
    // Roll the whole frame a little with the bank.
    if (cam.roll) {
      var dx = sx - cam.cx;
      var dy = sy - cam.cy;
      var cr = Math.cos(cam.roll);
      var sr = Math.sin(cam.roll);
      sx = cam.cx + dx * cr - dy * sr;
      sy = cam.cy + dx * sr + dy * cr;
    }
    return { x: sx, y: sy, depth: depth, scale: cam.focal / depth };
  };

  function horizonY(cam) {
    // Where a point infinitely far away at camera height lands.
    return cam.cy + Math.tan(cam.pitch) * cam.focal;
  }

  // ---- Sky ---------------------------------------------------------------
  EP.drawSky = function (ctx, cam, time) {
    var w = cam.width;
    var h = cam.height;
    var hy = EP.clamp(horizonY(cam), -h * 0.4, h * 1.2);
    var grad = ctx.createLinearGradient(0, 0, 0, Math.max(hy, 1));
    grad.addColorStop(0, P.skyTop);
    grad.addColorStop(0.45, P.skyMid);
    grad.addColorStop(0.78, P.skyLow);
    grad.addColorStop(1, P.skyHorizon);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Early stars in the upper sky, fixed to the world heading.
    ctx.fillStyle = 'rgba(255,248,225,0.8)';
    for (var i = 0; i < 90; i++) {
      var a = EP.cellHash(i, 77) * Math.PI * 2;
      var rel = EP.wrapAngle(a - cam.heading);
      if (Math.abs(rel) > 1.15) continue;
      var sx = cam.cx + Math.tan(rel) * cam.focal;
      var sy = EP.cellHash(i, 78) * h * 0.34 - cam.pitch * cam.focal * 0.7;
      if (sy < 0 || sy > hy - 90) continue;
      var tw = 0.45 + 0.55 * Math.abs(Math.sin(time * 1.7 + i));
      ctx.globalAlpha = tw * (1 - sy / Math.max(hy, 1));
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;

    // The setting sun, west-north-west, with a warm halo.
    var sunHeading = -1.05;
    var sunRel = EP.wrapAngle(sunHeading - cam.heading);
    if (Math.abs(sunRel) < 1.3) {
      var sunX = cam.cx + Math.tan(sunRel) * cam.focal;
      var sunY = hy - 46 + cam.pitch * cam.focal * 0.25;
      var halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 300);
      halo.addColorStop(0, 'rgba(255,226,160,0.95)');
      halo.addColorStop(0.18, P.sunGlow);
      halo.addColorStop(1, 'rgba(255,160,80,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(sunX - 300, sunY - 300, 600, 600);
      ctx.fillStyle = P.sunCore;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 30, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  // ---- Terrain and sea ---------------------------------------------------
  function terrainColour(h, slope, gx, gz) {
    if (h < 1.2) return P.sand;
    if (h < 7) return '#d9bd83';
    var jitter = EP.cellHash(gx, gz) * 0.16 - 0.08;
    if (h > 300) return slope > 0.55 ? P.rockDark : P.volcano;
    if (h > 235) return slope > 0.5 ? P.rock : '#8a6a5e';
    if (h > 150) return slope > 0.62 ? P.rock : P.forest;
    if (slope > 0.85) return P.rock;
    if (h > 70) return jitter > 0 ? P.grassHigh : P.forest;
    // Patchwork fields on the gentle lowlands.
    var field = EP.cellHash(Math.floor(gx / 2), Math.floor(gz / 2));
    if (h < 42 && field > 0.78) return '#b3a05e';
    if (h < 42 && field > 0.62) return '#74a354';
    return jitter > 0 ? P.grassLow : '#548f52';
  }

  function shade(hex, amount) {
    var n = parseInt(hex.slice(1), 16);
    var r = EP.clamp(((n >> 16) & 255) + amount, 0, 255);
    var g = EP.clamp(((n >> 8) & 255) + amount, 0, 255);
    var b = EP.clamp((n & 255) + amount, 0, 255);
    return 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')';
  }

  // Draw the sea as one gradient sheet, then the land mesh on top of it.
  // Quads are collected and painted far-to-near.
  EP.drawTerrain = function (ctx, cam, time) {
    var hy = horizonY(cam);
    var sea = ctx.createLinearGradient(0, Math.max(hy - 30, 0), 0, cam.height);
    sea.addColorStop(0, '#3d7f96');
    sea.addColorStop(0.25, P.seaMid);
    sea.addColorStop(1, P.seaDeep);
    ctx.fillStyle = sea;
    ctx.fillRect(0, Math.max(hy - 2, 0), cam.width, cam.height);

    var step = C.terrainStep;
    var extent = C.terrainExtent;
    var cx = Math.round(cam.x / step) * step;
    var cz = Math.round(cam.z / step) * step;
    var quads = [];
    var gx, gz, x0, z0;
    for (gx = -extent; gx < extent; gx += step) {
      for (gz = -extent; gz < extent; gz += step) {
        x0 = cx + gx;
        z0 = cz + gz;
        var mx = x0 + step / 2;
        var mz = z0 + step / 2;
        var dx = mx - cam.x;
        var dz = mz - cam.z;
        var dist2 = dx * dx + dz * dz;
        if (dist2 > C.viewDistance * C.viewDistance) continue;
        // Skip quads well behind the camera.
        var fwd = dx * Math.sin(cam.heading) + dz * Math.cos(cam.heading);
        if (fwd < -step * 1.5) continue;
        var h00 = EP.terrainHeight(x0, z0);
        var h10 = EP.terrainHeight(x0 + step, z0);
        var h11 = EP.terrainHeight(x0 + step, z0 + step);
        var h01 = EP.terrainHeight(x0, z0 + step);
        var hMax = Math.max(h00, h10, h11, h01);
        if (hMax < 0.4) continue; // open water: the sea sheet covers it
        quads.push({
          x0: x0, z0: z0, h00: h00, h10: h10, h11: h11, h01: h01,
          depth: Math.sqrt(dist2),
          gx: Math.round(x0 / step), gz: Math.round(z0 / step),
        });
      }
    }
    quads.sort(function (a, b) { return b.depth - a.depth; });

    for (var i = 0; i < quads.length; i++) {
      var q = quads[i];
      var p00 = EP.project(cam, q.x0, Math.max(q.h00, -1), q.z0);
      var p10 = EP.project(cam, q.x0 + step, Math.max(q.h10, -1), q.z0);
      var p11 = EP.project(cam, q.x0 + step, Math.max(q.h11, -1), q.z0 + step);
      var p01 = EP.project(cam, q.x0, Math.max(q.h01, -1), q.z0 + step);
      if (!p00 || !p10 || !p11 || !p01) continue;
      var hAvg = (q.h00 + q.h10 + q.h11 + q.h01) / 4;
      var slope =
        (Math.abs(q.h10 - q.h00) + Math.abs(q.h01 - q.h00)) / step;
      var base = terrainColour(hAvg, slope, q.gx, q.gz);
      // Sun comes from the west: west-facing slopes catch the light.
      var westFace = (q.h10 - q.h00) / step;
      var light = EP.clamp(-westFace * 46, -34, 30);
      // Distance haze toward the dusk horizon.
      var haze = EP.clamp((q.depth - 1600) / 3400, 0, 0.62);
      ctx.fillStyle = shade(base, light + haze * 46);
      ctx.globalAlpha = 1 - haze * 0.35;
      ctx.beginPath();
      ctx.moveTo(p00.x, p00.y);
      ctx.lineTo(p10.x, p10.y);
      ctx.lineTo(p11.x, p11.y);
      ctx.lineTo(p01.x, p01.y);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    drawSeaSparkle(ctx, cam, time);
    drawLavaGlow(ctx, cam, time);
  };

  // Sun glints dancing on the water between the islands.
  function drawSeaSparkle(ctx, cam, time) {
    ctx.fillStyle = P.seaGlint;
    var step = 260;
    var cx = Math.round(cam.x / step) * step;
    var cz = Math.round(cam.z / step) * step;
    for (var gx = -2600; gx <= 2600; gx += step) {
      for (var gz = -2600; gz <= 2600; gz += step) {
        var x = cx + gx + EP.cellHash(gx, gz) * 150;
        var z = cz + gz + EP.cellHash(gz, gx) * 150;
        if (EP.terrainHeight(x, z) > -2) continue;
        var p = EP.project(cam, x, 0.4, z);
        if (!p || p.x < -40 || p.x > cam.width + 40 || p.y < 0 || p.y > cam.height) continue;
        var tw = Math.sin(time * 2.4 + EP.cellHash(gx, gz + 9) * 40);
        if (tw < 0.25) continue;
        var w = EP.clamp(p.scale * 14, 2, 46) * tw;
        ctx.globalAlpha = EP.clamp(1.15 - p.depth / 3200, 0.08, 0.8);
        ctx.fillRect(p.x - w / 2, p.y, w, Math.max(1.4, p.scale * 0.8));
      }
    }
    ctx.globalAlpha = 1;
  }

  // Mount Cinder's crater breathes a dull orange at dusk.
  function drawLavaGlow(ctx, cam, time) {
    var peak = EP.project(cam, 900, EP.terrainHeight(900, 4600) + 6, 4600);
    if (!peak || peak.depth > 6000) return;
    var r = EP.clamp(peak.scale * 90, 6, 130);
    var pulse = 0.75 + 0.25 * Math.sin(time * 1.3);
    var g = ctx.createRadialGradient(peak.x, peak.y, 1, peak.x, peak.y, r);
    g.addColorStop(0, 'rgba(255,150,60,' + 0.75 * pulse + ')');
    g.addColorStop(0.4, 'rgba(255,90,40,' + 0.32 * pulse + ')');
    g.addColorStop(1, 'rgba(255,80,30,0)');
    ctx.fillStyle = g;
    ctx.fillRect(peak.x - r, peak.y - r, r * 2, r * 2);
  }

  // ---- Runway ------------------------------------------------------------
  EP.drawRunway = function (ctx, cam, time, highlighted) {
    var rw = EP.runway();
    var hw = rw.width / 2;
    var corners = [
      [rw.x - hw, rw.zStart], [rw.x + hw, rw.zStart],
      [rw.x + hw, rw.zEnd], [rw.x - hw, rw.zEnd],
    ];
    var pts = corners.map(function (c) {
      return EP.project(cam, c[0], rw.elevation + 0.6, c[1]);
    });
    if (pts.some(function (p) { return !p; })) return;
    ctx.fillStyle = P.runway;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (var i = 1; i < 4; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.fill();

    // Centreline dashes and threshold bars.
    ctx.fillStyle = 'rgba(255,247,230,0.92)';
    for (var z = rw.zStart + 60; z < rw.zEnd - 40; z += 110) {
      quadOnRunway(ctx, cam, rw.x - 2.2, z, rw.x + 2.2, z + 52);
    }
    for (var b = -2; b <= 2; b++) {
      quadOnRunway(ctx, cam, rw.x + b * 11 - 3.4, rw.zStart + 14, rw.x + b * 11 + 3.4, rw.zStart + 66);
      quadOnRunway(ctx, cam, rw.x + b * 11 - 3.4, rw.zEnd - 66, rw.x + b * 11 + 3.4, rw.zEnd - 14);
    }

    // Edge lamps: warm dots marching down both sides, brighter when the
    // runway is the active target so the final approach reads at a glance.
    for (var lz = rw.zStart; lz <= rw.zEnd; lz += 86) {
      lampDot(ctx, cam, rw.x - hw - 7, rw.elevation + 2.5, lz, time, highlighted);
      lampDot(ctx, cam, rw.x + hw + 7, rw.elevation + 2.5, lz, time, highlighted);
    }
    // Approach strobes flashing in sequence toward the threshold.
    if (highlighted) {
      for (var s = 0; s < 6; s++) {
        var sz = rw.zStart - 70 - s * 62;
        var on = Math.floor(time * 2.2 + s) % 6 === 0;
        if (on) lampDot(ctx, cam, rw.x, rw.elevation + 2, sz, time, true, true);
      }
    }
  };

  function quadOnRunway(ctx, cam, x0, z0, x1, z1) {
    var rw = EP.runway();
    var a = EP.project(cam, x0, rw.elevation + 0.9, z0);
    var b = EP.project(cam, x1, rw.elevation + 0.9, z0);
    var c = EP.project(cam, x1, rw.elevation + 0.9, z1);
    var d = EP.project(cam, x0, rw.elevation + 0.9, z1);
    if (!a || !b || !c || !d) return;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(c.x, c.y);
    ctx.lineTo(d.x, d.y);
    ctx.closePath();
    ctx.fill();
  }

  function lampDot(ctx, cam, x, y, z, time, bright, strobe) {
    var p = EP.project(cam, x, y, z);
    if (!p || p.x < -60 || p.x > cam.width + 60) return;
    var r = EP.clamp(p.scale * (strobe ? 3.4 : 2.2), 1.1, strobe ? 11 : 7);
    var glowR = r * (bright ? 4.2 : 2.6);
    var g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, glowR);
    g.addColorStop(0, strobe ? 'rgba(255,255,255,0.95)' : 'rgba(255,214,130,0.9)');
    g.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = g;
    ctx.fillRect(p.x - glowR, p.y - glowR, glowR * 2, glowR * 2);
    ctx.fillStyle = strobe ? '#ffffff' : P.runwayEdge;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }

  // ---- Scenery objects ---------------------------------------------------
  // Trees, houses, boats, lighthouse and gulls, painted far-to-near in one
  // pass so nearer objects correctly cover farther ones.
  EP.drawScenery = function (ctx, cam, scenery, time) {
    var items = [];
    var i, o, dx, dz, d2;
    function consider(kind, obj, maxDist) {
      dx = obj.x - cam.x;
      dz = obj.z - cam.z;
      d2 = dx * dx + dz * dz;
      if (d2 > maxDist * maxDist) return;
      var fwd = dx * Math.sin(cam.heading) + dz * Math.cos(cam.heading);
      if (fwd < -60) return;
      items.push({ kind: kind, obj: obj, depth: Math.sqrt(d2) });
    }
    for (i = 0; i < scenery.trees.length; i++) consider('tree', scenery.trees[i], 3400);
    for (i = 0; i < scenery.houses.length; i++) consider('house', scenery.houses[i], 4200);
    for (i = 0; i < scenery.boats.length; i++) consider('boat', scenery.boats[i], 4200);
    consider('lighthouse', scenery.lighthouse, 6500);
    items.sort(function (a, b) { return b.depth - a.depth; });
    for (i = 0; i < items.length; i++) {
      o = items[i];
      if (o.kind === 'tree') drawTree(ctx, cam, o.obj);
      else if (o.kind === 'house') drawHouse(ctx, cam, o.obj);
      else if (o.kind === 'boat') drawBoat(ctx, cam, o.obj, time);
      else drawLighthouse(ctx, cam, o.obj, time);
    }
    drawGulls(ctx, cam, scenery.gulls, time);
  };

  function drawTree(ctx, cam, tree) {
    var base = EP.project(cam, tree.x, tree.y, tree.z);
    if (!base || base.x < -40 || base.x > cam.width + 40) return;
    var h = 17 * tree.s * base.scale;
    if (h < 2.2) return;
    var w = h * 0.34;
    ctx.fillStyle = tree.tone > 0.5 ? '#24513a' : '#2c5f3e';
    for (var tier = 0; tier < 3; tier++) {
      var ty = base.y - h * (0.32 + tier * 0.27);
      var tw = w * (1 - tier * 0.26);
      ctx.beginPath();
      ctx.moveTo(base.x - tw, ty);
      ctx.lineTo(base.x, ty - h * 0.42);
      ctx.lineTo(base.x + tw, ty);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#5a4030';
    ctx.fillRect(base.x - w * 0.07, base.y - h * 0.14, w * 0.14, h * 0.14);
  }

  function drawHouse(ctx, cam, house) {
    var base = EP.project(cam, house.x, house.y, house.z);
    if (!base || base.x < -60 || base.x > cam.width + 60) return;
    var s = base.scale * house.s;
    var w = 15 * s;
    var wallH = 8.5 * s;
    if (w < 2.4) {
      // Far village: just a warm window sparkle on the shore.
      if (house.lit) {
        ctx.fillStyle = 'rgba(255,205,120,0.9)';
        ctx.fillRect(base.x - 1.4, base.y - 2.4, 2.8, 2.8);
      }
      return;
    }
    // Walls, slightly foreshortened by the viewing angle.
    var rel = Math.abs(EP.wrapAngle(house.rot - cam.heading));
    var squash = 0.55 + 0.45 * Math.abs(Math.sin(rel));
    var hw = (w / 2) * squash;
    ctx.fillStyle = '#efe3cc';
    ctx.fillRect(base.x - hw, base.y - wallH, hw * 2, wallH);
    ctx.fillStyle = 'rgba(120,80,60,0.35)';
    ctx.fillRect(base.x, base.y - wallH, hw, wallH);
    // Roof.
    ctx.fillStyle = house.roof;
    ctx.beginPath();
    ctx.moveTo(base.x - hw * 1.18, base.y - wallH);
    ctx.lineTo(base.x, base.y - wallH - 6.4 * s);
    ctx.lineTo(base.x + hw * 1.18, base.y - wallH);
    ctx.closePath();
    ctx.fill();
    // Lit windows: the whole point of the ember post.
    if (house.lit) {
      ctx.fillStyle = '#ffd98a';
      var ww = Math.max(1.6, 2.1 * s);
      ctx.fillRect(base.x - hw * 0.58, base.y - wallH * 0.68, ww, ww * 1.25);
      ctx.fillRect(base.x + hw * 0.34, base.y - wallH * 0.68, ww, ww * 1.25);
      var glow = ctx.createRadialGradient(base.x, base.y - wallH * 0.5, 0, base.x, base.y - wallH * 0.5, w * 0.85);
      glow.addColorStop(0, 'rgba(255,200,110,0.20)');
      glow.addColorStop(1, 'rgba(255,200,110,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(base.x - w, base.y - wallH - w * 0.5, w * 2, w * 1.4);
    }
  }

  function drawBoat(ctx, cam, boat, time) {
    var bob = Math.sin(time * 1.1 + boat.x * 0.01) * 0.5;
    var base = EP.project(cam, boat.x, 0.6 + bob, boat.z);
    if (!base || base.x < -60 || base.x > cam.width + 60) return;
    var s = base.scale * boat.s;
    var w = 13 * s;
    if (w < 2) return;
    ctx.fillStyle = '#6a4a38';
    ctx.beginPath();
    ctx.moveTo(base.x - w / 2, base.y);
    ctx.lineTo(base.x + w / 2, base.y);
    ctx.lineTo(base.x + w * 0.34, base.y + 2.6 * s);
    ctx.lineTo(base.x - w * 0.34, base.y + 2.6 * s);
    ctx.closePath();
    ctx.fill();
    if (boat.sail) {
      ctx.fillStyle = 'rgba(255,244,220,0.95)';
      ctx.beginPath();
      ctx.moveTo(base.x, base.y - 13 * s);
      ctx.lineTo(base.x, base.y - 1 * s);
      ctx.lineTo(base.x + w * 0.42, base.y - 1 * s);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(240,220,190,0.85)';
      ctx.beginPath();
      ctx.moveTo(base.x, base.y - 11 * s);
      ctx.lineTo(base.x, base.y - 1 * s);
      ctx.lineTo(base.x - w * 0.34, base.y - 1 * s);
      ctx.closePath();
      ctx.fill();
    }
    // Stern lantern.
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath();
    ctx.arc(base.x - w * 0.4, base.y - 2.4 * s, Math.max(1.2, 1.1 * s), 0, Math.PI * 2);
    ctx.fill();
  }

  function drawLighthouse(ctx, cam, lh, time) {
    var groundY = Math.max(EP.terrainHeight(lh.x, lh.z), 2);
    var base = EP.project(cam, lh.x, groundY, lh.z);
    if (!base) return;
    var s = base.scale;
    var h = 52 * s;
    if (h < 5) return;
    var w = 9 * s;
    // Rotating beam first, so the tower paints over its root.
    var beamAngle = time * 0.55;
    var lampY = base.y - h;
    for (var side = 0; side < 2; side++) {
      var a = beamAngle + side * Math.PI;
      var bx = Math.cos(a);
      var bz = Math.sin(a);
      var tip = EP.project(cam, lh.x + bx * 620, groundY + 46, lh.z + bz * 620);
      if (!tip) continue;
      var grad = ctx.createLinearGradient(base.x, lampY, tip.x, tip.y);
      grad.addColorStop(0, 'rgba(255,240,190,0.34)');
      grad.addColorStop(1, 'rgba(255,240,190,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(base.x, lampY);
      ctx.lineTo(tip.x, tip.y - 26 * s);
      ctx.lineTo(tip.x, tip.y + 26 * s);
      ctx.closePath();
      ctx.fill();
    }
    // Striped tower.
    for (var band = 0; band < 5; band++) {
      var y0 = base.y - (h / 5) * band;
      var y1 = base.y - (h / 5) * (band + 1);
      var w0 = w * (1 - band * 0.09);
      var w1 = w * (1 - (band + 1) * 0.09);
      ctx.fillStyle = band % 2 ? '#c34a3e' : '#f6efe0';
      ctx.beginPath();
      ctx.moveTo(base.x - w0 / 2, y0);
      ctx.lineTo(base.x + w0 / 2, y0);
      ctx.lineTo(base.x + w1 / 2, y1);
      ctx.lineTo(base.x - w1 / 2, y1);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#333a48';
    ctx.fillRect(base.x - w * 0.42, lampY - 6 * s, w * 0.84, 6 * s);
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.arc(base.x, lampY - 3 * s, Math.max(2, 3.2 * s), 0, Math.PI * 2);
    ctx.fill();
  }

  function drawGulls(ctx, cam, gulls, time) {
    ctx.strokeStyle = 'rgba(255,250,238,0.9)';
    ctx.lineWidth = 1.8;
    for (var i = 0; i < gulls.length; i++) {
      var g = gulls[i];
      var a = g.phase + time * g.speed;
      var x = g.cx + Math.cos(a) * g.r;
      var z = g.cz + Math.sin(a) * g.r;
      var y = g.cy + Math.sin(time * 0.9 + g.phase) * 7;
      var p = EP.project(cam, x, y, z);
      if (!p || p.depth > 1600) continue;
      var flap = Math.sin(time * 7 + g.phase * 3) * 0.55;
      var w = EP.clamp(p.scale * 3.4, 2.5, 15);
      ctx.beginPath();
      ctx.moveTo(p.x - w, p.y - flap * w * 0.5);
      ctx.quadraticCurveTo(p.x - w * 0.4, p.y + 1.5, p.x, p.y);
      ctx.quadraticCurveTo(p.x + w * 0.4, p.y + 1.5, p.x + w, p.y - flap * w * 0.5);
      ctx.stroke();
    }
  }

  // ---- Clouds ------------------------------------------------------------
  EP.drawClouds = function (ctx, cam, clouds, time, behind) {
    for (var i = 0; i < clouds.length; i++) {
      var cloud = clouds[i];
      var x = cloud.x + ((time * cloud.drift) % 900);
      var p = EP.project(cam, x, cloud.y, cloud.z);
      if (!p || p.depth > 9000) continue;
      var isBehind = p.depth > 2400;
      if (behind !== isBehind) continue;
      if (p.x < -420 || p.x > cam.width + 420 || p.y < -220 || p.y > cam.height + 120) continue;
      var s = p.scale * cloud.s;
      var rng = EP.makeRng(cloud.seed);
      for (var puff = 0; puff < cloud.puffs; puff++) {
        var ox = (puff - cloud.puffs / 2) * 46 * s + rng.range(-14, 14) * s;
        var oy = rng.range(-9, 9) * s;
        var r = rng.range(30, 58) * s;
        var g = ctx.createRadialGradient(p.x + ox, p.y + oy - r * 0.25, r * 0.1, p.x + ox, p.y + oy, r);
        g.addColorStop(0, 'rgba(255,224,196,0.82)');
        g.addColorStop(0.55, 'rgba(246,190,175,0.55)');
        g.addColorStop(1, 'rgba(220,160,170,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x + ox, p.y + oy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  };

  // ---- Delivery rings ----------------------------------------------------
  // A ring is a circle standing across the course direction. It is drawn as
  // a projected polygon with a glow pass, lanterns around its rim, and a
  // pulsing beacon column on the next ring so it can be found from afar.
  EP.drawRings = function (ctx, cam, rings, nextIndex, time) {
    var order = rings.slice().sort(function (a, b) {
      var da = Math.hypot(a.x - cam.x, a.z - cam.z);
      var db = Math.hypot(b.x - cam.x, b.z - cam.z);
      return db - da;
    });
    for (var i = 0; i < order.length; i++) {
      drawRing(ctx, cam, order[i], order[i].index === nextIndex, time);
    }
  };

  function ringPoint(ring, angle) {
    // Ring plane is perpendicular to its heading: axes are right and up.
    var rx = Math.cos(ring.heading);
    var rz = -Math.sin(ring.heading);
    return {
      x: ring.x + rx * Math.cos(angle) * ring.radius,
      y: ring.y + Math.sin(angle) * ring.radius,
      z: ring.z + rz * Math.cos(angle) * ring.radius,
    };
  }
  EP.ringPoint = ringPoint;

  function drawRing(ctx, cam, ring, isNext, time) {
    var centre = EP.project(cam, ring.x, ring.y, ring.z);
    if (!centre || centre.depth > 7000) return;
    var colour = ring.state === 'done' ? P.ringDone
      : ring.state === 'missed' ? 'rgba(255,122,110,0.6)'
      : isNext ? P.ringNext : P.ringLater;

    if (isNext) {
      // Beacon column of light rising from the ring.
      var top = EP.project(cam, ring.x, ring.y + 330, ring.z);
      var bottom = EP.project(cam, ring.x, Math.max(EP.terrainHeight(ring.x, ring.z), 0), ring.z);
      if (top && bottom) {
        var beamW = EP.clamp(centre.scale * 15, 3, 60);
        var bg = ctx.createLinearGradient(centre.x, top.y, centre.x, bottom.y);
        bg.addColorStop(0, 'rgba(255,210,62,0)');
        bg.addColorStop(0.55, 'rgba(255,210,62,0.20)');
        bg.addColorStop(1, 'rgba(255,210,62,0.05)');
        ctx.fillStyle = bg;
        ctx.fillRect(centre.x - beamW / 2, top.y, beamW, bottom.y - top.y);
      }
    }

    var segments = 44;
    var pts = [];
    for (var i = 0; i <= segments; i++) {
      var wp = ringPoint(ring, (i / segments) * Math.PI * 2);
      pts.push(EP.project(cam, wp.x, wp.y, wp.z));
    }
    if (pts.some(function (p) { return !p; })) return;

    var pulse = isNext ? 1 + 0.14 * Math.sin(time * 3.4) : 1;
    var lineW = EP.clamp(centre.scale * 2.6, 1.6, 15) * pulse;
    // Glow pass, then the bright core.
    ctx.lineJoin = 'round';
    ctx.strokeStyle = colour;
    ctx.globalAlpha = isNext ? 0.30 : 0.18;
    ctx.lineWidth = lineW * 3.4;
    tracePath(ctx, pts);
    ctx.stroke();
    ctx.globalAlpha = ring.state === 'done' ? 0.75 : 0.97;
    ctx.lineWidth = lineW;
    tracePath(ctx, pts);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Lanterns strung around the rim.
    var lanterns = 10;
    for (var l = 0; l < lanterns; l++) {
      var lp = ringPoint(ring, (l / lanterns) * Math.PI * 2 + time * (isNext ? 0.22 : 0.05));
      var sp = EP.project(cam, lp.x, lp.y, lp.z);
      if (!sp) continue;
      var r = EP.clamp(sp.scale * 2.1, 1.4, 9);
      var g = ctx.createRadialGradient(sp.x, sp.y, 0, sp.x, sp.y, r * 3.2);
      g.addColorStop(0, 'rgba(255,230,160,0.95)');
      g.addColorStop(1, 'rgba(255,190,90,0)');
      ctx.fillStyle = g;
      ctx.fillRect(sp.x - r * 3.2, sp.y - r * 3.2, r * 6.4, r * 6.4);
      ctx.fillStyle = '#fff2c8';
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, r * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }

    if (isNext && centre.depth > 420) {
      // Distance tag under the far ring.
      ctx.font = '700 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(20,26,40,0.55)';
      var label = ring.label + '  ·  ' + Math.round(centre.depth) + ' m';
      var tw = ctx.measureText(label).width;
      roundRect(ctx, centre.x - tw / 2 - 9, centre.y + ring.radius * centre.scale * 0.72, tw + 18, 24, 8);
      ctx.fill();
      ctx.fillStyle = P.hudAmber;
      ctx.fillText(label, centre.x, centre.y + ring.radius * centre.scale * 0.72 + 17);
    }
  }

  function tracePath(ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  EP.roundRect = roundRect;

  // Soft vignette plus a whisper of speed streaks at the frame edges.
  EP.drawVignette = function (ctx, cam, speedFactor, time) {
    var g = ctx.createRadialGradient(
      cam.cx, cam.cy, cam.height * 0.42,
      cam.cx, cam.cy, cam.height * 0.95
    );
    g.addColorStop(0, 'rgba(10,14,28,0)');
    g.addColorStop(1, 'rgba(10,14,28,0.34)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, cam.width, cam.height);
    if (speedFactor > 0.55) {
      ctx.strokeStyle = 'rgba(255,244,220,' + (speedFactor - 0.55) * 0.5 + ')';
      ctx.lineWidth = 2;
      for (var i = 0; i < 14; i++) {
        var a = EP.cellHash(i, Math.floor(time * 9)) * Math.PI * 2;
        var r0 = cam.height * (0.52 + EP.cellHash(i, 5) * 0.2);
        var r1 = r0 + 26 + speedFactor * 46;
        ctx.beginPath();
        ctx.moveTo(cam.cx + Math.cos(a) * r0 * 1.35, cam.cy + Math.sin(a) * r0);
        ctx.lineTo(cam.cx + Math.cos(a) * r1 * 1.35, cam.cy + Math.sin(a) * r1);
        ctx.stroke();
      }
    }
  };
})();
