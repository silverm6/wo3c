# Game plan

An endless top-down shooter. Hordes march down the screen while you steer a squad left and right
along the bottom. Survive as long as you can on 3 lives and chase a high score.

## Core loop

- **Squad:** sits near the bottom in formation, melee in front and ranged behind. The keyboard slides it left and
  right. Units attack whatever is in range on their own. They can die, and they come back after a few seconds.
- **Enemies:** march down. Every enemy walks up to the squad and stops there to fight; ranged enemies and flyers also
  shoot on the way in, so melee units can always reach them.
- **Lives:** an enemy that gets past the bottom costs a life (bosses cost more) and clears the screen. After 3 lives,
  the run ends with your score.
- **XP orbs:** enemies drop orbs that drift down. Anything within the squad's pickup radius is collected; anything that
  falls off the bottom is lost. That makes you choose between holding where the danger is and sliding over for
  orbs.
- **Level-ups:** the game pauses and offers 3 cards.
- **Spawning:** there are no fixed waves. Packs of a random enemy type arrive at random, and a difficulty value that
  rises with time played makes packs bigger and more frequent and grows enemy health, damage and armor. The first two
  packs are easy: a few of the weakest enemy, hitting for less. Everything after them is at full strength. The field never
  stays empty: once the last enemy is gone, the next pack arrives within half a second. A random boss
  arrives every 2.5 minutes and drops a chest of 1–3 free picks.

## Upgrades

- **Slots:** up to 5 unit types and 5 global upgrades. Once they fill, cards only upgrade what you own, so a build has
  to commit.
- **Card kinds:**
    - **Recruit** a new unit type.
    - **Reinforce** a unit type with one more batch of bodies.
    - **Train** a unit type: more damage, attack speed, health, armor, range, splash or
      bounces.
    - **Global:** damage, attack speed, health, armor, range, splash, crit, armor penetration, pickup radius, XP gain,
      squad speed or respawn time, for the whole squad.
- **Rarity:** each card rolls common to legendary, which scales its numbers.

## Counters

Every unit has a damage type and an armor type:

|        | Light | Medium | Heavy | Fortified |
| ------ | ----- | ------ | ----- | --------- |
| Normal | 100%  | 150%   | 100%  | 70%       |
| Pierce | 200%  | 75%    | 100%  | 35%       |
| Siege  | 100%  | 50%    | 100%  | 150%      |
| Magic  | 125%  | 75%    | 200%  | 35%       |

A hit does `max(10% of the hit, hit × multiplier − armor)`. Flat armor is what makes many small hits lose to armored
waves, and overkill is what makes slow, heavy hits lose to swarms. On top of that, attacks have a shape (single target,
splash, cleave, pass-through, bounce).

Every one-sided squad has a wave that beats it:

| Squad is mostly…          | Dies to…                    |
| ------------------------- | --------------------------- |
| Big, slow hitters         | Swarms                      |
| Small ranged pierce units | Armored waves, enemy splash |
| No front line             | Fast runners                |
| Melee                     | Flyers, ranged enemies      |
| All splash                | Bosses                      |

## Build plan

1. **Data split** (done): stats, enemies, upgrades, difficulty and rules in `src/rulebook/`.
2. **Headless combat sim** (done): `src/sim/`, with tests in `src/sim/__tests__/`. Never imports Babylon.
3. **Game screen** (built, needs a real-time play-test): `src/screens/battle/`. Camera, keyboard controls, enemies,
   projectiles, orbs, attack and death animations, health bars, and Play wired up. An attack lands (or releases its
   projectile) partway through the swing: each unit has a `swing` time and the hit comes at `STRIKE_POINT` of it, with
   the attack clip stretched to match. Each unit definition has a `scale` for its model. Checked only in slow motion
   so far, so swing timing and balance still need a pass at full speed.
4. **Game UI** (built, needs a real-time play-test): `src/screens/battle/` has the HUD (XP bar, lives, score, time,
   owned unit and global slots as icon tiles), the card picker, and a game over screen with a
   high score saved in `localStorage`. Stats use the glyphs in `stat_icon.tsx`. Units still show a placeholder letter in cards and
   slots until the official unit icons are added.
5. **Juice** (built, needs a real-time play-test): `src/screens/battle/effects.ts` turns sim events into effects. Floating
   damage numbers (`src/render/damage_numbers.ts`), glow particles for crits, deaths, respawns and the level-up burst
   (`src/render/particles.ts`), hit flashes on the unit models, orbs that fly into the squad on pickup, camera shake,
   a red flash when a life is lost, and sounds. The sounds are synthesized in `src/audio/sfx.ts`, so there are no
   sound files yet and no volume or mute setting.
6. **Crowd rendering** (optional, only if swarms run slow): bake each unit type's animations into a vertex
   animation texture and draw every copy of a type at once. Only `src/render/unit_views.ts` changes.
7. **Polish** (not started).

Update the statuses here when a step moves.
