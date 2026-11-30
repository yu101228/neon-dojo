// All drawing: the rooftop stage at dusk, the two hooded fighters, the HUD
// and the title / announcement / victory screens. Nothing here mutates the
// simulation; it only reads the world and paints it.

import { CHARACTERS, FIELD, FIGHTER, FONT, FONT_DISPLAY, PALETTE, TEAM_NAMES } from './config.js';
import { makeRandom } from './random.js';

// The skyline is fixed scenery: generated once from a seed so every frame
// (and every screenshot) shows the same city.
const skylineFar = [];
const skylineNear = [];
{
  const next = makeRandom(77);
  let x = -20;
  while (x < FIELD.width + 40) {
    const w = 60 + next() * 110;
    const h = 120 + next() * 190;
    skylineFar.push({ x, w, h });
    x += w + 6 + next() * 30;
  }
  x = -30;
  while (x < FIELD.width + 60) {
    const w = 90 + next() * 150;
    const h = 60 + next() * 130;
    const windows = [];
    for (let i = 0; i < 14; i += 1) {
      windows.push({ dx: 8 + next() * (w - 20), dy: 10 + next() * (h - 24), warm: next() > 0.4 });
    }
    skylineNear.push({ x, w, h, windows });
    x += w + 10 + next() * 44;
  }
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function mixToWhite(hex, t) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const m = (c) => Math.round(lerp(c, 255, t));
  return `rgb(${m(r)},${m(g)},${m(b)})`;
}

/** Desaturate a hex colour toward its own luminance — for fallen portraits. */
function grayOf(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const lum = Math.round(0.35 * r + 0.45 * g + 0.2 * b);
  const m = (c) => Math.round(lerp(c, lum, 0.72));
  return `rgb(${m(r)},${m(g)},${m(b)})`;
}

/**
 * A fighter's portrait: hooded head in a framed box, drawn from the same
 * palette as the fighter on stage. Used by the HUD team strips, the title
 * versus panels and (scaled up) the super cut-in.
 */
export function drawPortrait(ctx, def, x, y, size, grey = false) {
  const paint = (hex) => (grey ? grayOf(hex) : hex);
  ctx.save();
  ctx.fillStyle = '#0a0616';
  ctx.fillRect(x, y, size, size);
  const cx = x + size / 2;
  const cy = y + size / 2 + size * 0.04;
  const r = size * 0.34;
  if (def.horns) {
    ctx.fillStyle = paint(def.trim);
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.95, cy - r * 0.55);
    ctx.lineTo(cx - r * 0.45, cy - r * 0.72);
    ctx.lineTo(cx - r * 0.62, cy - r * 1.18);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.95, cy - r * 0.55);
    ctx.lineTo(cx + r * 0.45, cy - r * 0.72);
    ctx.lineTo(cx + r * 0.62, cy - r * 1.18);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = paint(def.hood);
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = paint(def.skin);
  ctx.beginPath(); ctx.arc(cx + r * 0.16, cy + r * 0.08, r * 0.72, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = paint(def.trim);
  ctx.fillRect(cx - r * 0.62, cy - r * 0.52, r * 1.36, r * 0.24);
  ctx.fillStyle = grey ? '#241d2e' : '#1c1420';
  ctx.fillRect(cx + r * 0.24, cy + r * 0.02, r * 0.5, r * 0.17);
  // Shoulders in the jacket colour, clipped to the box.
  ctx.fillStyle = paint(def.cloth);
  ctx.fillRect(x + size * 0.14, y + size * 0.86, size * 0.72, size * 0.2);
  ctx.restore();
}

function limb(ctx, x1, y1, x2, y2, width, colour) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function poly(ctx, points, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath();
  ctx.fill();
}

// ---------------------------------------------------------------- the stage

