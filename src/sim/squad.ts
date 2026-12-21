import { FIELD_HALF_WIDTH, FOLLOW_SPEED_RATIO, FORMATION_WIDTH, SQUAD_SPEED, SQUAD_Z } from '../rulebook/rules';
import { SQUAD_UNIT_IDS, type FormationLine, type SquadUnitId, type StartingSquad } from '../rulebook/squad';
import type { Combat } from './combat';
import { groupMaxHp, isRanged, type Emit, type ReinforcementSide, type SquadGroup, type SquadMember } from './entities';
import { layoutFormation } from './formation';
import type { Progression } from './progression';

export type Squad = ReturnType<typeof createSquad>;

const LINE_ORDER: { [Line in FormationLine]: number } = { front: 0, back: 1, rear: 2 };

export function createSquad(progression: Progression, startingSquad: StartingSquad, emit: Emit) {
    const members: SquadMember[] = [];
    const groups: SquadGroup[] = [];
    let x = 0;
    let steerDirection = 0;
    let lastSteerDirection = 1;
    let halfWidth = 0;
    let depth = 0;

    for (const id of SQUAD_UNIT_IDS) {
        const troops = startingSquad[id] ?? 0;
        if (troops > 0) {
            spawnTroops(id, troops);
        }
    }
    arrangeFormation();

    function enlist(id: SquadUnitId, count: number) {
        spawnTroops(id, count);
        arrangeFormation();
    }

    function troopCount(id: SquadUnitId) {
        return findGroup(id)?.members.length ?? 0;
    }

    // Troops of a group all share its stats object, so updating it in place updates every troop. When HP per troop
    // changes, the group keeps the same health percentage.
    function refreshStats() {
        for (const group of groups) {
            const stats = progression.unitStats(group.ownedUnit);
            group.hp *= stats.hp / group.stats.hp;
            Object.assign(group.stats, stats);
        }
    }

    function spawnTroops(id: SquadUnitId, count: number) {
        const group = findGroup(id) ?? createGroup(id);

        for (let spawned = 0; spawned < count; spawned++) {
            const member: SquadMember = {
                kind: 'squad',
                group,
                stats: group.stats,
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
            group.hp += group.stats.hp;
            emit({ kind: 'spawned', unit: member });
        }
    }

    function findGroup(id: SquadUnitId) {
        return groups.find((group) => group.ownedUnit.id === id);
    }

    function createGroup(id: SquadUnitId) {
        const ownedUnit = progression.recruit(id);
        const stats = progression.unitStats(ownedUnit);
        const group: SquadGroup = { ownedUnit, members: [], stats, hp: 0 };
        groups.push(group);

        return group;
    }

    // The squad moves sideways as steered, without its widest row leaving the field. Each troop walks to its spot in
    // the formation, a bit faster than the squad moves.
    function moveTowardFormation(secondsSinceLastUpdate: number) {
        const maxStep = SQUAD_SPEED * secondsSinceLastUpdate;
        const maxX = Math.max(0, FIELD_HALF_WIDTH - halfWidth);
        const targetX = Math.min(maxX, Math.max(-maxX, x + steerDirection * maxStep));
        x += Math.min(maxStep, Math.max(-maxStep, targetX - x));

        const followSpeed = SQUAD_SPEED * FOLLOW_SPEED_RATIO;
        for (const member of members) {
            const deltaX = x + member.slotX - member.x;
            const deltaZ = SQUAD_Z + member.slotZ - member.z;
            const distance = Math.hypot(deltaX, deltaZ);
            const speedPerDistance =
                distance > 0 ? Math.min(followSpeed, distance / secondsSinceLastUpdate) / distance : 0;
            member.velocityX = deltaX * speedPerDistance;
            member.velocityZ = deltaZ * speedPerDistance;
        }
    }

    // Each group heals a share of its max HP every second, set by its regen rate.
    function regenerate(secondsSinceLastUpdate: number) {
        for (const group of groups) {
            const maxHp = groupMaxHp(group);
            const regenerated = maxHp * group.stats.regenRate * secondsSinceLastUpdate;
            group.hp = Math.min(maxHp, group.hp + regenerated);
        }
    }

    function attackNearestEnemies(secondsSinceLastUpdate: number, combat: Combat) {
        for (const member of members) {
            member.cooldownLeft = Math.max(0, member.cooldownLeft - secondsSinceLastUpdate);
            if (!member.alive || member.cooldownLeft > 0) {
                continue;
            }

            const reach = attackReach(member);
            const target = combat.findTarget(member, reach);
            if (target !== undefined) {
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
                const groupIndex = member.group.members.indexOf(member);
                member.group.members.splice(groupIndex, 1);
                removedCount++;
                emit({ kind: 'died', unit: member });
            }
        }

        if (removedCount > 0) {
            arrangeFormation();
        }
    }

    // Troops are sorted front line first, then back line, then rear, and by unit type within each. The front row can be
    // as wide as the whole field; the rows behind it are narrower.
    function arrangeFormation() {
        const membersByRank = members.toSorted((first, second) => formationRank(first) - formationRank(second));
        const troops = membersByRank.map((member) => ({
            radius: member.stats.radius,
            line: member.group.ownedUnit.definition.formationLine,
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

    function healFully() {
        for (const group of groups) {
            group.hp = groupMaxHp(group);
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
        // Which side the squad is on. In the exact middle, the side it last moved toward.
        get reinforcementSide(): ReinforcementSide {
            return x < 0 || (x === 0 && lastSteerDirection < 0) ? 0 : 1;
        },
        steer(direction: number) {
            steerDirection = direction;
            if (direction !== 0) {
                lastSteerDirection = direction;
            }
        },
        enlist,
        troopCount,
        refreshStats,
        moveTowardFormation,
        regenerate,
        attackNearestEnemies,
        removeDead,
        healFully,
    };
}

// Ranged troops get extra range equal to how far back in the formation they stand.
function attackReach(member: SquadMember) {
    const { range } = member.stats;

    return isRanged(member) ? range - member.slotZ : range;
}

function formationRank(member: SquadMember) {
    const { id, definition } = member.group.ownedUnit;

    return LINE_ORDER[definition.formationLine] * SQUAD_UNIT_IDS.length + SQUAD_UNIT_IDS.indexOf(id);
}
