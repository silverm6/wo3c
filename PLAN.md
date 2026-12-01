# Game plan

An endless top-down shooter. Hordes march down the screen while you steer a squad left and right
along the bottom. Survive as long as you can and chase a high score. The run ends when the whole squad is dead.

## Core loop

- **Squad:** sits near the bottom in formation, melee in front and ranged behind. Melee units only ever stand in
  the first row, which may be as wide as the field; any that do not fit wait in reserve behind the ranged rows
  and step forward when a front unit dies. The keyboard slides it left and
  right. Units attack whatever is in range on their own. A ranged unit's range counts from the squad's
  front line, not from its own row, so rows deep in a big squad still reach the enemies at the line. Each unit type shares one health pool, the sum of its
  living bodies, with one health bar over the group: a hit on any body comes off the pool, and every time the pool
  loses one body's worth, the body that took the hit dies and the bar rescales to the bodies left (three archers
  lose one at 66% and the next at 50% of the rescaled bar). A unit that dies is gone for good; only gates add bodies.
  Nothing revives a unit. When the last unit dies the run ends with your score.
- **The line:** enemies can never cross the line in front of the squad's first row. Melee enemies fight only the
  first row, so the front line tanks and the rows behind are safe from melee until it falls. Ranged enemies stop at
  85% of their range and shoot any unit. There are no lives and nothing walks past.
- **Gates:** the squad gets new units the mobile-game way. Every `GATE_INTERVAL` seconds a gate spawns at the top
  and scrolls down the lane at `GATE_SPEED`, through the enemies. It is split into a left and a right half, each with
  a different offer, picked at random from every offer that applies, weighted by the unit type's gate `weight` (1, Rock Giants 0.7): **+N** bodies of an owned unit type, **×2** an owned type (once it has at least
  `MULTIPLY_MIN_BODIES`), or **+N** of a new unit type while a unit slot is free. N is the type's
  `perPick` and grows with time played (`gateBodies`). A unit type's `gate` rules can cap N and rule out ×2:
  Rock Giants always come one at a time and never get a ×2 gate. When the gate reaches the squad's line, the half the squad
  is standing in (by its center, or the way it last steered when dead center) is applied, so picking a gate means
  sliding the squad out of the fight's best spot. The squad never grows past `MAX_SQUAD_BODIES`; no gates spawn
  while it is full. All the knobs are in `src/rulebook/gates.ts`, the sim in `src/sim/gates.ts`, the panels in
  `src/screens/battle/gate_views.ts`: each half lies flat on the ground and the two fill the
  squad's movement lane with a small gap between them. Gates play the Warcraft III rescue sound.
- **Test battle:** the main menu's second button. It starts with 2 Archers and, instead of the director, sends a
  pack of 3 opening enemies every 10 s with no bosses; gates, XP and cards work as usual. Battles are defined in
  `src/rulebook/battles.ts` (`endless` is the normal run), and `createFixedWaves` in `src/sim/director.ts` runs the
  test waves.
- **XP orbs:** a dying enemy pops out an orb that flies straight into the squad a moment later. Nothing is ever
  lost and there is nothing to steer for (`ORB_POP_TIME`, `ORB_PULL_SPEED`).
- **Level-ups:** the game pauses and offers 3 cards.
- **Spawning:** packs, back to back. From `DOUBLE_PACKS_AT` (30 s, around when the second gate lands) every wave is
  two packs side by side, each in its own half of the lane. A pack is one enemy type, at least 6 bodies and up to 40, spawned together at
  the top. The next pack spawns as soon as the current one has marched `PACK_GAP` down the field or is wiped out,
  so packs follow each other in a steady stream and several are on the field at once. Difficulty rises with time played, by `DIFFICULTY_PER_MINUTE` for the first 2 minutes and 1.3× that after (`LATE_RAMP`): packs get
  bigger, enemy health and damage grow, and heavier types only appear once a full pack of them is affordable. Mob
  enemies have reduced health (`ENEMY_HP_SCALE`); bosses have their own scales. A random boss arrives every 2.5
  minutes and drops a chest of 1–3 free picks. All the knobs are in `src/rulebook/difficulty.ts`.
