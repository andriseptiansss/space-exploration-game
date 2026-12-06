// Starlight Cartographer — the world: planets, asteroids, the ship, resources and the mission log.
// All rules live here; render.js only paints what this module holds.
import {
  ASTEROID_COUNT, ASTEROID_DAMAGE, DRAG, FUEL_IDLE_DRAIN, FUEL_START,
  FUEL_THRUST_DRAIN, HULL_START, MAX_SPEED, PLANET_COUNT, SCAN_RANGE,
  SCAN_TIME, SHIP_RADIUS, STATION_RANGE, STATION_REFUEL_RATE, THRUST,
  TURN_RATE, WORLD_H, WORLD_W,
} from './config.js';

export const EVENT_CHARTED = 1;
export const EVENT_HIT = 2;
export const EVENT_OVER = 4;
export const EVENT_WIN = 8;
export const EVENT_REFUEL = 16;

// Seven original worlds, each with its own look and its own resource.
export const PLANET_DEFS = [
  { name: 'Aurelia',   resource: 'Sunspice Crystals', value: 120, color: '#e8b34a', dark: '#8a5f1d', radius: 78,  x: 640,  y: 560,  ring: false, spots: 5 },
  { name: 'Brinehaven',resource: 'Tidal Water Ice',   value: 90,  color: '#4aa8e8', dark: '#1d5a8a', radius: 92,  x: 3400, y: 620,  ring: false, spots: 7 },
  { name: 'Cinder',    resource: 'Obsidian Ore',      value: 150, color: '#e85a3c', dark: '#7a2413', radius: 66,  x: 3650, y: 2350, ring: false, spots: 9 },
  { name: 'Duskmoor',  resource: 'Gloom Spores',      value: 110, color: '#9a6fd0', dark: '#4a2a72', radius: 84,  x: 900,  y: 2450, ring: true,  spots: 4 },
  { name: 'Frostmere', resource: 'Cryo Crystals',     value: 130, color: '#bfe8f5', dark: '#5a8a9a', radius: 72,  x: 2100, y: 420,  ring: false, spots: 6 },
  { name: 'Verdania',  resource: 'Bio Spores',        value: 100, color: '#5ec46a', dark: '#256b31', radius: 96,  x: 2050, y: 2500, ring: false, spots: 8 },
  { name: 'Zephyra',   resource: 'Storm Gas',         value: 140, color: '#f2e6a2', dark: '#8a7a3a', radius: 70,  x: 3100, y: 1550, ring: true,  spots: 3 },
];

