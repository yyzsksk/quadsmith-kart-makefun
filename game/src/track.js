// Circuit geometry: seeded closed loops sampled into a centreline with
// tangents, curvature, surface zones, item-box rows and seeded decoration.
import { mulberry32, clamp } from './data.js';

const SAMPLES = 720;

export function buildCircuit(def) {
  const rng = mulberry32(def.seed * 7919 + 13);
  // Control points from polar harmonics: lobes give the loop its character.
  const controls = [];
  const nCtrl = 14 + def.lobes * 2;
  const phaseA = rng() * Math.PI * 2, phaseB = rng() * Math.PI * 2;
  for (let i = 0; i < nCtrl; i++) {
    const t = (i / nCtrl) * Math.PI * 2;
    const r = 980 * (1 + def.amp * Math.sin(def.lobes * t + phaseA)
                       + def.amp * 0.45 * Math.sin((def.lobes + 3) * t + phaseB));
    controls.push({ x: Math.cos(t + def.rot) * r * def.stretch, y: Math.sin(t + def.rot) * r });
  }
  const pts = [];
  for (let i = 0; i < SAMPLES; i++) {
    const u = (i / SAMPLES) * nCtrl;
    const i0 = Math.floor(u) % nCtrl, f = u - Math.floor(u);
    const p0 = controls[(i0 + nCtrl - 1) % nCtrl], p1 = controls[i0];
    const p2 = controls[(i0 + 1) % nCtrl], p3 = controls[(i0 + 2) % nCtrl];
    pts.push({ x: catmull(p0.x, p1.x, p2.x, p3.x, f), y: catmull(p0.y, p1.y, p2.y, p3.y, f) });
  }
  let length = 0;
  for (let i = 0; i < SAMPLES; i++) {
    const a = pts[i], b = pts[(i + 1) % SAMPLES];
    a.dx = b.x - a.x; a.dy = b.y - a.y;
    a.seg = Math.hypot(a.dx, a.dy); length += a.seg;
    a.s = length;
    const ang = Math.atan2(a.dy, a.dx);
    a.tx = Math.cos(ang); a.ty = Math.sin(ang);
    a.nx = -a.ty; a.ny = a.tx; a.ang = ang;
  }
  for (let i = 0; i < SAMPLES; i++) {
    const prev = pts[(i + SAMPLES - 6) % SAMPLES], next = pts[(i + 6) % SAMPLES];
    let d = next.ang - prev.ang;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    pts[i].curve = d; // signed bend over a short window; AI brakes on |curve|
  }
  const circuit = { def, pts, length, width: def.width, controls,
    zones: def.zones.map(z => ({ from: z[0], to: z[1], lat: z[2], kind: z[3] })),
    boxes: [], decor: [], bounds: boundsOf(pts) };
  placeItemBoxRows(circuit);
  scatterDecor(circuit, rng);
  return circuit;
}

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}
function boundsOf(pts) {
  let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
  for (const p of pts) { minX = Math.min(minX, p.x); minY = Math.min(minY, p.y); maxX = Math.max(maxX, p.x); maxY = Math.max(maxY, p.y); }
  return { minX, minY, maxX, maxY };
}

// Six rows of item boxes per lap, four abreast: the forge line everyone fights for.
function placeItemBoxRows(circuit) {
  const rowsAt = [0.07, 0.24, 0.41, 0.58, 0.75, 0.92];
  for (const frac of rowsAt) {
    const idx = Math.floor(frac * SAMPLES) % SAMPLES;
    const p = circuit.pts[idx];
    for (const lat of [-0.62, -0.21, 0.21, 0.62]) {
      circuit.boxes.push({ x: p.x + p.nx * lat * circuit.width * 0.5,
        y: p.y + p.ny * lat * circuit.width * 0.5, idx, lat, active: true, timer: 0, spin: lat * 3 });
    }
  }
}

