// The match: a KOF-style team battle. Each side fields three fighters;
// only the active pair is on the roof. When a fighter falls, the next
// teammate steps in after a "NEXT" beat and the duel restarts with a fresh
// clock — the winner keeps their health (plus a small recovery). The match
// ends when one team is eliminated. Hit resolution lives here because it
// needs both fighters.

import { CHARACTERS, FIELD, FIGHTER, MOVES, ROUND, STEP } from './config.js';
import { Fighter } from './fighter.js';
import { neutralCommand } from './input.js';

const NEUTRAL = neutralCommand();

export class World {
  constructor(random) {
    this.random = random;
    this.teams = CHARACTERS.map((team, side) => team.map(
      (def) => new Fighter(def, side === 0 ? 420 : 860, side === 0 ? 1 : -1),
    ));
    this.activeIndex = [0, 0];
    this.fighters = [this.teams[0][0], this.teams[1][0]];
    this.projectiles = [];
    this.particles = [];
    this.damageNumbers = [];
    this.hitstop = 0;
    this.shake = 0;
    this.flash = 0;          // white flash frames left (super cut-in, K.O.)
    this.cutin = null;       // { side, t } while a super cut-in holds the world
    this.frame = 0;
    this.combo = { count: 0, side: -1, timer: 0 };
    this.duelNumber = 0;
    this.startMatch();
  }

  startMatch() {
    for (const team of this.teams) for (const fighter of team) fighter.reset();
    this.activeIndex = [0, 0];
    this.matchWinner = null;
    this.winningSide = -1;
    this.duelNumber = 0;
    this.beginDuel();
  }

  /** Put the current pair on their marks and open the duel: READY... GO! */
  beginDuel() {
    this.duelNumber += 1;
    this.fighters = [this.teams[0][this.activeIndex[0]], this.teams[1][this.activeIndex[1]]];
    const [a, b] = this.fighters;
    this.resetForDuel(a, 420, 1);
    this.resetForDuel(b, 860, -1);
    this.projectiles = [];
    this.damageNumbers = [];
    this.hitstop = 0;
    this.shake = 0;
    this.flash = 0;
    this.cutin = null;
    this.combo = { count: 0, side: -1, timer: 0 };
    this.timer = ROUND.seconds;
    this.phase = 'intro';       // intro | fightcard | fight | end | next | matchover
    this.phaseTime = 0;
    this.endText = '';
    this.duelWinner = null;
    this.incomingName = '';
    this.incomingSide = -1;
  }

  /** Clear a fighter's transient state for a fresh duel (health is kept). */
  resetForDuel(fighter, x, facing) {
    fighter.x = x;
    fighter.y = FIELD.groundY;
    fighter.vy = 0;
    fighter.push = 0;
    fighter.state = 'idle';
    fighter.stateTime = 0;
    fighter.attack = null;
    fighter.stun = 0;
    fighter.flash = 0;
    fighter.guarding = false;
    fighter.crouching = false;
    fighter.pendingProjectile = false;
    fighter.facing = facing;
  }

  get announcement() {
    if (this.phase === 'intro') return 'READY...';
    if (this.phase === 'fightcard') return 'GO!';
    if (this.phase === 'end') return this.endText;
    if (this.phase === 'next') return this.incomingName;
    return '';
  }

