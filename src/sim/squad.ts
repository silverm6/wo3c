import { FIELD_HALF_WIDTH, FOLLOW_SPEED_RATIO, FORMATION_WIDTH, SQUAD_SPEED, SQUAD_Z } from '../rulebook/rules';
import { SQUAD_UNIT_IDS } from '../rulebook/squad';
import type { Combat } from './combat';
import { groupMaxHp, countLiving, type Emit, type GateSide, type SquadGroup, type SquadMember } from './entities';
import { layoutFormation } from './formation';
import type { Progression } from './progression';

export function createSquad(progression: Progression, emit: Emit) {
    const members: SquadMember[] = [];
    const groups: SquadGroup[] = [];
    let x = 0;
    let direction = 0;
    let lean = 1;
    let halfWidth = 0;
    let depth = 0;

    sync();

    function sync() {
        for (const owned of progression.units) {
            const stats = progression.unitStats(owned);
            const group = groupOf(owned, stats.hp);
            group.hp *= stats.hp / group.bodyHp;
            group.bodyHp = stats.hp;
            for (const member of group.members) {
                member.stats = stats;
            }

            for (let bodies = group.members.length; bodies < owned.bodies; bodies++) {
                const member: SquadMember = {
                    kind: 'squad',
                    owned,
                    group,
                    stats,
                    x,
                    z: SQUAD_Z,
                    previousX: x,
                    previousZ: SQUAD_Z,
                    velocityX: 0,
                    velocityZ: 0,
                    alive: true,
                    cooldown: 0,
                    strike: undefined,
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
        layout();
    }

    function groupOf(owned: SquadGroup['owned'], bodyHp: number) {
        let group = groups.find((candidate) => candidate.owned === owned);
        if (!group) {
            group = { owned, members: [], bodyHp, hp: 0 };
            groups.push(group);
        }

        return group;
    }

    function layout() {
        const ordered = members.toSorted((first, second) => rank(first) - rank(second));
        const bodies = ordered.map((member) => ({
            radius: member.stats.radius,
            front: member.owned.definition.line === 'front',
        }));
        const formation = layoutFormation(bodies, FORMATION_WIDTH, FIELD_HALF_WIDTH * 2);
        ordered.forEach((member, index) => {
            const slot = formation.slots[index]!;
            member.slotX = slot.x;
            member.slotZ = slot.z;
            member.frontRow = slot.firstRow;
        });
        halfWidth = formation.halfWidth;
        depth = formation.depth;
    }

    function move(deltaTime: number) {
        const step = SQUAD_SPEED * deltaTime;
        const limit = Math.max(0, FIELD_HALF_WIDTH - halfWidth);
        const target = Math.min(limit, Math.max(-limit, x + direction * step));
        x += Math.min(step, Math.max(-step, target - x));

        for (const group of groups) {
            const regen = group.members[0]?.stats.regen ?? 0;
            const max = groupMaxHp(group);
            group.hp = Math.min(max, group.hp + max * regen * deltaTime);
        }

        const follow = SQUAD_SPEED * FOLLOW_SPEED_RATIO;
        for (const member of members) {
            const deltaX = x + member.slotX - member.x;
            const deltaZ = SQUAD_Z + member.slotZ - member.z;
            const distance = Math.hypot(deltaX, deltaZ);
            const pace = distance > 0 ? Math.min(follow, distance / deltaTime) / distance : 0;
            member.velocityX = deltaX * pace;
            member.velocityZ = deltaZ * pace;
        }
    }

    function attack(deltaTime: number, combat: Combat) {
        for (const member of members) {
            member.cooldown = Math.max(0, member.cooldown - deltaTime);
            if (!member.alive || member.cooldown > 0) {
                continue;
            }

            const target = combat.findTarget(member, reachOf(member));
            if (target) {
                combat.attack(member, target);
            }
        }
    }

    function resolveDeaths() {
        let fallen = 0;
        for (let index = members.length - 1; index >= 0; index--) {
            const member = members[index]!;
            if (!member.alive) {
                members.splice(index, 1);
                member.group.members.splice(member.group.members.indexOf(member), 1);
                member.owned.bodies--;
                fallen++;
                emit({ kind: 'died', unit: member });
            }
        }

        if (fallen > 0) {
            layout();
        }
    }

    function heal() {
        for (const group of groups) {
            group.hp = countLiving(group) * group.bodyHp;
        }
    }

    return {
        members,
        groups,
        get x() {
            return x;
        },
        get halfWidth() {
            return halfWidth;
        },
        get depth() {
            return depth;
        },
        get side(): GateSide {
            return x < 0 || (x === 0 && lean < 0) ? 0 : 1;
        },
        steer(next: number) {
            direction = next;
            if (next !== 0) {
                lean = next;
            }
        },
        sync,
        move,
        attack,
        resolveDeaths,
        heal,
    };
}

function reachOf(member: SquadMember) {
    const { range } = member.stats;

    return member.owned.definition.attack === 'ranged' ? range - member.slotZ : range;
}

function rank(member: SquadMember) {
    return (
        (member.owned.definition.line === 'front' ? 0 : SQUAD_UNIT_IDS.length) + SQUAD_UNIT_IDS.indexOf(member.owned.id)
    );
}