export function createWorld(random) {
  const state = {
    time: 0,
    fuel: FUEL_START,
    hull: HULL_START,
    credits: 0,
    charted: 0,
    scanProgress: 0,
    scanning: null,
    over: false,
    won: false,
    reason: '',
    log: [],
    ship: { x: WORLD_W / 2, y: WORLD_H / 2 + 260, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false },
    station: { x: WORLD_W / 2, y: WORLD_H / 2 + 260 },
    planets: PLANET_DEFS.map((d) => ({ ...d, charted: false, mined: false })),
    asteroids: [],
    stars: [],
    navTarget: null,
    shake: 0,
    best: 0,
  };

  for (let i = 0; i < 260; i++) {
    state.stars.push({
      x: random.range(0, WORLD_W), y: random.range(0, WORLD_H),
      r: random.range(0.6, 2.2), tw: random.range(0, Math.PI * 2),
      layer: i % 3,
    });
  }
  for (let i = 0; i < ASTEROID_COUNT; i++) {
    let x = random.range(200, WORLD_W - 200);
    let y = random.range(200, WORLD_H - 200);
    // Keep the spawn lane near home station clear.
    if (Math.hypot(x - state.station.x, y - state.station.y) < 420) { x = 300; y = 300; }
    state.asteroids.push({
      x, y, vx: random.range(-26, 26), vy: random.range(-26, 26),
      r: random.range(16, 34), rot: random.range(0, Math.PI * 2), vr: random.range(-0.4, 0.4),
      verts: Array.from({ length: 9 }, (_, k) => random.range(0.72, 1.15) + k * 0),
    });
  }

  function addLog(text) {
    state.log.unshift({ t: state.time, text });
    if (state.log.length > 40) state.log.length = 40;
  }

  function reset() {
    const fresh = createWorld(random);
    Object.assign(state, fresh);
    addLog('Survey launched from Beacon Home. Chart all 7 planets.');
    addLog('Tip: fly close to a planet and hold E to scan and mine it.');
    addLog('Tip: dock near Beacon Home to refuel. Watch the asteroids.');
  }

  function nearestPlanet() {
    let bestP = null; let bestD = Infinity;
    for (const p of state.planets) {
      const d = Math.hypot(p.x - state.ship.x, p.y - state.ship.y) - p.radius;
      if (d < bestD) { bestD = d; bestP = p; }
    }
    return { planet: bestP, dist: bestD };
  }

  function chartPlanet(p) {
    p.charted = true; p.mined = true;
    state.charted += 1;
    state.credits += p.value;
    state.fuel = Math.min(100, state.fuel + 12);
    addLog(`Charted ${p.name} — found ${p.resource} (+${p.value} cr, +12 fuel).`);
    if (state.charted >= PLANET_COUNT) {
      state.won = true;
      addLog(`ALL ${PLANET_COUNT} PLANETS CHARTED. Survey complete!`);
      return EVENT_CHARTED | EVENT_WIN;
    }
    return EVENT_CHARTED;
  }

  function step(dt, input, autopilot) {
    if (state.over || state.won) return 0;
    state.time += dt;
    const ship = state.ship;
    let events = 0;

    // Steering: keys rotate, mouse click sets a nav beacon the autopilot steers to.
    let turn = 0;
    if (input.left) turn -= 1;
    if (input.right) turn += 1;
    if (state.navTarget) {
      const want = Math.atan2(state.navTarget.y - ship.y, state.navTarget.x - ship.x);
      let diff = want - ship.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      turn = Math.max(-1, Math.min(1, diff * 2.2));
      if (Math.hypot(state.navTarget.x - ship.x, state.navTarget.y - ship.y) < 60) state.navTarget = null;
    }
    ship.angle += turn * TURN_RATE * dt;

    const thrusting = (input.thrust || state.navTarget || autopilot) && state.fuel > 0;
    ship.thrusting = thrusting;
    if (thrusting) {
      ship.vx += Math.cos(ship.angle) * THRUST * dt;
      ship.vy += Math.sin(ship.angle) * THRUST * dt;
      state.fuel -= FUEL_THRUST_DRAIN * dt;
    }
    if (input.brake) { ship.vx *= (1 - 2.4 * dt); ship.vy *= (1 - 2.4 * dt); }
    state.fuel -= FUEL_IDLE_DRAIN * dt;
    if (state.fuel < 0) state.fuel = 0;

    // Drag and speed cap, then move.
    const drag = Math.max(0, 1 - DRAG * dt);
    ship.vx *= drag; ship.vy *= drag;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > MAX_SPEED) { ship.vx *= MAX_SPEED / speed; ship.vy *= MAX_SPEED / speed; }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    ship.x = Math.max(SHIP_RADIUS, Math.min(WORLD_W - SHIP_RADIUS, ship.x));
    ship.y = Math.max(SHIP_RADIUS, Math.min(WORLD_H - SHIP_RADIUS, ship.y));
    if (ship.x <= SHIP_RADIUS || ship.x >= WORLD_W - SHIP_RADIUS) ship.vx *= -0.4;
    if (ship.y <= SHIP_RADIUS || ship.y >= WORLD_H - SHIP_RADIUS) ship.vy *= -0.4;

    // Asteroids drift and wrap; a hit costs hull and knocks the ship away.
    for (const a of state.asteroids) {
      a.x += a.vx * dt; a.y += a.vy * dt; a.rot += a.vr * dt;
      if (a.x < -60) a.x = WORLD_W + 60; if (a.x > WORLD_W + 60) a.x = -60;
      if (a.y < -60) a.y = WORLD_H + 60; if (a.y > WORLD_H + 60) a.y = -60;
      const d = Math.hypot(a.x - ship.x, a.y - ship.y);
      if (d < a.r + SHIP_RADIUS) {
        const push = Math.atan2(ship.y - a.y, ship.x - a.x);
        ship.vx += Math.cos(push) * 220; ship.vy += Math.sin(push) * 220;
        ship.x += Math.cos(push) * (a.r + SHIP_RADIUS - d + 2);
        ship.y += Math.sin(push) * (a.r + SHIP_RADIUS - d + 2);
        state.hull -= ASTEROID_DAMAGE;
        state.shake = 0.5;
        addLog(`Asteroid strike! Hull ${Math.max(0, Math.round(state.hull))}%.`);
        events |= EVENT_HIT;
        a.vx = -a.vx; a.vy = -a.vy;
      }
    }
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt);

    // Refuel near Beacon Home.
    const homeDist = Math.hypot(state.station.x - ship.x, state.station.y - ship.y);
    if (homeDist < STATION_RANGE && state.fuel < 100) {
      state.fuel = Math.min(100, state.fuel + STATION_REFUEL_RATE * dt);
      events |= EVENT_REFUEL;
    }

    // Scanning: hold E (or autopilot) inside a planet's scan ring.
    const { planet, dist } = nearestPlanet();
    const inRange = planet && !planet.charted && dist < SCAN_RANGE;
    state.scanning = inRange ? planet : null;
    if (inRange && (input.scan || autopilot)) {
      state.scanProgress += dt / SCAN_TIME;
      if (state.scanProgress >= 1) {
        state.scanProgress = 0;
        events |= chartPlanet(planet);
      }
    } else {
      state.scanProgress = Math.max(0, state.scanProgress - dt * 2);
    }

    // Lose states: hull gone, or fuel gone far from home.
    if (state.hull <= 0) {
      state.hull = 0; state.over = true; state.reason = 'Hull destroyed by asteroids.';
      addLog('MISSION FAILED — hull destroyed.');
      events |= EVENT_OVER;
    } else if (state.fuel <= 0 && homeDist >= STATION_RANGE) {
      state.over = true; state.reason = 'Out of fuel, adrift in the dark.';
      addLog('MISSION FAILED — out of fuel, adrift.');
      events |= EVENT_OVER;
    }
    return events;
  }

  addLog('Survey launched from Beacon Home. Chart all 7 planets.');
  addLog('Tip: fly close to a planet and hold E to scan and mine it.');
  addLog('Tip: dock near Beacon Home to refuel. Watch the asteroids.');
  return { state, reset, step, addLog, chartPlanet, nearestPlanet };
}
