// QUADSMITH race simulation: karts whose handling is rebuilt wheel by wheel,
// AI rivals, forge items, hazards, three modes, cups, ghost laps and feats.
import { WHEEL_KINDS, FORGE_TABLE, ITEM_KINDS, WHEEL_ITEM, RACERS, TRACKS, MODES,
  FEATS, CUP_POINTS, CORNERS, mulberry32, clamp, angleWrap } from './data.js';
import { buildCircuit, gridSlot, nearestSample, surfaceAt, SURFACE_FEEL, racingLineLat, pointAt } from './track.js';

export const VIEW_W = 1280, VIEW_H = 720;
const BASE_TOP = 430, BASE_ACCEL = 330;

export class Quadsmith {
  constructor(sound) {
    this.sound = sound;
    this.state = 'menu';           // menu | garage | countdown | race | finish
    this.mode = 'gp';
    this.trackIndex = 0;
    this.cup = null;
    this.keys = new Set();
    this.time = 0;
    this.rng = mulberry32(20261223);
    this.circuits = TRACKS.map(t => buildCircuit(t));
    this.unlockedFeats = loadFeats();
    this.featToasts = [];
    this.banner = null;
    this.frozen = false;
    this.startBuild = ['slick', 'slick', 'slick', 'slick'];
    this.garageCorner = 0;
    this.showFeats = false;
    this.resetStats();
    this.setupRace(0, 'gp', true); // a living backdrop behind the menu
    this.state = 'menu';
  }

  resetStats() {
    this.stats = { forges: 0, kindsWorn: 0, matchedSet: false, lopsidedLap: false,
      driftBoosts: 0, tier3Drifts: 0, itemsUsed: 0, oilHits: 0, hookGains: 0,
      sawHits: 0, bubbleSaves: 0, comeback: false, wireToWire: false,
      photoFinish: false, cleanRace: false, podiums: 0, wins: 0, cups: 0,
      knockoutWins: 0, ghostBeats: 0, tracksRaced: 0 };
    this.kindsSeen = new Set();
    this.tracksSeen = new Set(loadTracksSeen());
    this.stats.tracksRaced = this.tracksSeen.size;
  }

  // ---------- race setup ----------
  setupRace(trackIndex, mode, backdrop = false) {
    this.trackIndex = trackIndex;
    this.mode = mode;
    this.circuit = this.circuits[trackIndex];
    this.def = TRACKS[trackIndex];
    for (const b of this.circuit.boxes) { b.active = true; b.timer = 0; }
    this.hazards = [];
    this.particles = [];
    this.skids = [];
    this.raceTime = 0;
    this.countdown = 3.999;
    this.lastCount = 4;
    this.knockoutTimer = 25;
    this.finishedCount = 0;
    this.playerWasLast = false;
    this.playerLedEveryLap = true;
    this.ghost = { recording: [], best: this.ghostBest || null, lapStart: 0, sampleT: 0 };
    const racers = mode === 'trial' ? [RACERS[0]] : RACERS;
    this.karts = racers.map((r, i) => this.makeKart(r, i, backdrop));
    this.player = this.karts[0];
    this.camera = { x: this.player.x, y: this.player.y, zoom: 1 };
    if (!backdrop) {
      this.tracksSeen.add(trackIndex);
      this.stats.tracksRaced = this.tracksSeen.size;
      saveTracksSeen(this.tracksSeen);
      const keep = { podiums: this.stats.podiums, wins: this.stats.wins, cups: this.stats.cups,
        knockoutWins: this.stats.knockoutWins, ghostBeats: this.stats.ghostBeats, tracksRaced: this.stats.tracksRaced };
      this.resetStats(); Object.assign(this.stats, keep);
      this.kindsSeen = new Set(this.player.wheels);
      this.state = 'countdown';
      this.showBanner(this.def.name.toUpperCase(), `${this.def.cup} · ${this.def.laps} LAPS · ${MODES.find(m => m.id === mode).name}`, 3.2);
    }
  }

  makeKart(racer, slot, backdrop) {
    const g = gridSlot(this.circuit, slot);
    const kart = { racer, slot, isPlayer: slot === 0, x: g.x, y: g.y, vx: 0, vy: 0,
      ang: g.ang, nearIdx: g.idx, lat: 0, frac: g.idx / 720, progress: g.idx / 720 - 1,
      prevFrac: g.idx / 720, lap: 1, lapStart: 0, lastLap: null, bestLap: null,
      wheels: slot === 0 ? [...this.startBuild] : ['slick', 'slick', 'slick', 'slick'],
      item: null, boostT: 0, spinT: 0, spinDir: 1, bubble: false, hopT: 0, hopH: 0,
      drift: { active: false, dir: 0, charge: 0, tier: 0 }, surface: 'road',
      finished: false, finishTime: null, place: slot + 1, eliminated: false,
      aiLane: racer.lane, aiWander: this.rng() * 10, aiItemT: 4 + this.rng() * 8,
      honeyT: 0, sawCool: 0, wrongWay: false, handling: null };
    kart.handling = computeHandling(kart);
    if (backdrop) { // menu backdrop: karts already rolling, wheels already wild
      const kinds = Object.keys(WHEEL_KINDS);
      kart.wheels = [0, 1, 2, 3].map(() => kinds[Math.floor(this.rng() * kinds.length)]);
      kart.handling = computeHandling(kart);
    }
    return kart;
  }