export function renderStage(ctx, frame) {
  const { width, height, groundY } = FIELD;
  const sky = ctx.createLinearGradient(0, 0, 0, groundY);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.45, PALETTE.skyMid);
  sky.addColorStop(0.78, PALETTE.skyLow);
  sky.addColorStop(1, PALETTE.horizon);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, groundY);

  // Low sun, half sunk behind the skyline.
  const sun = ctx.createRadialGradient(330, groundY - 96, 8, 330, groundY - 96, 130);
  sun.addColorStop(0, 'rgba(255,196,110,0.95)');
  sun.addColorStop(0.35, 'rgba(255,140,80,0.55)');
  sun.addColorStop(1, 'rgba(255,120,80,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(170, groundY - 240, 320, 240);
  ctx.fillStyle = '#ffd9a0';
  ctx.beginPath();
  ctx.arc(330, groundY - 96, 44, 0, Math.PI * 2);
  ctx.fill();

  // Far skyline.
  ctx.fillStyle = PALETTE.skylineFar;
  for (const b of skylineFar) ctx.fillRect(b.x, groundY - b.h, b.w, b.h);

  // Near skyline with lit windows.
  for (const b of skylineNear) {
    ctx.fillStyle = PALETTE.skylineNear;
    ctx.fillRect(b.x, groundY - b.h, b.w, b.h);
    for (const win of b.windows) {
      ctx.fillStyle = win.warm ? 'rgba(255,190,110,0.75)' : 'rgba(150,220,255,0.6)';
      ctx.fillRect(b.x + win.dx, groundY - b.h + win.dy, 5, 7);
    }
  }

  // The rooftop: parapet and floor.
  ctx.fillStyle = '#0d0719';
  ctx.fillRect(0, groundY - 14, width, 14);
  const floor = ctx.createLinearGradient(0, groundY, 0, height);
  floor.addColorStop(0, PALETTE.floorTop);
  floor.addColorStop(1, PALETTE.floorBottom);
  ctx.fillStyle = floor;
  ctx.fillRect(0, groundY, width, height - groundY);
  // Wet-floor sheen under the sun and signs.
  const sheen = ctx.createRadialGradient(330, groundY + 26, 6, 330, groundY + 26, 300);
  sheen.addColorStop(0, 'rgba(255,150,90,0.20)');
  sheen.addColorStop(1, 'rgba(255,150,90,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, groundY, 700, height - groundY);
  ctx.fillStyle = PALETTE.floorLine;
  ctx.globalAlpha = 0.85;
  ctx.fillRect(0, groundY, width, 3);
  ctx.globalAlpha = 1;
  // The ring apron, painted along the front face of the roof.
  ctx.fillStyle = PALETTE.signPink;
  ctx.globalAlpha = 0.34;
  ctx.font = `700 19px ${FONT_DISPLAY}`;
  ctx.textAlign = 'center';
  ctx.fillText('★ NEON DOJO ★ TEAM CHAMPIONSHIP ★ NEON DOJO ★ TEAM CHAMPIONSHIP ★', width / 2, groundY + 88);
  ctx.globalAlpha = 1;

  renderSign(ctx, frame);
  renderEmbers(ctx, frame);
  renderRain(ctx, frame);
}

/** Rain over the roof — thin slanted streaks, a pure function of the frame
 *  counter so screenshot scenes stay deterministic. */
function renderRain(ctx, frame) {
  const { width, height } = FIELD;
  ctx.save();
  ctx.strokeStyle = '#9fd8ff';
  ctx.lineWidth = 1.4;
  ctx.globalAlpha = 0.16;
  ctx.beginPath();
  for (let i = 0; i < 80; i += 1) {
    const x = ((i * 167 + frame * 6) % (width + 120)) - 60;
    const y = ((i * 89 + frame * 23) % (height + 40)) - 20;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 3, y + 15);
  }
  ctx.stroke();
  ctx.restore();
}

/** Embers and sparks drifting up off the rooftops — pure function of the
 *  frame counter, so screenshot scenes stay deterministic. */
function renderEmbers(ctx, frame) {
  const { width, groundY } = FIELD;
  for (let i = 0; i < 26; i += 1) {
    const rise = 0.25 + (i % 4) * 0.11;
    const drift = 0.1 + (i % 5) * 0.045;
    const x = ((i * 211 + frame * drift) % (width + 48)) - 24 + Math.sin(frame * 0.02 + i * 1.7) * 9;
    const y = groundY - 12 - ((i * 97 + frame * rise) % 540);
    const twinkle = 0.22 + 0.3 * (0.5 + 0.5 * Math.sin(frame * 0.07 + i * 2.3));
    ctx.globalAlpha = twinkle;
    ctx.fillStyle = i % 6 === 5 ? '#7fe9ff' : '#ffb347';
    const size = 1.8 + (i % 3) * 0.8;
    ctx.fillRect(x, y, size, size);
  }
  ctx.globalAlpha = 1;
}

