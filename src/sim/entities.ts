import type { CombatStats } from '../rulebook/combat';
import type { EnemyDefinition, EnemyId } from '../rulebook/enemies';
import { UNIT_DEFINITIONS } from '../rulebook/roster';
import type { SquadUnitId } from '../rulebook/squad';
import type { OwnedUnit } from './progression';

export interface Positioned {
    x: number;
    z: number;
    previousX: number;
    previousZ: number;
}

export interface MovingEntity {
    x: number;
    z: number;
    previousX: number;
    previousZ: number;
    velocityX: number;
    velocityZ: number;
}

export interface Aim {
    target: Unit | undefined;
    x: number;
    z: number;
}

export interface PendingStrike {
    aim: Aim;
    damage: number;
    crit: boolean;
    timeLeft: number;
}

export interface SquadGroup {
    ownedUnit: OwnedUnit;
    members: SquadMember[];
    hpPerBody: number;
    hp: number;
}

export interface SquadMember {
    kind: 'squad';
    ownedUnit: OwnedUnit;
    group: SquadGroup;
    stats: CombatStats;
    alive: boolean;
    cooldownLeft: number;
    pendingStrike: PendingStrike | undefined;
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
    cooldownLeft: number;
    pendingStrike: PendingStrike | undefined;
    slowAmount: number;
    slowTimeLeft: number;
    packId: number;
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
    amount: number;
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
    | { kind: 'attacked'; attacker: Unit; target: Unit; swingTime: number }
    | { kind: 'fired'; unit: Unit }
    | { kind: 'hit'; target: Unit; attacker: Unit; amount: number; crit: boolean }
    | { kind: 'arced'; from: Unit; to: Unit }
    | { kind: 'blasted'; x: number; z: number; radius: number }
    | { kind: 'collected'; orb: Orb }
    | { kind: 'leveled'; level: number }
    | { kind: 'passedGate'; gate: Gate; side: GateSide; bodiesAdded: number }
    | { kind: 'defeated' };

export type Emit = (event: SimEvent) => void;

const UNIT_RADII = UNIT_DEFINITIONS.map((definition) => definition.stats.radius);
export const MAX_UNIT_RADIUS = Math.max(...UNIT_RADII);

export function isAlive(unit: Unit) {
    return unit.kind === 'enemy' ? unit.hp > 0 : unit.alive;
}

export function countLiving(group: SquadGroup) {
    let living = 0;
    for (const member of group.members) {
        if (member.alive) {
            living++;
        }
    }

    return living;
}

export function groupMaxHp(group: SquadGroup) {
    return countLiving(group) * group.hpPerBody;
}

export function damageUnit(unit: Unit, amount: number) {
    if (unit.kind === 'enemy') {
        unit.hp -= amount;
        return;
    }

    const { group } = unit;
    group.hp = Math.max(0, group.hp - amount);
    let living = countLiving(group);
    if (living > 0 && group.hp <= (living - 1) * group.hpPerBody) {
        unit.alive = false;
        living--;
    }

    for (const member of group.members) {
        if (living === 0 || group.hp > (living - 1) * group.hpPerBody) {
            break;
        }
        if (member.alive) {
            member.alive = false;
            living--;
        }
    }
}

export function healUnit(unit: Unit, amount: number) {
    if (unit.kind === 'enemy') {
        unit.hp = Math.min(unit.stats.hp, unit.hp + amount);
        return;
    }

    const { group } = unit;
    group.hp = Math.min(groupMaxHp(group), group.hp + amount);
}

export function definitionOf(unit: Unit) {
    return unit.kind === 'enemy' ? unit.definition : unit.ownedUnit.definition;
}

export function savePreviousPositions(items: Positioned[]) {
    for (const item of items) {
        item.previousX = item.x;
        item.previousZ = item.z;
    }
}

export function moveByVelocity(items: MovingEntity[], deltaTime: number) {
    for (const item of items) {
        item.x += item.velocityX * deltaTime;
        item.z += item.velocityZ * deltaTime;
    }
}