  startCupOrRace() {
    if (this.mode === 'gp') {
      const cupStart = Math.floor(this.trackIndex / 3) * 3;
      this.cup = { tracks: [cupStart, cupStart + 1, cupStart + 2], raceNo: 0,
        points: RACERS.map(() => 0), name: TRACKS[cupStart].cup };
      this.setupRace(this.cup.tracks[0], 'gp');
    } else {
      this.cup = null;
      this.setupRace(this.trackIndex, this.mode);
    }
  }

  nextAfterFinish() {
    if (this.cup && this.cup.raceNo < 2) {
      this.cup.raceNo++;
      this.setupRace(this.cup.tracks[this.cup.raceNo], 'gp');
    } else {
      this.state = 'menu';
      this.setupRace(this.trackIndex, 'gp', true);
      this.state = 'menu';
    }
  }

  showBanner(title, sub, dur = 2.4) { this.banner = { title, sub, t: dur, dur }; }

  // ---------- main update ----------
  update(dt) {
    this.time += dt;
    if (this.banner) { this.banner.t -= dt; if (this.banner.t <= 0) this.banner = null; }
    for (const toast of this.featToasts) toast.t -= dt;
    this.featToasts = this.featToasts.filter(t => t.t > 0);
    if (this.frozen) return;
    if (this.state === 'menu' || this.state === 'garage') { this.updateBackdrop(dt); return; }
    if (this.state === 'finish') { this.updateParticles(dt); return; }
    if (this.state === 'countdown') {
      this.countdown -= dt;
      const c = Math.ceil(this.countdown);
      if (c !== this.lastCount && c >= 0) { this.lastCount = c; this.sound.countBeep(c === 0); }
      if (this.countdown <= 0) { this.state = 'race'; this.showBanner('GO!', 'every item box reforges one wheel', 1.4); }
      this.updateCamera(dt);
      return;
    }
    if (this.state !== 'race') return;
    this.raceTime += dt;
    const steps = 2, h = dt / steps;
    for (let s = 0; s < steps; s++) {
      for (const kart of this.karts) if (!kart.eliminated) this.stepKart(kart, h);
      this.collideKarts();
    }
    this.updateBoxes(dt);
    this.updateHazards(dt);
    this.updateParticles(dt);
    this.updateStandings();
    this.updateGhost(dt);
    if (this.mode === 'knockout') this.updateKnockout(dt);
    this.updateCamera(dt);
    const p = this.player;
    this.sound.setEngine(clamp(Math.hypot(p.vx, p.vy) / BASE_TOP, 0, 1.3), p.drift.active, true);
    this.checkFeats();
  }

  updateBackdrop(dt) {
    // AI-only parade lap behind the menu so the first screen already races.
    for (const kart of this.karts) {
      if (kart.isPlayer) kart.isPlayer = false;
      this.stepKart(kart, dt, true);
    }
    this.karts[0].isPlayer = true;
    this.updateParticles(dt);
    const focus = this.karts[1] || this.karts[0];
    this.camera.x += (focus.x - this.camera.x) * Math.min(1, dt * 2);
    this.camera.y += (focus.y - this.camera.y) * Math.min(1, dt * 2);
    this.camera.zoom = 0.82;
  }

