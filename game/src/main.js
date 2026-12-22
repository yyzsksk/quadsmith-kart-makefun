// QUADSMITH entry: canvas sizing, keyboard/mouse input, the frame loop,
// and staged screenshot scenes (?shot=cover|grid|forge|podium).
import { Quadsmith, VIEW_W, VIEW_H } from './game.js';
import { render } from './render.js';
import { SoundSmith } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const sound = new SoundSmith();
const game = new Quadsmith(sound);
window.quadsmith = game;

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.width = VIEW_W; canvas.height = VIEW_H;
  canvas.style.width = `${Math.floor(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_H * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) game.stageShot(shot);

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
  sound.wake();
  if (key === 'm') { game.showBanner(sound.toggleMute() ? 'SOUND OFF' : 'SOUND ON', '', 1); return; }
  if (game.state === 'menu') {
    if (key === 'enter') { game.startCupOrRace(); announce(); return; }
    if (key === 'g') { game.state = 'garage'; return; }
    if (key === '1' || key === '2' || key === '3') {
      game.mode = ['gp', 'knockout', 'trial'][Number(key) - 1]; return;
    }
  }
  if (game.state === 'garage' && key === 'escape') { game.state = 'menu'; return; }
  if (game.state === 'finish' && key === 'enter') { game.nextAfterFinish(); announce(); return; }
  if ((game.state === 'race' || game.state === 'countdown') && key === 'escape') {
    game.state = 'menu'; game.setupRace(game.trackIndex, 'gp', true); game.state = 'menu';
    sound.setEngine(0, false, false); return;
  }
  game.keys.add(key === 'shift' ? 'shift' : key);
});
window.addEventListener('keyup', (event) => {
  game.keys.delete(event.key.toLowerCase());
});
window.addEventListener('blur', () => game.keys.clear());

canvas.addEventListener('pointerdown', (event) => {
  sound.wake();
  const rect = canvas.getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width * VIEW_W;
  const y = (event.clientY - rect.top) / rect.height * VIEW_H;
  const hit = [...(game.hits || [])].reverse()
    .find(h => x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h);
  if (!hit) return;
  sound.click();
  if (hit.action === 'mode') game.mode = hit.value;
  else if (hit.action === 'track') {
    game.trackIndex = hit.value;
    game.setupRace(hit.value, 'gp', true); game.state = 'menu';
  } else if (hit.action === 'start') { game.startCupOrRace(); announce(); }
  else if (hit.action === 'garage') game.state = 'garage';
  else if (hit.action === 'menu') { game.state = 'menu'; game.setupRace(game.trackIndex, 'gp', true); game.state = 'menu'; }
  else if (hit.action === 'feats') game.showFeats = !game.showFeats;
  else if (hit.action === 'corner') game.garageCorner = hit.value;
  else if (hit.action === 'assign') game.startBuild[game.garageCorner] = hit.value;
  else if (hit.action === 'next') { game.nextAfterFinish(); announce(); }
});

function announce() {
  status.textContent = `Racing ${game.def.name}. Every item box reforges one of your four wheels.`;
}
announce();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  game.update(dt);
  render(ctx, game);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
