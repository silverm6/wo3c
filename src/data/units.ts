export type Faction = 'human' | 'orc' | 'undead' | 'elf' | 'other';
export type UnitRole = 'unit' | 'hero';

export interface UnitDef {
  readonly id: UnitId;
  readonly faction: Faction;
  readonly role: UnitRole;
}

const UNIT_IDS = [
  'swordsman',
  'knight',
  'griffin_rider',
  'orc_warrior',
  'bull_warrior',
  'wolf_raider',
  'ghoul',
  'flesh_golem',
  'bone_dragon',
  'elf_archer',
  'panther_rider',
  'rock_giant',
  'treant',
  'paladin',
  'archmage',
  'dwarf_lord',
  'fire_mage',
  'prince_knight',
  'sorceress',
  'holy_paladin',
  'dwarf_warrior',
  'elf_prince',
  'orc_swordmaster',
  'wolf_shaman',
  'bull_chieftain',
  'witch_doctor',
  'orc_warchief',
  'beast_master',
  'death_knight',
  'lich',
  'vampire_lord',
  'scarab_lord',
  'death_king',
  'banshee_queen',
  'necromancer',
  'spider_king',
  'demon_lord',
  'forest_keeper',
  'moon_priestess',
  'demon_hunter',
  'shadow_warden',
  'archdruid',
  'jailer',
  'winged_demon_hunter',
  'raven_mage',
  'sea_witch',
  'pit_fiend',
] as const;

export type UnitId = (typeof UNIT_IDS)[number];

const GROUPS: ReadonlyArray<[Faction, UnitRole, readonly UnitId[]]> = [
  ['human', 'unit', ['swordsman', 'knight', 'griffin_rider']],
  ['orc', 'unit', ['orc_warrior', 'bull_warrior', 'wolf_raider']],
  ['undead', 'unit', ['ghoul', 'flesh_golem', 'bone_dragon']],
  ['elf', 'unit', ['elf_archer', 'panther_rider', 'rock_giant', 'treant']],
  [
    'human',
    'hero',
    [
      'paladin',
      'archmage',
      'dwarf_lord',
      'fire_mage',
      'prince_knight',
      'sorceress',
      'holy_paladin',
      'dwarf_warrior',
      'elf_prince',
    ],
  ],
  ['orc', 'hero', ['orc_swordmaster', 'wolf_shaman', 'bull_chieftain', 'witch_doctor', 'orc_warchief', 'beast_master']],
  [
    'undead',
    'hero',
    [
      'death_knight',
      'lich',
      'vampire_lord',
      'scarab_lord',
      'death_king',
      'banshee_queen',
      'necromancer',
      'spider_king',
      'demon_lord',
    ],
  ],
  [
    'elf',
    'hero',
    ['forest_keeper', 'moon_priestess', 'demon_hunter', 'shadow_warden', 'archdruid', 'jailer', 'winged_demon_hunter'],
  ],
  ['other', 'hero', ['raven_mage', 'sea_witch', 'pit_fiend']],
];

export const UNITS: ReadonlyMap<UnitId, UnitDef> = new Map(
  GROUPS.flatMap(([faction, role, ids]) => ids.map((id) => [id, { id, faction, role }] as const)),
);

export const ALL_UNIT_IDS: readonly UnitId[] = UNIT_IDS;

export function unitModelUrl(id: UnitId): string {
  return `${import.meta.env.BASE_URL}units/${id}.glb`;
}
