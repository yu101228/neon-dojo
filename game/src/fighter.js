// One fighter: position, physics, the move state machine and stun timers.
// Fighters never decide hits themselves — the world reads their attack state
// and applies results — so this file is pure motion and timing.

import { FIELD, FIGHTER, MOVES, STEP } from './config.js';

export class Fighter {
  constructor(colours, startX, facing) {
    this.colours = colours;
    this.name = colours.name;
    this.homeX = startX;
    this.facing = facing;         // 1 faces right, -1 faces left
    this.reset();
  }

  reset() {
    this.x = this.homeX;
    this.y = FIELD.groundY;       // y is the feet
    this.vy = 0;
    this.push = 0;                // knockback velocity, decays every frame
    this.health = FIGHTER.maxHealth;
    this.meter = 0;
    this.state = 'idle';          // idle | walk | crouch | attack | hurt | down | win
    this.stateTime = 0;           // frames spent in the current state
    this.attack = null;           // { kind, move, hasHit } while attacking
    this.stun = 0;                // frames of hitstun/blockstun left
    this.guarding = false;        // holding block this frame
    this.crouching = false;
    this.flash = 0;               // hurt-flash frames left
    this.pendingProjectile = false;
    this.animTime = 0;
    this.roundWins = 0;
  }

  get grounded() {
    return this.y >= FIELD.groundY;
  }

  get busy() {
    return this.state === 'attack' || this.state === 'hurt' || this.state === 'down' || this.state === 'win';
  }

  /** Can this fighter act on a fresh command right now? */
  get canAct() {
    return this.grounded && !this.busy && this.stun <= 0;
  }

  isBlocking() {
    return this.grounded && this.guarding && this.state !== 'attack' && this.state !== 'hurt' && this.state !== 'down';
  }

  addMeter(amount) {
    this.meter = Math.max(0, Math.min(FIGHTER.maxMeter, this.meter + amount));
  }

  /** Apply a landed hit's damage; returns true when this hit knocks out. */
  takeDamage(amount) {
    this.health = Math.max(0, this.health - amount);
    this.flash = 7;
    return this.health <= 0;
  }

  startAttack(kind) {
    const move = MOVES[kind];
    if (kind === 'special') {
      if (this.meter < move.cost) return false;
      this.meter -= move.cost;
    }
    this.state = 'attack';
    this.stateTime = 0;
    this.attack = { kind, move, hasHit: false };
    return true;
  }

  /** The frame window in which the current attack can connect. */
  attackActive() {
    if (!this.attack) return false;
    const { startup, active } = this.attack.move;
    return this.stateTime >= startup && this.stateTime < startup + active;
  }

  /** Where the striking limb reaches this frame, as an x coordinate. */
  strikeX() {
    return this.x + this.facing * (FIGHTER.bodyHalfWidth + this.attack.move.range);
  }

  update(cmd, opponent) {
    this.animTime += STEP;
    this.stateTime += 1;
    if (this.flash > 0) this.flash -= 1;
    this.guarding = Boolean(cmd.down) && this.grounded;
    this.crouching = this.guarding && this.canAct;

    // Gravity and landing.
    if (!this.grounded || this.vy < 0) {
      this.vy += FIGHTER.gravity * STEP;
      this.y += this.vy * STEP;
      if (this.y >= FIELD.groundY) {
        this.y = FIELD.groundY;
        this.vy = 0;
      }
    }

    // Knockback slide.
    if (Math.abs(this.push) > 1) {
      this.x += this.push * STEP;
      this.push *= 0.8;
    } else {
      this.push = 0;
    }

    if (this.state === 'down' || this.state === 'win') return;

    // Stun runs the show until it expires.
    if (this.stun > 0) {
      this.stun -= 1;
      if (this.state !== 'hurt') this.state = 'hurt';
      if (this.stun <= 0 && this.grounded) this.state = 'idle';
      return;
    }
    if (this.state === 'hurt') this.state = 'idle';

    // Attack timeline.
    if (this.state === 'attack' && this.attack) {
      const move = this.attack.move;
      const total = move.startup + move.active + move.recovery;
      if (this.attack.kind === 'special' && this.stateTime === move.startup) {
        this.pendingProjectile = true;
      }
      if (this.stateTime < move.startup + 2 && this.grounded) {
        this.x += this.facing * (move.lunge ?? 0) * STEP;
      }
      if (this.stateTime >= total) {
        this.state = 'idle';
        this.attack = null;
      }
      return;
    }

    if (!this.grounded) return; // airborne: drift only, no new actions

    // Face the opponent whenever free to do so.
    if (opponent && opponent.x !== this.x) {
      this.facing = opponent.x > this.x ? 1 : -1;
    }

    // Fresh actions.
    if (cmd.light && this.startAttack('light')) return;
    if (cmd.heavy && this.startAttack('heavy')) return;
    if (cmd.special && this.startAttack('special')) return;
    if (cmd.jump) {
      this.vy = FIGHTER.jumpVelocity;
      this.y += this.vy * STEP;
      return;
    }

    // Locomotion (each character flavour stretches the shared speeds).
    let dir = 0;
    if (cmd.left) dir -= 1;
    if (cmd.right) dir += 1;
    if (this.crouching) {
      this.state = 'crouch';
    } else if (dir !== 0) {
      const toward = dir === this.facing;
      const speed = (toward ? FIGHTER.walkSpeed : FIGHTER.walkBackSpeed) * (this.colours.speedMul ?? 1);
      this.x += dir * speed * STEP;
      this.state = 'walk';
    } else {
      this.state = 'idle';
    }

    this.x = Math.max(FIELD.minX, Math.min(FIELD.maxX, this.x));
  }
}
