// The AI opponent: a small decision maker that re-plans every few frames and
// holds its movement between plans, the way a person holds a direction.
// It approaches, strikes in range, spends a full meter on its projectile,
// and blocks or jumps some of what it can see coming — beatable, but alive.

import { AI, FIGHTER, MOVES } from './config.js';
import { chance } from './random.js';
import { neutralCommand } from './input.js';

export class AiController {
  constructor(random) {
    this.random = random;
    this.think = 0;
    this.held = neutralCommand();
    this.guardUntil = 0;
  }

  command(world, meIndex, frame) {
    const me = world.fighters[meIndex];
    const foe = world.fighters[1 - meIndex];
    const cmd = neutralCommand();
    if (world.phase !== 'fight') return cmd;

    const dist = Math.abs(foe.x - me.x);
    const toward = foe.x > me.x ? 'right' : 'left';
    const away = toward === 'right' ? 'left' : 'right';

    // Guarding is a held decision with its own timer, refreshed by threats.
    if (frame < this.guardUntil) {
      cmd.down = true;
      return cmd;
    }

    // See a threat: an attack winding up in reach, or a projectile closing in.
    const foeReach = FIGHTER.bodyHalfWidth * 2 + (foe.attack ? foe.attack.move.range : 90);
    const attackComing = foe.state === 'attack' && dist <= foeReach + AI.reaction;
    const shot = world.projectiles.find((p) => p.owner !== meIndex);
    const shotComing = shot && Math.sign(shot.vx) === Math.sign(me.x - shot.x) && Math.abs(shot.x - me.x) < 300;
    if ((attackComing || shotComing) && me.canAct) {
      if (chance(this.random, AI.blockChance)) {
        this.guardUntil = frame + 11;
        cmd.down = true;
        return cmd;
      }
      if (chance(this.random, 0.3)) {
        cmd.jump = true;
        cmd[away] = true;
        return cmd;
      }
    }

    this.think -= 1;
    if (this.think <= 0) {
      this.think = AI.thinkEvery;
      this.held = neutralCommand();

      if (!me.canAct) return cmd;

      // Spend a full meter from mid range.
      if (me.meter >= MOVES.special.cost && dist > 200 && dist < 640 && chance(this.random, AI.specialChance)) {
        cmd.special = true;
        return cmd;
      }

      if (dist > 148) {
        // Out of range: mostly close the distance.
        if (chance(this.random, AI.aggression)) {
          this.held[toward] = true;
          if (chance(this.random, AI.jumpChance)) cmd.jump = true;
        } else if (chance(this.random, 0.35)) {
          this.held[away] = true; // a breath of spacing
        }
      } else {
        // In range: strike, mostly light, sometimes heavy, rarely hesitate.
        const roll = this.random();
        if (roll < 0.14) {
          this.guardUntil = frame + 9;
          cmd.down = true;
          return cmd;
        }
        if (roll < 0.2) {
          this.held[away] = true;
        } else if (chance(this.random, AI.heavyChance) && dist > 96) {
          cmd.heavy = true;
          return cmd;
        } else {
          cmd.light = true;
          return cmd;
        }
      }
    }

    cmd.left = this.held.left;
    cmd.right = this.held.right;
    cmd.down = this.held.down;
    return cmd;
  }
}