  // ---------- kart physics ----------
  stepKart(kart, dt, backdrop = false) {
    const near = nearestSample(this.circuit, kart.x, kart.y, kart.nearIdx);
    kart.nearIdx = near.idx; kart.lat = near.lat; kart.frac = near.frac;
    kart.surface = surfaceAt(this.circuit, near);
    const input = kart.isPlayer && !backdrop ? this.playerInput() : this.aiInput(kart, dt);
    const h = kart.handling;
    const feel = SURFACE_FEEL[kart.surface];
    const affinity = surfaceAffinity(kart, kart.surface);
    const speed = Math.hypot(kart.vx, kart.vy);
    const fwdX = Math.cos(kart.ang), fwdY = Math.sin(kart.ang);
    let fwdSpeed = kart.vx * fwdX + kart.vy * fwdY;
    let latSpeed = kart.vx * -fwdY + kart.vy * fwdX;

    if (kart.spinT > 0) {
      kart.spinT -= dt;
      kart.ang += kart.spinDir * 9 * dt * Math.min(1, kart.spinT * 2);
      kart.vx *= Math.pow(0.25, dt); kart.vy *= Math.pow(0.25, dt);
    } else {
      // Steering, plus the lopsided pull of unmatched left/right wheels.
      const steerAuthority = clamp(Math.abs(fwdSpeed) / 160, 0, 1) * Math.sign(fwdSpeed || 1);
      const driftTurn = kart.drift.active ? 1.45 : 1;
      kart.ang += input.steer * 2.35 * h.turn * driftTurn * steerAuthority * dt;
      kart.ang += h.pull * clamp(fwdSpeed / BASE_TOP, 0, 1) * 0.34 * dt;
      // Drift state machine.
      this.updateDrift(kart, input, fwdSpeed, dt);
      // Engine / brake / reverse.
      const boosting = kart.boostT > 0;
      if (boosting) kart.boostT -= dt;
      let top = BASE_TOP * h.top * (kart.surface === 'road' || kart.surface === 'boost' ? 1 : Math.min(1, h.offroad / Math.max(0.3, feel.drag) * feel.drag + 0.25));
      if (kart.surface !== 'road' && kart.surface !== 'boost') top = BASE_TOP * h.top * clamp(feel.drag * (0.55 + h.offroad * 0.65) * affinity, 0.3, 1.05);
      if (boosting) top *= 1.38;
      if (input.throttle > 0 && fwdSpeed < top) {
        const acc = BASE_ACCEL * h.accel * (boosting ? 1.7 : 1) * (1 - clamp(fwdSpeed / (top * 1.25), 0, 0.85));
        kart.vx += fwdX * acc * dt; kart.vy += fwdY * acc * dt;
      }
      if (input.brake > 0) {
        if (fwdSpeed > 30) { kart.vx -= fwdX * 520 * dt; kart.vy -= fwdY * 520 * dt; }
        else if (fwdSpeed > -130) { kart.vx -= fwdX * 240 * dt; kart.vy -= fwdY * 240 * dt; }
      }
      if (input.useItem) this.useItem(kart);
      if (input.hop && kart.hopT <= 0 && kart.wheels.includes('spring')) this.startHop(kart, 0.55);
    }
    // Grip: kill lateral velocity at a rate the four wheels agree on.
    const gripRate = 7.5 * h.grip * feel.grip * affinity * (kart.drift.active ? 0.34 : 1) * (kart.hopT > 0 ? 0.25 : 1);
    const latKeep = Math.exp(-gripRate * dt);
    fwdSpeed = kart.vx * fwdX + kart.vy * fwdY;
    latSpeed = (kart.vx * -fwdY + kart.vy * fwdX) * latKeep;
    const drag = Math.exp(-(input.throttle > 0 ? 0.12 : 0.55) * dt);
    fwdSpeed *= drag;
    kart.vx = fwdX * fwdSpeed + -fwdY * latSpeed;
    kart.vy = fwdY * fwdSpeed + fwdX * latSpeed;
    kart.x += kart.vx * dt; kart.y += kart.vy * dt;
    kart.speed = Math.hypot(kart.vx, kart.vy);
    kart.fwdSpeed = fwdSpeed;
    if (kart.hopT > 0) { kart.hopT -= dt; kart.hopH = Math.sin(clamp(1 - kart.hopT / kart.hopDur, 0, 1) * Math.PI); }
    else kart.hopH = 0;
    if (kart.sawCool > 0) kart.sawCool -= dt;
    if (kart.surface === 'boost' && kart.hopT <= 0) kart.boostT = Math.max(kart.boostT, 0.9);
    this.trackProgress(kart);
    this.emitWheelEffects(kart, dt);
    kart.wrongWay = fwdSpeed < -40 || (speed > 120 && Math.abs(angleWrap(kart.ang - near.point.ang)) > 2.4);
  }

  updateDrift(kart, input, fwdSpeed, dt) {
    const d = kart.drift;
    if (!d.active && input.drift && Math.abs(input.steer) > 0.25 && fwdSpeed > 210 && kart.hopT <= 0) {
      d.active = true; d.dir = Math.sign(input.steer); d.charge = 0; d.tier = 0;
    }
    if (d.active) {
      if (!input.drift || fwdSpeed < 130) {
        if (d.tier > 0) {
          kart.boostT = Math.max(kart.boostT, 0.45 + d.tier * 0.5);
          if (kart.isPlayer) {
            this.stats.driftBoosts++;
            if (d.tier >= 3) this.stats.tier3Drifts++;
            this.sound.driftRelease(d.tier);
          }
        }
        d.active = false; d.charge = 0; d.tier = 0;
      } else {
        d.charge += dt * kart.handling.drift * (0.75 + Math.abs(input.steer) * 0.5);
        d.tier = d.charge > 2.3 ? 3 : d.charge > 1.35 ? 2 : d.charge > 0.65 ? 1 : 0;
        if (kart.isPlayer && this.rng() < 0.7) this.spawnSmoke(kart, d.tier);
        if (this.rng() < 0.5) this.skids.push({ x: kart.x, y: kart.y, ang: kart.ang, t: 2.2 });
      }
    }
  }

  trackProgress(kart) {
    let delta = kart.frac - kart.prevFrac;
    if (delta > 0.5) delta -= 1;
    if (delta < -0.5) delta += 1;
    kart.progress += delta;
    kart.prevFrac = kart.frac;
    const lapNow = clamp(Math.floor(kart.progress) + 1, 1, this.def.laps);
    if (lapNow > kart.lap && !kart.finished) {
      const lapTime = this.raceTime - kart.lapStart;
      kart.lastLap = lapTime;
      if (kart.bestLap == null || lapTime < kart.bestLap) kart.bestLap = lapTime;
      kart.lapStart = this.raceTime;
      kart.lap = lapNow;
      if (kart.isPlayer) this.onPlayerLap(lapTime);
    }
    if (!kart.finished && kart.progress >= this.def.laps && this.state === 'race') {
      kart.finished = true;
      kart.finishTime = this.raceTime;
      this.finishedCount++;
      if (kart.isPlayer) this.finishRace();
    }
  }