- **Enemy roster:** 27 regular types in `src/rulebook/enemies.ts`, from murlocs (threat 0.8) to doom guards
  (threat 13), each pack picking uniformly among the types it can afford. For the first `OPENING_TIME` (60 s) packs
  only pick from `OPENING_ENEMIES` (ghouls and orc peons), so a run always opens on orcs and ghouls. Their models are Warcraft III units
  converted by `pnpm units` (`scripts/import_units.ts`): it reads each MDX model from a local install's MPQs and writes
  a GLB with the conventions in `assets/units/models.md` (bone hierarchy, one visibility morph target per geoset,
  team colour baked red, clips renamed Stand, Walk, Death and Attack N). `pnpm models <ids>` then optimizes them.

## Upgrades

- **Slots:** up to 5 unit types and 5 global upgrades. Once the unit slots fill, gates only offer types you own, and
  once the global slots fill, cards only upgrade what you own, so a build has to commit.
- **Offers:** every card that applies is equally likely; there are no offer weights.
- **Card kinds:** cards never add units; that is the gates' job. Cards train every unit type the squad has
  recruited, including types whose bodies have all died, so a type can be built up before a gate refills it.
    - **Item for one unit type**: every unit type has its own item per stat it can train, named after the
      fitting Warcraft III item, research or ability and never shared with another unit type or a squad item
      (`items` in `src/rulebook/squad.ts`). For example Footmen get Iron Forged Swords, Gloves of Haste, Periapt of
      Vitality and Iron Plating; Archers get Strength of the Moon, Slippers of Agility and Goblin Night Scope.
    - **Item for the whole squad**, always a different item from the per-unit one: Warsong Battle Drums (damage),
      Ancient Janggo of Endurance (attack speed), Lion Horn of Stormwind (armor), Improved Bows (range, ranged units only, offered only when the squad has one), Inferno Stone (splash),
      Assassin's Blade (crit), Orb of Corruption (armor penetration), Tome of Experience (XP), Scourge Bone Chimes
      (life steal), Ring of Regeneration (health regen), Orb of Frost (hits slow enemies). Health is only ever
      raised per unit type. A squad item gives roughly half of what the matching per-unit item gives, because
      it applies to everyone. Cards label them "Global".
    - **Unique upgrade** for one unit type, up to 3 times each, offered once the unit's items are maxed out:
      Marksmanship (Archers, crit), Defend (Footmen, less damage from ranged attacks), Animal War Training (Knights,
      health and armor), War Club (Rock Giants, damage and splash), Storm Hammers (Griffin Riders, bounces), Moon
      Glaive (Huntresses, +1 bounce and damage; glaives bounce twice by default, each bounce doing 85% of the hit before it), Pulverize (Taurens, splash), Nature's Blessing (Treants, regen and
      armor).
- **Attack speed** has diminishing returns: the attack rate is `1 + 1.5 × bonus / (bonus + 1.5)`, so it can never
  pass 2.5× however much is stacked.
- **Rarity:** each card rolls common to legendary, which scales its numbers.

## Counters

Every unit has a damage type and an armor type:

|        | Light | Medium | Heavy | Fortified |
| ------ | ----- | ------ | ----- | --------- |
| Normal | 100%  | 150%   | 100%  | 70%       |
| Pierce | 200%  | 75%    | 100%  | 35%       |
| Siege  | 100%  | 50%    | 100%  | 150%      |
| Magic  | 125%  | 75%    | 200%  | 35%       |

