import type { CombatStats } from '../rulebook/combat';
import type { EnemyDefinition, EnemyId } from '../rulebook/enemies';
import { UNIT_DEFINITIONS } from '../rulebook/roster';
import type { SquadUnitId } from '../rulebook/squad';
import type { OwnedUnit } from './progression';

export interface MovingEntity extends Positioned {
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
    hpPerTroop: number;
    hp: number;
}

export interface SquadMember extends MovingEntity {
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
}

export interface Enemy extends MovingEntity {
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
}

export interface Orb extends Positioned {
    kind: 'xp' | 'chest';
    amount: number;
    age: number;
}

export interface Reinforcement {
    sides: [ReinforcementOffer, ReinforcementOffer];
    z: number;
    previousZ: number;
}

interface Positioned {
    x: number;
    z: number;
    previousX: number;
    previousZ: number;
}

export type Unit = SquadMember | Enemy;

export type ReinforcementOffer =
    | { kind: 'recruit' | 'add'; unit: SquadUnitId; amount: number }
    | { kind: 'multiply'; unit: SquadUnitId; factor: number };

export type ReinforcementSide = 0 | 1;

export type SimEvent =
    | { kind: 'spawned' | 'died'; unit: Unit }
    | { kind: 'attacked'; attacker: Unit; target: Unit; swingTime: number }
    | { kind: 'fired'; unit: Unit }
    | { kind: 'hit'; target: Unit; attacker: Unit; amount: number; crit: boolean }
    | { kind: 'arced'; from: Unit; to: Unit }
    | { kind: 'blasted'; x: number; z: number; radius: number }
    | { kind: 'collected'; orb: Orb }
    | { kind: 'leveled'; level: number }
    | { kind: 'passedReinforcement'; reinforcement: Reinforcement; side: ReinforcementSide; troopsAdded: number }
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
    return countLiving(group) * group.hpPerTroop;
}

// Enemies have their own HP. Squad troops of one unit type share one HP pool, and whenever it drops to what one troop
// fewer would have at full health, a troop dies: the one that was hit first, then the others in order.
export function damageUnit(unit: Unit, amount: number) {
    if (unit.kind === 'enemy') {
        unit.hp -= amount;
        return;
    }

    const { group } = unit;
    group.hp = Math.max(0, group.hp - amount);
    let living = countLiving(group);
    while (living > 0 && group.hp <= (living - 1) * group.hpPerTroop) {
        const victim = unit.alive ? unit : group.members.find((member) => member.alive)!;
        victim.alive = false;
        living--;
    }
}

// Enemies heal up to their max HP. Squad heals go into the group pool, up to the full HP of its living troops.
export function healUnit(unit: Unit, amount: number) {
    if (unit.kind === 'enemy') {
        unit.hp = Math.min(unit.stats.hp, unit.hp + amount);
        return;
    }

    const { group } = unit;
    const maxHp = groupMaxHp(group);
    group.hp = Math.min(maxHp, group.hp + amount);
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

export function moveByVelocity(items: MovingEntity[], secondsSinceLastUpdate: number) {
    for (const item of items) {
        item.x += item.velocityX * secondsSinceLastUpdate;
        item.z += item.velocityZ * secondsSinceLastUpdate;
    }
}
