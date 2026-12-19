// The Ember Isles: a seeded archipelago of dusk-lit villages.
// World axes: x east, z north, y up, all in metres. Sea level is y = 0.
(function () {
  'use strict';
  var EP = (window.EP = window.EP || {});
  var C = EP.CONFIG;

  // Island mounds: centre, radius of influence, peak height.
  // The home island (first entry) carries the runway; the tall one in the
  // north-west is Mount Cinder, the volcano every route bends around.
  var ISLANDS = [
    { name: 'Homewick', x: 0, z: 0, r: 1500, h: 120 },
    { name: 'Brineford', x: 2300, z: 1500, r: 1150, h: 150 },
    { name: 'Lantern Cay', x: 3600, z: 3400, r: 900, h: 110 },
    { name: 'Mount Cinder', x: 900, z: 4600, r: 1700, h: 430, volcano: true },
    { name: 'Gullrest', x: -2100, z: 3200, r: 1050, h: 135 },
    { name: 'Emberfall', x: -3300, z: 900, r: 950, h: 125 },
    { name: 'Tidehollow', x: -1400, z: -1900, r: 1000, h: 105 },
    { name: 'Saffron Shoal', x: 1900, z: -2100, r: 900, h: 85 },
    { name: 'Pale Sister', x: 4300, z: 300, r: 800, h: 95 },
    { name: 'Far Lantern', x: -3900, z: 4300, r: 850, h: 115 },
  ];

  // The runway runs north-south on Homewick's flat eastern shelf.
  var RUNWAY = {
    x: 420,
    zStart: -620,
    zEnd: 620,
    width: 64,
    elevation: 26,
    heading: 0, // land heading north, or south on the reciprocal
  };

  function islandHeight(island, x, z) {
    var dx = x - island.x;
    var dz = z - island.z;
    var d2 = (dx * dx + dz * dz) / (island.r * island.r);
    if (d2 > 4) return 0;
    var mound = island.h * Math.exp(-d2 * 1.55);
    // Gentle ridging so slopes read as land, not billiard balls.
    var ridge =
      9 * Math.sin(x * 0.004 + island.x * 0.01) * Math.cos(z * 0.0035) +
      5 * Math.sin((x + z) * 0.009);
    return mound + ridge * Math.min(1, mound / 60);
  }

  // Flatten a shelf for the runway and its apron, blended at the edges.
  function runwayShelf(x, z, h) {
    var dx = Math.abs(x - RUNWAY.x);
    var dz = Math.max(0, Math.abs(z) - (RUNWAY.zEnd + 160));
    var d = Math.max(dx - 190, dz);
    if (d > 420) return h;
    var t = EP.clamp(d / 420, 0, 1);
    var smooth = t * t * (3 - 2 * t);
    return EP.lerp(RUNWAY.elevation, h, smooth);
  }

  EP.terrainHeight = function (x, z) {
    var h = -16; // sea floor, so coastlines fall away under the water
    for (var i = 0; i < ISLANDS.length; i++) {
      h += islandHeight(ISLANDS[i], x, z);
    }
    return runwayShelf(x, z, h);
  };

  EP.islands = function () {
    return ISLANDS;
  };
  EP.runway = function () {
    return RUNWAY;
  };

  // The delivery course: eight ember rings strung village to village,
  // finishing with a run back over Homewick for the landing.
  // Each ring faces the direction of travel from the previous point.
  var COURSE_POINTS = [
    { x: 420, y: 150, z: 1500, label: 'Depart Homewick' },
    { x: 1750, y: 190, z: 2100, label: 'Brineford post' },
    { x: 3050, y: 230, z: 3050, label: 'Lantern Cay lamps' },
    { x: 3300, y: 300, z: 4550, label: 'North light' },
    { x: 1500, y: 360, z: 5200, label: 'Cinder shoulder' },
    { x: -700, y: 300, z: 4500, label: 'Gullrest roofs' },
    { x: -2650, y: 220, z: 2350, label: 'Emberfall bells' },
    { x: -1500, y: 180, z: 650, label: 'Homeward ring' },
  ];

  EP.buildCourse = function () {
    var rings = [];
    var prev = { x: RUNWAY.x, z: RUNWAY.zEnd };
    for (var i = 0; i < COURSE_POINTS.length; i++) {
      var p = COURSE_POINTS[i];
      var heading = Math.atan2(p.x - prev.x, p.z - prev.z);
      rings.push({
        index: i,
        x: p.x,
        y: p.y,
        z: p.z,
        label: p.label,
        heading: heading,
        radius: C.ringRadius,
        state: 'waiting', // waiting | next | done | missed
        quality: 0,
      });
      prev = p;
    }
    return rings;
  };

  // Scatter the dressing once, from the seed: pine trees on the slopes,
  // lamplit houses near each village shore, boats, clouds and gulls.
  EP.buildScenery = function () {
    var rng = EP.makeRng(C.worldSeed);
    var trees = [];
    var houses = [];
    var boats = [];
    var clouds = [];
    var i, j, island, x, z, h;

    for (i = 0; i < ISLANDS.length; i++) {
      island = ISLANDS[i];
      var treeTarget = island.volcano ? 90 : 170;
      for (j = 0; j < treeTarget; j++) {
        var a = rng.range(0, Math.PI * 2);
        var d = Math.sqrt(rng.next()) * island.r * 0.82;
        x = island.x + Math.cos(a) * d;
        z = island.z + Math.sin(a) * d;
        h = EP.terrainHeight(x, z);
        if (h < 6 || h > 210) continue;
        if (Math.abs(x - RUNWAY.x) < 150 && Math.abs(z) < 900) continue;
        trees.push({ x: x, y: h, z: z, s: rng.range(0.75, 1.5), tone: rng.next() });
      }
      // A village: a loose ring of houses above the shoreline.
      var houseTarget = island.volcano ? 0 : 26;
      var villageAngle = rng.range(0, Math.PI * 2);
      for (j = 0; j < houseTarget; j++) {
        var va = villageAngle + rng.range(-0.85, 0.85);
        var vd = island.r * rng.range(0.34, 0.52);
        x = island.x + Math.cos(va) * vd + rng.range(-70, 70);
        z = island.z + Math.sin(va) * vd + rng.range(-70, 70);
        h = EP.terrainHeight(x, z);
        if (h < 3 || h > 120) continue;
        if (Math.abs(x - RUNWAY.x) < 170 && Math.abs(z) < 920) continue;
        houses.push({
          x: x,
          y: h,
          z: z,
          rot: rng.range(0, Math.PI * 2),
          s: rng.range(0.85, 1.35),
          roof: rng.pick(['#b5533c', '#8e4a5a', '#c46a3a', '#6a5a8e']),
          lit: rng.chance(0.85),
        });
      }
    }

    for (i = 0; i < 26; i++) {
      x = rng.range(-4600, 5200);
      z = rng.range(-3200, 6200);
      if (EP.terrainHeight(x, z) > -4) continue;
      boats.push({
        x: x,
        z: z,
        rot: rng.range(0, Math.PI * 2),
        s: rng.range(0.8, 1.6),
        sail: rng.chance(0.6),
      });
    }

    for (i = 0; i < 90; i++) {
      clouds.push({
        x: rng.range(-6000, 7000),
        y: rng.range(420, 780),
        z: rng.range(-4200, 7600),
        s: rng.range(0.7, 2.1),
        drift: rng.range(1.5, 4.5),
        puffs: rng.int(4, 7),
        seed: rng.int(1, 100000),
      });
    }

    var gulls = [];
    for (i = 0; i < 22; i++) {
      gulls.push({
        cx: rng.range(-3500, 4500),
        cy: rng.range(120, 320),
        cz: rng.range(-1500, 5500),
        r: rng.range(60, 220),
        speed: rng.range(0.12, 0.3) * (rng.chance(0.5) ? 1 : -1),
        phase: rng.range(0, Math.PI * 2),
      });
    }

    return {
      trees: trees,
      houses: houses,
      boats: boats,
      clouds: clouds,
      gulls: gulls,
      lighthouse: { x: 3180, z: 3980 },
    };
  };

  // Wind: a slow veering breeze plus gusts the pilot can feel in the bank.
  EP.windAt = function (time, x, z) {
    var base = 3.2 + 1.6 * Math.sin(time * 0.05);
    var gust = Math.max(0, Math.sin(time * 0.45 + x * 0.0004)) ** 3 * 5.5;
    var direction = 0.7 + 0.35 * Math.sin(time * 0.03 + z * 0.0002);
    return { speed: base + gust, gust: gust, direction: direction };
  };
})();
