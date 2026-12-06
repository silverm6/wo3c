import { FIELD_HALF_WIDTH, FOLLOW_SPEED_RATIO, FORMATION_WIDTH, SQUAD_SPEED, SQUAD_Z } from '../rulebook/rules';
import { SQUAD_UNIT_IDS, type FormationLine } from '../rulebook/squad';
import { removeItem } from '../util/remove_item';
import type { Combat } from './combat';
import {
    groupMaxHp,
    countLiving,
    type Emit,
    type ReinforcementSide,
    type SquadGroup,
    type SquadMember,
} from './entities';
import { layoutFormation } from './formation';
import type { Progression } from './progression';

export function createSquad(progression: Progression, emit: Emit) {
    const members: SquadMember[] = [];
    const groups: SquadGroup[] = [];
    let x = 0;
    let steerDirection = 0;
    let lastSteerDirection = 1;
    let halfWidth = 0;
    let depth = 0;

    syncWithProgression();

    // Applies the latest stats to every troop. When HP per troop changes, the group's current HP scales by the same
    // ratio, keeping its health percentage. Missing troops are added at full HP, then the formation is rebuilt.
    function syncWithProgression() {
        for (const ownedUnit of progression.units) {
            const stats = progression.unitStats(ownedUnit);
            const group = findOrCreateGroup(ownedUnit, stats.hp);

            group.hp *= stats.hp / group.hpPerTroop;
            group.hpPerTroop = stats.hp;
            for (const member of group.members) {
                member.stats = stats;
            }

            for (let troops = group.members.length; troops < ownedUnit.troops; troops++) {
                const member: SquadMember = {
                    kind: 'squad',
                    ownedUnit,
                    group,
                    stats,
                    x,
                    z: SQUAD_Z,
                    previousX: x,
                    previousZ: SQUAD_Z,
                    velocityX: 0,
                    velocityZ: 0,
                    alive: true,
                    cooldownLeft: 0,
                    pendingStrike: undefined,
                    slotX: 0,
                    slotZ: 0,
                    frontRow: false,
                };
                members.push(member);
                group.members.push(member);
                group.hp += stats.hp;
                emit({ kind: 'spawned', unit: member });
            }
        }

        arrangeFormation();
    }

    function findOrCreateGroup(ownedUnit: SquadGroup['ownedUnit'], hpPerTroop: number) {
        let group = groups.find((candidate) => candidate.ownedUnit === ownedUnit);
        if (!group) {
            group = { ownedUnit, members: [], hpPerTroop, hp: 0 };
            groups.push(group);
        }

        return group;
    }

    // Troops are sorted by formation line (front, back, rear), then by roster order, and laid out in rows up to
    // FORMATION_WIDTH wide. The front row can span the whole field.
    function arrangeFormation() {
        const membersByRank = members.toSorted((first, second) => formationRank(first) - formationRank(second));
        const troops = membersByRank.map((member) => ({
            radius: member.stats.radius,
            line: member.ownedUnit.definition.formationLine,
        }));
        const formation = layoutFormation(troops, FORMATION_WIDTH, FIELD_HALF_WIDTH * 2);

        membersByRank.forEach((member, index) => {
            const slot = formation.slots[index]!;
            member.slotX = slot.x;
            member.slotZ = slot.z;
            member.frontRow = slot.frontRow;
        });

        halfWidth = formation.halfWidth;
        depth = formation.depth;
    }

    // The squad center moves with the steering at SQUAD_SPEED, kept where its widest row stays inside the field. Each
    // troop heads for its slot at up to 1.6 times SQUAD_SPEED without overshooting.
    function moveTowardFormation(deltaTime: number) {
        const maxStep = SQUAD_SPEED * deltaTime;
        const maxX = Math.max(0, FIELD_HALF_WIDTH - halfWidth);
        const targetX = Math.min(maxX, Math.max(-maxX, x + steerDirection * maxStep));
        x += Math.min(maxStep, Math.max(-maxStep, targetX - x));

        const followSpeed = SQUAD_SPEED * FOLLOW_SPEED_RATIO;
        for (const member of members) {
            const deltaX = x + member.slotX - member.x;
            const deltaZ = SQUAD_Z + member.slotZ - member.z;
            const distance = Math.hypot(deltaX, deltaZ);
            const speedPerDistance = distance > 0 ? Math.min(followSpeed, distance / deltaTime) / distance : 0;
            member.velocityX = deltaX * speedPerDistance;
            member.velocityZ = deltaZ * speedPerDistance;
        }
    }

    // Each group heals its regenRate share of its max HP per second.
    function regenerate(deltaTime: number) {
        for (const group of groups) {
            const regenRate = group.members[0]?.stats.regenRate ?? 0;
            const maxHp = groupMaxHp(group);
            group.hp = Math.min(maxHp, group.hp + maxHp * regenRate * deltaTime);
        }
    }

    function attackNearestEnemies(deltaTime: number, combat: Combat) {
        for (const member of members) {
            member.cooldownLeft = Math.max(0, member.cooldownLeft - deltaTime);
            if (!member.alive || member.cooldownLeft > 0) {
                continue;
            }

            const reach = attackReach(member);
            const target = combat.findTarget(member, reach);
            if (target) {
                combat.startAttack(member, target);
            }
        }
    }

    function removeDead() {
        let removedCount = 0;
        for (let index = members.length - 1; index >= 0; index--) {
            const member = members[index]!;
            if (!member.alive) {
                members.splice(index, 1);
                removeItem(member.group.members, member);
                member.ownedUnit.troops--;
                removedCount++;
                emit({ kind: 'died', unit: member });
            }
        }

        if (removedCount > 0) {
            arrangeFormation();
        }
    }

    function healFully() {
        for (const group of groups) {
            group.hp = countLiving(group) * group.hpPerTroop;
        }
    }

    return {
        members,
        groups,
        get x() {
            return x;
        },
        get depth() {
            return depth;
        },
        // The side the squad's center is on. At exactly 0 it is the side it last steered toward.
        get reinforcementSide(): ReinforcementSide {
            return x < 0 || (x === 0 && lastSteerDirection < 0) ? 0 : 1;
        },
        steer(direction: number) {
            steerDirection = direction;
            if (direction !== 0) {
                lastSteerDirection = direction;
            }
        },
        syncWithProgression,
        moveTowardFormation,
        regenerate,
        attackNearestEnemies,
        removeDead,
        healFully,
    };
}

// Ranged troops get range plus how far their slot is behind the squad line. Melee troops use plain range.
function attackReach(member: SquadMember) {
    const { range } = member.stats;

    return member.ownedUnit.definition.attack === 'ranged' ? range - member.slotZ : range;
}

function formationRank(member: SquadMember) {
    const lineOrder: { [Line in FormationLine]: number } = { front: 0, back: 1, rear: 2 };

    return (
        lineOrder[member.ownedUnit.definition.formationLine] * SQUAD_UNIT_IDS.length +
        SQUAD_UNIT_IDS.indexOf(member.ownedUnit.id)
    );
}
