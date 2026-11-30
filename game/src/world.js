// The match: two fighters, projectiles, particles, the round timer and the
// round/match flow. Hit resolution lives here because it needs both fighters.

import { EMBER, FIELD, FIGHTER, FROST, MOVES, ROUND, STEP } from './config.js';
import { Fighter } from './fighter.js';
import { neutralCommand } from './input.js';

const NEUTRAL = neutralCommand();

export class World {
  constructor(random) {
    this.random = random;
    this.fighters = [
      new Fighter(EMBER, 420, 1),
      new Fighter(FROST, 860, -1),
    ];
    this.projectiles = [];
    this.particles = [];
    this.hitstop = 0;
    this.shake = 0;
    this.frame = 0;
    this.combo = { count: 0, side: -1, timer: 0 };
    this.startMatch();
  }

  startMatch() {
    for (const fighter of this.fighters) fighter.roundWins = 0;
    this.round = 1;
    this.matchWinner = null;
    this.startRound();
  }

  startRound() {
    const [a, b] = this.fighters;
    const winsA = a.roundWins;
    const winsB = b.roundWins;
    a.reset();
    b.reset();
    a.roundWins = winsA;
    b.roundWins = winsB;
    a.facing = 1;
    b.facing = -1;
    this.projectiles = [];
    this.particles = [];
    this.hitstop = 0;
    this.shake = 0;
    this.combo = { count: 0, side: -1, timer: 0 };
    this.timer = ROUND.seconds;
    this.phase = 'intro';       // intro | fightcard | fight | end | matchover
    this.phaseTime = 0;
    this.endText = '';
    this.roundWinner = null;
  }

  get announcement() {
    if (this.phase === 'intro') return `ROUND ${this.round}`;
    if (this.phase === 'fightcard') return 'FIGHT!';
    if (this.phase === 'end') return this.endText;
    return '';
  }

  /** Announcement progress 0..1, for the scale-in effect in the renderer. */
  get announcementAge() {
    const span = this.phase === 'intro' ? ROUND.introFrames
      : this.phase === 'fightcard' ? ROUND.fightCardFrames
      : ROUND.endFrames;
    return Math.min(1, this.phaseTime / Math.max(1, span));
  }

