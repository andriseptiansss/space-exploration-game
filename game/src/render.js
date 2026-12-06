// Starlight Cartographer — the renderer: starfield, planets, ship, HUD, log panel and screens.
// It paints state only; every rule lives in world.js.
import { WORLD_H, WORLD_W } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

function fmtTime(t) {
  const m = Math.floor(t / 60); const s = Math.floor(t % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resize);
  resize();

  function bar(x, y, w, h, frac, color, label, text) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = '#1a2233';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(label, x, y - 11);
    ctx.textAlign = 'right';
    ctx.fillText(text, x + w, y + h / 2 + 0.5);
    ctx.textAlign = 'left';
  }

  function drawPlanet(p, camX, camY, time) {
    const x = p.x - camX; const y = p.y - camY;
    if (x < -160 || x > canvas.width + 160 || y < -160 || y > canvas.height + 160) return;
    // Atmosphere glow.
    const glow = ctx.createRadialGradient(x, y, p.radius * 0.7, x, y, p.radius * 1.7);
    glow.addColorStop(0, p.color + '44'); glow.addColorStop(1, p.color + '00');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, y, p.radius * 1.7, 0, Math.PI * 2); ctx.fill();
    if (p.ring) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(-0.35);
      ctx.strokeStyle = p.color + 'aa'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.ellipse(0, 0, p.radius * 1.6, p.radius * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    const g = ctx.createRadialGradient(x - p.radius * 0.35, y - p.radius * 0.35, p.radius * 0.1, x, y, p.radius);
    g.addColorStop(0, p.color); g.addColorStop(1, p.dark);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, p.radius, 0, Math.PI * 2); ctx.fill();
    // Surface spots, fixed per planet.
    ctx.fillStyle = p.dark + 'cc';
    for (let i = 0; i < p.spots; i++) {
      const a = (i * 2.399) % (Math.PI * 2);
      const d = p.radius * (0.25 + ((i * 37) % 50) / 100);
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, p.radius * 0.14, 0, Math.PI * 2);
      ctx.fill();
    }
    // Scan ring while in range, and a charted badge.
    if (p.charted) {
      ctx.strokeStyle = '#7dff9a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, p.radius + 10, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#7dff9a'; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('✓ CHARTED', x, y - p.radius - 22);
    } else {
      ctx.fillStyle = '#fff'; ctx.font = 'bold 15px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(p.name, x, y - p.radius - 22);
      ctx.fillStyle = '#9fb4d8'; ctx.font = '12px system-ui, sans-serif';
      ctx.fillText('uncharted', x, y - p.radius - 6);
    }
    ctx.textAlign = 'left';
  }

  function drawShip(ship, camX, camY) {
    const x = ship.x - camX; const y = ship.y - camY;
    ctx.save(); ctx.translate(x, y); ctx.rotate(ship.angle);
    if (ship.thrusting) {
      const flick = 16 + Math.random() * 10;
      ctx.fillStyle = '#ff9a3c';
      ctx.beginPath(); ctx.moveTo(-12, 7); ctx.lineTo(-12 - flick, 0); ctx.lineTo(-12, -7); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffe27a';
      ctx.beginPath(); ctx.moveTo(-12, 4); ctx.lineTo(-12 - flick * 0.6, 0); ctx.lineTo(-12, -4); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#dfe8ff';
    ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(-12, 11); ctx.lineTo(-6, 0); ctx.lineTo(-12, -11); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3c8cff';
    ctx.beginPath(); ctx.arc(2, 0, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawHud(state) {
    const w = canvas.width;
    ctx.fillStyle = 'rgba(4,8,18,0.78)';
    ctx.fillRect(0, 0, w, 64);
    ctx.fillStyle = '#ffe27a'; ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText('✦ STARLIGHT CARTOGRAPHER', 16, 26);
    ctx.fillStyle = '#9fb4d8'; ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('Survey the Verdant Reach — chart all 7 planets', 16, 48);
    bar(330, 26, 170, 12, state.fuel / 100, state.fuel < 25 ? '#ff5a4a' : '#ffb03c', 'FUEL', `${Math.round(state.fuel)}%`);
    bar(530, 26, 150, 12, state.hull / 100, state.hull < 30 ? '#ff5a4a' : '#4ade80', 'HULL', `${Math.round(state.hull)}%`);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`◈ ${state.credits} CR`, 710, 32);
    ctx.fillStyle = state.charted >= 7 ? '#7dff9a' : '#9fb4d8';
    ctx.fillText(`🪐 CHARTED ${state.charted}/7`, 830, 32);
    ctx.fillStyle = '#fff';
    ctx.fillText(`⏱ ${fmtTime(state.time)}`, 980, 32);
    if (state.fuel < 25 && !state.over) {
      ctx.fillStyle = '#ff5a4a'; ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.fillText('⚠ LOW FUEL — return to Beacon Home!', 330, 56);
    }
  }

  function drawLog(state) {
    const w = 300; const x = canvas.width - w - 14; const y = 78;
    ctx.fillStyle = 'rgba(4,8,18,0.78)';
    ctx.fillRect(x, y, w, 218);
    ctx.strokeStyle = '#2a3a55'; ctx.strokeRect(x, y, w, 218);
    ctx.fillStyle = '#ffe27a'; ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('MISSION LOG', x + 12, y + 20);
    ctx.font = '12px system-ui, sans-serif';
    // Word-wrap each entry to at most two lines so nothing is cut mid-word.
    function wrap(text, max) {
      const words = text.split(' ');
      const lines = [''];
      for (const word of words) {
        if ((lines[lines.length - 1] + ' ' + word).trim().length > max && lines[lines.length - 1] !== '') lines.push(word);
        else lines[lines.length - 1] = (lines[lines.length - 1] + ' ' + word).trim();
      }
      return lines.slice(0, 2);
    }
    const entries = state.log.slice(0, 5);
    let ly = y + 42;
    entries.forEach((e, i) => {
      ctx.fillStyle = i === 0 ? '#fff' : '#9fb4d8';
      for (const line of wrap(`[${fmtTime(e.t)}] ${e.text}`, 40)) {
        ctx.fillText(line, x + 12, ly, w - 24);
        ly += 15;
      }
    });
    // Scan prompt / progress under the log.
    if (state.scanning) {
      const p = state.scanning;
      ctx.fillStyle = '#7dff9a'; ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.fillText(`SCANNING ${p.name.toUpperCase()} — hold E`, x + 12, y + 232 - 8);
      ctx.fillStyle = '#1a2233'; ctx.fillRect(x + 12, y + 232, w - 24, 10);
      ctx.fillStyle = '#7dff9a'; ctx.fillRect(x + 12, y + 232, (w - 24) * state.scanProgress, 10);
    } else {
      ctx.fillStyle = '#9fb4d8'; ctx.font = '12px system-ui, sans-serif';
      ctx.fillText('Fly to a planet and hold E to scan & mine.', x + 12, y + 232);
    }
  }

  function drawMinimap(state) {
    const mw = 190; const mh = 128; const x = 14; const y = canvas.height - mh - 14;
    ctx.fillStyle = 'rgba(4,8,18,0.78)'; ctx.fillRect(x, y, mw, mh);
    ctx.strokeStyle = '#2a3a55'; ctx.strokeRect(x, y, mw, mh);
    const sx = mw / WORLD_W; const sy = mh / WORLD_H;
    ctx.fillStyle = '#ffe27a';
    ctx.fillRect(x + state.station.x * sx - 2, y + state.station.y * sy - 2, 4, 4);
    for (const p of state.planets) {
      ctx.fillStyle = p.charted ? '#7dff9a' : p.color;
      ctx.beginPath(); ctx.arc(x + p.x * sx, y + p.y * sy, p.charted ? 4 : 3.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(x + state.ship.x * sx, y + state.ship.y * sy, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#9fb4d8'; ctx.font = '11px system-ui, sans-serif';
    ctx.fillText('SECTOR MAP', x + 6, y + 14);
  }

  function drawOverlay(title, lines, accent) {
    ctx.fillStyle = 'rgba(3,5,12,0.72)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = accent; ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText(title, canvas.width / 2, canvas.height / 2 - 90);
    ctx.fillStyle = '#fff'; ctx.font = '18px system-ui, sans-serif';
    lines.forEach((line, i) => ctx.fillText(line, canvas.width / 2, canvas.height / 2 - 40 + i * 30));
    ctx.textAlign = 'left';
  }

  function draw(state, screen, best) {
    const w = canvas.width; const h = canvas.height;
    ctx.fillStyle = '#05070f'; ctx.fillRect(0, 0, w, h);
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 18 : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 18 : 0;
    const camX = Math.max(0, Math.min(WORLD_W - w, state.ship.x - w / 2)) + shakeX;
    const camY = Math.max(0, Math.min(WORLD_H - h, state.ship.y - h / 2)) + shakeY;

    // Nebulae.
    const nebulae = [[500, 500, 420, '#1c2a55'], [3300, 2400, 520, '#3a1c55'], [2100, 1500, 380, '#0f3a2e']];
    for (const [nx, ny, nr, col] of nebulae) {
      const g = ctx.createRadialGradient(nx - camX * 0.7, ny - camY * 0.7, 0, nx - camX * 0.7, ny - camY * 0.7, nr);
      g.addColorStop(0, col + '66'); g.addColorStop(1, col + '00');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }
    // Parallax starfield.
    for (const s of state.stars) {
      const depth = 0.35 + s.layer * 0.3;
      const sx = (s.x - camX * depth) % w; const sy = (s.y - camY * depth) % h;
      const px = sx < 0 ? sx + w : sx; const py = sy < 0 ? sy + h : sy;
      ctx.globalAlpha = 0.45 + 0.4 * Math.sin(state.time * 1.4 + s.tw);
      ctx.fillStyle = '#cfe0ff';
      ctx.fillRect(px, py, s.r, s.r);
    }
    ctx.globalAlpha = 1;

    // World edge.
    ctx.strokeStyle = '#2a3a55'; ctx.lineWidth = 3;
    ctx.strokeRect(-camX, -camY, WORLD_W, WORLD_H);

    // Beacon Home station.
    const sx = state.station.x - camX; const sy = state.station.y - camY;
    const sg = ctx.createRadialGradient(sx, sy, 6, sx, sy, 150);
    sg.addColorStop(0, '#ffe27a33'); sg.addColorStop(1, '#ffe27a00');
    ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sx, sy, 150, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(sx, sy, 26, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffe27a';
    ctx.beginPath(); ctx.arc(sx, sy, 8, 0, Math.PI * 2); ctx.fill();
    ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('BEACON HOME · refuel', sx, sy - 38);
    ctx.textAlign = 'left';

    for (const p of state.planets) drawPlanet(p, camX, camY, state.time);

    // Asteroids.
    for (const a of state.asteroids) {
      const ax = a.x - camX; const ay = a.y - camY;
      if (ax < -60 || ax > w + 60 || ay < -60 || ay > h + 60) continue;
      ctx.save(); ctx.translate(ax, ay); ctx.rotate(a.rot);
      ctx.fillStyle = '#8a7d6b';
      ctx.beginPath();
      a.verts.forEach((v, i) => {
        const ang = (i / a.verts.length) * Math.PI * 2;
        const px2 = Math.cos(ang) * a.r * v; const py2 = Math.sin(ang) * a.r * v;
        if (i === 0) ctx.moveTo(px2, py2); else ctx.lineTo(px2, py2);
      });
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#5a5044';
      ctx.beginPath(); ctx.arc(-a.r * 0.2, a.r * 0.1, a.r * 0.25, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Nav beacon.
    if (state.navTarget) {
      const nx = state.navTarget.x - camX; const ny = state.navTarget.y - camY;
      ctx.strokeStyle = '#7db8ff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(nx, ny, 12 + 3 * Math.sin(state.time * 4), 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#7db8ff'; ctx.font = '11px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('NAV', nx, ny - 18); ctx.textAlign = 'left';
    }

    drawShip(state.ship, camX, camY);
    drawHud(state);
    drawLog(state);
    drawMinimap(state);

    // Controls hint.
    ctx.fillStyle = '#9fb4d8'; ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('WASD / arrows: fly   ·   S: brake   ·   E: scan & mine   ·   Click: set nav beacon   ·   P: pause', 14, 82);

    if (screen === SCREEN_TITLE) {
      drawOverlay('✦ STARLIGHT CARTOGRAPHER', [
        'You are the survey pilot of the Verdant Reach.',
        'Chart all 7 planets, mine their resources, and come home.',
        'Fuel is life: thrust burns it, Beacon Home refills it.',
        '',
        'Press SPACE or click to launch — best survey: ' + best + ' credits',
      ], '#ffe27a');
    } else if (screen === SCREEN_PAUSED) {
      drawOverlay('PAUSED', ['Press P or Space to keep flying.'], '#9fb4d8');
    } else if (screen === SCREEN_WIN) {
      drawOverlay('★ SURVEY COMPLETE ★', [
        `All 7 planets charted in ${fmtTime(state.time)} — ${state.credits} credits earned.`,
        'The Verdant Reach is on the map because of you.',
        '',
        'Press SPACE to fly again — best survey: ' + best + ' credits',
      ], '#7dff9a');
    } else if (screen === SCREEN_OVER) {
      drawOverlay('MISSION FAILED', [
        state.reason,
        `${state.charted}/7 planets charted — ${state.credits} credits banked.`,
        '',
        'Press SPACE to try again — best survey: ' + best + ' credits',
      ], '#ff5a4a');
    }
  }

  return { draw, resize };
}
