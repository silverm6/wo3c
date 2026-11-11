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

interface Body extends Moving {
    stats: CombatStats;
    hp: number;
    cooldown: number;
}

export interface SquadMember extends Body {
    kind: 'squad';
    owned: OwnedUnit;
    slotX: number;
    slotZ: number;
    respawnIn: number;
}

export interface Enemy extends Body {
    kind: 'enemy';
    definition: EnemyDefinition;
}

export type Unit = SquadMember | Enemy;

export interface Orb {
    kind: 'xp' | 'chest';
    value: number;
    x: number;
    z: number;
    previousZ: number;
}

export type SimEvent =
    | { kind: 'spawned' | 'died' | 'removed' | 'respawned'; unit: Unit }
    | { kind: 'hit'; unit: Unit; amount: number; crit: boolean };

export type Emit = (event: SimEvent) => void;

export const MAX_RADIUS = Math.max(
    ...[...Object.values(SQUAD_UNITS), ...Object.values(ENEMIES)].map((definition) => definition.stats.radius),
);

export function modelOf(unit: Unit) {
    return unit.kind === 'enemy' ? unit.definition.model : unit.owned.definition.model;
}

export function advance(items: Moving[], deltaTime: number) {
    for (const item of items) {
        item.previousX = item.x;
        item.previousZ = item.z;
        item.x += item.velocityX * deltaTime;
        item.z += item.velocityZ * deltaTime;
    }
}

export function removeAt<T>(list: T[], index: number) {
    list[index] = list.at(-1) as T;
    list.pop();
}
