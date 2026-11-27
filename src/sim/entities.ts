import type { CombatStats } from '@/rulebook/combat';
import { ENEMIES, type EnemyDefinition, type EnemyId } from '@/rulebook/enemies';
import { SQUAD_UNITS, type SquadUnitId } from '@/rulebook/squad';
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

export interface SquadGroup {
    owned: OwnedUnit;
    members: SquadMember[];
    bodyHp: number;
    hp: number;
}

export interface SquadMember {
    kind: 'squad';
    owned: OwnedUnit;
    group: SquadGroup;
    stats: CombatStats;
    alive: boolean;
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
    id: EnemyId;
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

export type GateOffer =
    | { kind: 'recruit' | 'add'; unit: SquadUnitId; amount: number }
    | { kind: 'multiply'; unit: SquadUnitId; factor: number };

export type GateSide = 0 | 1;

export interface Gate {
    sides: [GateOffer, GateOffer];
    z: number;
    previousZ: number;
}

export type SimEvent =
    | { kind: 'spawned' | 'died'; unit: Unit }
    | { kind: 'attacked'; unit: Unit; target: Unit; swing: number }
    | { kind: 'fired'; unit: Unit }
    | { kind: 'hit'; unit: Unit; source: Unit; amount: number; crit: boolean }
    | { kind: 'collected'; orb: Orb }
    | { kind: 'leveled'; level: number }
    | { kind: 'gated'; gate: Gate; side: GateSide; added: number }
    | { kind: 'defeated' };

export type Emit = (event: SimEvent) => void;

export const MAX_RADIUS = Math.max(
    ...[...Object.values(SQUAD_UNITS), ...Object.values(ENEMIES)].map((definition) => definition.stats.radius),
);

export function isAlive(unit: Unit) {
    return unit.kind === 'enemy' ? unit.hp > 0 : unit.alive;
}

export function livingIn(group: SquadGroup) {
    let living = 0;
    for (const member of group.members) {
        if (member.alive) {
            living++;
        }
    }

    return living;
}

export function groupMaxHp(group: SquadGroup) {
    return livingIn(group) * group.bodyHp;
}

export function wound(unit: Unit, amount: number) {
    if (unit.kind === 'enemy') {
        unit.hp -= amount;
        return;
    }

    const { group } = unit;
    group.hp = Math.max(0, group.hp - amount);
    let living = livingIn(group);
    if (living > 0 && group.hp <= (living - 1) * group.bodyHp) {
        unit.alive = false;
        living--;
    }

    for (const member of group.members) {
        if (living === 0 || group.hp > (living - 1) * group.bodyHp) {
            break;
        }
        if (member.alive) {
            member.alive = false;
            living--;
        }
    }
}

export function mend(unit: Unit, amount: number) {
    if (unit.kind === 'enemy') {
        unit.hp = Math.min(unit.stats.hp, unit.hp + amount);
        return;
    }

    const { group } = unit;
    group.hp = Math.min(groupMaxHp(group), group.hp + amount);
}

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
