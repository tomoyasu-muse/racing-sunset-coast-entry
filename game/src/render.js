// Drawing only: the race state and the current screen in, pixels out. The
// camera follows the player car over the world; the HUD, minimap and panels
// are drawn in fixed 1280x720 view space on top. Flat Canvas 2D shapes with
// a warm sunset palette — no images, no fonts to load, nothing from a network.
import { VIEW, TOTAL_LAPS, CAR, PALETTE, FONT } from './config.js';
import { TRACK_WIDTH } from './track.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_FINISH = 'finish';

export function formatMs(ms) {
  if (!ms || ms <= 0) return '--:--.---';
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  const milli = Math.floor(ms % 1000);
  return `${m}:${String(s).padStart(2, '0')}.${String(milli).padStart(3, '0')}`;
}

function ordinal(n) {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0, zoom: 0.82 };
  const skidMarks = [];

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    view.scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
    view.x = (canvas.width - VIEW.width * view.scale) / 2;
    view.y = (canvas.height - VIEW.height * view.scale) / 2;
  }
  window.addEventListener('resize', resize);
  resize();

  function text(value, x, y, size, color, align = 'left', weight = 700) {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function cameraFor(state, screen, shotCam) {
    if (shotCam) return shotCam;
    const p = state.player;
    const zoom = screen === SCREEN_TITLE ? 0.52 : view.zoom;
    const cx = p.x;
    const cy = p.y;
    return {
      zoom,
      ox: VIEW.width / 2 - cx * zoom,
      oy: VIEW.height / 2 - cy * zoom,
    };
  }

  function drawScenery(track) {
    // Grass with mow stripes.
    ctx.fillStyle = PALETTE.grass;
    ctx.fillRect(-1200, -1200, 5600, 4800);
    ctx.fillStyle = PALETTE.grassDark;
    for (let i = 0; i < 12; i += 1) ctx.fillRect(-1200, -1200 + i * 400, 5600, 200);
    // The sea, east of the loop, ringed by sand.
    ctx.fillStyle = PALETTE.sand;
    ctx.beginPath(); ctx.ellipse(3050, 1050, 560, 800, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.water;
    ctx.beginPath(); ctx.ellipse(3080, 1050, 480, 720, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.waterDeep;
    ctx.beginPath(); ctx.ellipse(3160, 900, 300, 420, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 5;
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.ellipse(3050, 700 + i * 240, 420 - i * 30, 90, 0, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    }
    // Grandstands beside the start straight.
    for (const s of track.stands) {
      ctx.fillStyle = '#8d6e63';
      ctx.fillRect(s.x, s.y, s.w, s.h);
      ctx.fillStyle = '#ff6b1a';
      ctx.fillRect(s.x, s.y, s.w, 8);
      for (let i = 0; i < 12; i += 1) {
        ctx.fillStyle = ['#ffd23f', '#f5f5f5', '#1e90ff', '#e63946'][i % 4];
        ctx.fillRect(s.x + 8 + i * 9, s.y + 12, 6, 7);
        ctx.fillRect(s.x + 8 + i * 9, s.y + 22, 6, 7);
      }
    }
    // Trees.
    for (const t of track.trees) {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath(); ctx.ellipse(t.x + 4, t.y + 5, t.r, t.r * 0.8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = PALETTE.tree;
      ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = PALETTE.treeLight;
      ctx.beginPath(); ctx.arc(t.x - t.r * 0.25, t.y - t.r * 0.25, t.r * 0.55, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawTrack(track, elapsed) {
    const pts = track.pts;
    const n = pts.length;
    // Asphalt.
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = PALETTE.asphalt;
    ctx.lineWidth = TRACK_WIDTH;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < n; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.stroke();
    // Red/white kerbs on both edges, alternating every few samples.
    for (let side = -1; side <= 1; side += 2) {
      for (let i = 0; i < n; i += 6) {
        const p = pts[i];
        const nx = -Math.sin(p.heading);
        const ny = Math.cos(p.heading);
        const q = pts[(i + 6) % n];
        const qx = q.x + nx * side * (TRACK_WIDTH / 2 - 4);
        const qy = q.y + ny * side * (TRACK_WIDTH / 2 - 4);
        ctx.strokeStyle = (Math.floor(i / 6) % 2 === 0) ? PALETTE.kerbRed : PALETTE.kerbWhite;
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.moveTo(p.x + nx * side * (TRACK_WIDTH / 2 - 4), p.y + ny * side * (TRACK_WIDTH / 2 - 4));
        ctx.lineTo(qx, qy);
        ctx.stroke();
      }
    }
    // Centre dashes.
    ctx.strokeStyle = 'rgba(255,210,63,0.85)';
    ctx.lineWidth = 4;
    ctx.setLineDash([26, 34]);
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < n; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.stroke();
    ctx.setLineDash([]);
    // Boost pads: glowing cyan chevrons across the road.
    for (const pad of track.pads) {
      const p = pts[pad];
      const pulse = 0.55 + 0.35 * Math.sin(elapsed / 240);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.heading);
      ctx.fillStyle = `rgba(0,229,255,${pulse})`;
      for (let k = -1; k <= 1; k += 1) {
        ctx.beginPath();
        ctx.moveTo(-18 + k * 26, -34); ctx.lineTo(2 + k * 26, 0); ctx.lineTo(-18 + k * 26, 34);
        ctx.lineTo(-2 + k * 26, 0); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
    // Start/finish checker band.
    const s = pts[0];
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.heading);
    const cell = 14;
    for (let r = 0; r < 2; r += 1) {
      for (let c = 0; c < 8; c += 1) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#f5f5f5';
        ctx.fillRect(-cell + r * cell, -56 + c * cell, cell, cell);
      }
    }
    ctx.restore();
  }

  function drawCar(car, now) {
    // Skid marks while sliding.
    if (car.skid > 0.5) {
      skidMarks.push({ x: car.x, y: car.y, h: car.heading, life: 1 });
      if (skidMarks.length > 220) skidMarks.shift();
    }
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.beginPath(); ctx.ellipse(2, 4, CAR.length / 2, CAR.width / 2, car.heading, 0, Math.PI * 2); ctx.fill();
    ctx.rotate(car.heading);
    if (car.nitroTime > 0 || car.boostTime > 0) {
      ctx.fillStyle = '#00e5ff';
      ctx.beginPath();
      ctx.moveTo(-CAR.length / 2 - 6, -8); ctx.lineTo(-CAR.length / 2 - 26 - Math.random() * 10, 0);
      ctx.lineTo(-CAR.length / 2 - 6, 8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd23f';
      ctx.beginPath();
      ctx.moveTo(-CAR.length / 2 - 6, -5); ctx.lineTo(-CAR.length / 2 - 18, 0);
      ctx.lineTo(-CAR.length / 2 - 6, 5); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = car.body;
    roundRect(-CAR.length / 2, -CAR.width / 2, CAR.length, CAR.width, 7);
    ctx.fill();
    ctx.fillStyle = car.trim;
    ctx.fillRect(-2, -CAR.width / 2 + 2, 10, 3);
    ctx.fillRect(-2, CAR.width / 2 - 5, 10, 3);
    // Cockpit + rear wing.
    ctx.fillStyle = '#14181f';
    roundRect(-6, -8, 16, 16, 4);
    ctx.fill();
    ctx.fillStyle = '#9fd8ff';
    ctx.fillRect(-2, -7, 8, 14);
    ctx.fillStyle = car.trim;
    ctx.fillRect(-CAR.length / 2 - 2, -CAR.width / 2 - 2, 5, CAR.width + 4);
    // Headlights.
    ctx.fillStyle = '#fff6c9';
    ctx.fillRect(CAR.length / 2 - 3, -CAR.width / 2 + 3, 3, 5);
    ctx.fillRect(CAR.length / 2 - 3, CAR.width / 2 - 8, 3, 5);
    // Number.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(-14, 0, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111111';
    ctx.font = `700 10px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(car.number), -14, 0.5);
    ctx.restore();
    if (car.isPlayer) {
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(car.x, car.y, 34, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#ffd23f';
      ctx.font = `700 11px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('YOU', car.x, car.y - 42);
    }
  }

  function drawSkids() {
    for (let i = skidMarks.length - 1; i >= 0; i -= 1) {
      const m = skidMarks[i];
      m.life -= 0.004;
      if (m.life <= 0) { skidMarks.splice(i, 1); continue; }
      ctx.strokeStyle = `rgba(20,20,20,${m.life * 0.45})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(m.x - Math.cos(m.h) * 18, m.y - Math.sin(m.h) * 18);
      ctx.lineTo(m.x + Math.cos(m.h) * 18, m.y + Math.sin(m.h) * 18);
      ctx.stroke();
    }
  }

  function drawHud(state, ui) {
    const p = state.player;
    const speedKmh = Math.round(Math.abs(p.speed) * 0.62);
    // Top bar.
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 0, VIEW.width, 64);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(0, 64, VIEW.width, 3);
    text('SUNSET COAST GP', 20, 26, 20, PALETTE.gold);
    text(`LAP ${Math.min(p.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 20, 52, 16, PALETTE.muted);
    text(`POS ${ordinal(p.position)} / 8`, 300, 40, 30, p.position <= 3 ? PALETTE.gold : PALETTE.text, 'left');
    text(`TIME ${formatMs(ui.elapsedMs ?? state.elapsedMs)}`, 520, 28, 18, PALETTE.text);
    text(`BEST ${formatMs(p.bestLapMs)}`, 520, 52, 15, PALETTE.muted);
    text(`${speedKmh}`, 1030, 48, 40, PALETTE.text, 'right');
    text('km/h', 1042, 48, 16, PALETTE.muted, 'left');
    // Nitro pips.
    for (let i = 0; i < CAR.nitroCharges; i += 1) {
      ctx.fillStyle = i < p.nitro ? PALETTE.boost : 'rgba(255,255,255,0.18)';
      roundRect(1150 + i * 36, 22, 28, 22, 5);
      ctx.fill();
    }
    text('NITRO', 1150, 60, 11, PALETTE.muted);
    // Position tower.
    const order = [...state.cars].sort((a, b) => a.position - b.position);
    ctx.fillStyle = 'rgba(16,20,32,0.72)';
    roundRect(14, 84, 132, 8 * 26 + 14, 8);
    ctx.fill();
    order.forEach((c, i) => {
      const y = 84 + 14 + i * 26;
      ctx.fillStyle = c.body;
      ctx.fillRect(24, y + 2, 12, 12);
      text(`${c.position}`, 44, y + 13, 13, PALETTE.text);
      text(c.name, 62, y + 13, 13, c.isPlayer ? PALETTE.gold : PALETTE.text);
    });
    // Minimap.
    const track = state.track;
    const mw = 230;
    const mh = 150;
    const mx = VIEW.width - mw - 16;
    const my = VIEW.height - mh - 16;
    ctx.fillStyle = 'rgba(16,20,32,0.78)';
    roundRect(mx - 8, my - 8, mw + 16, mh + 16, 10);
    ctx.fill();
    const scale = Math.min(mw / 3200, mh / 2300);
    const ox = mx + 8;
    const oy = my + 8;
    ctx.strokeStyle = '#8b93a3';
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    track.pts.forEach((pt, i) => {
      const x = ox + (pt.x - 100) * scale;
      const y = oy + (pt.y - 100) * scale;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.stroke();
    for (const c of state.cars) {
      ctx.fillStyle = c.isPlayer ? '#ffffff' : c.body;
      ctx.beginPath();
      ctx.arc(ox + (c.x - 100) * scale, oy + (c.y - 100) * scale, c.isPlayer ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
      if (c.isPlayer) { ctx.strokeStyle = '#ff6b1a'; ctx.lineWidth = 2; ctx.stroke(); }
    }
    // Warnings / messages.
    if (p.wrongWay && !state.finished) {
      text('⚠ WRONG WAY — TURN AROUND', VIEW.width / 2, 120, 26, '#ff5252', 'center');
    } else if (ui.message) {
      text(ui.message, VIEW.width / 2, 120, 24, PALETTE.gold, 'center');
    }
    if (ui.muted) text('MUTED (M)', VIEW.width - 16, VIEW.height - 180, 13, PALETTE.muted, 'right');
  }

  function panel(title, lines, prompt, accent) {
    const w = 640;
    const h = 150 + lines.length * 34 + 60;
    const x = (VIEW.width - w) / 2;
    const y = (VIEW.height - h) / 2;
    ctx.fillStyle = PALETTE.panel;
    roundRect(x, y, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = accent || PALETTE.panelEdge;
    ctx.lineWidth = 3;
    ctx.stroke();
    text(title, VIEW.width / 2, y + 66, 44, PALETTE.text, 'center');
    lines.forEach((line, i) => text(line, VIEW.width / 2, y + 118 + i * 34, 20, PALETTE.muted, 'center', 500));
    text(prompt, VIEW.width / 2, y + h - 28, 20, PALETTE.gold, 'center');
  }

  function draw(state, screen, ui = {}) {
    const now = performance.now();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#10141f';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const cam = cameraFor(state, screen, ui.shotCam);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    ctx.save();
    ctx.translate(cam.ox, cam.oy);
    ctx.scale(cam.zoom, cam.zoom);
    drawScenery(state.track);
    drawTrack(state.track, now);
    drawSkids();
    const sorted = [...state.cars].sort((a, b) => a.y - b.y);
    for (const car of sorted) drawCar(car, now);
    ctx.restore();

    if (screen === SCREEN_TITLE) {
      ctx.fillStyle = 'rgba(10,12,24,0.45)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      panel(
        'SUNSET COAST',
        ['GRAND PRIX  •  3 laps  •  8 cars  •  one sunset, no brakes (almost)',
         'Boost pads glow cyan — hit them. Nitro refills every lap.',
         `Best lap: ${formatMs(ui.bestMs)}`],
        'Press Enter, Space or click to race',
        PALETTE.gold,
      );
      text('Up/W accelerate   Down/S brake   Left/Right or A/D steer   SPACE nitro   P pause   M mute', VIEW.width / 2, VIEW.height - 46, 16, PALETTE.text, 'center', 500);
      return;
    }
    drawHud(state, ui);
    if (screen === SCREEN_COUNTDOWN) {
      const n = Math.ceil(ui.countdownMs / 1000);
      text(n > 0 ? String(n) : 'GO!', VIEW.width / 2, VIEW.height / 2 + 30, 110, n > 0 ? PALETTE.text : '#7CFC00', 'center');
      text('Get ready…', VIEW.width / 2, VIEW.height / 2 + 90, 22, PALETTE.muted, 'center', 500);
    } else if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(10,12,24,0.55)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      panel('PAUSED', ['The sunset will wait. Your rivals will not — well, now they will.'], 'Press P or click to resume  •  R to restart');
    } else if (screen === SCREEN_FINISH) {
      ctx.fillStyle = 'rgba(10,12,24,0.5)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      const p = state.player;
      const order = [...state.cars]
        .filter((c) => c.finishMs > 0)
        .sort((a, b) => a.finishMs - b.finishMs);
      const lines = order.slice(0, 4).map((c, i) => `${ordinal(i + 1)}  ${c.name}  —  ${formatMs(c.finishMs)}`);
      panel(
        p.position === 1 ? '🏆 YOU WIN!' : `FINISH — ${ordinal(p.position)}`,
        [`Total time ${formatMs(p.finishMs)}   •   Best lap ${formatMs(p.bestLapMs)}`, ...lines],
        'Press R or click to race again',
        p.position === 1 ? PALETTE.gold : PALETTE.panelEdge,
      );
    }
  }

  return { draw, formatMs };
}
