[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/yu101228/neon-dojo/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/yu101228/neon-dojo/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

# NEON DOJO

An original two-player fighting game on a neon rooftop dojo at dusk.
EMBER, a crimson fire fighter, faces FROST, a cyan ice fighter, above a
rain-slick city skyline. Land hits to build your meter, spend a full meter
on a projectile special, and take the best of 3 rounds before the
99-second clock runs out.

Play it in any desktop browser from the static files in `game/` — no build
step, no network. For local play, `node serve.ts` serves the game at
http://localhost:8080.

## Modes

- **1P vs AI** — press `1` on the title screen. The AI approaches, strikes,
  blocks, jumps and spends its meter.
- **2P versus** — press `2`. Two players, one keyboard.

## Controls

| Action | Player 1 (EMBER) | Player 2 (FROST) |
| --- | --- | --- |
| Move | A / D | Arrow Left / Right |
| Jump | W | Arrow Up |
| Guard / crouch | S | Arrow Down |
| Light attack | F | K |
| Heavy attack | G | L |
| Special (full meter) | H — fireball | M — ice shard |

Blocking with the guard key negates light hits and reduces heavy and
projectile hits to chip damage. Light attacks are quick with short reach;
heavy attacks are slower, reach further and hit harder. Dealing or taking
damage builds meter; at a full meter the special looses a projectile
across the stage.

After a match, press Enter for a rematch or T for the title screen. Leave
the title screen alone and the dojo runs an AI-vs-AI attract demo.