function scatterDecor(circuit, rng) {
  const kind = circuit.def.theme.decor;
  for (let i = 0; i < 340; i++) {
    const idx = Math.floor(rng() * SAMPLES);
    const p = circuit.pts[idx];
    const side = rng() < 0.5 ? -1 : 1;
    const dist = circuit.width * (0.72 + rng() * 1.9);
    const x = p.x + p.nx * side * dist + (rng() - 0.5) * 90;
    const y = p.y + p.ny * side * dist + (rng() - 0.5) * 90;
    if (distanceToCentreline(circuit, x, y, idx) < circuit.width * 0.68) continue;
    circuit.decor.push({ x, y, kind, size: 0.42 + rng() * 0.5, rot: rng() * Math.PI * 2, shade: rng() });
  }
  // Grandstand + banners near the start line.
  const s = circuit.pts[0];
  circuit.decor.push({ x: s.x + s.nx * circuit.width * 0.95, y: s.y + s.ny * circuit.width * 0.95,
    kind: 'grandstand', size: 1, rot: s.ang, shade: 0.5 });
}

export function pointAt(circuit, frac, lat = 0) {
  const idx = ((Math.floor(frac * SAMPLES) % SAMPLES) + SAMPLES) % SAMPLES;
  const p = circuit.pts[idx];
  return { x: p.x + p.nx * lat * circuit.width * 0.5, y: p.y + p.ny * lat * circuit.width * 0.5,
    ang: p.ang, idx, curve: p.curve };
}

// Nearest centreline sample, searched in a window around the last known index
// so a kart can never teleport its progress across the loop.
export function nearestSample(circuit, x, y, hintIdx) {
  let best = hintIdx, bestD = Infinity;
  for (let o = -70; o <= 90; o++) {
    const i = ((hintIdx + o) % SAMPLES + SAMPLES) % SAMPLES;
    const p = circuit.pts[i];
    const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  const p = circuit.pts[best];
  const lat = ((x - p.x) * p.nx + (y - p.y) * p.ny) / (circuit.width * 0.5);
  return { idx: best, dist: Math.sqrt(bestD), lat, frac: best / SAMPLES, point: p };
}
function distanceToCentreline(circuit, x, y, hintIdx) {
  return nearestSample(circuit, x, y, hintIdx).dist;
}

// What surface is under a kart right now: road, a painted zone, or off-road.
export function surfaceAt(circuit, near) {
  if (Math.abs(near.lat) > 1) return circuit.def.theme.decor === 'buoy' ? 'water' : 'grass';
  for (const z of circuit.zones) {
    const inArc = z.from <= z.to ? (near.frac >= z.from && near.frac <= z.to)
                                 : (near.frac >= z.from || near.frac <= z.to);
    if (inArc && Math.abs(near.lat - z.lat) < 0.55) return z.kind;
  }
  return 'road';
}

export const SURFACE_FEEL = {
  road:  { grip: 1.0,  drag: 1.0,  label: 'ROAD' },
  grass: { grip: 0.8,  drag: 0.55, label: 'OFF-ROAD' },
  mud:   { grip: 0.72, drag: 0.62, label: 'MUD' },
  ice:   { grip: 0.42, drag: 1.02, label: 'ICE' },
  water: { grip: 0.6,  drag: 0.6,  label: 'SHALLOWS' },
  honey: { grip: 1.3,  drag: 0.7,  label: 'HONEY' },
  boost: { grip: 1.0,  drag: 1.0,  label: 'BOOST PAD', boost: true },
};

export function gridSlot(circuit, slot) {
  // Two columns behind the start line, pole on the inside.
  const row = Math.floor(slot / 2), col = slot % 2;
  const frac = 1 - (0.012 + row * 0.011);
  const lat = col === 0 ? -0.38 : 0.38;
  const p = pointAt(circuit, frac, lat);
  return { x: p.x, y: p.y, ang: p.ang, idx: p.idx };
}
export function racingLineLat(circuit, idx) {
  // Aim for the inside of the coming bend, clamped to the road.
  const ahead = circuit.pts[(idx + 46) % SAMPLES];
  return clamp(-ahead.curve * 1.15, -0.62, 0.62);
}
export { SAMPLES };
