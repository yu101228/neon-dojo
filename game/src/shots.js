// Deterministic screenshot scenes behind ?shot=title|fight|special|ko.
// Each scene drives the real simulation with scripted commands at the fixed
// step and freezes at the decisive moment — the frame a hit connects, the
// super cut-in mid-shout, the K.O. just landed — so every screenshot is a
// moment the game itself produced. The seed pins every random choice, and
// the same seed always gives the same frame. Display values (health,
// meter, timer) are set after the action settles so each scene reads
// clearly at a glance. The scenes are staged inside the team battle: the
// HUD's three portraits per side tell where the match stands.

import { World } from './world.js';
import { makeRandom } from './random.js';
import { neutralCommand } from './input.js';

const IDLE = neutralCommand();

function cmd(overrides) {
  return { ...neutralCommand(), ...overrides };
}

/**
 * Step the world until stop(world) holds (checked after each step), then
 * step `extra` more frames so sparks and poses settle into the freeze.
 * Never runs past maxFrames.
 */
function runUntil(world, script, stop, maxFrames, extra = 0) {
  let bonus = extra;
  for (let i = 0; i < maxFrames; i += 1) {
    const [c1, c2] = script(i);
    world.update([c1, c2]);
    if (stop(world)) {
      if (bonus <= 0) return;
      bonus -= 1;
    }
  }
}

function toFight(world) {
  world.phase = 'fight';
  world.phaseTime = 0;
}

/** Mark a benched teammate as already fallen (portrait greys in the HUD). */
function fell(world, side, index) {
  const member = world.teams[side][index];
  member.health = 0;
  member.state = 'down';
}

function sceneTitle(seed) {
  const world = new World(makeRandom(seed));
  runUntil(world, () => [IDLE, IDLE], () => world.frame >= 36, 60);
  return world;
}

function sceneFight(seed) {
  const world = new World(makeRandom(seed));
  // FROST has already fallen in this match; GLACIER is in for her team,
  // and EMBER is mid-combo on him. The team HUD tells that story.
  fell(world, 1, 0);
  world.activeIndex[1] = 1;
  world.beginDuel();
  toFight(world);
  const [a, b] = world.fighters;
  a.x = 470;
  b.x = 655;
  // A genuine three-hit chain: EMBER walks in, lands light, light, then
  // the heavy — freeze on the heavy's impact, combo counter showing.
  const script = (i) => {
    if (i === 7 || i === 34) return [cmd({ light: true }), IDLE];
    if (i === 60) return [cmd({ heavy: true }), IDLE];
    if (i < 66) return [cmd({ right: true }), IDLE];
    return [IDLE, IDLE];
  };
  runUntil(world, script, (w) => {
    const [x, y] = w.fighters;
    return x.attack?.kind === 'heavy' && x.attack.hasHit && y.stun > 0;
  }, 160, 1);
  a.health = 78;
  b.health = 64;
  a.meter = 45;
  b.meter = 70;
  world.timer = 72;
  return world;
}

function sceneSpecial(seed) {
  const world = new World(makeRandom(seed));
  toFight(world);
  const [a, b] = world.fighters;
  a.x = 415;
  b.x = 905;
  a.meter = 100;
  // EMBER spends the full meter; FROST braces behind a guard. The world
  // holds for the super cut-in — freeze mid-shout, portrait slammed in,
  // before the fireball is loosed.
  runUntil(world,
    (i) => [i === 0 ? cmd({ special: true }) : IDLE, cmd({ down: true })],
    (w) => w.cutin !== null && w.cutin.t >= 12,
    120);
  a.health = 88;
  b.health = 81;
  b.meter = 35;
  world.timer = 57;
  return world;
}

function sceneKo(seed) {
  const world = new World(makeRandom(seed));
  // YUKI is TEAM FROST's last fighter; one heavy hit ends the match.
  fell(world, 1, 0);
  fell(world, 1, 1);
  world.activeIndex[1] = 2;
  world.beginDuel();
  world.duelNumber = 3; // EMBER has already beaten two of them
  toFight(world);
  const [a, b] = world.fighters;
  a.x = 545;
  b.x = 672;
  b.health = 9; // one heavy hit ends it
  // The heavy connects, YUKI goes down, the K.O. card comes up; freeze
  // while the burst is still in the air and the card has settled.
  runUntil(world,
    (i) => [i === 0 ? cmd({ heavy: true }) : IDLE, IDLE],
    (w) => w.phase === 'end',
    200, 18);
  a.health = 46;
  a.meter = 62;
  world.timer = 38;
  return world;
}

const SCENES = {
  title: sceneTitle,
  fight: sceneFight,
  special: sceneSpecial,
  ko: sceneKo,
};

export function buildShot(name, seed) {
  const scene = SCENES[name] ?? sceneTitle;
  return scene(seed);
}
