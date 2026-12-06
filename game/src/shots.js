// Starlight Cartographer — screenshot scenes behind ?shot=start|play|mine|victory.
// Each scene is built with the real world rules (chartPlanet writes the real mission log),
// then painted twice so the frame is exactly what a played game looks like.
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

function byName(world, name) {
  return world.state.planets.find((p) => p.name === name);
}

export function stageShot(name, world) {
  const s = world.state;
  if (name === 'start') {
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    world.chartPlanet(byName(world, 'Aurelia'));
    world.chartPlanet(byName(world, 'Brinehaven'));
    world.chartPlanet(byName(world, 'Frostmere'));
    s.time = 184;
    s.fuel = 62; s.hull = 88; s.ship.x = 2050; s.ship.y = 2280;
    s.ship.vx = 90; s.ship.vy = -40; s.ship.angle = -1.2; s.ship.thrusting = true;
    s.navTarget = { x: 2050, y: 2500 };
    world.addLog('Verdania ahead — jungle world, Bio Spores on the scanners.');
    return { screen: SCREEN_PLAY, best: 240 };
  }
  if (name === 'mine') {
    world.chartPlanet(byName(world, 'Aurelia'));
    world.chartPlanet(byName(world, 'Brinehaven'));
    world.chartPlanet(byName(world, 'Frostmere'));
    world.chartPlanet(byName(world, 'Duskmoor'));
    s.time = 312;
    s.fuel = 48; s.hull = 91;
    const cinder = byName(world, 'Cinder');
    s.ship.x = cinder.x + cinder.radius + 60; s.ship.y = cinder.y - 40;
    s.ship.vx = 0; s.ship.vy = 0; s.ship.angle = Math.PI;
    s.scanning = cinder; s.scanProgress = 0.65;
    world.addLog('Cinder is hot — holding scan steady for the Obsidian Ore.');
    return { screen: SCREEN_PLAY, best: 380 };
  }
  // victory (and anything else): a finished survey.
  for (const p of s.planets) if (!p.charted) world.chartPlanet(p);
  s.time = 486;
  s.fuel = 34; s.hull = 82;
  s.ship.x = 2100; s.ship.y = 1500; s.ship.vx = 40; s.ship.vy = -20; s.ship.angle = -0.6;
  return { screen: SCREEN_WIN, best: s.credits };
}
