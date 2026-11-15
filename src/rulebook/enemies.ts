import { ghoul } from '@/rulebook/enemies/ghoul';
import { grunt } from '@/rulebook/enemies/grunt';
import { raider } from '@/rulebook/enemies/raider';
import { tauren } from '@/rulebook/enemies/tauren';
import { abomination } from '@/rulebook/enemies/abomination';
import { frostWyrm } from '@/rulebook/enemies/frost_wyrm';
import { gryphon } from '@/rulebook/enemies/gryphon';
import { ranger } from '@/rulebook/enemies/ranger';
import { pitLord } from '@/rulebook/enemies/pit_lord';
import { lichKing } from '@/rulebook/enemies/lich_king';
import { demonLord } from '@/rulebook/enemies/demon_lord';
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