  onPlayerLap(lapTime) {
    const kinds = new Set(this.player.wheels);
    if (kinds.size === 4) this.stats.lopsidedLap = true;
    if (this.player.place !== 1) this.playerLedEveryLap = false;
    if (this.player.lap === this.def.laps) { this.showBanner('FINAL LAP', 'make the last forge count', 2); this.sound.lapBell(); }
    else { this.showBanner(`LAP ${this.player.lap} / ${this.def.laps}`, `last lap ${lapTime.toFixed(2)}s`, 1.8); this.sound.lapBell(); }
    if (this.mode === 'trial') {
      if (this.ghost.best && lapTime < this.ghost.best.time) this.stats.ghostBeats++;
      if (!this.ghost.best || lapTime < this.ghost.best.time)
        this.ghost.best = { time: lapTime, path: this.ghost.recording };
      this.ghost.recording = []; this.ghost.lapStart = this.raceTime;
    }
  }

  playerInput() {
    const k = this.keys;
    return {
      steer: (k.has('arrowleft') || k.has('a') ? -1 : 0) + (k.has('arrowright') || k.has('d') ? 1 : 0),
      throttle: (k.has('arrowup') || k.has('w')) ? 1 : 0,
      brake: (k.has('arrowdown') || k.has('s')) ? 1 : 0,
      drift: k.has('shift'),
      useItem: this.consumeKey(' ') || this.consumeKey('e'),
      hop: this.consumeKey('q'),
    };
  }
  consumeKey(key) { if (this.keys.has(key)) { this.keys.delete(key); return true; } return false; }

  aiInput(kart, dt) {
    const lookAhead = 26 + Math.floor(clamp(kart.speed || 0, 0, 460) / 9);
    const targetIdx = (kart.nearIdx + lookAhead) % 720;
    kart.aiWander += dt;
    let lane = clamp(racingLineLat(this.circuit, kart.nearIdx) + kart.racer.lane * 0.35
      + Math.sin(kart.aiWander * 0.35 + kart.slot * 2.1) * 0.16, -0.78, 0.78);
    // Dodge hazards and hunt item boxes when close.
    for (const hz of this.hazards) {
      const d = Math.hypot(hz.x - kart.x, hz.y - kart.y);
      if (d < 150) lane = clamp(lane + (hz.x > kart.x ? -0.4 : 0.4), -0.8, 0.8);
    }
    if (!kart.item || this.rng() < 0.3) {
      for (const b of this.circuit.boxes) {
        if (b.active && Math.hypot(b.x - kart.x, b.y - kart.y) < 260) { lane = clamp(b.lat, -0.8, 0.8); break; }
      }
    }
    const p = this.circuit.pts[targetIdx];
    const tx = p.x + p.nx * lane * this.circuit.width * 0.5;
    const ty = p.y + p.ny * lane * this.circuit.width * 0.5;
    const want = Math.atan2(ty - kart.y, tx - kart.x);
    const diff = angleWrap(want - kart.ang);
    const curveAhead = Math.abs(this.circuit.pts[(kart.nearIdx + 52) % 720].curve)
      + Math.abs(this.circuit.pts[(kart.nearIdx + 96) % 720].curve);
    let targetSpeed = BASE_TOP * kart.racer.skill * clamp(1.12 - curveAhead * 0.55, 0.42, 1);
    // Mild rubber-banding keeps the pack honest without deciding the race.
    const gap = this.player.progress - kart.progress;
    targetSpeed *= clamp(1 + gap * 0.16, 0.9, 1.1);
    if (kart.finished) targetSpeed *= 0.6;
    kart.aiItemT -= dt;
    let useItem = false;
    if (kart.item && kart.aiItemT <= 0) { useItem = true; kart.aiItemT = 5 + this.rng() * 9; }
    return { steer: clamp(diff * 2.4, -1, 1),
      throttle: (kart.fwdSpeed || 0) < targetSpeed ? 1 : 0,
      brake: (kart.fwdSpeed || 0) > targetSpeed + 90 ? 1 : 0,
      drift: Math.abs(diff) > 0.55 && (kart.fwdSpeed || 0) > 260,
      useItem, hop: false };
  }

