import { FIELD_HALF_WIDTH, FOLLOW_SPEED_RATIO, FORMATION_WIDTH, SQUAD_SPEED, SQUAD_Z } from '@/rulebook/rules';
import { SQUAD_UNIT_IDS } from '@/rulebook/squad';
import type { Combat } from '@/sim/combat';
import type { Emit, SquadMember } from '@/sim/entities';
import { layoutFormation } from '@/sim/formation';
import type { Progression } from '@/sim/progression';

export function createSquad(progression: Progression, emit: Emit) {
    const members: SquadMember[] = [];
    let x = 0;
    let direction = 0;
    let halfWidth = 0;
    let depth = 0;

    sync();

    function sync() {
        for (const owned of progression.units) {
            const stats = progression.unitStats(owned);
            let bodies = 0;
            for (const member of members) {
                if (member.owned === owned) {
                    bodies++;
                    member.hp *= stats.hp / member.stats.hp;
                    member.stats = stats;
                }
            }

            for (; bodies < owned.bodies; bodies++) {
                const member: SquadMember = {
                    kind: 'squad',
                    owned,
                    stats,
                    x,
                    z: SQUAD_Z,
                    previousX: x,
                    previousZ: SQUAD_Z,
                    velocityX: 0,
                    velocityZ: 0,
                    hp: stats.hp,
                    cooldown: 0,
                    strike: undefined,
                    slotX: 0,
                    slotZ: 0,
                    frontRow: false,
                };
                members.push(member);
                emit({ kind: 'spawned', unit: member });
            }
        }
        layout();
    }

    function layout() {
        const ordered = members.toSorted((first, second) => rank(first) - rank(second));
        const formation = layoutFormation(
            ordered.map((member) => ({ radius: member.stats.radius, front: member.owned.definition.line === 'front' })),
            FORMATION_WIDTH,
            FIELD_HALF_WIDTH * 2,
        );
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

        const follow = SQUAD_SPEED * FOLLOW_SPEED_RATIO;
        for (const member of members) {
            const { hp, regen } = member.stats;
            member.hp = Math.min(hp, member.hp + hp * regen * deltaTime);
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
            if (member.hp <= 0 || member.cooldown > 0) {
                continue;
            }

            const target = combat.findTarget(member, member.stats.range);
            if (target) {
                combat.attack(member, target);
            }
        }
    }

    function resolveDeaths() {
        let fallen = 0;
        for (let index = members.length - 1; index >= 0; index--) {
            const member = members[index]!;
            if (member.hp <= 0) {
                members.splice(index, 1);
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
        for (const member of members) {
            member.hp = member.stats.hp;
        }
    }

    return {
        members,
        get x() {
            return x;
        },
        get halfWidth() {
            return halfWidth;
        },
        get depth() {
            return depth;
        },
        steer(next: number) {
            direction = next;
        },
        sync,
        move,
        attack,
        resolveDeaths,
        heal,
    };
}

function rank(member: SquadMember) {
    return (
        (member.owned.definition.line === 'front' ? 0 : SQUAD_UNIT_IDS.length) + SQUAD_UNIT_IDS.indexOf(member.owned.id)
    );
}
