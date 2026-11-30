// NEON DOJO — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 612, minX: 70, maxX: 1210 };

/** The simulation's fixed step, in seconds: 60 updates a second at any refresh rate. */
export const STEP = 1 / 60;

export const FIGHTER = {
  bodyHalfWidth: 26,      // body collision half-width, in pixels
  height: 152,            // standing height, feet to top of hood
  walkSpeed: 295,
  walkBackSpeed: 235,
  jumpVelocity: -1010,
  gravity: 2500,
  maxHealth: 125,
  maxMeter: 100,
};

/** Move data: frames at 60fps. range is how far past the fist the hit reaches. */
export const MOVES = {
  light: {
    startup: 6, active: 4, recovery: 11, range: 84, damage: 5,
    hitstun: 13, blockstun: 8, pushback: 90, hitstop: 3, chip: 0,
    meterOnHit: 6, meterOnBlock: 3, lunge: 150,
  },
  heavy: {
    startup: 13, active: 5, recovery: 21, range: 98, damage: 11,
    hitstun: 19, blockstun: 12, pushback: 210, hitstop: 6, chip: 1,
    meterOnHit: 10, meterOnBlock: 5, lunge: 120,
  },
  special: {
    startup: 11, active: 1, recovery: 24, cost: 100,
    projectileSpeed: 640, projectileDamage: 9,
    hitstun: 16, blockstun: 10, pushback: 170, hitstop: 5, chip: 1,
    meterOnHit: 0, meterOnBlock: 0, lunge: 0,
  },
};

export const ROUND = {
  seconds: 99,
  winsNeeded: 2,
  introFrames: 78,        // "ROUND n" card before control opens
  fightCardFrames: 30,    // "FIGHT!" flash
  endFrames: 130,         // slow celebration after a K.O. or time up
  meterForHitTaken: 0.55, // meter gained per point of damage taken
};

export const AI = {
  thinkEvery: 7,          // frames between decisions
  aggression: 0.62,       // chance to press forward when free to choose
  blockChance: 0.55,      // chance to block an incoming attack it can see
  jumpChance: 0.10,
  specialChance: 0.5,     // chance to spend a full meter when in range band
  heavyChance: 0.38,      // heavy vs light when both would reach
  reaction: 26,           // pixels of attack reach it respects when deciding to block
};

export const EMBER = {
  name: 'EMBER',
  skin: '#f0b48c',
  hood: '#c1272d',
  trim: '#ff7b33',
  glow: '#ff9e45',
  cloth: '#7d1f24',
  pants: '#2b2f3a',
  projectile: '#ffb347',
  projectileCore: '#fff3d6',
};

export const FROST = {
  name: 'FROST',
  skin: '#e8c39a',
  hood: '#1899c2',
  trim: '#aef3ff',
  glow: '#5fe3ff',
  cloth: '#14607e',
  pants: '#232833',
  projectile: '#9beaff',
  projectileCore: '#ffffff',
};

export const PALETTE = {
  backdrop: '#07060e',
  skyTop: '#160b2e',
  skyMid: '#3d1454',
  skyLow: '#8c2a5a',
  horizon: '#e2603f',
  skylineFar: '#241239',
  skylineNear: '#150a26',
  floorTop: '#1c1030',
  floorBottom: '#08050f',
  floorLine: '#ff4d6d',
  signPink: '#ff4d8d',
  signCyan: '#37e0ff',
  text: '#f5f2ff',
  muted: '#9d94c7',
  health: '#ffd23e',
  healthBack: '#3a1020',
  healthDamage: '#e5383b',
  meter: '#37e0ff',
  meterFull: '#ffe95e',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export const FONT_DISPLAY = '"Arial Black", "Trebuchet MS", "Segoe UI", system-ui, sans-serif';
