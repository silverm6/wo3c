import type { CombatStats } from '@/rulebook/combat';
import { ENEMIES, type EnemyDefinition } from '@/rulebook/enemies';
import { SQUAD_UNITS } from '@/rulebook/squad';
import type { OwnedUnit } from '@/sim/progression';

export interface Moving {
    x: number;
    z: number;
    previousX: number;
    previousZ: number;
    velocityX: number;
    velocityZ: number;
}

export interface Strike {
    target: Unit | undefined;
    x: number;
    z: number;
    damage: number;
    crit: boolean;
    timeLeft: number;
}

export interface SquadMember {
    kind: 'squad';
    owned: OwnedUnit;
    stats: CombatStats;
    hp: number;
    cooldown: number;
    strike: Strike | undefined;
    slotX: number;
    slotZ: number;
    frontRow: boolean;
    x: number;
    z: number;
    previousX: number;
    previousZ: number;
    velocityX: number;
    velocityZ: number;
}

export interface Enemy {
    kind: 'enemy';
    definition: EnemyDefinition;
    stats: CombatStats;
    hp: number;
    cooldown: number;
    strike: Strike | undefined;
    slowBy: number;
    slowFor: number;
    pack: number;
    x: number;
    z: number;
    previousX: number;
    previousZ: number;
    velocityX: number;
    velocityZ: number;
}

export type Unit = SquadMember | Enemy;

export interface Orb {
    kind: 'xp' | 'chest';
    value: number;
    age: number;
    x: number;
    z: number;
    previousX: number;
    previousZ: number;
}

export type SimEvent =
    | { kind: 'spawned' | 'died'; unit: Unit }
    | { kind: 'attacked'; unit: Unit; target: Unit; swing: number }
    | { kind: 'fired'; unit: Unit }
    | { kind: 'hit'; unit: Unit; source: Unit; amount: number; crit: boolean }
    | { kind: 'collected'; orb: Orb }
    | { kind: 'leveled'; level: number }
    | { kind: 'defeated' };

export type Emit = (event: SimEvent) => void;

export const MAX_RADIUS = Math.max(
    ...[...Object.values(SQUAD_UNITS), ...Object.values(ENEMIES)].map((definition) => definition.stats.radius),
);

export function definitionOf(unit: Unit) {
    return unit.kind === 'enemy' ? unit.definition : unit.owned.definition;
}

export function advance(items: Moving[], deltaTime: number) {
    for (const item of items) {
        item.previousX = item.x;
        item.previousZ = item.z;
        item.x += item.velocityX * deltaTime;
        item.z += item.velocityZ * deltaTime;
    }
}
