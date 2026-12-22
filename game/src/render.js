// QUADSMITH rendering: circuits, exaggerated readable wheels, HUD that shows
// the four-wheel build at a glance, menu / garage / podium screens.
import { WHEEL_KINDS, WHEEL_IDS, ITEM_KINDS, TRACKS, MODES, FEATS, CORNERS,
  formatTime, clamp } from './data.js';
import { VIEW_W, VIEW_H } from './game.js';

const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';
function font(ctx, size, weight = 800) { ctx.font = `${weight} ${size}px ${FONT}`; }
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function panel(ctx, x, y, w, h, fill = 'rgba(13,17,28,0.82)') {
  rr(ctx, x, y, w, h, 14); ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 1.5; ctx.stroke();
}
function text(ctx, str, x, y, size, color = '#fff', align = 'left', weight = 800) {
  font(ctx, size, weight); ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function render(ctx, G) {
  G.hits = [];
  ctx.save();
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  if (G.state === 'garage') { drawGarage(ctx, G); ctx.restore(); return; }
  drawWorld(ctx, G);
  if (G.state === 'menu') drawMenu(ctx, G);
  else if (G.state === 'finish') drawFinish(ctx, G);
  else {
    drawHud(ctx, G);
    if (G.state === 'countdown') drawCountdown(ctx, G);
  }
  drawBanner(ctx, G);
  drawFeatToasts(ctx, G);
  ctx.restore();
}

// ---------- world ----------
function drawWorld(ctx, G) {
  const theme = G.def.theme;
  ctx.fillStyle = theme.ground; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const cam = G.camera;
  ctx.translate(VIEW_W / 2, VIEW_H / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  drawGroundPattern(ctx, G);
  drawTrack(ctx, G);
  drawDecor(ctx, G);
  drawHazards(ctx, G);
  drawItemBoxes(ctx, G);
  drawSkids(ctx, G);
  const ghost = G.mode === 'trial' && G.state === 'race' ? G.ghostPose() : null;
  if (ghost) drawKart(ctx, { ...G.player, x: ghost.x, y: ghost.y, ang: ghost.ang, ghost: true }, G.time, 1);
  const sorted = [...G.karts].sort((a, b) => a.y - b.y);
  for (const kart of sorted) if (!kart.eliminated) drawKart(ctx, kart, G.time, 1);
  if (G.hookLine) {
    ctx.strokeStyle = '#c77dff'; ctx.lineWidth = 4; ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.moveTo(G.hookLine.from.x, G.hookLine.from.y);
    ctx.lineTo(G.hookLine.to.x, G.hookLine.to.y); ctx.stroke(); ctx.setLineDash([]);
  }
  drawParticles(ctx, G);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

function viewBounds(G) {
  const w = VIEW_W / G.camera.zoom, h = VIEW_H / G.camera.zoom;
  return { minX: G.camera.x - w / 2 - 160, maxX: G.camera.x + w / 2 + 160,
    minY: G.camera.y - h / 2 - 160, maxY: G.camera.y + h / 2 + 160 };
}
function drawGroundPattern(ctx, G) {
  const b = viewBounds(G), theme = G.def.theme;
  ctx.fillStyle = theme.ground2;
  const cell = 190;
  for (let x = Math.floor(b.minX / cell); x * cell < b.maxX; x++)
    for (let y = Math.floor(b.minY / cell); y * cell < b.maxY; y++)
      if ((x + y) % 2 === 0) ctx.fillRect(x * cell, y * cell, cell, cell);
}
function strokeCentreline(ctx, G, width, style, offsetLat = 0, from = 0, to = 1) {
  const pts = G.circuit.pts, n = pts.length;
  ctx.strokeStyle = style; ctx.lineWidth = width; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.beginPath();
  const start = Math.floor(from * n), end = Math.floor(to * n);
  for (let i = start; i <= end; i++) {
    const p = pts[((i % n) + n) % n];
    const x = p.x + p.nx * offsetLat * G.circuit.width * 0.5;
    const y = p.y + p.ny * offsetLat * G.circuit.width * 0.5;
    if (i === start) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  if (from === 0 && to === 1) ctx.closePath();
  ctx.stroke();
}
function drawTrack(ctx, G) {
  const theme = G.def.theme, w = G.circuit.width;
  strokeCentreline(ctx, G, w + 26, 'rgba(0,0,0,0.22)');
  strokeCentreline(ctx, G, w + 14, theme.edge);
  strokeCentreline(ctx, G, w, theme.road);
  // Kerb ticks in the accent colour.
  const pts = G.circuit.pts;
  ctx.fillStyle = theme.accent;
  for (let i = 0; i < pts.length; i += 18) {
    const p = pts[i];
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(p.x + p.nx * side * (w / 2 + 4), p.y + p.ny * side * (w / 2 + 4));
      ctx.rotate(p.ang); ctx.fillRect(-13, -4, 26, 8); ctx.restore();
    }
  }
  // Surface zones painted on the road.
  const zoneColors = { ice: 'rgba(174,233,255,0.75)', mud: 'rgba(121,85,52,0.8)',
    water: 'rgba(72,202,228,0.65)', honey: 'rgba(244,180,26,0.7)', boost: 'rgba(76,201,240,0.55)' };
  for (const z of G.circuit.zones) {
    strokeCentreline(ctx, G, w * 0.52, zoneColors[z.kind] || '#fff', z.lat, z.from, z.to);
    if (z.kind === 'boost') {
      const mid = G.circuit.pts[Math.floor(((z.from + z.to) / 2) * pts.length) % pts.length];
      ctx.save();
      ctx.translate(mid.x + mid.nx * z.lat * w * 0.5, mid.y + mid.ny * z.lat * w * 0.5);
      ctx.rotate(mid.ang); ctx.fillStyle = '#eafcff';
      for (const off of [-34, 0, 34]) {
        ctx.beginPath(); ctx.moveTo(off - 12, -30); ctx.lineTo(off + 16, 0); ctx.lineTo(off - 12, 30);
        ctx.lineTo(off - 2, 0); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
  }
  // Centre dashes.
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 5; ctx.setLineDash([26, 34]);
  ctx.beginPath();
  pts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
  ctx.closePath(); ctx.stroke(); ctx.setLineDash([]);
  drawStartLine(ctx, G);
}
function drawStartLine(ctx, G) {
  const p = G.circuit.pts[0], w = G.circuit.width;
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.ang);
  const cols = 8, rows = 2, cw = w / cols, ch = 15;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    ctx.fillStyle = (i + j) % 2 ? '#14161c' : '#f8f9fa';
    ctx.fillRect(-ch, -w / 2 + i * cw, ch * 2 / rows * 2, cw);
  }
  ctx.restore();
  // Start gantry banner.
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.ang);
  ctx.fillStyle = '#14161c'; ctx.fillRect(-8, -w / 2 - 34, 16, 22); ctx.fillRect(-8, w / 2 + 12, 16, 22);
  ctx.restore();
}
function drawDecor(ctx, G) {
  const b = viewBounds(G);
  for (const d of G.circuit.decor) {
    if (d.x < b.minX || d.x > b.maxX || d.y < b.minY || d.y > b.maxY) continue;
    ctx.save(); ctx.translate(d.x, d.y); ctx.scale(d.size, d.size);
    if (d.kind === 'tree' || d.kind === 'pine') {
      ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.ellipse(6, 10, 30, 12, 0, 0, 7); ctx.fill();
      ctx.fillStyle = d.kind === 'pine' ? '#1b4332' : '#2d6a4f';
      for (const [ox, oy, r] of [[0, -14, 30], [-18, 6, 22], [18, 6, 22]]) {
        ctx.beginPath(); ctx.arc(ox, oy, r, 0, 7); ctx.fill();
      }
      ctx.fillStyle = d.shade > 0.6 ? '#40916c' : '#357a57';
      ctx.beginPath(); ctx.arc(-6, -20, 17, 0, 7); ctx.fill();
    } else if (d.kind === 'cactus') {
      ctx.fillStyle = '#2a9d8f'; rr(ctx, -7, -34, 14, 58, 7); ctx.fill();
      rr(ctx, -24, -20, 11, 30, 5); ctx.fill(); rr(ctx, 13, -28, 11, 34, 5); ctx.fill();
    } else if (d.kind === 'lamp') {
      ctx.fillStyle = '#22223b'; ctx.fillRect(-3, -6, 6, 30);
      const glow = ctx.createRadialGradient(0, -14, 2, 0, -14, 30);
      glow.addColorStop(0, 'rgba(255,230,150,0.8)'); glow.addColorStop(1, 'rgba(255,230,150,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, -14, 30, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffe66d'; ctx.beginPath(); ctx.arc(0, -14, 7, 0, 7); ctx.fill();
    } else if (d.kind === 'rock') {
      ctx.fillStyle = d.shade > 0.5 ? '#7f5539' : '#6c5849';
      ctx.beginPath(); ctx.moveTo(-28, 16); ctx.lineTo(-12, -20); ctx.lineTo(14, -26); ctx.lineTo(30, 14); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath(); ctx.moveTo(-12, -20); ctx.lineTo(14, -26); ctx.lineTo(8, 2); ctx.closePath(); ctx.fill();
    } else if (d.kind === 'lollipop') {
      ctx.fillStyle = '#fff'; ctx.fillRect(-3, -4, 6, 40);
      const cols = ['#ff5d8f', '#ffd23f', '#4cc9f0', '#3ddc84'];
      for (let i = 3; i >= 0; i--) { ctx.fillStyle = cols[(i + Math.floor(d.shade * 4)) % 4];
        ctx.beginPath(); ctx.arc(0, -22, 8 + i * 8, 0, 7); ctx.fill(); }
    } else if (d.kind === 'buoy') {
      ctx.fillStyle = '#e63946'; ctx.beginPath(); ctx.arc(0, 0, 15, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillRect(-15, -5, 30, 10);
    } else if (d.kind === 'gear') {
      ctx.rotate(d.rot + G.time * 0.12 * (d.shade > 0.5 ? 1 : -1));
      ctx.fillStyle = '#8d99ae';
      for (let i = 0; i < 8; i++) { ctx.save(); ctx.rotate(i * Math.PI / 4); ctx.fillRect(16, -6, 14, 12); ctx.restore(); }
      ctx.beginPath(); ctx.arc(0, 0, 21, 0, 7); ctx.fill();
      ctx.fillStyle = '#5d626d'; ctx.beginPath(); ctx.arc(0, 0, 9, 0, 7); ctx.fill();
    } else if (d.kind === 'grandstand') {
      ctx.rotate(d.rot);
      ctx.fillStyle = '#343a40'; rr(ctx, -110, -24, 220, 48, 8); ctx.fill();
      const cols = ['#ef476f', '#ffd23f', '#4cc9f0', '#3ddc84', '#f4f1de'];
      for (let i = 0; i < 90; i++) {
        ctx.fillStyle = cols[i % 5];
        ctx.beginPath(); ctx.arc(-100 + Math.floor(i / 5) * 11.5, -15 + (i % 5) * 7.5, 3.2, 0, 7); ctx.fill();
      }
    }
    ctx.restore();
  }
}
function drawHazards(ctx, G) {
  for (const hz of G.hazards) {
    ctx.save(); ctx.translate(hz.x, hz.y);
    if (hz.kind === 'oil') {
      ctx.fillStyle = 'rgba(18,18,26,0.88)';
      ctx.beginPath(); ctx.ellipse(0, 0, hz.r, hz.r * 0.72, 0.4, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(120,160,255,0.35)';
      ctx.beginPath(); ctx.ellipse(-8, -6, hz.r * 0.45, hz.r * 0.22, 0.4, 0, 7); ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(244,180,26,0.75)';
      ctx.beginPath(); ctx.ellipse(0, 0, hz.r, hz.r * 0.75, -0.3, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,240,200,0.8)';
      ctx.beginPath(); ctx.ellipse(-10, -8, hz.r * 0.4, hz.r * 0.18, -0.3, 0, 7); ctx.fill();
    }
    ctx.restore();
  }
}
function drawItemBoxes(ctx, G) {
  for (const box of G.circuit.boxes) {
    if (!box.active) continue;
    const bob = Math.sin(G.time * 3 + box.spin) * 4;
    ctx.save(); ctx.translate(box.x, box.y + bob);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(0, 20 - bob, 20, 7, 0, 0, 7); ctx.fill();
    const pulse = 1 + Math.sin(G.time * 4 + box.spin) * 0.07;
    ctx.scale(pulse, pulse); ctx.rotate(Math.sin(box.spin) * 0.16);
    const grad = ctx.createLinearGradient(-19, -19, 19, 19);
    grad.addColorStop(0, '#ffe66d'); grad.addColorStop(0.55, '#ff9f1c'); grad.addColorStop(1, '#ef476f');
    rr(ctx, -19, -19, 38, 38, 9); ctx.fillStyle = grad; ctx.fill();
    ctx.strokeStyle = '#fff3cf'; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, '⚒', 0, 1, 24, '#3a2200', 'center');
    ctx.restore();
  }
}
function drawSkids(ctx, G) {
  ctx.strokeStyle = 'rgba(20,20,26,0.4)'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  for (const s of G.skids) {
    ctx.globalAlpha = clamp(s.t / 2.2, 0, 1) * 0.55;
    ctx.beginPath();
    ctx.moveTo(s.x - Math.cos(s.ang) * 10, s.y - Math.sin(s.ang) * 10);
    ctx.lineTo(s.x + Math.cos(s.ang) * 10, s.y + Math.sin(s.ang) * 10);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
function drawParticles(ctx, G) {
  for (const p of G.particles) {
    ctx.globalAlpha = clamp(p.t / p.max, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ---------- karts: wheels are the stars, drawn big and distinct ----------
export function drawKart(ctx, kart, time, scale) {
  const hopLift = (kart.hopH || 0) * 26;
  ctx.save(); ctx.translate(kart.x, kart.y); ctx.scale(scale, scale);
  if (kart.ghost) ctx.globalAlpha = 0.4;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(3, 8, 34, 24, kart.ang, 0, 7); ctx.fill();
  ctx.translate(0, -hopLift);
  ctx.rotate(kart.ang);
  const corners = [[17, -19], [17, 19], [-17, -19], [-17, 19]]; // FL FR RL RR, nose = +x
  corners.forEach(([cx, cy], i) => drawWheel(ctx, kart.wheels[i], cx, cy, time, kart));
  // Body.
  const body = ctx.createLinearGradient(-26, 0, 30, 0);
  body.addColorStop(0, kart.racer.color); body.addColorStop(1, shade(kart.racer.color, 42));
  rr(ctx, -27, -16, 56, 32, 13); ctx.fillStyle = kart.ghost ? '#bfe8ff' : body; ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  // Nose stripe + spoiler.
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; rr(ctx, 12, -5, 17, 10, 5); ctx.fill();
  ctx.fillStyle = shade(kart.racer.color, -46); rr(ctx, -32, -20, 9, 40, 4); ctx.fill();
  // Seat + driver.
  ctx.fillStyle = '#22223b'; rr(ctx, -16, -11, 22, 22, 8); ctx.fill();
  ctx.fillStyle = kart.racer.suit; ctx.beginPath(); ctx.arc(-5, 0, 10.5, 0, 7); ctx.fill();
  ctx.fillStyle = kart.racer.color; ctx.beginPath(); ctx.arc(-4, 0, 8.6, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.beginPath(); ctx.arc(-1.5, -2.5, 3.4, 0, 7); ctx.fill();
  ctx.strokeStyle = '#22223b'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(7, 0, 6.5, -1.2, 1.2); ctx.stroke();
  if (kart.bubble) {
    ctx.strokeStyle = 'rgba(127,231,255,0.95)'; ctx.lineWidth = 3.5;
    ctx.fillStyle = 'rgba(127,231,255,0.18)';
    ctx.beginPath(); ctx.arc(0, 0, 40, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.ellipse(-14, -16, 10, 5, -0.6, 0, 7); ctx.fill();
  }
  if (kart.boostT > 0) {
    ctx.fillStyle = 'rgba(76,201,240,0.85)';
    ctx.beginPath(); ctx.moveTo(-32, -9); ctx.lineTo(-58 - Math.sin(time * 40) * 8, 0);
    ctx.lineTo(-32, 9); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  if (!kart.ghost && scale === 1) {
    // Name plate + player marker, upright in screen space of the world.
    ctx.save(); ctx.translate(kart.x, kart.y - 46 - hopLift);
    if (kart.isPlayer) {
      ctx.fillStyle = '#ffd23f';
      ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(-8, -4); ctx.lineTo(8, -4); ctx.closePath(); ctx.fill();
      text(ctx, 'YOU', 0, -14, 13, '#ffd23f', 'center');
    } else {
      font(ctx, 11.5, 800);
      const w = ctx.measureText(kart.racer.name).width + 12;
      rr(ctx, -w / 2, -9, w, 17, 8); ctx.fillStyle = 'rgba(13,17,28,0.66)'; ctx.fill();
      text(ctx, kart.racer.name, 0, 0, 11.5, '#fff', 'center');
    }
    ctx.restore();
  }
}
function drawWheel(ctx, kindId, cx, cy, time, kart) {
  const kind = WHEEL_KINDS[kindId];
  ctx.save(); ctx.translate(cx, cy);
  ctx.fillStyle = kind.color; ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 2;
  if (kindId === 'skate') {
    rr(ctx, -15, -3.5, 30, 7, 3.5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#eafcff'; rr(ctx, -15, 2, 30, 2.6, 1.3); ctx.fill();
  } else if (kindId === 'balloon') {
    ctx.beginPath(); ctx.arc(0, 0, 13.5, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath(); ctx.ellipse(-4, -5, 5, 3, -0.6, 0, 7); ctx.fill();
  } else if (kindId === 'saw') {
    ctx.rotate(time * 9);
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = i * Math.PI / 8, r = i % 2 ? 8.5 : 13.5;
      i === 0 ? ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = kind.rim; ctx.beginPath(); ctx.arc(0, 0, 4, 0, 7); ctx.fill();
  } else if (kindId === 'spike') {
    rr(ctx, -11, -8, 22, 16, 5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = kind.rim;
    for (const [ox, oy] of [[-7, -5], [0, 0], [7, -5], [-7, 5], [7, 5]]) {
      ctx.beginPath(); ctx.moveTo(ox - 3, oy + 3); ctx.lineTo(ox, oy - 5); ctx.lineTo(ox + 3, oy + 3); ctx.closePath(); ctx.fill();
    }
  } else if (kindId === 'magnet') {
    ctx.lineWidth = 6; ctx.strokeStyle = kind.color;
    ctx.beginPath(); ctx.arc(0, 0, 8.5, Math.PI * 0.15, Math.PI * 1.55); ctx.stroke();
    ctx.fillStyle = '#e9dcff'; ctx.fillRect(4, -12, 7, 7); ctx.fillRect(4, 5, 7, 7);
  } else if (kindId === 'spring') {
    ctx.strokeStyle = kind.color; ctx.lineWidth = 4.5; ctx.beginPath();
    for (let i = 0; i <= 6; i++) {
      const x = -11 + i * 3.7, y = (i % 2 ? -7 : 7);
      i === 0 ? ctx.moveTo(x, 0) : ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.fillStyle = kind.rim; ctx.beginPath(); ctx.arc(0, 0, 3.6, 0, 7); ctx.fill();
  } else if (kindId === 'honey') {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3 + 0.4;
      i === 0 ? ctx.moveTo(Math.cos(a) * 12, Math.sin(a) * 12) : ctx.lineTo(Math.cos(a) * 12, Math.sin(a) * 12);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = kind.rim; ctx.beginPath(); ctx.arc(0, 0, 4.6, 0, 7); ctx.fill();
  } else if (kindId === 'rocket') {
    rr(ctx, -11, -7.5, 22, 15, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath(); ctx.moveTo(-11, -5); ctx.lineTo(-21 - Math.sin(time * 34 + cx) * 4, 0);
    ctx.lineTo(-11, 5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = kind.rim; ctx.beginPath(); ctx.arc(3, 0, 4, 0, 7); ctx.fill();
  } else { // slick
    rr(ctx, -11, -8, 22, 16, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = kind.rim; ctx.beginPath(); ctx.arc(0, 0, 4.6, 0, 7); ctx.fill();
  }
  ctx.restore();
}
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp((n >> 16) + amt, 0, 255), g = clamp(((n >> 8) & 255) + amt, 0, 255), b = clamp((n & 255) + amt, 0, 255);
  return `rgb(${r},${g},${b})`;
}

// ---------- HUD ----------
function drawHud(ctx, G) {
  const p = G.player;
  // Position + lap, top-left.
  panel(ctx, 18, 16, 228, 104);
  text(ctx, ordinal(p.place), 36, 50, 50, '#ffd23f');
  text(ctx, `/ ${G.karts.length}`, 132, 56, 22, 'rgba(255,255,255,0.75)');
  text(ctx, `LAP ${Math.min(p.lap, G.def.laps)} / ${G.def.laps}`, 36, 96, 20, '#fff');
  text(ctx, G.def.name, 232, 96, 13, 'rgba(255,255,255,0.72)', 'right', 700);
  // Clock, top-right.
  panel(ctx, VIEW_W - 252, 16, 234, 104);
  text(ctx, formatTime(G.raceTime), VIEW_W - 36, 46, 31, '#fff', 'right');
  text(ctx, `BEST ${formatTime(p.bestLap)}`, VIEW_W - 36, 80, 16, 'rgba(255,255,255,0.8)', 'right', 700);
  text(ctx, `LAST ${formatTime(p.lastLap)}`, VIEW_W - 36, 103, 16, 'rgba(255,255,255,0.8)', 'right', 700);
  if (G.mode === 'knockout' && G.state === 'race')
    text(ctx, `☠ BELL ${Math.ceil(G.knockoutTimer)}s`, VIEW_W - 135, 140, 19,
      G.knockoutTimer < 6 ? '#ff5964' : '#ffd23f', 'center');
  drawTower(ctx, G);
  drawMinimap(ctx, G);
  drawWheelPanel(ctx, G);
  drawItemSlot(ctx, G);
  // Speed.
  const kmh = Math.round(Math.abs(p.fwdSpeed || 0) * 0.42);
  text(ctx, `${kmh}`, VIEW_W - 120, VIEW_H - 128, 40, '#fff', 'right');
  text(ctx, 'km/h', VIEW_W - 36, VIEW_H - 122, 16, 'rgba(255,255,255,0.75)', 'right', 700);
  if (p.drift.active) {
    const cols = ['#cfd8dc', '#4cc9f0', '#ffd23f', '#f72585'];
    text(ctx, `DRIFT ${'●'.repeat(Math.max(1, p.drift.tier))}`, VIEW_W / 2, VIEW_H - 44, 22, cols[p.drift.tier], 'center');
  }
  if (p.wrongWay && G.state === 'race' && Math.floor(G.time * 3) % 2 === 0)
    text(ctx, '⚠ WRONG WAY', VIEW_W / 2, 168, 34, '#ff5964', 'center');
  if (p.surface !== 'road' && G.state === 'race')
    text(ctx, surfaceLabel(p), VIEW_W / 2, VIEW_H - 76, 16, 'rgba(255,255,255,0.9)', 'center', 700);
}
function surfaceLabel(p) {
  const labels = { grass: 'OFF-ROAD — spike & balloon wheels shine here', mud: 'MUD — balloon floats, skate sinks',
    ice: 'ICE — skate flies, honey grips', water: 'SHALLOWS — balloon floats best',
    honey: 'HONEY — sticky and slow', boost: 'BOOST PAD!' };
  return labels[p.surface] || '';
}
function ordinal(n) { return n + (['th', 'st', 'nd', 'rd'][((n % 100) > 10 && (n % 100) < 14) ? 0 : Math.min(n % 10, 4)] || 'th'); }
function drawTower(ctx, G) {
  if (!G.standings || G.karts.length < 2) return;
  const x = VIEW_W - 196, y = 168;
  panel(ctx, x, y, 178, G.standings.length * 27 + 14);
  G.standings.forEach((k, i) => {
    const ry = y + 21 + i * 27;
    ctx.fillStyle = k.racer.color; rr(ctx, x + 10, ry - 9, 16, 18, 4); ctx.fill();
    text(ctx, `${i + 1} ${k.racer.name}${k.eliminated ? ' ☠' : ''}`, x + 34, ry, 15.5,
      k.isPlayer ? '#ffd23f' : 'rgba(255,255,255,0.92)');
    // Four wheel dots per rival: the whole field's builds at a glance.
    k.wheels.forEach((w, j) => {
      ctx.fillStyle = WHEEL_KINDS[w].color;
      ctx.beginPath(); ctx.arc(x + 118 + j * 14, ry, 5.2, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1; ctx.stroke();
    });
  });
}
function drawMinimap(ctx, G) {
  const w = 216, h = 150, x = VIEW_W / 2 - w / 2, y = 14;
  panel(ctx, x, y, w, h, 'rgba(13,17,28,0.62)');
  const b = G.circuit.bounds;
  const sx = (w - 26) / (b.maxX - b.minX), sy = (h - 26) / (b.maxY - b.minY);
  const s = Math.min(sx, sy);
  const ox = x + w / 2 - (b.minX + b.maxX) / 2 * s, oy = y + h / 2 - (b.minY + b.maxY) / 2 * s;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 4; ctx.lineJoin = 'round';
  ctx.beginPath();
  G.circuit.pts.forEach((p, i) => { if (i % 10) return;
    i === 0 ? ctx.moveTo(ox + p.x * s, oy + p.y * s) : ctx.lineTo(ox + p.x * s, oy + p.y * s); });
  ctx.closePath(); ctx.stroke();
  for (const k of G.karts) {
    ctx.fillStyle = k.racer.color;
    ctx.beginPath(); ctx.arc(ox + k.x * s, oy + k.y * s, k.isPlayer ? 6 : 4.4, 0, 7); ctx.fill();
    if (k.isPlayer) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); }
  }
}
function drawWheelPanel(ctx, G) {
  const p = G.player, x = 18, y = VIEW_H - 196, w = 252, h = 178;
  panel(ctx, x, y, w, h);
  text(ctx, 'YOUR WHEELS', x + 14, y + 20, 15, '#ffd23f');
  const cellW = 112, cellH = 46;
  p.wheels.forEach((kindId, i) => {
    const cx = x + 12 + (i % 2) * (cellW + 8), cy = y + 36 + Math.floor(i / 2) * (cellH + 7);
    const kind = WHEEL_KINDS[kindId];
    rr(ctx, cx, cy, cellW, cellH, 10);
    ctx.fillStyle = kind.color; ctx.globalAlpha = 0.92; ctx.fill(); ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.5; ctx.stroke();
    text(ctx, CORNERS[i], cx + 9, cy + 13, 12, 'rgba(0,0,0,0.65)');
    text(ctx, kind.name, cx + cellW / 2, cy + 29, 16.5, kindId === 'slick' ? '#fff' : '#14161c', 'center');
  });
  const hnd = p.handling;
  const bars = [['GRIP', hnd.grip], ['TOP', hnd.top], ['TURN', hnd.turn]];
  bars.forEach(([label, v], i) => {
    const bx = x + 14 + i * 80, by = y + h - 24;
    text(ctx, label, bx, by - 13, 11, 'rgba(255,255,255,0.75)');
    rr(ctx, bx, by - 5, 66, 9, 4.5); ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fill();
    rr(ctx, bx, by - 5, clamp(66 * (v - 0.55) / 0.75, 4, 66), 9, 4.5);
    ctx.fillStyle = v >= 1 ? '#3ddc84' : '#ff9f1c'; ctx.fill();
  });
  if (Math.abs(hnd.pull) > 0.22)
    text(ctx, hnd.pull > 0 ? 'pulls right ⟳' : '⟲ pulls left', x + w - 12, y + 20, 13.5, '#ff9f1c', 'right', 700);
}
function drawItemSlot(ctx, G) {
  const p = G.player, x = VIEW_W - 196, y = VIEW_H - 108, w = 178, h = 90;
  panel(ctx, x, y, w, h);
  if (p.item) {
    const item = ITEM_KINDS[p.item];
    text(ctx, item.glyph, x + 36, y + 40, 36, '#fff', 'center');
    text(ctx, item.name, x + 66, y + 30, 14.5, item.color);
    text(ctx, 'SPACE', x + 66, y + 56, 13, 'rgba(255,255,255,0.8)', 'left', 700);
  } else {
    text(ctx, '⚒', x + 42, y + 40, 34, 'rgba(255,255,255,0.5)', 'center');
    text(ctx, 'NO ITEM', x + 76, y + 30, 16.5, 'rgba(255,255,255,0.75)');
    text(ctx, 'hit a forge box', x + 76, y + 56, 13, 'rgba(255,255,255,0.6)', 'left', 700);
  }
}
function drawCountdown(ctx, G) {
  const c = Math.ceil(G.countdown);
  const frac = G.countdown - Math.floor(G.countdown);
  ctx.save();
  ctx.translate(VIEW_W / 2, 368);
  const scale = 1 + frac * 0.3;
  ctx.scale(scale, scale);
  text(ctx, c > 0 ? String(c) : 'GO!', 0, 0, 92, c === 1 ? '#3ddc84' : '#ffd23f', 'center');
  ctx.restore();
  text(ctx, 'W / ↑ throttle · A D steer · SHIFT drift · SPACE item · Q spring hop', VIEW_W / 2, 448, 19, '#fff', 'center', 700);
}
function drawBanner(ctx, G) {
  if (!G.banner) return;
  const a = clamp(G.banner.t / 0.35, 0, 1);
  ctx.save(); ctx.globalAlpha = Math.min(1, a);
  font(ctx, 37, 900);
  const titleW = ctx.measureText(G.banner.title).width;
  font(ctx, 16.5, 700);
  const subW = ctx.measureText(G.banner.sub).width;
  const w = Math.min(1080, Math.max(titleW, subW, 420) + 64);
  panel(ctx, VIEW_W / 2 - w / 2, 178, w, 86, 'rgba(13,17,28,0.86)');
  ctx.fillStyle = '#ffd23f'; rr(ctx, VIEW_W / 2 - w / 2, 178, w, 6, 3); ctx.fill();
  text(ctx, G.banner.title, VIEW_W / 2, 212, 37, '#fff', 'center', 900);
  text(ctx, G.banner.sub, VIEW_W / 2, 244, subW > w - 40 ? 14.5 : 16.5, 'rgba(255,255,255,0.88)', 'center', 700);
  ctx.restore();
}
function drawFeatToasts(ctx, G) {
  G.featToasts.forEach((toast, i) => {
    const y = 286 + i * 62;
    panel(ctx, VIEW_W / 2 - 210, y, 420, 54, 'rgba(58,34,0,0.9)');
    text(ctx, '★ FEAT — ' + toast.name, VIEW_W / 2, y + 18, 18, '#ffd23f', 'center');
    text(ctx, toast.desc, VIEW_W / 2, y + 39, 14, 'rgba(255,255,255,0.9)', 'center', 700);
  });
}

// ---------- menu ----------
function drawMenu(ctx, G) {
  ctx.fillStyle = 'rgba(10,13,22,0.55)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'QUADSMITH', 56, 74, 76, '#ffd23f', 'left', 900);
  text(ctx, 'every item box reforges ONE of your four wheels —', 58, 122, 24, '#fff', 'left', 700);
  text(ctx, 'your kart handles like the wheels it has', 58, 150, 24, '#fff', 'left', 700);
  text(ctx, '9 wheel kinds × 4 corners = 6,561 builds · 12 circuits × 3 modes = 36 races · 8 racers · 6 items · 24 feats',
    58, 182, 16.5, 'rgba(255,255,255,0.85)', 'left', 700);
  // Mode buttons.
  MODES.forEach((mode, i) => {
    const x = 56 + i * 232, y = 206, w = 218, h = 58;
    const active = G.mode === mode.id;
    rr(ctx, x, y, w, h, 13);
    ctx.fillStyle = active ? '#ffd23f' : 'rgba(13,17,28,0.85)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
    text(ctx, mode.name, x + w / 2, y + 20, 19, active ? '#14161c' : '#fff', 'center');
    text(ctx, mode.blurb, x + w / 2, y + 42, 12, active ? 'rgba(0,0,0,0.7)' : 'rgba(255,255,255,0.7)', 'center', 700);
    G.hits.push({ x, y, w, h, action: 'mode', value: mode.id });
  });
  // Track grid 4×3 with real circuit outlines.
  TRACKS.forEach((track, i) => {
    const x = 56 + (i % 4) * 176, y = 282 + Math.floor(i / 4) * 118, w = 164, h = 106;
    const active = G.trackIndex === i;
    rr(ctx, x, y, w, h, 12);
    ctx.fillStyle = active ? 'rgba(255,210,63,0.92)' : 'rgba(13,17,28,0.85)'; ctx.fill();
    ctx.strokeStyle = active ? '#fff' : 'rgba(255,255,255,0.25)'; ctx.lineWidth = active ? 3 : 1.5; ctx.stroke();
    drawCircuitOutline(ctx, G.circuits[i], x + 10, y + 6, w - 20, 56, active ? '#14161c' : track.theme.accent);
    text(ctx, track.name, x + w / 2, y + 76, 14.5, active ? '#14161c' : '#fff', 'center');
    text(ctx, track.cup, x + w / 2, y + 94, 10.5, active ? 'rgba(0,0,0,0.65)' : 'rgba(255,255,255,0.6)', 'center', 700);
    G.hits.push({ x, y, w, h, action: 'track', value: i });
  });
  // Wheel rack, right side.
  const rx = 796, ry = 206;
  panel(ctx, rx, ry, 428, 430);
  text(ctx, 'THE WHEEL RACK', rx + 20, ry + 28, 19, '#ffd23f');
  text(ctx, 'forge boxes bolt these on, one corner at a time', rx + 20, ry + 52, 13.5, 'rgba(255,255,255,0.75)', 'left', 700);
  WHEEL_IDS.forEach((id, i) => {
    const kind = WHEEL_KINDS[id];
    const y = ry + 84 + i * 38;
    ctx.fillStyle = kind.color; rr(ctx, rx + 20, y - 14, 76, 28, 8); ctx.fill();
    text(ctx, kind.name, rx + 58, y, 13, id === 'slick' ? '#fff' : '#14161c', 'center');
    text(ctx, kind.blurb, rx + 108, y, 13.5, 'rgba(255,255,255,0.92)', 'left', 700);
  });
  // Start / garage / feats buttons.
  const buttons = [
    { label: G.mode === 'gp' ? `▶ START ${TRACKS[Math.floor(G.trackIndex / 3) * 3].cup}` : '▶ START RACE', action: 'start', fill: '#3ddc84' },
    { label: '⚒ THE FORGE (garage)', action: 'garage', fill: '#4cc9f0' },
    { label: `★ FEATS ${G.unlockedFeats.size} / 24`, action: 'feats', fill: '#f4b41a' },
  ];
  buttons.forEach((b, i) => {
    const x = 56 + i * 232, y = 648, w = 218, h = 50;
    rr(ctx, x, y, w, h, 13); ctx.fillStyle = b.fill; ctx.fill();
    text(ctx, b.label, x + w / 2, y + 26, 16.5, '#14161c', 'center');
    G.hits.push({ x, y, w, h, action: b.action });
  });
  text(ctx, 'WASD drive · SHIFT drift · SPACE item · Q hop · ENTER start',
    796, 672, 15, 'rgba(255,255,255,0.85)', 'left', 700);
  if (G.showFeats) drawFeatsOverlay(ctx, G);
}
function drawCircuitOutline(ctx, circuit, x, y, w, h, style) {
  const b = circuit.bounds;
  const s = Math.min(w / (b.maxX - b.minX), h / (b.maxY - b.minY));
  const ox = x + w / 2 - (b.minX + b.maxX) / 2 * s, oy = y + h / 2 - (b.minY + b.maxY) / 2 * s;
  ctx.strokeStyle = style; ctx.lineWidth = 3.4; ctx.lineJoin = 'round';
  ctx.beginPath();
  circuit.pts.forEach((p, i) => { if (i % 12) return;
    i === 0 ? ctx.moveTo(ox + p.x * s, oy + p.y * s) : ctx.lineTo(ox + p.x * s, oy + p.y * s); });
  ctx.closePath(); ctx.stroke();
}
function drawFeatsOverlay(ctx, G) {
  ctx.fillStyle = 'rgba(8,10,16,0.88)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, `FEATS  ${G.unlockedFeats.size} / 24`, VIEW_W / 2, 52, 36, '#ffd23f', 'center', 900);
  FEATS.forEach((feat, i) => {
    const x = 90 + (i % 3) * 380, y = 104 + Math.floor(i / 3) * 66;
    const got = G.unlockedFeats.has(feat.id);
    panel(ctx, x, y, 356, 54, got ? 'rgba(58,34,0,0.92)' : 'rgba(20,24,36,0.92)');
    text(ctx, (got ? '★ ' : '☆ ') + feat.name, x + 16, y + 17, 17, got ? '#ffd23f' : 'rgba(255,255,255,0.75)');
    text(ctx, feat.desc, x + 16, y + 39, 13.5, 'rgba(255,255,255,0.72)', 'left', 700);
  });
  text(ctx, 'click anywhere to close', VIEW_W / 2, 688, 16, 'rgba(255,255,255,0.8)', 'center', 700);
  G.hits.push({ x: 0, y: 0, w: VIEW_W, h: VIEW_H, action: 'feats' });
}

// ---------- garage ----------
function drawGarage(ctx, G) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, '#1d2436'); grad.addColorStop(1, '#10141f');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'THE FORGE', 56, 62, 54, '#ffd23f', 'left', 900);
  text(ctx, 'pick a corner, bolt on a wheel — 9 kinds × 4 corners = 6,561 handling builds',
    58, 104, 19, 'rgba(255,255,255,0.9)', 'left', 700);
  text(ctx, 'forge boxes will keep rewriting this build all race long', 58, 130, 16, 'rgba(255,255,255,0.7)', 'left', 700);
  // Big kart.
  const demo = { ...G.player, x: 330, y: 322, ang: -0.14, wheels: G.startBuild, bubble: false, boostT: 0, hopH: 0 };
  ctx.fillStyle = 'rgba(255,210,63,0.1)';
  ctx.beginPath(); ctx.ellipse(330, 372, 230, 66, 0, 0, 7); ctx.fill();
  drawKart(ctx, demo, G.time, 2.55);
  // Corner cards.
  G.startBuild.forEach((kindId, i) => {
    const x = 640 + (i % 2) * 292, y = 168 + Math.floor(i / 2) * 128, w = 276, h = 112;
    const kind = WHEEL_KINDS[kindId];
    const active = G.garageCorner === i;
    rr(ctx, x, y, w, h, 14);
    ctx.fillStyle = kind.color; ctx.fill();
    ctx.strokeStyle = active ? '#fff' : 'rgba(255,255,255,0.3)'; ctx.lineWidth = active ? 4 : 1.5; ctx.stroke();
    text(ctx, CORNERS[i], x + 18, y + 26, 17, 'rgba(0,0,0,0.6)');
    text(ctx, kind.name, x + w / 2, y + 44, 30, kindId === 'slick' ? '#fff' : '#14161c', 'center', 900);
    text(ctx, kind.blurb, x + w / 2, y + 80, 14.5, kindId === 'slick' ? 'rgba(255,255,255,0.85)' : 'rgba(0,0,0,0.72)', 'center', 700);
    G.hits.push({ x, y, w, h, action: 'corner', value: i });
  });
  // Handling bars for the chosen build.
  const probe = { wheels: G.startBuild };
  const kinds = G.startBuild.map(w => WHEEL_KINDS[w]);
  const avg = key => kinds.reduce((s, k) => s + k[key], 0) / 4;
  const left = (kinds[0].grip * kinds[0].pull + kinds[2].grip * kinds[2].pull) / 2;
  const right = (kinds[1].grip * kinds[1].pull + kinds[3].grip * kinds[3].pull) / 2;
  const pull = right - left;
  const bars = [['GRIP', avg('grip')], ['TOP SPEED', avg('top')], ['ACCEL', avg('accel')],
    ['TURN', avg('turn')], ['OFF-ROAD', avg('offroad')], ['DRIFT CHARGE', avg('drift')]];
  bars.forEach(([label, v], i) => {
    const x = 92 + (i % 3) * 196, y = 478 + Math.floor(i / 3) * 52;
    text(ctx, label, x, y, 13.5, 'rgba(255,255,255,0.8)');
    rr(ctx, x, y + 12, 172, 13, 6.5); ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fill();
    rr(ctx, x, y + 12, clamp(172 * (v - 0.45) / 0.95, 6, 172), 13, 6.5);
    ctx.fillStyle = v >= 1 ? '#3ddc84' : '#ff9f1c'; ctx.fill();
  });
  text(ctx, Math.abs(pull) > 0.22 ? (pull > 0 ? 'this build pulls right ⟳ — counter-steer or reforge' : '⟲ this build pulls left — counter-steer or reforge')
    : 'this build is balanced left-to-right', 92, 592, 17, Math.abs(pull) > 0.22 ? '#ff9f1c' : '#3ddc84', 'left', 700);
  // Wheel rack to assign.
  WHEEL_IDS.forEach((id, i) => {
    const kind = WHEEL_KINDS[id];
    const x = 640 + (i % 3) * 196, y = 440 + Math.floor(i / 3) * 62, w = 182, h = 50;
    rr(ctx, x, y, w, h, 11); ctx.fillStyle = kind.color; ctx.fill();
    ctx.strokeStyle = G.startBuild[G.garageCorner] === id ? '#fff' : 'rgba(255,255,255,0.3)';
    ctx.lineWidth = G.startBuild[G.garageCorner] === id ? 3.5 : 1.5; ctx.stroke();
    text(ctx, kind.name, x + w / 2, y + 26, 17, id === 'slick' ? '#fff' : '#14161c', 'center');
    G.hits.push({ x, y, w, h, action: 'assign', value: id });
  });
  const buttons = [
    { label: '▶ RACE WITH THIS BUILD', action: 'start', fill: '#3ddc84', x: 640 },
    { label: '← BACK TO MENU', action: 'menu', fill: '#4cc9f0', x: 964 },
  ];
  for (const b of buttons) {
    const y = 646, w = 280, h = 50;
    rr(ctx, b.x, y, w, h, 13); ctx.fillStyle = b.fill; ctx.fill();
    text(ctx, b.label, b.x + w / 2, y + 26, 16.5, '#14161c', 'center');
    G.hits.push({ x: b.x, y, w, h, action: b.action });
  }
}

// ---------- finish / podium ----------
function drawFinish(ctx, G) {
  ctx.fillStyle = 'rgba(8,10,16,0.52)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const p = G.player;
  const title = G.mode === 'trial' ? 'TIME TRIAL COMPLETE'
    : p.eliminated ? 'ELIMINATED'
    : p.place === 1 ? '🏆 YOU WIN!' : `FINISHED ${ordinal(p.place).toUpperCase()}`;
  text(ctx, title, VIEW_W / 2, 84, 58, '#ffd23f', 'center', 900);
  text(ctx, `${G.def.name} · ${formatTime(p.finishTime)} · best lap ${formatTime(p.bestLap)} · ${G.stats.forges} reforges`,
    VIEW_W / 2, 128, 19, '#fff', 'center', 700);
  const x = VIEW_W / 2 - 330, y = 158, w = 660;
  panel(ctx, x, y, w, G.standings.length * 44 + 66);
  text(ctx, 'RESULTS', x + 24, y + 26, 17, '#ffd23f');
  text(ctx, 'build', x + w - 150, y + 26, 14, 'rgba(255,255,255,0.65)', 'center', 700);
  text(ctx, G.cup ? 'cup pts' : 'time', x + w - 52, y + 26, 14, 'rgba(255,255,255,0.65)', 'center', 700);
  G.standings.forEach((k, i) => {
    const ry = y + 62 + i * 44;
    if (k.isPlayer) { rr(ctx, x + 12, ry - 19, w - 24, 38, 10); ctx.fillStyle = 'rgba(255,210,63,0.2)'; ctx.fill(); }
    text(ctx, `${i + 1}`, x + 34, ry, 21, i === 0 ? '#ffd23f' : '#fff', 'center');
    ctx.fillStyle = k.racer.color; rr(ctx, x + 58, ry - 13, 30, 26, 7); ctx.fill();
    text(ctx, k.racer.name + (k.isPlayer ? ' (YOU)' : '') + (k.eliminated ? ' ☠' : ''), x + 100, ry, 19,
      k.isPlayer ? '#ffd23f' : '#fff');
    text(ctx, k.racer.motto, x + 252, ry, 13.5, 'rgba(255,255,255,0.6)', 'left', 700);
    k.wheels.forEach((wheel, j) => {
      ctx.fillStyle = WHEEL_KINDS[wheel].color;
      ctx.beginPath(); ctx.arc(x + w - 196 + j * 26, ry, 10, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1.5; ctx.stroke();
    });
    text(ctx, G.cup ? String(G.cup.points[k.slot]) : formatTime(k.finishTime),
      x + w - 52, ry, 17, '#fff', 'center', 700);
  });
  if (G.cup) {
    const cupLine = G.cup.raceNo < 2
      ? `${G.cup.name} · race ${G.cup.raceNo + 1} of 3 done · next: ${TRACKS[G.cup.tracks[G.cup.raceNo + 1]].name}`
      : `${G.cup.name} complete · champion: ${G.karts[[...G.cup.points].indexOf(Math.max(...G.cup.points))].racer.name}`;
    text(ctx, cupLine, VIEW_W / 2, y + G.standings.length * 44 + 92, 18, '#4cc9f0', 'center', 700);
  }
  const nextLabel = G.cup && G.cup.raceNo < 2 ? '▶ NEXT RACE' : '▶ BACK TO MENU';
  const bx = VIEW_W / 2 - 150, by = VIEW_H - 86, bw = 300, bh = 54;
  rr(ctx, bx, by, bw, bh, 14); ctx.fillStyle = '#3ddc84'; ctx.fill();
  text(ctx, nextLabel, VIEW_W / 2, by + 28, 20, '#14161c', 'center');
  G.hits.push({ x: bx, y: by, w: bw, h: bh, action: 'next' });
}