A hit does `hit × multiplier ÷ (1 + 0.06 × armor)`, the Warcraft III formula: each point of armor is worth 6% more
effective health, and armor pushed below zero by armor penetration adds damage (`2 − 0.94^−armor`), so
no unit is ever immune to small hits (flat armor used to make Rock Giants and Knights shrug off swarms). Overkill is
what makes slow, heavy hits lose to swarms. On top of that, attacks have a shape (single target,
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
4. **Game UI** (built, needs a real-time play-test): `src/screens/battle/` has the HUD (XP bar, score, time,
   owned squad item slots as icon tiles), the card picker, and a game over screen with a
   high score saved in `localStorage`. Escape opens a pause menu (`pause_menu.tsx`: Resume, Restart, Menu) that
   suspends the sim; it does not open over the card picker or the game over screen. Stats use the glyphs in `stat_icon.tsx`. Cards and item slots show placeholder
   Warcraft III icons from `assets/icons/`, pulled out of a local install by `pnpm icons`
   (`scripts/import_icons.ts`, with its own MPQ reader in `scripts/mpq.ts`). They are looked up in
   `src/screens/battle/icons.ts`, which carries the TODO to replace them with original art.
   The ground in the battle and the menu is Warcraft III tile terrain (`src/render/terrain.ts`): a grid of tiles,
   each corner picks a tile type, and the tileset's corner-blend cells are layered so types meet along ragged edges,
   with random variation cells mixed in. The battle lane is dirt and the sides are grass with rock patches. The dirt
   lane is exactly the walkable zone (`FIELD_HALF_WIDTH`): it is 7 tiles wide, so its edge falls mid-tile and the
   ragged blend between dirt and grass is centered on the walkable edge. The
   placeholder Lordaeron Summer tiles are packed into `assets/terrain/` by `pnpm terrain`
   (`scripts/import_terrain.ts`), and `terrain.ts` carries the TODO to replace them.
   The battle's render stage (`battle_stage.ts`: field, markers, particles, numbers and one hidden sample of every
   model) is built once at startup and parked while in the menu, so its shaders are compiled before the menu shows
   and never again. Babylon frees a shader when its last mesh is disposed, which used to cost a 600 ms freeze in
   Firefox on Play. A loading screen (`src/ui/loading_screen.tsx`) covers that startup work: it counts models as
   they load, then shows "Compiling shaders" until the first frame is ready.
5. **Juice** (built, needs a real-time play-test): `src/screens/battle/effects.ts` turns sim events into effects. Floating
   damage numbers (`src/render/damage_numbers.ts`), glow particles for crits, deaths and the level-up burst
   (`src/render/particles.ts`), hit flashes on the unit models, orbs that fly into the squad on pickup, camera shake,
   a red flash when a squad unit dies, and sounds. The sounds are placeholder Warcraft III
   samples in `assets/sfx/`, pulled out of a local install by `pnpm sounds` (`scripts/import_sounds.ts`; the MPQ
   reader in `scripts/mpq.ts` and `scripts/mpq_audio.ts` is our own). `src/audio/sfx.ts` loads them at startup,
   picks a random take and pitch per play, and carries the TODO to replace them. Each enemy type and each squad unit type plays
   its own Warcraft III death sound (`src/audio/death_sounds.ts`). Every unit has a `weapon`
   (blade, axe, club, claw, arrow, glaive, hammer, boulder, frost) and `src/audio/weapon_sounds.ts` maps it to a
   launch sound, played when a projectile is released, and an impact sound, played on each hit. Every projectile is
   drawn with its Warcraft III missile (arrow, glaive, hammer, boulder, frost shard): `pnpm missiles` exports each
   one's mesh and texture to `assets/missiles/`, and `src/render/missiles.ts` draws them turned to face their
   flight (the glaive spins instead). Health bars follow the Warcraft III look: black border, and a fill that goes
   from green through yellow to red as health drops. When the tab is hidden the sim stops ticking and the audio is
   suspended. One `Sfx` is created at startup
   and shared through the screen context. Volume and mute (`src/audio/audio_settings.ts`) are saved in
   `localStorage` and set from the sound control in the bottom right corner (`src/ui/sound_control.tsx`), which
   shows on every screen.
6. **Crowd rendering** (started): unit models are recycled through one `UnitPool` (`src/render/unit_views.ts`)
   shared by the menu and the battle. A dead unit's model goes back to the pool and the next spawn of that model
   reuses it, so a pack spawning or dying never clones or tears down models in one frame, and the battle stage
   pre-fills 8 per model, one per frame, while the menu runs. Mouse picking is off (the game is keyboard only)
   and unit meshes are not pickable. Animations are baked (`src/render/animation_bake.ts`): the first time a
   model is used, its walk, stand, death and attack clips are sampled at `BAKE_FPS` into one float texture of
   bone matrices per frame, plus the per-frame geoset visibility weights (morph target influences). Each unit
   then plays its clip on the GPU through its own `BakedVertexAnimationManager`; the CPU only sets the clip
   time and the visibility weights. Bones are unlinked from their transform nodes and the cloned animation
   groups are disposed, so no skeleton is animated on the CPU any more. Next, only if swarms still run slow:
   draw every copy of a unit type as thin instances of one mesh, so a type costs one draw call.
7. **Polish** (not started).

Update the statuses here when a step moves.