function renderSign(ctx, frame) {
  // A vertical neon sign on the right-hand building: the dojo's name in lights.
  const x = 1052;
  const y = 196;
  const w = 64;
  const h = 252;
  const flicker = (frame % 240 === 137) ? 0.45 : 1;
  ctx.save();
  ctx.fillStyle = '#0a0518';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PALETTE.signPink;
  ctx.globalAlpha = 0.9 * flicker;
  ctx.lineWidth = 3;
  ctx.shadowColor = PALETTE.signPink;
  ctx.shadowBlur = 16;
  ctx.strokeRect(x + 3, y + 3, w - 6, h - 6);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.signPink;
  ctx.font = `700 30px ${FONT_DISPLAY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const letters = ['N', 'E', 'O', 'N'];
  letters.forEach((letter, i) => {
    ctx.globalAlpha = (0.85 + 0.15 * Math.sin(frame * 0.05 + i)) * flicker;
    ctx.fillText(letter, x + w / 2, y + 38 + i * 40);
  });
  ctx.globalAlpha = 1;
  ctx.fillStyle = PALETTE.signCyan;
  ctx.font = `700 21px ${FONT_DISPLAY}`;
  ctx.shadowColor = PALETTE.signCyan;
  ctx.shadowBlur = 12;
  ctx.fillText('DOJO', x + w / 2, y + h - 26);
  ctx.restore();

  // Its glow pooling on the wet floor.
  const pool = ctx.createRadialGradient(x + w / 2, FIELD.groundY + 30, 4, x + w / 2, FIELD.groundY + 30, 190);
  pool.addColorStop(0, 'rgba(255,77,141,0.16)');
  pool.addColorStop(1, 'rgba(255,77,141,0)');
  ctx.fillStyle = pool;
  ctx.fillRect(x - 160, FIELD.groundY, 380, FIELD.height - FIELD.groundY);
}

// -------------------------------------------------------------- the fighters

/** Pose points for a fighter this frame, in facing-right local space. */
function poseFor(f) {
  const t = f.stateTime;
  const bob = f.state === 'idle' ? Math.sin(f.animTime * 2.4) * 2.2 : 0;
  const pose = {
    hipY: -76 + bob, chestX: 2, chestY: -114 + bob, headX: 4, headY: -137 + bob,
    frontFoot: { x: 18, y: 0 }, backFoot: { x: -17, y: 0 },
    frontFist: { x: 30, y: -103 + bob }, backFist: { x: 8, y: -94 + bob },
    lean: 0,
  };
  if (!f.grounded) {
    pose.frontFoot = { x: 15, y: -18 };
    pose.backFoot = { x: -11, y: -26 };
    pose.hipY = -80;
    pose.chestY = -118;
    pose.headY = -141;
  } else if (f.state === 'walk') {
    const s = Math.sin(f.animTime * 11);
    pose.frontFoot = { x: 18 + s * 13, y: -Math.max(0, s) * 7 };
    pose.backFoot = { x: -17 - s * 13, y: -Math.max(0, -s) * 7 };
  } else if (f.state === 'crouch' || (f.guarding && f.canAct)) {
    pose.hipY = -54; pose.chestY = -86; pose.headY = -105; pose.headX = 8;
    pose.frontFoot = { x: 25, y: 0 }; pose.backFoot = { x: -23, y: 0 };
    pose.frontFist = { x: 24, y: -86 }; pose.backFist = { x: 14, y: -74 };
    pose.lean = 3;
  }
  if (f.isBlocking() && f.stun > 0) {
    pose.frontFist = { x: 21, y: -98 };
    pose.backFist = { x: 15, y: -82 };
    pose.lean = -3;
  }
  if (f.state === 'hurt') {
    pose.lean = -11;
    pose.headX = -3;
    pose.frontFist = { x: 16, y: -82 };
    pose.backFist = { x: -6, y: -76 };
  }
  if (f.state === 'attack' && f.attack) {
    const move = f.attack.move;
    const windup = Math.min(1, t / Math.max(1, move.startup));
    const strike = t >= move.startup && t < move.startup + move.active;
    const recover = t >= move.startup + move.active;
    if (f.attack.kind === 'light') {
      const ext = strike ? 1 : recover ? 0.4 : windup * 0.35;
      pose.frontFist = { x: 30 + ext * 58, y: -103 };
      pose.lean = 3 + ext * 8;
      pose.chestX = 2 + ext * 7;
    } else if (f.attack.kind === 'heavy') {
      const ext = strike ? 1 : recover ? 0.45 : -0.25 * windup;
      pose.frontFist = { x: 30 + ext * 74, y: -100 };
      pose.backFist = { x: 8 - ext * 14, y: -90 };
      pose.lean = strike ? 13 : -4 * windup;
      pose.chestX = 2 + ext * 10;
    } else {
      // Special: both palms thrust forward to loose the projectile.
      const ext = t >= move.startup ? 1 : windup * 0.5;
      pose.frontFist = { x: 30 + ext * 22, y: -102 };
      pose.backFist = { x: 22 + ext * 22, y: -94 };
      pose.lean = 2 + ext * 6;
    }
  }
  if (f.state === 'win') {
    const bounce = Math.abs(Math.sin(f.animTime * 5)) * 4;
    pose.hipY = -76 - bounce;
    pose.chestY = -114 - bounce;
    pose.headY = -137 - bounce;
    pose.frontFist = { x: 12, y: -172 - bounce };
    pose.backFist = { x: 26, y: -100 - bounce };
  }
  return pose;
}

export function renderFighter(ctx, f, silhouette = false, tint = null) {
  const c = f.colours;
  const flash = f.flash > 0 ? Math.min(1, f.flash / 7) * 0.45 : 0;
  const paint = (hex) => (tint ?? (silhouette ? '#0a0616' : (flash > 0 ? mixToWhite(hex, flash) : hex)));
  const bulk = c.bulk ?? 1;

  // Ground shadow (and, faintly, a reflection on the wet floor).
  const air = Math.max(0, FIELD.groundY - f.y);
  const shadowScale = Math.max(0.35, 1 - air / 420);
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(f.x, FIELD.groundY + 9, 40 * shadowScale, 7 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.scale(f.facing, 1);

  if (f.state === 'down') {
    // Lying flat: legs out, torso down, one arm draped across.
    limb(ctx, -52, -10, -16, -12, 13, paint(c.pants));
    limb(ctx, -48, -4, -14, -5, 13, paint(c.pants));
    poly(ctx, [[-18, -2], [26, -4], [30, -22], [-12, -24]], paint(c.cloth));
    poly(ctx, [[-14, -24], [28, -26], [30, -22], [-12, -2]], paint(c.hood));
    ctx.fillStyle = paint(c.skin);
    ctx.beginPath();
    ctx.arc(40, -14, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = paint(c.trim);
    ctx.fillRect(29, -22, 22, 5);
    limb(ctx, 8, -18, 30, -4, 10, paint(c.cloth));
    ctx.restore();
    return;
  }

  const p = poseFor(f);
  const hip = { x: 0, y: p.hipY };
  const chest = { x: p.chestX, y: p.chestY };

  ctx.save();
  ctx.translate(0, 0);
  ctx.rotate((p.lean * Math.PI) / 180 * 0.6);

  // Back arm and legs first, then torso, head, front arm.
  limb(ctx, chest.x - 4, chest.y + 8, p.backFist.x, p.backFist.y, 11, paint(c.cloth));
  ctx.fillStyle = paint(c.skin);
  ctx.beginPath(); ctx.arc(p.backFist.x, p.backFist.y, 6.5, 0, Math.PI * 2); ctx.fill();

  const frontKnee = { x: (hip.x + p.frontFoot.x) / 2 + 7, y: (hip.y + p.frontFoot.y) / 2 + 4 };
  const backKnee = { x: (hip.x + p.backFoot.x) / 2 - 6, y: (hip.y + p.backFoot.y) / 2 + 4 };
  limb(ctx, hip.x, hip.y, backKnee.x, backKnee.y, 13 * bulk, paint(c.pants));
  limb(ctx, backKnee.x, backKnee.y, p.backFoot.x, p.backFoot.y - 2, 11 * bulk, paint(c.pants));
  limb(ctx, hip.x, hip.y, frontKnee.x, frontKnee.y, 13 * bulk, paint(c.pants));
  limb(ctx, frontKnee.x, frontKnee.y, p.frontFoot.x, p.frontFoot.y - 2, 11 * bulk, paint(c.pants));
  // Shoes in the trim colour.
  ctx.fillStyle = paint(c.trim);
  ctx.fillRect(p.frontFoot.x - 3, -6, 17, 6);
  ctx.fillRect(p.backFoot.x - 13, -6, 17, 6);

  // Torso: jacket widening from hips to shoulders, hood colour at the top.
  poly(ctx, [[hip.x - 15 * bulk, hip.y + 4], [hip.x + 15 * bulk, hip.y + 4], [chest.x + 17 * bulk, chest.y + 2], [chest.x - 17 * bulk, chest.y + 2]], paint(c.cloth));
  poly(ctx, [[chest.x - 17 * bulk, chest.y + 2], [chest.x + 17 * bulk, chest.y + 2], [chest.x + 13 * bulk, chest.y + 20], [chest.x - 13 * bulk, chest.y + 20]], paint(c.hood));
  // Belt and a neon chest stripe.
  ctx.fillStyle = paint(c.trim);
  ctx.fillRect(hip.x - 15 * bulk, hip.y - 2, 30 * bulk, 6);
  ctx.globalAlpha = silhouette ? 1 : 0.9;
  ctx.fillRect(chest.x - 3, chest.y + 4, 5, 30);
  ctx.globalAlpha = 1;

  // Head: horns first (ONI), hood behind, face, headband.
  if (c.horns) {
    ctx.fillStyle = paint(c.trim);
    poly(ctx, [[p.headX - 15, p.headY - 6], [p.headX - 7, p.headY - 10], [p.headX - 10, p.headY - 21]], paint(c.trim));
    poly(ctx, [[p.headX + 15, p.headY - 6], [p.headX + 7, p.headY - 10], [p.headX + 10, p.headY - 21]], paint(c.trim));
  }
  ctx.fillStyle = paint(c.hood);
  ctx.beginPath(); ctx.arc(p.headX, p.headY, 16, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = paint(c.skin);
  ctx.beginPath(); ctx.arc(p.headX + 3, p.headY + 1, 11.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = paint(c.trim);
  ctx.fillRect(p.headX - 9, p.headY - 8, 23, 6);
  // Eye slit.
  ctx.fillStyle = silhouette ? '#0a0616' : '#1c1420';
  ctx.fillRect(p.headX + 7, p.headY + 1, 6, 2.6);

  // Front arm over the torso.
  limb(ctx, chest.x + 5, chest.y + 8, p.frontFist.x, p.frontFist.y, 11, paint(c.cloth));
  ctx.fillStyle = paint(c.skin);
  ctx.beginPath(); ctx.arc(p.frontFist.x, p.frontFist.y, 7, 0, Math.PI * 2); ctx.fill();
  // Glove wrap in trim.
  ctx.strokeStyle = paint(c.trim);
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(p.frontFist.x, p.frontFist.y, 7.5, 0, Math.PI * 2); ctx.stroke();

  ctx.restore();
  ctx.restore();
}

function renderProjectile(ctx, p, frame) {
  const pulse = 1 + Math.sin(frame * 0.6) * 0.12;
  const glow = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 40 * pulse);
  glow.addColorStop(0, p.core);
  glow.addColorStop(0.35, p.colour);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(p.x - 44, p.y - 44, 88, 88);
  ctx.fillStyle = p.core;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 10.5 * pulse, 0, Math.PI * 2);
  ctx.fill();
}

function renderParticles(ctx, particles) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.colour;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

// -------------------------------------------------------------------- HUD

function healthBar(ctx, x, y, w, fighter, ghost, flip) {
  const h = 20;
  const slant = 12;
  const dir = flip ? -1 : 1;
  const bx = flip ? x - w : x;
  const path = (inset) => {
    ctx.beginPath();
    ctx.moveTo(bx + inset, y + inset * 0.4);
    ctx.lineTo(bx + w - inset + dir * slant * 0.4, y + inset * 0.4);
    ctx.lineTo(bx + w - inset + dir * slant, y + h - inset * 0.4);
    ctx.lineTo(bx + inset + dir * slant * 0.6, y + h - inset * 0.4);
    ctx.closePath();
  };
  ctx.fillStyle = 'rgba(5,3,12,0.78)';
  ctx.fillRect(bx - 6, y - 6, w + 12, h + 12);
  path(0);
  ctx.fillStyle = PALETTE.healthBack;
  ctx.fill();
  // Ghost (recently lost) health, then current health.
  const ghostFrac = Math.max(0, ghost) / FIGHTER.maxHealth;
  const frac = Math.max(0, fighter.health) / FIGHTER.maxHealth;
  ctx.save();
  path(1.5);
  ctx.clip();
  ctx.fillStyle = PALETTE.healthDamage;
  if (flip) ctx.fillRect(bx + w * (1 - ghostFrac), y, w * ghostFrac, h);
  else ctx.fillRect(bx, y, w * ghostFrac, h);
  ctx.restore();
  ctx.save();
  path(1.5);
  ctx.clip();
  const grad = ctx.createLinearGradient(bx, y, bx, y + h);
  grad.addColorStop(0, '#ffe95e');
  grad.addColorStop(1, PALETTE.health);
  ctx.fillStyle = grad;
  if (flip) ctx.fillRect(bx + w * (1 - frac), y, w * frac, h);
  else ctx.fillRect(bx, y, w * frac, h);
  ctx.restore();
  path(0);
  ctx.strokeStyle = 'rgba(245,242,255,0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function meterBar(ctx, x, y, w, fighter, flip, frame, keyHint) {
  const h = 12;
  ctx.fillStyle = 'rgba(5,3,12,0.78)';
  ctx.fillRect(x - 4, y - 4, w + 8, h + 8);
  ctx.fillStyle = '#101c2c';
  ctx.fillRect(x, y, w, h);
  const frac = fighter.meter / FIGHTER.maxMeter;
  const full = fighter.meter >= FIGHTER.maxMeter;
  ctx.fillStyle = full ? PALETTE.meterFull : PALETTE.meter;
  if (full) {
    ctx.shadowColor = PALETTE.meterFull;
    ctx.shadowBlur = 10 + Math.sin(frame * 0.3) * 4;
  }
  if (flip) ctx.fillRect(x + w * (1 - frac), y, w * frac, h);
  else ctx.fillRect(x, y, w * frac, h);
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(245,242,255,0.4)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
  if (full) {
    ctx.fillStyle = PALETTE.meterFull;
    ctx.font = `700 13px ${FONT}`;
    ctx.textAlign = flip ? 'right' : 'left';
    ctx.fillText(`SPECIAL READY — ${keyHint}`, flip ? x + w : x, y + h + 17);
  }
}

export function renderHUD(ctx, world, view, frame) {
  const [a, b] = world.fighters;
  // Ghost health trails the real value, for the classic draining effect.
  for (const [i, f] of world.fighters.entries()) {
    if (view.ghost[i] > f.health) view.ghost[i] = Math.max(f.health, view.ghost[i] - 0.35);
    else view.ghost[i] = f.health;
  }
  healthBar(ctx, 64, 30, 472, a, view.ghost[0], false);
  healthBar(ctx, FIELD.width - 64, 30, 472, b, view.ghost[1], true);

  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 21px ${FONT_DISPLAY}`;
  ctx.textAlign = 'left';
  ctx.fillText(a.name, 66, 24);
  ctx.textAlign = 'right';
  ctx.fillText(b.name, FIELD.width - 66, 24);

  // Team strips: all three portraits per side under the health bar. The
  // active fighter glows, the incoming one pulses, the fallen go grey.
  for (let side = 0; side < 2; side += 1) {
    for (let i = 0; i < 3; i += 1) {
      const member = world.teams[side][i];
      const size = 40;
      const x = side === 0 ? 64 + i * 46 : FIELD.width - 64 - size - i * 46;
      const y = 58;
      const fallen = i < world.activeIndex[side] || member.health <= 0 || member.state === 'down';
      const active = member === world.fighters[side] && !fallen;
      const incoming = world.phase === 'next' && world.incomingSide === side && i === world.activeIndex[side];
      drawPortrait(ctx, member.colours, x, y, size, fallen);
      ctx.save();
      if (active) {
        ctx.strokeStyle = member.colours.trim;
        ctx.lineWidth = 3;
        ctx.shadowColor = member.colours.trim;
        ctx.shadowBlur = 10;
      } else if (incoming) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.5;
        ctx.shadowColor = '#ffffff';
        ctx.shadowBlur = 8 + Math.sin(frame * 0.3) * 5;
      } else {
        ctx.strokeStyle = 'rgba(245,242,255,0.25)';
        ctx.lineWidth = 1;
      }
      ctx.strokeRect(x, y, size, size);
      ctx.restore();
      if (fallen) {
        ctx.strokeStyle = '#e5383b';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x + 7, y + 7);
        ctx.lineTo(x + size - 7, y + size - 7);
        ctx.moveTo(x + size - 7, y + 7);
        ctx.lineTo(x + 7, y + size - 7);
        ctx.stroke();
      }
      ctx.fillStyle = fallen ? PALETTE.muted : PALETTE.text;
      ctx.font = `600 10px ${FONT}`;
      ctx.textAlign = side === 0 ? 'left' : 'right';
      ctx.fillText(member.name, side === 0 ? x + 1 : x + size - 1, y + size + 12);
    }
  }

  // Timer.
  ctx.fillStyle = 'rgba(5,3,12,0.8)';
  ctx.fillRect(598, 22, 84, 52);
  ctx.strokeStyle = PALETTE.signCyan;
  ctx.lineWidth = 2;
  ctx.strokeRect(598, 22, 84, 52);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 36px ${FONT_DISPLAY}`;
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.ceil(world.timer)), 640, 62);

  ctx.font = `600 13px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(`DUEL ${world.duelNumber} · TEAM BATTLE`, 640, 92);

  meterBar(ctx, 64, 664, 300, a, false, frame, 'H');
  meterBar(ctx, FIELD.width - 64 - 300, 664, 300, b, true, frame, 'M');

  if (world.phase === 'intro' && world.duelNumber === 1) {
    ctx.fillStyle = 'rgba(245,242,255,0.75)';
    ctx.font = `600 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('P1 — A/D move · W jump · S guard · F light · G heavy · H special      P2 — arrows · K light · L heavy · M special', 640, 700);
  }
}

function renderAnnouncement(ctx, world) {
  const text = world.announcement;
  if (!text) return;
  const age = world.announcementAge;
  const scale = age < 0.18 ? 1.7 - (age / 0.18) * 0.7 : 1;
  const alpha = age > 0.85 && world.phase !== 'end' ? Math.max(0, 1 - (age - 0.85) / 0.15) : 1;
  ctx.save();
  ctx.translate(640, 268);
  ctx.scale(scale, scale);
  ctx.globalAlpha = alpha;
  ctx.font = `900 96px ${FONT_DISPLAY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = text === 'GO!' ? PALETTE.signCyan : PALETTE.signPink;
  ctx.shadowBlur = 30;
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#0a0518';
  if (world.phase === 'next') {
    ctx.font = `700 34px ${FONT_DISPLAY}`;
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#ffd23e';
    ctx.fillText('— NEXT FIGHTER —', 0, -84);
    ctx.font = `900 96px ${FONT_DISPLAY}`;
    ctx.shadowBlur = 30;
  }
  ctx.strokeText(text, 0, 0);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

// ------------------------------------------------------------- full screens

export function renderWorld(ctx, world, view, frame) {
  ctx.save();
  if (world.shake > 0) {
    ctx.translate(Math.sin(frame * 1.9) * world.shake * 0.55, Math.cos(frame * 2.6) * world.shake * 0.4);
  }
  renderStage(ctx, frame);
  // Reflections of the fighters on the wet floor.
  ctx.save();
  ctx.globalAlpha = 0.12;
  for (const f of world.fighters) {
    ctx.save();
    ctx.translate(0, FIELD.groundY * 1.6 + 6);
    ctx.scale(1, -0.6);
    renderFighter(ctx, f, true);
    ctx.restore();
  }
  ctx.restore();

  for (const f of world.fighters) {
    // Afterimages trail a heavy attack's strike.
    if (f.state === 'attack' && f.attack?.kind === 'heavy') {
      const move = f.attack.move;
      if (f.stateTime >= move.startup - 2 && f.stateTime <= move.startup + move.active + 3) {
        for (const [off, alpha] of [[15, 0.15], [30, 0.07]]) {
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.translate(-f.facing * off, 0);
          renderFighter(ctx, f, false, f.colours.glow);
          ctx.restore();
        }
      }
    }
    renderFighter(ctx, f);
  }
  for (const p of world.projectiles) renderProjectile(ctx, p, frame);
  renderParticles(ctx, world.particles);
  renderDamageNumbers(ctx, world);
  // The white flash of a super or a K.O., over the stage but under the HUD.
  if (world.flash > 0) {
    ctx.fillStyle = `rgba(255,250,240,${(world.flash / 9) * 0.5})`;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }
  ctx.restore();

  renderHUD(ctx, world, view, frame);
  renderCombo(ctx, world);
  renderAnnouncement(ctx, world);
  if (world.cutin) renderCutin(ctx, world);
}

/** Floating damage figures where a hit landed, rising and fading. */
function renderDamageNumbers(ctx, world) {
  for (const d of world.damageNumbers) {
    ctx.save();
    ctx.globalAlpha = d.t > 30 ? Math.max(0, 1 - (d.t - 30) / 12) : 1;
    ctx.font = d.big ? `900 30px ${FONT_DISPLAY}` : `700 20px ${FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#0a0518';
    ctx.strokeText(String(d.value), d.x, d.y);
    ctx.fillStyle = d.colour;
    ctx.fillText(String(d.value), d.x, d.y);
    ctx.restore();
  }
}

/**
 * The super cut-in: the stage dims, speed lines tear past, and the
 * attacker's portrait slams in with the move's name while the world holds.
 */
function renderCutin(ctx, world) {
  const { side, t } = world.cutin;
  const attacker = world.fighters[side];
  const def = attacker.colours;
  const dir = side === 0 ? 1 : -1;
  ctx.save();
  ctx.fillStyle = 'rgba(3,2,10,0.66)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // Speed lines in the attacker's colour.
  ctx.strokeStyle = def.trim;
  ctx.lineWidth = 3;
  for (let i = 0; i < 14; i += 1) {
    const y = 90 + i * 42 + Math.sin(i * 7.3) * 10;
    const len = 130 + ((i * 53) % 170);
    const x = side === 0 ? ((t * 46 + i * 211) % (FIELD.width + 320)) - 160 : FIELD.width + 160 - ((t * 46 + i * 211) % (FIELD.width + 320));
    ctx.globalAlpha = 0.16 + 0.12 * Math.sin(t * 0.7 + i);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + dir * len, y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // The slanted portrait panel slides in from the attacker's side.
  const slide = Math.max(0, 1 - t / 6) * 130;
  const panelW = 560;
  const panelH = 330;
  const panelY = 195;
  const panelX = side === 0 ? -30 - slide : FIELD.width - panelW + 30 + slide;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(panelX + 40, panelY);
  ctx.lineTo(panelX + panelW, panelY);
  ctx.lineTo(panelX + panelW - 40, panelY + panelH);
  ctx.lineTo(panelX, panelY + panelH);
  ctx.closePath();
  ctx.fillStyle = 'rgba(8,4,18,0.92)';
  ctx.fill();
  ctx.strokeStyle = def.trim;
  ctx.lineWidth = 4;
  ctx.shadowColor = def.trim;
  ctx.shadowBlur = 22;
  ctx.stroke();
  ctx.clip();
  const portraitSize = 300;
  const px = side === 0 ? panelX + 36 : panelX + panelW - 36 - portraitSize;
  drawPortrait(ctx, def, px, panelY + 15, portraitSize, false);
  ctx.restore();
  // Name and move lettering on the panel's open side.
  const tx = side === 0 ? panelX + 366 : panelX + panelW - 366;
  ctx.textAlign = side === 0 ? 'left' : 'right';
  ctx.textBaseline = 'middle';
  ctx.font = `700 26px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(`${attacker.name} — SUPER MOVE`, tx, panelY + 92);
  ctx.font = `900 54px ${FONT_DISPLAY}`;
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#0a0518';
  const words = def.specialName.split(' ');
  words.forEach((word, i) => {
    const y = panelY + 152 + i * 58;
    ctx.strokeText(word, tx, y);
    ctx.fillStyle = i === 0 ? '#ffffff' : def.trim;
    ctx.fillText(word, tx, y);
  });
  ctx.restore();
}

/** The running combo, big and glowing on the attacker's side of the HUD. */
function renderCombo(ctx, world) {
  const { count, side, timer } = world.combo;
  if (count < 2 || timer <= 0 || side < 0) return;
  const attacker = world.fighters[side];
  const pop = timer > 47 ? 1 + (timer - 47) * 0.03 : 1;
  ctx.save();
  ctx.globalAlpha = timer < 12 ? timer / 12 : 1;
  ctx.translate(side === 0 ? 70 : FIELD.width - 70, 158);
  ctx.scale(pop, pop);
  ctx.font = `900 40px ${FONT_DISPLAY}`;
  ctx.textAlign = side === 0 ? 'left' : 'right';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = attacker.colours.trim;
  ctx.shadowBlur = 18;
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#0a0518';
  const label = `${count} HITS!`;
  ctx.strokeText(label, 0, 0);
  ctx.fillStyle = attacker.colours.trim;
  ctx.fillText(label, 0, 0);
  ctx.restore();
}

export function renderTitle(ctx, world, frame) {
  renderStage(ctx, frame);
  for (const f of world.fighters) renderFighter(ctx, f);

  ctx.fillStyle = 'rgba(5,2,14,0.34)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const pulse = 0.85 + 0.15 * Math.sin(frame * 0.06);
  ctx.save();
  ctx.translate(640, 168);
  ctx.font = `900 118px ${FONT_DISPLAY}`;
  ctx.shadowBlur = 34;
  ctx.shadowColor = PALETTE.signCyan;
  ctx.fillStyle = PALETTE.signCyan;
  ctx.globalAlpha = pulse;
  ctx.fillText('NEON', -128, 0);
  ctx.shadowColor = PALETTE.signPink;
  ctx.fillStyle = PALETTE.signPink;
  ctx.fillText('DOJO', 158, 0);
  ctx.restore();

  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 24px ${FONT}`;
  ctx.fillText('A TWO-PLAYER ROOFTOP FIGHT · 3v3 TEAM BATTLE', 640, 252);

  ctx.font = `700 30px ${FONT}`;
  ctx.fillStyle = '#ffd23e';
  ctx.globalAlpha = 0.75 + 0.25 * Math.sin(frame * 0.09);
  ctx.fillText('PRESS 1 — ONE PLAYER vs AI', 640, 330);
  ctx.fillText('PRESS 2 — TWO PLAYERS, ONE KEYBOARD', 640, 374);
  ctx.globalAlpha = 1;

  // The versus lineup: both teams of three, portraits and supers.
  for (let side = 0; side < 2; side += 1) {
    const w = 290;
    const x = side === 0 ? 36 : FIELD.width - 36 - w;
    const y = 398;
    ctx.fillStyle = 'rgba(5,2,14,0.66)';
    ctx.fillRect(x, y, w, 168);
    ctx.strokeStyle = CHARACTERS[side][0].trim;
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, 168);
    ctx.globalAlpha = 1;
    ctx.font = `700 20px ${FONT_DISPLAY}`;
    ctx.fillStyle = CHARACTERS[side][0].trim;
    ctx.textAlign = side === 0 ? 'left' : 'right';
    ctx.fillText(TEAM_NAMES[side], side === 0 ? x + 12 : x + w - 12, y + 24);
    CHARACTERS[side].forEach((def, i) => {
      const rowY = y + 38 + i * 44;
      const px = side === 0 ? x + 10 : x + w - 48;
      drawPortrait(ctx, def, px, rowY, 38, false);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `700 17px ${FONT}`;
      ctx.fillText(def.name, side === 0 ? x + 58 : x + w - 58, rowY + 15);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `600 11px ${FONT}`;
      ctx.fillText(`SUPER — ${def.specialName}`, side === 0 ? x + 58 : x + w - 58, rowY + 32);
    });
  }
  ctx.font = `900 44px ${FONT_DISPLAY}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = PALETTE.signPink;
  ctx.shadowBlur = 18;
  ctx.fillText('VS', 640, 486);
  ctx.shadowBlur = 0;

  ctx.font = `600 16px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.fillText('P1 — A/D move · W jump · S guard · F light · G heavy · H super        P2 — arrows · K light · L heavy · M super', 640, 606);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 15px ${FONT}`;
  ctx.fillText('Three fighters a side. When one falls, the next steps in. Eliminate the other team to take the roof.', 640, 668);
}

export function renderVictory(ctx, world, frame) {
  renderStage(ctx, frame);
  for (const f of world.fighters) renderFighter(ctx, f);
  renderParticles(ctx, world.particles);

  ctx.fillStyle = 'rgba(5,2,14,0.3)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);

  const winner = world.matchWinner;
  const side = world.winningSide;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 92px ${FONT_DISPLAY}`;
  ctx.shadowColor = winner ? winner.colours.glow : PALETTE.signPink;
  ctx.shadowBlur = 30;
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#0a0518';
  ctx.strokeText('WINNER', 640, 178);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('WINNER', 640, 178);
  ctx.shadowBlur = 0;
  if (winner && side >= 0) {
    ctx.font = `900 52px ${FONT_DISPLAY}`;
    ctx.lineWidth = 8;
    ctx.strokeText(TEAM_NAMES[side], 640, 258);
    ctx.fillStyle = winner.colours.trim;
    ctx.fillText(TEAM_NAMES[side], 640, 258);
    ctx.font = `600 19px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(world.teams[side].map((f) => f.name).join('  ·  '), 640, 302);
  }

  ctx.font = `700 27px ${FONT}`;
  ctx.fillStyle = '#ffd23e';
  ctx.globalAlpha = 0.75 + 0.25 * Math.sin(frame * 0.09);
  ctx.fillText('PRESS ENTER — REMATCH', 640, 356);
  ctx.globalAlpha = 1;
  ctx.font = `600 17px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.fillText('or press T for the title screen', 640, 392);
}
