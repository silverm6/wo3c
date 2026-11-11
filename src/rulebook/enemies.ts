import { ghoul } from '@/rulebook/units/ghoul';
import { grunt } from '@/rulebook/units/grunt';
import { raider } from '@/rulebook/units/raider';
import { tauren } from '@/rulebook/units/tauren';
import { abomination } from '@/rulebook/units/abomination';
import { frostWyrm } from '@/rulebook/units/frost_wyrm';
import { gryphon } from '@/rulebook/units/gryphon';
import { ranger } from '@/rulebook/units/ranger';
import { pitLord } from '@/rulebook/units/pit_lord';
import { lichKing } from '@/rulebook/units/lich_king';
import { demonLord } from '@/rulebook/units/demon_lord';
import type { EnemyDefinition } from '@/rulebook/enemy';

export type { EnemyDefinition };

const enemies = {
    ghoul,
    grunt,
    raider,
    tauren,
    abomination,
    frost_wyrm: frostWyrm,
    gryphon,
    ranger,
    pit_lord: pitLord,
    lich_king: lichKing,
    demon_lord: demonLord,
};

export type EnemyId = keyof typeof enemies;
export const ENEMIES: Record<EnemyId, EnemyDefinition> = enemies;
