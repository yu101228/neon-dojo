// NEON DOJO — boot and the game loop. Owns the screens (title, match,
// victory, and an AI-vs-AI attract demo), feeds commands from the keyboard
// or the AI into the world at a fixed 60 Hz step, and paints with the
// renderer. With ?shot=<scene>&seed=<n> it builds one deterministic scene
// from shots.js and holds it still for a screenshot.

import { FIELD, FIGHTER, PALETTE, STEP } from './config.js';
import { Keyboard, P1_KEYS, P2_KEYS, neutralCommand } from './input.js';
import { World } from './world.js';
import { AiController } from './ai.js';
import { makeRandom } from './random.js';
import { renderTitle, renderVictory, renderWorld } from './render.js';
import { buildShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(window.location.search);

const keyboard = new Keyboard();
const view = { ghost: [FIGHTER.maxHealth, FIGHTER.maxHealth] };

let screen = 'title';           // title | match | victory | demo
let mode = 1;                   // 1: vs AI, 2: local versus
let world = new World(makeRandom(20240));
let aiSecond = new AiController(makeRandom(555));
let aiFirst = new AiController(makeRandom(909));
let frame = 0;
let idleFrames = 0;

const shotName = params.get('shot');
const shotSeed = Number(params.get('seed') ?? 1) || 1;
let shotWorld = null;
if (shotName) {
  shotWorld = buildShot(shotName, shotSeed);
  view.ghost = [shotWorld.fighters[0].health, shotWorld.fighters[1].health];
  screen = 'shot';
}
if (params.get('demo')) {
  startDemo();
}

function startMatch(nextMode) {
  mode = nextMode;
  world = new World(makeRandom((frame * 7919) % 100000 + 17));
  aiSecond = new AiController(makeRandom(1000 + frame));
  view.ghost = [FIGHTER.maxHealth, FIGHTER.maxHealth];
  screen = 'match';
  idleFrames = 0;
}

function startDemo() {
  world = new World(makeRandom(31337));
  aiFirst = new AiController(makeRandom(41));
  aiSecond = new AiController(makeRandom(97));
  view.ghost = [FIGHTER.maxHealth, FIGHTER.maxHealth];
  screen = 'demo';
}

function stepSimulation() {
  frame += 1;
  if (screen === 'title') {
    const [a, b] = world.fighters;
    a.update(neutralCommand(), b);
    b.update(neutralCommand(), a);
    idleFrames += 1;
    if (keyboard.wasPressed('Digit1')) { startMatch(1); return; }
    if (keyboard.wasPressed('Digit2')) { startMatch(2); return; }
    if (idleFrames > 60 * 25) startDemo();
    return;
  }
  if (screen === 'demo') {
    const commands = [aiFirst.command(world, 0, world.frame), aiSecond.command(world, 1, world.frame)];
    world.update(commands);
    if (world.phase === 'matchover') {
      status.textContent = `demo match complete: ${world.matchWinner ? world.matchWinner.name : 'draw'} wins`;
      startDemo();
    }
    if (keyboard.anyPressed.size > 0) {
      world = new World(makeRandom(20240));
      screen = 'title';
      idleFrames = 0;
    }
    return;
  }
  if (screen === 'match') {
    const commands = [
      keyboard.command(P1_KEYS),
      mode === 2 ? keyboard.command(P2_KEYS) : aiSecond.command(world, 1, world.frame),
    ];
    world.update(commands);
    if (world.phase === 'matchover') screen = 'victory';
    return;
  }
  if (screen === 'victory') {
    world.update([neutralCommand(), neutralCommand()]);
    if (keyboard.wasPressed('Enter')) { startMatch(mode); return; }
    if (keyboard.wasPressed('KeyT')) {
      world = new World(makeRandom(20240));
      screen = 'title';
      idleFrames = 0;
    }
  }
}

function paint() {
  const w = canvas.width;
  const h = canvas.height;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = PALETTE.backdrop;
  ctx.fillRect(0, 0, w, h);
  const scale = Math.min(w / FIELD.width, h / FIELD.height);
  ctx.setTransform(scale, 0, 0, scale, (w - FIELD.width * scale) / 2, (h - FIELD.height * scale) / 2);

  if (screen === 'shot') {
    if (shotName === 'title') renderTitle(ctx, shotWorld, 40);
    else renderWorld(ctx, shotWorld, view, 40);
    return;
  }
  if (screen === 'title') renderTitle(ctx, world, frame);
  else if (screen === 'victory') renderVictory(ctx, world, frame);
  else renderWorld(ctx, world, view, frame);
}

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

let last = performance.now();
let accumulator = 0;
function loop(now) {
  requestAnimationFrame(loop);
  let delta = (now - last) / 1000;
  last = now;
  if (delta > 0.25) delta = 0.25;
  accumulator += delta;
  while (accumulator >= STEP) {
    if (screen !== 'shot') stepSimulation();
    keyboard.endFrame();
    accumulator -= STEP;
  }
  paint();
}
requestAnimationFrame(loop);
status.textContent = 'NEON DOJO ready';