  collideKarts() {
    for (let i = 0; i < this.karts.length; i++) for (let j = i + 1; j < this.karts.length; j++) {
      const a = this.karts[i], b = this.karts[j];
      if (a.eliminated || b.eliminated) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy), min = 44;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2, nx = dx / d, ny = dy / d;
        a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
        const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rel < 0) {
          const bounce = a.wheels.includes('balloon') || b.wheels.includes('balloon') ? 1.5 : 0.7;
          a.vx += nx * rel * bounce * 0.5; a.vy += ny * rel * bounce * 0.5;
          b.vx -= nx * rel * bounce * 0.5; b.vy -= ny * rel * bounce * 0.5;
          if (a.isPlayer || b.isPlayer) this.sound.bump();
        }
        this.sawContact(a, b); this.sawContact(b, a);
      }
    }
  }
  sawContact(attacker, victim) {
    if (attacker.wheels.includes('saw') && victim.spinT <= 0 && attacker.sawCool <= 0
        && Math.abs(attacker.fwdSpeed || 0) > 200) {
      attacker.sawCool = 2.5;
      victim.ang += (this.rng() < 0.5 ? -1 : 1) * 0.55;
      victim.vx *= 0.82; victim.vy *= 0.82;
      this.spawnSparks(victim.x, victim.y, '#ff9f1c', 10);
      if (attacker.isPlayer) { this.stats.sawHits++; this.showBanner('SAW CONTACT', `${victim.racer.name} wobbles`, 1.2); }
    }
  }

  // ---------- forge boxes & items ----------
  updateBoxes(dt) {
    for (const box of this.circuit.boxes) {
      if (!box.active) { box.timer -= dt; if (box.timer <= 0) box.active = true; continue; }
      box.spin += dt * 2.4;
      for (const kart of this.karts) {
        if (kart.eliminated || kart.finished) continue;
        const magnetWheels = kart.wheels.filter(w => w === 'magnet').length;
        const radius = 36 + magnetWheels * 26;
        if (Math.hypot(box.x - kart.x, box.y - kart.y) < radius) {
          box.active = false; box.timer = 6;
          this.reforge(kart);
          break;
        }
      }
    }
  }

  reforge(kart) {
    const corner = Math.floor(this.rng() * 4);
    let kind = FORGE_TABLE[Math.floor(this.rng() * FORGE_TABLE.length)];
    if (kind === kart.wheels[corner]) kind = FORGE_TABLE[Math.floor(this.rng() * FORGE_TABLE.length)];
    const old = kart.wheels[corner];
    kart.wheels[corner] = kind;
    kart.handling = computeHandling(kart);
    kart.item = WHEEL_ITEM[kind];
    this.spawnSparks(kart.x, kart.y, WHEEL_KINDS[kind].color, 16);
    if (kart.isPlayer) {
      this.stats.forges++;
      this.kindsSeen.add(kind);
      this.stats.kindsWorn = this.kindsSeen.size;
      if (new Set(kart.wheels).size === 1) this.stats.matchedSet = true;
      const pull = kart.handling.pull;
      const pullNote = Math.abs(pull) > 0.22 ? (pull > 0 ? ' · pulls right' : ' · pulls left') : ' · balanced';
      this.showBanner(`${CORNERS[corner]} REFORGED → ${WHEEL_KINDS[kind].name}`,
        `${WHEEL_KINDS[old].name} out · ${WHEEL_KINDS[kind].blurb}${pullNote} · SPACE: ${ITEM_KINDS[kart.item].name}`, 2.2);
      this.sound.forgeChime();
      this.checkFeats();
    }
  }

  useItem(kart) {
    if (!kart.item || kart.spinT > 0) return;
    const item = kart.item; kart.item = null;
    if (kart.isPlayer) { this.stats.itemsUsed++; this.sound.pickup(); }
    const backX = kart.x - Math.cos(kart.ang) * 34, backY = kart.y - Math.sin(kart.ang) * 34;
    if (item === 'rocket') { kart.boostT = Math.max(kart.boostT, 2); if (kart.isPlayer) this.sound.boost(); }
    else if (item === 'oil') this.hazards.push({ x: backX, y: backY, r: 30, kind: 'oil', owner: kart, ttl: 26, born: this.raceTime });
    else if (item === 'honey') this.hazards.push({ x: backX, y: backY, r: 44, kind: 'honey', owner: kart, ttl: 20, born: this.raceTime });
    else if (item === 'bubble') kart.bubble = true;
    else if (item === 'spring') this.startHop(kart, 0.8);
    else if (item === 'hook') {
      let best = null, bestD = 460;
      for (const other of this.karts) {
        if (other === kart || other.eliminated) continue;
        const d = Math.hypot(other.x - kart.x, other.y - kart.y);
        if (other.progress > kart.progress && d < bestD) { best = other; bestD = d; }
      }
      if (best) {
        const placeBefore = kart.place;
        const ang = Math.atan2(best.y - kart.y, best.x - kart.x);
        kart.vx += Math.cos(ang) * 300; kart.vy += Math.sin(ang) * 300;
        kart.boostT = Math.max(kart.boostT, 0.8);
        this.hookLine = { from: kart, to: best, t: 0.45 };
        if (kart.isPlayer) setTimeout(() => { if (kart.place < placeBefore) this.stats.hookGains++; }, 900);
      } else kart.boostT = Math.max(kart.boostT, 0.7);
    }
    if (kart.isPlayer) this.checkFeats();
  }

  startHop(kart, dur) {
    if (kart.hopT > 0) return;
    kart.hopT = dur; kart.hopDur = dur;
    kart.boostT = Math.max(kart.boostT, 0.35 + kart.wheels.filter(w => w === 'spring').length * 0.22);
    if (kart.isPlayer) this.sound.hop();
  }

  updateHazards(dt) {
    if (this.hookLine) { this.hookLine.t -= dt; if (this.hookLine.t <= 0) this.hookLine = null; }
    for (const hz of this.hazards) hz.ttl -= dt;
    this.hazards = this.hazards.filter(hz => hz.ttl > 0);
    for (const kart of this.karts) {
      if (kart.eliminated || kart.hopT > 0.12 || kart.spinT > 0) continue;
      for (const hz of this.hazards) {
        if (hz.owner === kart && this.raceTime - hz.born < 1.2) continue;
        if (Math.hypot(hz.x - kart.x, hz.y - kart.y) < hz.r + 14) {
          if (hz.kind === 'honey') { kart.vx *= Math.pow(0.35, dt * 4); kart.vy *= Math.pow(0.35, dt * 4); continue; }
          if (kart.bubble) {
            kart.bubble = false; hz.ttl = 0;
            if (kart.isPlayer) { this.stats.bubbleSaves++; this.sound.bubblePop(); this.showBanner('BUBBLE POPPED', 'the oil got the bubble, not you', 1.6); }
          } else {
            kart.spinT = 1.15; kart.spinDir = this.rng() < 0.5 ? -1 : 1;
            kart.drift.active = false;
            hz.ttl = 0;
            if (hz.owner && hz.owner.isPlayer && !kart.isPlayer) this.stats.oilHits++;
            if (kart.isPlayer) { this.playerSpun = true; this.sound.spinOut(); this.showBanner('SPUN OUT', 'oil on the racing line', 1.6); }
          }
          break;
        }
      }
    }
  }

  emitWheelEffects(kart, dt) {
    if (kart.wheels.includes('rocket') && (kart.fwdSpeed || 0) > 240 && this.rng() < 0.55)
      this.particles.push({ x: kart.x - Math.cos(kart.ang) * 26, y: kart.y - Math.sin(kart.ang) * 26,
        vx: -kart.vx * 0.25, vy: -kart.vy * 0.25, t: 0.4, max: 0.4, color: '#ff9f1c', size: 6 });
    if (kart.boostT > 0 && this.rng() < 0.8)
      this.particles.push({ x: kart.x - Math.cos(kart.ang) * 28, y: kart.y - Math.sin(kart.ang) * 28,
        vx: -Math.cos(kart.ang) * 160, vy: -Math.sin(kart.ang) * 160, t: 0.35, max: 0.35, color: '#4cc9f0', size: 7 });
    if (kart.wheels.includes('honey') && (kart.fwdSpeed || 0) > 260) {
      kart.honeyT -= dt;
      if (kart.honeyT <= 0) {
        kart.honeyT = 1.1;
        this.hazards.push({ x: kart.x, y: kart.y, r: 20, kind: 'honey', owner: kart, ttl: 7, born: this.raceTime });
      }
    }
    if (kart.surface === 'ice' && Math.abs(kart.fwdSpeed || 0) > 200 && this.rng() < 0.3)
      this.spawnSmoke(kart, 0, '#dff6ff');
  }
  spawnSmoke(kart, tier, color) {
    const colors = ['#cfd8dc', '#4cc9f0', '#ffd23f', '#f72585'];
    this.particles.push({ x: kart.x + (this.rng() - 0.5) * 30, y: kart.y + (this.rng() - 0.5) * 30,
      vx: -kart.vx * 0.15, vy: -kart.vy * 0.15 - 14, t: 0.7, max: 0.7,
      color: color || colors[tier] || colors[0], size: 5 + tier * 2 });
  }
  spawnSparks(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = this.rng() * Math.PI * 2, sp = 60 + this.rng() * 190;
      this.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        t: 0.55, max: 0.55, color, size: 4.5 });
    }
  }
  updateParticles(dt) {
    for (const p of this.particles) { p.t -= dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    this.particles = this.particles.filter(p => p.t > 0);
    for (const s of this.skids) s.t -= dt;
    this.skids = this.skids.filter(s => s.t > 0).slice(-260);
  }

  // ---------- standings, modes, finish ----------
  updateStandings() {
    const sorted = [...this.karts].sort((a, b) =>
      (b.finished - a.finished) || (a.finished ? a.finishTime - b.finishTime : b.progress - a.progress));
    sorted.forEach((k, i) => k.place = i + 1);
    this.standings = sorted;
    if (this.player.place === this.karts.length && this.karts.length > 1) this.playerWasLast = true;
  }
  updateKnockout(dt) {
    const alive = this.karts.filter(k => !k.eliminated);
    if (alive.length <= 1) { this.finishRace(); return; }
    this.knockoutTimer -= dt;
    if (this.knockoutTimer <= 0) {
      this.knockoutTimer = 25;
      const last = [...alive].sort((a, b) => a.progress - b.progress)[0];
      last.eliminated = true;
      this.spawnSparks(last.x, last.y, '#e63946', 26);
      this.sound.eliminate();
      if (last.isPlayer) { this.showBanner('ELIMINATED', 'last place when the bell rang', 2.6); this.finishRace(); }
      else this.showBanner(`${last.racer.name} ELIMINATED`, `${alive.length - 1} karts remain · next bell 25s`, 2.2);
    }
  }
  updateGhost(dt) {
    if (this.mode !== 'trial') return;
    this.ghost.sampleT -= dt;
    if (this.ghost.sampleT <= 0) {
      this.ghost.sampleT = 0.1;
      this.ghost.recording.push({ t: this.raceTime - this.ghost.lapStart, x: this.player.x, y: this.player.y, ang: this.player.ang });
    }
  }
  ghostPose() {
    if (!this.ghost.best) return null;
    const t = this.raceTime - this.ghost.lapStart;
    const path = this.ghost.best.path;
    if (!path.length || t > path[path.length - 1].t) return null;
    let lo = 0, hi = path.length - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (path[mid].t < t) lo = mid + 1; else hi = mid; }
    return path[lo];
  }

  finishRace() {
    if (this.state === 'finish') return;
    this.state = 'finish';
    this.updateStandings();
    const p = this.player;
    this.sound.setEngine(0, false, false);
    this.sound.fanfare();
    for (let i = 0; i < 90; i++)
      this.particles.push({ x: p.x + (this.rng() - 0.5) * 500, y: p.y + (this.rng() - 0.5) * 320,
        vx: (this.rng() - 0.5) * 90, vy: 40 + this.rng() * 110, t: 2.4, max: 2.4,
        color: ['#ffd23f', '#ef476f', '#4cc9f0', '#3ddc84'][i % 4], size: 6 });
    if (this.cup) {
      this.standings.forEach((k, i) => this.cup.points[k.slot] += CUP_POINTS[i] || 0);
      if (this.cup.raceNo === 2) {
        const best = Math.max(...this.cup.points);
        if (this.cup.points[0] === best) this.stats.cups++;
      }
    }
    if (p.place <= 3) this.stats.podiums++;
    if (p.place === 1) this.stats.wins++;
    if (this.mode === 'knockout' && p.place === 1 && !p.eliminated) this.stats.knockoutWins++;
    if (this.playerWasLast && p.place <= 3) this.stats.comeback = true;
    if (p.place === 1 && this.playerLedEveryLap) this.stats.wireToWire = true;
    const second = this.standings[1];
    if (p.place === 1 && second && second.finishTime && p.finishTime && second.finishTime - p.finishTime < 0.5)
      this.stats.photoFinish = true;
    this.stats.cleanRace = !this.playerSpun;
    this.checkFeats();
    saveFeats(this.unlockedFeats);
  }

  checkFeats() {
    for (const feat of FEATS) {
      if (!this.unlockedFeats.has(feat.id) && feat.test(this.stats)) {
        this.unlockedFeats.add(feat.id);
        this.featToasts.push({ name: feat.name, desc: feat.desc, t: 3.4 });
        saveFeats(this.unlockedFeats);
      }
    }
  }

  updateCamera(dt) {
    const p = this.player;
    const lookX = p.x + p.vx * 0.32, lookY = p.y + p.vy * 0.32;
    const k = Math.min(1, dt * 4.5);
    this.camera.x += (lookX - this.camera.x) * k;
    this.camera.y += (lookY - this.camera.y) * k;
    const targetZoom = this.state === 'countdown' ? 0.92 : 1.02 - clamp((p.speed || 0) / BASE_TOP, 0, 1.2) * 0.13;
    this.camera.zoom += (targetZoom - this.camera.zoom) * Math.min(1, dt * 2);
  }

  // ---------- staged screenshot scenes (real game state, frozen) ----------
  stageShot(name) {
    this.frozen = true;
    if (name === 'grid') {
      this.setupRace(3, 'gp'); this.state = 'countdown'; this.countdown = 2.4; this.frozen = true;
      this.player.wheels = ['skate', 'spike', 'balloon', 'rocket'];
      this.player.handling = computeHandling(this.player);
      this.karts.forEach((k, i) => { if (i) { k.wheels = [['saw','slick','magnet','spring'],['honey','skate','slick','balloon'],['rocket','magnet','spike','slick'],['spring','honey','saw','skate'],['balloon','rocket','slick','magnet'],['spike','spring','honey','saw'],['magnet','balloon','rocket','spike']][i - 1]; k.handling = computeHandling(k); } });
      this.camera = { x: this.player.x + 60, y: this.player.y, zoom: 0.9 };
      this.showBanner('NEON HARBOR', 'ANVIL CUP · 3 LAPS · 8 KARTS, 32 WHEELS, NO TWO ALIKE', 99);
    } else if (name === 'forge') {
      this.state = 'garage';
      this.startBuild = ['skate', 'spike', 'balloon', 'rocket'];
      this.showBanner('THE FORGE', '9 wheel kinds × 4 corners = 6,561 handling builds', 99);
    } else if (name === 'podium') {
      this.setupRace(11, 'gp'); this.state = 'finish'; this.frozen = true;
      this.banner = null; this.stats.forges = 17;
      this.raceTime = 214.386;
      const order = [0, 1, 3, 4, 2, 5, 6, 7];
      order.forEach((slot, i) => { const k = this.karts[slot]; k.place = i + 1; k.finished = true;
        k.finishTime = 214.386 + i * (1.7 + i * 0.9); k.bestLap = 68.4 + i * 1.3; k.lap = 3; });
      this.standings = order.map(s => this.karts[s]);
      const podiumWheels = [['rocket','skate','honey','spike'],['saw','magnet','spring','slick'],
        ['balloon','rocket','skate','magnet'],['spike','honey','saw','spring'],
        ['magnet','balloon','rocket','slick'],['spring','skate','balloon','honey'],
        ['honey','spike','magnet','saw'],['skate','spring','slick','rocket']];
      this.karts.forEach((k, i) => { k.wheels = podiumWheels[i]; k.handling = computeHandling(k); });
      this.player.wheels = ['rocket', 'skate', 'honey', 'spike'];
      this.player.handling = computeHandling(this.player);
      this.cup = { tracks: [9, 10, 11], raceNo: 2, points: [28, 24, 17, 21, 19, 12, 9, 6], name: 'STARFORGE CUP' };
      this.featToasts = [];
      for (let i = 0; i < 110; i++)
        this.particles.push({ x: this.player.x + (this.rng() - 0.5) * 900, y: this.player.y + (this.rng() - 0.5) * 520,
          vx: 0, vy: 0, t: 99, max: 99, color: ['#ffd23f', '#ef476f', '#4cc9f0', '#3ddc84'][i % 4], size: 6 });
      this.camera = { x: this.player.x, y: this.player.y, zoom: 0.95 };
    } else { // cover: mid-drift, item row ahead, rivals alongside, forge banner up
      this.setupRace(0, 'gp'); this.state = 'race'; this.frozen = true;
      this.raceTime = 96.42;
      const spots = [
        { frac: 0.226, lat: -0.22, wheels: ['skate', 'spike', 'balloon', 'rocket'] },
        { frac: 0.238, lat: 0.48, wheels: ['saw', 'slick', 'magnet', 'spring'] },
        { frac: 0.214, lat: 0.52, wheels: ['honey', 'skate', 'slick', 'balloon'] },
        { frac: 0.252, lat: -0.5, wheels: ['rocket', 'magnet', 'spike', 'slick'] },
        { frac: 0.204, lat: -0.58, wheels: ['spring', 'honey', 'saw', 'skate'] },
        { frac: 0.196, lat: 0.1, wheels: ['balloon', 'rocket', 'slick', 'magnet'] },
        { frac: 0.266, lat: 0.12, wheels: ['spike', 'spring', 'honey', 'saw'] },
        { frac: 0.186, lat: 0.62, wheels: ['magnet', 'balloon', 'rocket', 'spike'] },
      ];
      this.karts.forEach((k, i) => {
        const s = spots[i], p = pointAt(this.circuit, s.frac, s.lat);
        k.x = p.x; k.y = p.y; k.ang = p.ang + (i === 0 ? 0.42 : 0.08);
        k.nearIdx = p.idx; k.frac = s.frac; k.prevFrac = s.frac; k.progress = 1 + s.frac;
        k.lap = 2; k.wheels = s.wheels; k.handling = computeHandling(k);
        k.vx = Math.cos(p.ang) * 390; k.vy = Math.sin(p.ang) * 390; k.speed = 390; k.fwdSpeed = 390;
        k.place = [2, 3, 4, 1, 5, 6, 7, 8][i];
      });
      this.standings = [...this.karts].sort((a, b) => a.place - b.place);
      this.player.drift = { active: true, dir: 1, charge: 1.8, tier: 2 };
      this.player.item = 'rocket'; this.player.boostT = 0.6;
      this.hazards.push({ x: this.player.x - 150, y: this.player.y + 90, r: 30, kind: 'oil', owner: this.karts[2], ttl: 20, born: 0 });
      for (let i = 0; i < 10; i++) this.spawnSmoke(this.player, 2);
      for (let i = 0; i < 18; i++) this.skids.push({ x: this.player.x - i * 16, y: this.player.y + i * 7, ang: this.player.ang, t: 2 });
      this.camera = { x: this.player.x + 90, y: this.player.y - 10, zoom: 1.06 };
      this.showBanner('RR REFORGED → ROCKET', 'SLICK out · a thruster with a tyre around it · pulls right · SPACE: ROCKET BOOST', 99);
    }
  }
}

