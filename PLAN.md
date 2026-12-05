# Game plan

An endless top-down shooter. Hordes march down the screen while you steer a squad left and right
along the bottom. Survive as long as you can and chase a high score. The run ends when the whole squad is dead.

## Core loop

- Squad: sits near the bottom in formation, melee in front and ranged behind. Melee units only stand in the
  first row; any that do not fit wait in reserve and step forward when a front unit dies. The keyboard moves the
  squad left and right, and units attack whatever is in range on their own. Each unit type shares one health pool:
  every time it loses one troop's worth, a troop dies.
- The line: enemies never cross the line in front of the squad's first row. Melee enemies fight only the first
  row, so the front line tanks for the rows behind. Ranged enemies stop short and shoot any unit.
- Reinforcements: every so often an offer scrolls down the lane, split into two halves: +N troops of an owned
  type, ×N an owned type, or +N of a new type. N grows with time played. The half
  the squad stands in when the offer reaches the line is applied
- XP orbs: a dying enemy pops out a gem that flies into the squad.
- Level-ups: the game pauses and offers 3 cards.
- Spawning: packs of one enemy type, back to back; later every wave is two packs, one per half of the lane.
  Difficulty rises with time played: bigger packs, tougher enemies and heavier types. A random boss arrives every
  2.5 minute

## Upgrades

- Card kinds:
    - Item for one unit type: raises one stat of that type.
    - Item for the whole squad ("Global"): about half the per-unit amount, for every type. Some globals add a
      mechanic instead of a plain stat (chain lightning, thorns, death blasts, executes, extra shots, bigger
      reinforcements, frenzy). Their bonus damage never triggers life steal or further procs.
- Upgrades have diminishing returns.

## Counters

Every unit has a damage type and an armor type:

|        | Light | Medium | Heavy | Fortified |
| ------ | ----- | ------ | ----- | --------- |
| Normal | 100%  | 150%   | 100%  | 70%       |
| Pierce | 200%  | 75%    | 100%  | 35%       |
| Siege  | 100%  | 50%    | 100%  | 150%      |
| Magic  | 125%  | 75%    | 200%  | 35%       |

Armor follows WC# III, so no unit is immune to small hits.

Every one-sided squad has a wave that beats it:

| Squad is mostly…          | Dies to…                    |
| ------------------------- | --------------------------- |
| Big, slow hitters         | Swarms                      |
| Small ranged pierce units | Armored waves, enemy splash |
| No front line             | Fast runners                |
| Melee                     | Flyers, ranged enemies      |
| All splash                | Bosses                      |
