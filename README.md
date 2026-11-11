# War of the Three Crowns

Top-down browser shooter built with Babylon.js, TypeScript and Vite.

## Setup

```bash
pnpm install
pnpm models     # optimize assets/units/*.glb -> public/units/ (run again after changing models)
pnpm dev        # http://localhost:5173
```

## How it fits together

- A **screen** is `{ tick, render, dispose }`. `main.ts` keeps one active screen; `setScreen` disposes the old one.
- The loop runs `tick` at a fixed 30 Hz and `render` every frame with `alpha` (0-1) for smoothing between ticks.
- `sim/` never imports Babylon. It updates numbers; `render/` reads them.
- Sim units are plain objects (`sim/entities.ts`). `render/unit_views.ts` keeps one model per unit, and the sim reports
  spawns, deaths and removals through `onEvent`.
- `rulebook/` holds the tunable tables: unit and enemy stats, upgrades, waves and general rules.
- UI overlays (menu, HUD) are Solid components.

## Game plan

An endless top-down shooter for phones, in portrait. Hordes march down the screen while you drag a squad left and right
along the bottom. Survive as many waves as you can on 3 lives and chase a high score.

### Core loop

- **Squad:** sits near the bottom in formation, melee in front and ranged behind. Drag anywhere to slide it left and
  right. Units attack whatever is in range on their own. They can die, and they come back after a few seconds.
- **Enemies:** march down. Melee enemies that reach the squad stop and fight; ranged enemies and flyers shoot.
- **Lives:** an enemy that gets past the bottom costs a life (bosses cost more) and clears the screen. After 3 lives,
  the run ends with your score.
- **XP orbs:** enemies drop orbs that drift down. Anything within the squad's pickup radius is collected; anything that
  falls off the bottom is lost. That makes the thumb choose between holding where the danger is and sliding over for
  orbs.
- **Level-ups:** the game pauses and offers 3 cards.
- **Waves:** about 30 seconds each, each with a theme (swarm, armored, runners, air, ranged). The next wave's theme shows
  ahead of time. A boss every 5 waves drops a chest of 1–3 free picks. Enemy health, damage, armor and numbers grow
  every wave.

### Upgrades

- **Slots:** up to 5 unit types and 5 global upgrades. Once they fill, cards only upgrade what you own, so a build has
  to commit.
- **Card kinds:**
  - **Recruit** a new unit type.
  - **Train** a unit type: one more batch of bodies, or more damage, attack speed, health, armor, range, splash or
    bounces.
  - **Global:** damage, attack speed, health, armor, range, splash, crit, armor penetration, pickup radius, XP gain,
    squad speed or respawn time, for the whole squad.
  - **Evolve:** a max-level unit type plus its matching global becomes a stronger version, e.g. archers plus armor
    penetration shoot arrows that pass through everything in a line.
- **Rarity:** each card rolls common to legendary, which scales its numbers.
- **Reroll, skip, banish:** a few charges of each per run. Banish removes a card from the pool for the rest of the run.

### Counters

Every unit has a damage type and an armor type:

|        | Light | Medium | Heavy | Fortified |
| ------ | ----- | ------ | ----- | --------- |
| Normal | 100%  | 150%   | 100%  | 70%       |
| Pierce | 200%  | 75%    | 100%  | 35%       |
| Siege  | 100%  | 50%    | 100%  | 150%      |
| Magic  | 125%  | 75%    | 200%  | 35%       |

A hit does `max(10% of the hit, hit × multiplier − armor)`. Flat armor is what makes many small hits lose to armored
waves, and overkill is what makes slow, heavy hits lose to swarms. On top of that, attacks have a shape (single target,
splash, cleave, pass-through, bounce), and melee can't hit flyers.

Every one-sided squad has a wave that beats it:

| Squad is mostly…          | Dies to…                    |
| ------------------------- | --------------------------- |
| Big, slow hitters         | Swarms                      |
| Small ranged pierce units | Armored waves, enemy splash |
| No front line             | Fast runners                |
| Melee                     | Flyers, ranged enemies      |
| All splash                | Bosses                      |

### Build plan

1. **Data split** (done): stats, enemies, upgrades, waves and rules in `src/rulebook/`. Model display fields (scale, the
   frame where an attack lands) come with the game screen.
2. **Headless combat sim** (in progress): `src/sim/`, with tests in `src/sim/__tests__/`.
3. **Balance tool:** `pnpm balance` plays runs without graphics using bots with fixed habits (only archers, only big
   units, only melee, a sensible mix) over many seeds, and prints the wave where each one dies. Target: one-sided builds
   die around wave 10–15, good mixes reach 25+.
4. **Game screen:** camera, drag controls, formation, enemies, projectiles, orbs, attack and death animations, health
   bars, circles under the squad, and the Play button wired up.
5. **Crowd rendering:** bake each unit type's animations into a vertex animation texture and draw every copy of a type
   at once, so swarm waves run on phones.
6. **Game UI:** XP bar, the 3-card picker with rarity, reroll/skip/banish, owned slots, next-wave preview, lives, score,
   and game over with a saved high score.
7. **Juice:** orb pickups, level-up burst, hit flashes, damage numbers, death bursts, screen shake and sounds.