  spawnParticles(x, y, colour, count, speed, life, sizeScale = 1) {
    for (let i = 0; i < count; i += 1) {
      const angle = this.random() * Math.PI * 2;
      const v = speed * (0.3 + this.random() * 0.9);
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v - speed * 0.25,
        life: life * (0.6 + this.random() * 0.7),
        maxLife: life,
        size: (2 + this.random() * 3.5) * sizeScale,
        colour,
      });
    }
  }

  updateParticles() {
    for (const p of this.particles) {
      p.x += p.vx * STEP;
      p.y += p.vy * STEP;
      p.vy += 1500 * STEP;
      p.life -= 1;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  /** One landed blow: blocking, damage, stun, sparks, hitstop, meter. */
  resolveHit(attacker, defender, move, sparkX, sparkY) {
    if (defender.isBlocking()) {
      if (move.chip > 0) defender.takeDamage(move.chip);
      defender.stun = move.blockstun;
      defender.state = 'hurt';
      defender.push = attacker.facing * move.pushback * 0.5;
      attacker.addMeter(move.meterOnBlock);
      this.spawnParticles(sparkX, sparkY, '#8fd8ff', 7, 260, 12);
      this.hitstop = Math.max(this.hitstop, 2);
      return;
    }
    const died = defender.takeDamage(move.damage);
    const side = this.fighters.indexOf(attacker);
    if (this.combo.side === side && this.combo.timer > 0) this.combo.count += 1;
    else { this.combo.count = 1; this.combo.side = side; }
    this.combo.timer = 55;
    defender.stun = move.hitstun;
    defender.state = 'hurt';
    defender.push = attacker.facing * move.pushback;
    attacker.addMeter(move.meterOnHit);
    defender.addMeter(move.damage * ROUND.meterForHitTaken);
    const big = move.damage >= 9;
    this.spawnParticles(sparkX, sparkY, big ? '#ffd23e' : '#fff3d6', big ? 16 : 10, big ? 430 : 320, big ? 20 : 14, big ? 1.8 : 1);
    this.hitstop = Math.max(this.hitstop, move.hitstop);
    if (big) this.shake = Math.max(this.shake, 7);
    if (died) {
      defender.state = 'down';
      this.spawnParticles(defender.x, defender.y - 60, '#ffffff', 26, 520, 30, 1.5);
      this.shake = Math.max(this.shake, 10);
    }
  }

  checkMelee(attacker, defender) {
    if (!attacker.attack || attacker.attack.hasHit || !attacker.attackActive()) return;
    const move = attacker.attack.move;
    const dx = (defender.x - attacker.x) * attacker.facing;
    const dist = Math.abs(defender.x - attacker.x);
    const reach = FIGHTER.bodyHalfWidth * 2 + move.range;
    const inFront = dx >= -8;
    const inHeight = defender.y > attacker.y - 178 && defender.y < attacker.y + 70;
    if (inFront && dist <= reach && inHeight && defender.state !== 'down') {
      attacker.attack.hasHit = true;
      this.resolveHit(attacker, defender, move, attacker.strikeX(), defender.y - 104);
    }
  }

  updateProjectiles() {
    const alive = [];
    for (const p of this.projectiles) {
      p.x += p.vx * STEP;
      if (this.frame % 3 === 0) {
        this.particles.push({
          x: p.x, y: p.y, vx: -p.vx * 0.05, vy: 0,
          life: 9, maxLife: 9, size: 5, colour: p.colour,
        });
      }
      const target = this.fighters[1 - p.owner];
      const owner = this.fighters[p.owner];
      const hitsX = Math.abs(p.x - target.x) <= FIGHTER.bodyHalfWidth + 12;
      const hitsY = p.y > target.y - 158 && p.y < target.y - 8;
      if (hitsX && hitsY && target.state !== 'down') {
        this.resolveHit(owner, target, MOVES.special, p.x, p.y);
        continue;
      }
      if (p.x < FIELD.minX - 60 || p.x > FIELD.maxX + 60) continue;
      alive.push(p);
    }
    // Opposing projectiles cancel each other out.
    if (alive.length === 2 && Math.abs(alive[0].x - alive[1].x) < 26) {
      this.spawnParticles((alive[0].x + alive[1].x) / 2, alive[0].y, '#ffffff', 14, 300, 16);
      this.projectiles = [];
      return;
    }
    this.projectiles = alive;
  }

  separateBodies() {
    const [a, b] = this.fighters;
    if (a.state === 'down' || b.state === 'down') return;
    const minGap = FIGHTER.bodyHalfWidth * 2 - 6;
    const gap = b.x - a.x;
    if (Math.abs(gap) < minGap) {
      const pushEach = (minGap - Math.abs(gap)) / 2 * Math.sign(gap || 1);
      a.x -= pushEach;
      b.x += pushEach;
      a.x = Math.max(FIELD.minX, Math.min(FIELD.maxX, a.x));
      b.x = Math.max(FIELD.minX, Math.min(FIELD.maxX, b.x));
    }
  }

  finishRound(winner, text) {
    this.roundWinner = winner;
    if (winner) winner.roundWins += 1;
    this.endText = text;
    this.phase = 'end';
    this.phaseTime = 0;
    const loser = winner === this.fighters[0] ? this.fighters[1] : this.fighters[0];
    if (loser.health <= 0) loser.state = 'down';
  }

  update(commands) {
    this.frame += 1;
    this.updateParticles();
    if (this.combo.timer > 0) {
      this.combo.timer -= 1;
      if (this.combo.timer === 0) this.combo.count = 0;
    }
    if (this.shake > 0.2) this.shake *= 0.86; else this.shake = 0;

    if (this.hitstop > 0) {
      this.hitstop -= 1;
      return;
    }

    this.phaseTime += 1;
    const [a, b] = this.fighters;

    if (this.phase === 'intro') {
      a.update(NEUTRAL, b);
      b.update(NEUTRAL, a);
      if (this.phaseTime >= ROUND.introFrames) { this.phase = 'fightcard'; this.phaseTime = 0; }
      return;
    }
    if (this.phase === 'fightcard') {
      a.update(NEUTRAL, b);
      b.update(NEUTRAL, a);
      if (this.phaseTime >= ROUND.fightCardFrames) { this.phase = 'fight'; this.phaseTime = 0; }
      return;
    }
    if (this.phase === 'end') {
      const loser = this.roundWinner === a ? b : a;
      loser.update(NEUTRAL, this.roundWinner);
      if (this.roundWinner) this.roundWinner.update(NEUTRAL, loser);
      if (this.phaseTime >= ROUND.endFrames) {
        if (this.roundWinner && this.roundWinner.roundWins >= ROUND.winsNeeded) {
          this.matchWinner = this.roundWinner;
          this.matchWinner.state = 'win';
          this.phase = 'matchover';
        } else {
          this.round += 1;
          this.startRound();
        }
      }
      return;
    }
    if (this.phase === 'matchover') {
      a.update(NEUTRAL, b);
      b.update(NEUTRAL, a);
      return;
    }

    // phase === 'fight'
    this.timer = Math.max(0, this.timer - STEP);
    a.update(commands[0], b);
    b.update(commands[1], a);

    for (const [index, fighter] of this.fighters.entries()) {
      if (fighter.pendingProjectile) {
        fighter.pendingProjectile = false;
        this.projectiles.push({
          x: fighter.x + fighter.facing * (FIGHTER.bodyHalfWidth + 16),
          y: fighter.y - 108,
          vx: fighter.facing * MOVES.special.projectileSpeed,
          owner: index,
          colour: fighter.colours.projectile,
          core: fighter.colours.projectileCore,
        });
      }
    }

    this.checkMelee(a, b);
    this.checkMelee(b, a);
    this.updateProjectiles();
    this.separateBodies();

    if (a.health <= 0 || b.health <= 0) {
      const winner = a.health <= 0 ? b : a;
      this.finishRound(winner, 'K.O.!');
    } else if (this.timer <= 0) {
      const winner = a.health === b.health ? (a.meter >= b.meter ? a : b) : (a.health > b.health ? a : b);
      this.finishRound(winner, 'TIME UP');
    }
  }
}
