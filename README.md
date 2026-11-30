[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/yu101228/neon-dojo/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/yu101228/neon-dojo/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

# NEON DOJO

An original two-player fighting game on a neon rooftop dojo at dusk,
played as a KOF-style 3v3 team battle. TEAM EMBER (EMBER, BLAZE, ONI)
faces TEAM FROST (FROST, GLACIER, YUKI) above a rain-slick city skyline.
One duel at a time: when a fighter falls, the next teammate steps in
after a "NEXT" beat and a fresh 99-second duel opens — READY... GO!
Land hits to build your meter; spend a full meter and the world holds
for a super cut-in — portrait, move name and all — before the projectile
flies. Eliminate all three of the other team to take the roof.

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
| Special (full meter) | H — super | M — super |

Blocking with the guard key negates light hits and reduces heavy and
projectile hits to chip damage. Light attacks are quick with short reach;
heavy attacks are slower, reach further and hit harder. Dealing or taking
damage builds meter; at a full meter the special plays its cut-in and
looses a projectile across the stage. Each of the six fighters stretches
the shared moveset their own way — BLAZE and YUKI are quick and light,
ONI and GLACIER slow and heavy, EMBER and FROST balanced — and the duel
winner keeps their health (plus a small recovery) into the next duel.

After a match, press Enter for a rematch or T for the title screen. Leave
the title screen alone and the dojo runs an AI-vs-AI attract demo.