  /** Announcement progress 0..1, for the scale-in effect in the renderer. */
  get announcementAge() {
    const span = this.phase === 'intro' ? ROUND.introFrames
      : this.phase === 'fightcard' ? ROUND.fightCardFrames
      : this.phase === 'next' ? ROUND.nextFrames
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

  updateDamageNumbers() {
    for (const d of this.damageNumbers) {
      d.t += 1;
      d.y -= 0.75;
    }
    this.damageNumbers = this.damageNumbers.filter((d) => d.t <= 42);
  }

  /** One landed blow: blocking, damage, stun, sparks, hitstop, meter. */
  resolveHit(attacker, defender, move, sparkX, sparkY) {
    const scale = attacker.colours.damageMul ?? 1;
    if (defender.isBlocking()) {
      const chip = Math.round(move.chip * scale);
      if (chip > 0) {
        defender.takeDamage(chip);
        this.damageNumbers.push({ x: sparkX, y: sparkY - 16, value: chip, t: 0, colour: '#9fd8ff', big: false });
      }
      defender.stun = move.blockstun;
      defender.state = 'hurt';
      defender.push = attacker.facing * move.pushback * 0.5;
      attacker.addMeter(move.meterOnBlock);
      this.spawnParticles(sparkX, sparkY, '#8fd8ff', 7, 260, 12);
      this.hitstop = Math.max(this.hitstop, 2);
      return;
    }
    const damage = Math.max(1, Math.round(move.damage * scale));
    const died = defender.takeDamage(damage);
    const side = this.fighters.indexOf(attacker);
    if (this.combo.side === side && this.combo.timer > 0) this.combo.count += 1;
    else { this.combo.count = 1; this.combo.side = side; }
    this.combo.timer = 55;
    defender.stun = move.hitstun;
    defender.state = 'hurt';
    defender.push = attacker.facing * move.pushback;
    attacker.addMeter(move.meterOnHit);
    defender.addMeter(damage * ROUND.meterForHitTaken);
    const big = damage >= 9;
    this.damageNumbers.push({ x: sparkX, y: sparkY - 18, value: damage, t: 0, colour: big ? '#ffd23e' : '#ffffff', big });
    this.spawnParticles(sparkX, sparkY, big ? '#ffd23e' : '#fff3d6', big ? 16 : 10, big ? 430 : 320, big ? 20 : 14, big ? 1.8 : 1);
    this.hitstop = Math.max(this.hitstop, move.hitstop);
    if (big) this.shake = Math.max(this.shake, 7);
    if (died) {
      defender.state = 'down';
      this.spawnParticles(defender.x, defender.y - 60, '#ffffff', 26, 520, 30, 1.5);
      this.shake = Math.max(this.shake, 10);
      this.flash = Math.max(this.flash, 9);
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

  spawnProjectile(ownerIndex) {
    const fighter = this.fighters[ownerIndex];
    this.projectiles.push({
      x: fighter.x + fighter.facing * (FIGHTER.bodyHalfWidth + 16),
      y: fighter.y - 108,
      vx: fighter.facing * MOVES.special.projectileSpeed * (fighter.colours.projSpeedMul ?? 1),
      owner: ownerIndex,
      colour: fighter.colours.projectile,
      core: fighter.colours.projectileCore,
    });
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

  /** A duel ends: the loser is out, the card goes up. */
  finishDuel(winner, text) {
    this.duelWinner = winner;
    this.endText = text;
    this.phase = 'end';
    this.phaseTime = 0;
    const loser = winner === this.fighters[0] ? this.fighters[1] : this.fighters[0];
    loser.state = 'down';
  }

  /** After the K.O. card: the next teammate steps in, or the match is won. */
  advanceAfterDuel() {
    const winnerSide = this.fighters.indexOf(this.duelWinner);
    const loserSide = 1 - winnerSide;
    if (this.activeIndex[loserSide] + 1 < this.teams[loserSide].length) {
      this.activeIndex[loserSide] += 1;
      this.incomingSide = loserSide;
      this.incomingName = this.teams[loserSide][this.activeIndex[loserSide]].name;
      this.phase = 'next';
      this.phaseTime = 0;
    } else {
      this.winningSide = winnerSide;
      this.matchWinner = this.duelWinner;
      this.matchWinner.state = 'win';
      this.phase = 'matchover';
      this.phaseTime = 0;
    }
  }

  update(commands) {
    this.frame += 1;
    this.updateParticles();
    this.updateDamageNumbers();
    if (this.combo.timer > 0) {
      this.combo.timer -= 1;
      if (this.combo.timer === 0) this.combo.count = 0;
    }
    if (this.shake > 0.2) this.shake *= 0.86; else this.shake = 0;
    if (this.flash > 0) this.flash -= 1;

    // A super cut-in holds the whole world for its beat; when it ends, the
    // held projectile is loosed.
    if (this.cutin) {
      this.cutin.t += 1;
      if (this.cutin.t >= ROUND.cutinFrames) {
        const owner = this.cutin.side;
        this.cutin = null;
        this.spawnProjectile(owner);
      }
      return;
    }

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
      const loser = this.duelWinner === a ? b : a;
      loser.update(NEUTRAL, this.duelWinner);
      if (this.duelWinner) this.duelWinner.update(NEUTRAL, loser);
      if (this.phaseTime >= ROUND.endFrames) this.advanceAfterDuel();
      return;
    }
    if (this.phase === 'next') {
      a.update(NEUTRAL, b);
      b.update(NEUTRAL, a);
      if (this.phaseTime >= ROUND.nextFrames) {
        // The winner claws a little health back, then the new duel opens.
        this.duelWinner.health = Math.min(FIGHTER.maxHealth, this.duelWinner.health + ROUND.duelRecovery);
        this.beginDuel();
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

    // A spent meter first plays its cut-in; the projectile follows it.
    for (const [index, fighter] of this.fighters.entries()) {
      if (fighter.pendingProjectile) {
        fighter.pendingProjectile = false;
        if (!this.cutin) {
          this.cutin = { side: index, t: 0 };
          this.flash = Math.max(this.flash, 6);
        } else {
          this.spawnProjectile(index);
        }
      }
    }
    if (this.cutin) return; // the cut-in starts holding from this frame

    this.checkMelee(a, b);
    this.checkMelee(b, a);
    this.updateProjectiles();
    this.separateBodies();

    if (a.health <= 0 || b.health <= 0) {
      const winner = a.health <= 0 ? b : a;
      this.finishDuel(winner, 'K.O.!');
    } else if (this.timer <= 0) {
      const winner = a.health === b.health ? (a.meter >= b.meter ? a : b) : (a.health > b.health ? a : b);
      this.finishDuel(winner, 'TIME UP');
    }
  }
}