// The four wheels vote on handling; left/right disagreement becomes pull.
export function computeHandling(kart) {
  const kinds = kart.wheels.map(w => WHEEL_KINDS[w]);
  const avg = key => kinds.reduce((s, k) => s + k[key], 0) / 4;
  const leftPull = (kinds[0].grip * kinds[0].pull + kinds[2].grip * kinds[2].pull) / 2;
  const rightPull = (kinds[1].grip * kinds[1].pull + kinds[3].grip * kinds[3].pull) / 2;
  return { grip: avg('grip'), top: avg('top'), accel: avg('accel'), turn: avg('turn'),
    offroad: avg('offroad'), drift: avg('drift'), pull: clamp(rightPull - leftPull, -1, 1) };
}
export function surfaceAffinity(kart, surface) {
  let sum = 0;
  for (const w of kart.wheels) sum += WHEEL_KINDS[w].affinity[surface] ?? 1;
  return sum / 4;
}
function loadFeats() {
  try { return new Set(JSON.parse(localStorage.getItem('quadsmith-feats') || '[]')); } catch { return new Set(); }
}
function saveFeats(set) { try { localStorage.setItem('quadsmith-feats', JSON.stringify([...set])); } catch {} }
function loadTracksSeen() {
  try { return JSON.parse(localStorage.getItem('quadsmith-tracks') || '[]'); } catch { return []; }
}
function saveTracksSeen(set) { try { localStorage.setItem('quadsmith-tracks', JSON.stringify([...set])); } catch {} }
