# Game plan

An endless top-down shooter. Hordes march down the screen while you steer a squad left and right
along the bottom. Survive as long as you can and chase a high score. The run ends when the whole squad is dead.

## Core loop

- **Squad:** sits near the bottom in formation, melee in front and ranged behind. Melee units only stand in the
  first row; any that do not fit wait in reserve behind the ranged rows and step forward when a front unit dies.
  Rock Giants always stand in the last row, behind the reserve.
  The keyboard slides it left and right, and units attack whatever is in range on their own. Ranged range counts
  from the squad's front line, so deep rows still reach. Each unit type shares one health pool with one bar: every
  time the pool loses one body's worth, a body dies. Nothing revives a unit; only gates add bodies.
- **The line:** enemies never cross the line in front of the squad's first row. Melee enemies fight only the first
  row, so the front line tanks for the rows behind. Ranged enemies stop at 85% of their range and shoot any unit.
- **Gates:** every `GATE_INTERVAL` a gate scrolls down the lane, split into two halves with different offers: **+N**
  bodies of an owned type, **×2** an owned type, or **+N** of a new type while a unit slot is free. N grows with
  time played, and a type's gate rules can cap N or rule out ×2 (Rock Giants come one at a time and are offered
  rarely). Call to Arms adds to N. The half the squad
  stands in when the gate reaches the line is applied, so picking a gate means leaving the fight's best spot. No
  gates spawn while the squad is at `MAX_SQUAD_BODIES`.
- **XP orbs:** a dying enemy pops out a gem that flies into the squad a moment later. Nothing is ever lost and
  there is nothing to steer for.
- **Level-ups:** the game pauses and offers 3 cards.
- **Spawning:** packs of one enemy type, 6 to 40 bodies, back to back; the next spawns once the current one has
  marched `PACK_GAP` or is wiped out. From 30 s every wave is two packs, one per half of the lane. Difficulty rises
  with time played, faster after 2 minutes: bigger packs, more enemy health and damage, and heavier types once a
  full pack of them is affordable. A random boss arrives every 2.5 minutes and drops a chest of 1–3 free picks.
- **Enemy roster:** 27 types, from murlocs to doom guards, each pack picking uniformly among the types it can
  afford. The first minute only sends ghouls and orc peons.

## Upgrades

- **Slots:** up to 5 unit types and 5 global upgrades. Once slots fill, gates and cards only offer what you own, so
  a build has to commit.
- **Offers:** every card that applies is equally likely. Each card rolls a rarity, common to legendary, which
  scales its numbers.
- **Card kinds:** cards never add units; that is the gates' job. They train every recruited type, even one whose
  bodies have all died.
    - **Item for one unit type:** its own Warcraft III–named item per stat, never shared with another type.
    - **Item for the whole squad** ("Global"): a different item giving about half the per-unit amount. Health is
      only ever raised per unit type. Besides plain stats, some globals add a mechanic: Orb of Lightning (chance to
      arc 60% of a hit to a nearby enemy), Spiked Barricades (reflect melee damage), Orb of Fire (slain enemies
      blast their neighbours for a share of their health), Orb of Death (execute non-boss enemies below a health
      threshold, capped at 25%), Barrage (ranged chance of an extra shot), Call to Arms (more bodies from gates)
      and Unholy Frenzy (more damage as a unit type loses health). Their bonus damage never triggers life steal or
      further procs, except that a blast kill can set off another blast.
    - **Unique upgrade** for one unit type, up to 3 times, offered once its items are maxed.
- **Attack speed** has diminishing returns, `1 + 1.5 × bonus / (bonus + 1.5)`, capping at 2.5×.
- **Life steal on splash:** splash hits heal at a quarter of the life steal rate, and one strike's splash never heals
  more than its main hit.
- **Rock Giants** are deliberately weak per pick: their items and War Club give 35% less than other types'.

## Counters

Every unit has a damage type and an armor type:

|        | Light | Medium | Heavy | Fortified |
| ------ | ----- | ------ | ----- | --------- |
| Normal | 100%  | 150%   | 100%  | 70%       |
| Pierce | 200%  | 75%    | 100%  | 35%       |
| Siege  | 100%  | 50%    | 100%  | 150%      |
| Magic  | 125%  | 75%    | 200%  | 35%       |

A hit does `hit × multiplier ÷ (1 + 0.06 × armor)`, the Warcraft III formula, so no unit is immune to small hits;
negative armor adds damage (`2 − 0.94^−armor`). Overkill is what makes slow, heavy hits lose to swarms. Attacks also
have a shape: single target, splash, cleave, pass-through or bounce.

Every one-sided squad has a wave that beats it:

| Squad is mostly…          | Dies to…                    |
| ------------------------- | --------------------------- |
| Big, slow hitters         | Swarms                      |
| Small ranged pierce units | Armored waves, enemy splash |
| No front line             | Fast runners                |
| Melee                     | Flyers, ranged enemies      |
| All splash                | Bosses                      |

## Placeholder assets

Unit models, icons, sounds, music, missiles, terrain tiles and props are Warcraft III assets pulled from a local
install by the `pnpm units | icons | sounds | music | missiles | terrain | props` scripts. They must be replaced with original art
before the game is shared; each loader carries a TODO.

## Build plan

1. **Data split** (done): all numbers live in `src/rulebook/`.
2. **Headless combat sim** (done): `src/sim/`, tested, never imports Babylon.
3. **Game screen** (built, needs a real-time play-test): swing timing and balance still need a pass at full speed.
4. **Game UI** (built, needs a real-time play-test): HUD, card picker, pause menu, game over with high score.
5. **Juice** (built, needs a real-time play-test): damage numbers, particles, hit flashes, camera shake, sounds, and
   music (the Human 1–3 themes, shuffled with a crossfade between tracks).
6. **Crowd rendering** (started): pooled unit models and GPU-baked animations. Next, only if swarms still run slow:
   draw every copy of a unit type as thin instances of one mesh.
7. **Polish** (started): XP gems are done. The battlefield has raised banks and rolling hills outside the flat lane,
   with trees, rocks, grass tufts and battle debris scattered on them. The light follows the boss clock: afternoon,
   then a low red dusk after the first boss and a blue night after the second, which lasts for the rest of the run,
   with blob shadows following the sun. Next: a proper chest pickup, lasting battle scars, and tiles that shift with
   each boss.

Update the statuses here when a step moves.
