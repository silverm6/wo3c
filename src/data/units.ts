export type Faction = 'human' | 'orc' | 'undead' | 'elf' | 'other';
export type UnitRole = 'unit' | 'hero';

export interface UnitDef {
  readonly id: UnitId;
  readonly faction: Faction;
  readonly role: UnitRole;
}

const UNIT_IDS = [
  'Swordsman',
  'Knight',
  'GriffinRider',
  'OrcWarrior',
  'BullWarrior',
  'WolfRaider',
  'Ghoul',
  'FleshGolem',
  'BoneDragon',
  'ElfArcher',
  'PantherRider',
  'RockGiant',
  'Treant',
  'Paladin',
  'Archmage',
  'DwarfLord',
  'FireMage',
  'PrinceKnight',
  'Sorceress',
  'HolyPaladin',
  'DwarfWarrior',
  'ElfPrince',
  'OrcSwordmaster',
  'WolfShaman',
  'BullChieftain',
  'WitchDoctor',
  'OrcWarchief',
  'BeastMaster',
  'DeathKnight',
  'Lich',
  'VampireLord',
  'ScarabLord',
  'DeathKing',
  'BansheeQueen',
  'Necromancer',
  'SpiderKing',
  'DemonLord',
  'ForestKeeper',
  'MoonPriestess',
  'DemonHunter',
  'ShadowWarden',
  'Archdruid',
  'Jailer',
  'WingedDemonHunter',
  'RavenMage',
  'SeaWitch',
  'PitFiend',
] as const;

export type UnitId = (typeof UNIT_IDS)[number];

const GROUPS: ReadonlyArray<[Faction, UnitRole, readonly UnitId[]]> = [
  ['human', 'unit', ['Swordsman', 'Knight', 'GriffinRider']],
  ['orc', 'unit', ['OrcWarrior', 'BullWarrior', 'WolfRaider']],
  ['undead', 'unit', ['Ghoul', 'FleshGolem', 'BoneDragon']],
  ['elf', 'unit', ['ElfArcher', 'PantherRider', 'RockGiant', 'Treant']],
  [
    'human',
    'hero',
    [
      'Paladin',
      'Archmage',
      'DwarfLord',
      'FireMage',
      'PrinceKnight',
      'Sorceress',
      'HolyPaladin',
      'DwarfWarrior',
      'ElfPrince',
    ],
  ],
  ['orc', 'hero', ['OrcSwordmaster', 'WolfShaman', 'BullChieftain', 'WitchDoctor', 'OrcWarchief', 'BeastMaster']],
  [
    'undead',
    'hero',
    [
      'DeathKnight',
      'Lich',
      'VampireLord',
      'ScarabLord',
      'DeathKing',
      'BansheeQueen',
      'Necromancer',
      'SpiderKing',
      'DemonLord',
    ],
  ],
  [
    'elf',
    'hero',
    ['ForestKeeper', 'MoonPriestess', 'DemonHunter', 'ShadowWarden', 'Archdruid', 'Jailer', 'WingedDemonHunter'],
  ],
  ['other', 'hero', ['RavenMage', 'SeaWitch', 'PitFiend']],
];

export const UNITS: ReadonlyMap<UnitId, UnitDef> = new Map(
  GROUPS.flatMap(([faction, role, ids]) => ids.map((id) => [id, { id, faction, role }] as const)),
);

export const ALL_UNIT_IDS: readonly UnitId[] = UNIT_IDS;

// Model files are snake_case (e.g. BansheeQueen -> banshee_queen.glb).
const toSnakeCase = (s: string): string => s.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();

export const unitModelUrl = (id: UnitId): string =>
  `${import.meta.env.BASE_URL}units/${toSnakeCase(id)}.glb`;
