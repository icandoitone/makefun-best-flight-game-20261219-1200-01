// Ember Post — Lantern Run: shared tuning constants and palette.
// Everything visual and physical that more than one module needs lives here,
// so balancing the flight model never means hunting through render code.
(function () {
  'use strict';
  var EP = (window.EP = window.EP || {});

  EP.CONFIG = {
    title: 'Ember Post — Lantern Run',
    subtitle: 'Deliver the ember post before the lamps go out',
    worldSeed: 20261219,
    // Flight model (metres, seconds, radians unless noted).
    startAltitude: 210,
    startSpeed: 46, // m/s, about 165 km/h
    minSpeed: 17,
    maxSpeed: 78,
    stallSpeed: 21,
    cruiseThrottle: 0.62,
    throttleRate: 0.55, // per second while a throttle key is held
    rollRate: 1.9,
    maxRoll: 1.05,
    pitchRate: 1.15,
    maxPitch: 0.52,
    turnFromRoll: 0.62, // heading change per second at full bank
    climbFromPitch: 34, // vertical speed at full pitch, m/s
    gravitySink: 2.6,
    fuelSeconds: 300,
    ringRadius: 34,
    ringCount: 8,
    cameraDistance: 26,
    cameraHeight: 7.5,
    viewDistance: 5200,
    terrainStep: 170,
    terrainExtent: 3400,
    landingMaxSink: 6.5,
    landingMaxRoll: 0.34,
    landingMaxSpeed: 44,
  };

  // Dusk palette: apricot sky, teal sea, warm lamp amber for instruments.
  EP.PALETTE = {
    skyTop: '#2c3e70',
    skyMid: '#7a5a8e',
    skyLow: '#e8845c',
    skyHorizon: '#ffc98a',
    sunCore: '#fff3c4',
    sunGlow: 'rgba(255,183,92,0.55)',
    seaDeep: '#14506b',
    seaMid: '#1b6a86',
    seaShallow: '#2e97a3',
    seaGlint: 'rgba(255,214,150,0.75)',
    sand: '#e8c98f',
    grassLow: '#5d9c59',
    grassHigh: '#3f7d4a',
    forest: '#2c5f3e',
    rock: '#7a6a63',
    rockDark: '#574a45',
    volcano: '#6b4a4a',
    lava: '#ff7a33',
    snow: '#f4ede2',
    runway: '#3a3f4a',
    runwayEdge: '#ffd98a',
    ringNext: '#ffd23e',
    ringDone: '#69e58a',
    ringLater: 'rgba(160,220,255,0.55)',
    hudAmber: '#ffcf6e',
    hudGreen: '#8dffb0',
    hudCyan: '#8fe3ff',
    hudRed: '#ff7a6e',
    hudPanel: 'rgba(16,24,38,0.62)',
    hudPanelEdge: 'rgba(255,207,110,0.55)',
    ink: '#fff7e6',
    inkDim: 'rgba(255,247,230,0.72)',
  };

  EP.clamp = function (v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  };
  EP.lerp = function (a, b, t) {
    return a + (b - a) * t;
  };
  EP.degrees = function (rad) {
    return (rad * 180) / Math.PI;
  };
  EP.radians = function (deg) {
    return (deg * Math.PI) / 180;
  };
  // Wrap an angle into [-PI, PI).
  EP.wrapAngle = function (a) {
    while (a >= Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  };
  // Compass heading in degrees, 0 = north, clockwise.
  EP.headingDegrees = function (heading) {
    var d = EP.degrees(heading) % 360;
    return d < 0 ? d + 360 : d;
  };
  EP.compassPoint = function (deg) {
    var points = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    return points[Math.round(deg / 45) % 8];
  };
  EP.formatClock = function (seconds) {
    var s = Math.max(0, Math.ceil(seconds));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return m + ':' + (r < 10 ? '0' : '') + r;
  };
  EP.formatScore = function (score) {
    return String(Math.round(score)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  };
})();
