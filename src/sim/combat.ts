import {
    CHAIN_DAMAGE_RATIO,
    CHAIN_RANGE,
    CRIT_MULTIPLIER,
    DEATH_BURST_RADIUS,
    MULTISHOT_RANGE,
    SPLASH_LIFESTEAL_SHARE,
    STRIKE_SWING_FRACTION,
    effectiveSwingTime,
} from '../rulebook/combat';
import { BOUNCE_FALLOFF, BOUNCE_RANGE, RETARGET_RANGE, SLOW_DURATION } from '../rulebook/rules';
import { damageAfterArmor } from './damage';
import {
    isAlive,
    isRanged,
    MAX_UNIT_RADIUS,
    groupMaxHp,
    healGroup,
    damageUnit,
    type Aim,
    type Emit,
    type Enemy,
    type MovingEntity,
    type SquadMember,
    type PendingStrike,
    type Unit,
} from './entities';
import { createSpatialGrid } from './grid';
import type { Rng } from './rng';

export type Combat = ReturnType<typeof createCombat>;

interface Projectile extends MovingEntity {
    source: Unit;
    crit: boolean;
    speed: number;
    alreadyHit: Unit[];
    aim: Aim;
    damage: number;
    timeToLive: number;
    bouncesLeft: number;
}

export function createCombat(rng: Rng, squad: SquadMember[], enemies: Enemy[], emit: Emit) {
    const projectileLifetime = 10;
    const maxSlow = 0.6;

    const grids = { squad: createSpatialGrid<Unit>(), enemy: createSpatialGrid<Unit>() };
    const projectiles: Projectile[] = [];
    const nearbyScratch: Unit[] = [];
    const splashScratch: Unit[] = [];
    const chainScratch: Unit[] = [];

    function rebuildGrids() {
        grids.squad.rebuild(squad);
        grids.enemy.rebuild(enemies);
    }

    function findTarget(unit: Unit, reach: number) {
        return closestFoe(unit, unit.x, unit.z, reach + unit.stats.radius);
    }

    // A critical hit doubles the damage. Squad units with frenzy deal more damage the more of their group's max HP is
    // missing: with 20% frenzy and half the HP gone, 10% more. The hit lands partway into the swing.
    function startAttack(source: Unit, target: Unit) {
        const { stats } = source;
        const crit = rng.next() < stats.critChance;
        const frenzyBonus = source.kind === 'squad' ? stats.frenzy * missingHealthShare(source) : 0;
        const damage = stats.damage * (crit ? CRIT_MULTIPLIER : 1) * (1 + frenzyBonus);
        const swingTime = effectiveSwingTime(stats);

        source.cooldownLeft = stats.attackCooldown;
        source.pendingStrike = {
            aim: { target, x: target.x, z: target.z },
            damage,
            crit,
            timeLeft: swingTime * STRIKE_SWING_FRACTION,
        };
        emit({ kind: 'attacked', attacker: source, target, swingTime });
    }

    // A strike is released once its timer runs out. If the attacker dies first, the strike is dropped.
    function tickStrikes(secondsSinceLastUpdate: number) {
        for (const group of [squad, enemies]) {
            for (const unit of group) {
                const { pendingStrike } = unit;
                if (pendingStrike === undefined) {
                    continue;
                }

                pendingStrike.timeLeft -= secondsSinceLastUpdate;
                trackTarget(pendingStrike.aim);
                const alive = isAlive(unit);
                if (alive && pendingStrike.timeLeft > 0) {
                    continue;
                }

                unit.pendingStrike = undefined;
                if (alive) {
                    releaseStrike(unit, pendingStrike);
                }
            }
        }
    }

    function tickProjectiles(secondsSinceLastUpdate: number) {
        for (let index = projectiles.length - 1; index >= 0; index--) {
            const projectile = projectiles[index]!;
            projectile.timeToLive -= secondsSinceLastUpdate;
            if (projectile.timeToLive <= 0 || !flyHoming(projectile, secondsSinceLastUpdate)) {
                projectiles.splice(index, 1);
            }
        }
    }

    // Melee units hit right away. Ranged units fire a projectile, and with multishot can fire a second one at another
    // foe near the target.
    function releaseStrike(source: Unit, strike: PendingStrike) {
        const { stats } = source;
        const { aim, damage, crit } = strike;
        if (!isRanged(source)) {
            hitWithSplash(source, damage, crit, aim.target, aim.x, aim.z);
            return;
        }

        const seeksOnRelease = stats.retargets !== 'never';
        updateAim(source, aim, seeksOnRelease);
        emit({ kind: 'fired', unit: source });
        launchProjectile(source, aim, damage, crit);
        if (stats.multishotChance > 0 && rng.next() < stats.multishotChance) {
            fireExtraShot(source, aim, damage, crit);
        }
    }

    function fireExtraShot(source: Unit, aim: Aim, damage: number, crit: boolean) {
        const skip = aim.target === undefined ? [] : [aim.target];

        const extraTarget = closestFoe(source, aim.x, aim.z, MULTISHOT_RANGE, skip);
        if (extraTarget !== undefined) {
            launchProjectile(source, { target: extraTarget, x: extraTarget.x, z: extraTarget.z }, damage, crit);
        }
    }

    function launchProjectile(source: Unit, aim: Aim, damage: number, crit: boolean) {
        const { stats } = source;
        const speed = stats.projectileSpeed;

        const deltaX = aim.x - source.x;
        const deltaZ = aim.z - source.z;
        const length = Math.hypot(deltaX, deltaZ);
        const distance = length === 0 ? 1 : length;

        const alreadyHit: Unit[] = [];
        projectiles.push({
            source,
            crit,
            speed,
            alreadyHit,
            aim,
            x: source.x,
            z: source.z,
            previousX: source.x,
            previousZ: source.z,
            velocityX: (deltaX / distance) * speed,
            velocityZ: (deltaZ / distance) * speed,
            damage,
            timeToLive: projectileLifetime,
            bouncesLeft: stats.bounceCount,
        });
    }

    // Flies toward the target. If the target dies, units that retarget in flight switch to a new one it hasn't hit yet.
    // On arrival it hits that spot with splash, even if the target is gone. If it can bounce, it then jumps to the
    // closest nearby foe it hasn't hit yet, losing 15% damage each bounce.
    function flyHoming(projectile: Projectile, secondsSinceLastUpdate: number) {
        const { source, aim } = projectile;
        const seeksInFlight = source.stats.retargets === 'inFlight';
        updateAim(source, aim, seeksInFlight, projectile.alreadyHit);

        const deltaX = aim.x - projectile.x;
        const deltaZ = aim.z - projectile.z;
        const distance = Math.hypot(deltaX, deltaZ);
        if (distance - (aim.target?.stats.radius ?? 0) > projectile.speed * secondsSinceLastUpdate) {
            projectile.velocityX = (deltaX / distance) * projectile.speed;
            projectile.velocityZ = (deltaZ / distance) * projectile.speed;
            projectile.x += projectile.velocityX * secondsSinceLastUpdate;
            projectile.z += projectile.velocityZ * secondsSinceLastUpdate;
            return true;
        }

        const { target } = aim;
        hitWithSplash(source, projectile.damage, projectile.crit, target, aim.x, aim.z);
        if (target === undefined || projectile.bouncesLeft <= 0) {
            return false;
        }

        projectile.damage *= BOUNCE_FALLOFF;
        projectile.alreadyHit.push(target);
        aim.target = closestFoe(source, aim.x, aim.z, BOUNCE_RANGE, projectile.alreadyHit);
        projectile.x = aim.x;
        projectile.z = aim.z;
        projectile.bouncesLeft--;

        return aim.target !== undefined;
    }

    // Keeps aiming at the target while it lives. If it died and a new one is sought, switches to the closest living foe
    // near where it was.
    function updateAim(source: Unit, aim: Aim, seeksNewTarget: boolean, skip?: Unit[]) {
        trackTarget(aim);

        if (aim.target === undefined && seeksNewTarget) {
            aim.target = closestFoe(source, aim.x, aim.z, RETARGET_RANGE, skip);
            trackTarget(aim);
        }
    }

    // The main target takes full damage and can set off a lightning arc. With splash, every other foe touching the
    // splash area around the impact takes part of the damage. Lifesteal heals from the main hit plus a quarter of the
    // splash damage, but the splash part never heals more than the main hit.
    function hitWithSplash(
        source: Unit,
        damage: number,
        crit: boolean,
        primary: Unit | undefined,
        x: number,
        z: number,
    ) {
        const { stats } = source;
        let primaryDealt = 0;
        let splashDealt = 0;

        if (primary !== undefined) {
            primaryDealt = applyHit(source, primary, damage, crit);
            arcLightning(source, primary, damage);
        }

        if (stats.splashRadius > 0 && stats.splashDamageRatio > 0) {
            const reach = stats.splashRadius + MAX_UNIT_RADIUS;
            for (const candidate of foeGrid(source).findNear(x, z, reach, splashScratch)) {
                if (
                    candidate !== primary &&
                    isAlive(candidate) &&
                    Math.hypot(candidate.x - x, candidate.z - z) - candidate.stats.radius <= stats.splashRadius
                ) {
                    splashDealt += applyHit(source, candidate, damage * stats.splashDamageRatio, crit);
                }
            }
        }

        const splashHealed = Math.min(splashDealt * SPLASH_LIFESTEAL_SHARE, primaryDealt);
        stealLife(source, primaryDealt + splashHealed);
    }

    // Armor reduces the hit. Then come on-hit effects: execute, thorns, death burst and slow (only on enemies, capped,
    // short, and replacing any earlier slow).
    function applyHit(attacker: Unit, target: Unit, rawDamage: number, crit: boolean) {
        const wasAlive = isAlive(target);
        const dealt = damageAfterArmor(rawDamage, attacker.stats, target.stats);
        damageUnit(target, dealt);
        const executed = canExecute(attacker, target) ? target.hp : 0;
        if (executed > 0) {
            damageUnit(target, executed);
        }
        const amount = dealt + executed;

        emit({ kind: 'hit', target, attacker, amount, crit });
        reflectThorns(attacker, target, amount);
        blastIfSlain(attacker, target, wasAlive);
        slowTarget(attacker, target);

        return amount;
    }

    // Has a chance to send a bolt from the target to the closest other foe nearby, for 60% of the hit's damage,
    // ignoring armor.
    function arcLightning(source: Unit, primary: Unit, damage: number) {
        const { chainChance } = source.stats;
        if (chainChance <= 0 || rng.next() >= chainChance) {
            return;
        }

        let closest: Unit | undefined;
        let closestDistance = Infinity;
        for (const candidate of foeGrid(source).findNear(primary.x, primary.z, CHAIN_RANGE, chainScratch)) {
            const distance = Math.hypot(candidate.x - primary.x, candidate.z - primary.z);
            if (candidate !== primary && isAlive(candidate) && distance <= CHAIN_RANGE && distance < closestDistance) {
                closest = candidate;
                closestDistance = distance;
            }
        }

        if (closest !== undefined) {
            emit({ kind: 'arced', from: primary, to: closest });
            dealBonusDamage(source, closest, damage * CHAIN_DAMAGE_RATIO);
        }
    }

    function slowTarget(attacker: Unit, target: Unit) {
        const { slowOnHit } = attacker.stats;
        if (slowOnHit > 0 && target.kind === 'enemy') {
            target.slowAmount = Math.min(maxSlow, slowOnHit);
            target.slowTimeLeft = SLOW_DURATION;
        }
    }

    function reflectThorns(attacker: Unit, target: Unit, amount: number) {
        const { thorns } = target.stats;
        if (thorns > 0 && !isRanged(attacker) && isAlive(attacker)) {
            dealBonusDamage(target, attacker, amount * thorns);
        }
    }

    // Distance counts to the foe's edge, not its center.
    // `skip` holds foes that must not be picked even when closest: the main target for a multishot extra arrow,
    // and the units a bouncing projectile has already hit.
    function closestFoe(source: Unit, x: number, z: number, reach: number, skip?: Unit[]) {
        let best: Unit | undefined;
        let bestDistance = Infinity;

        for (const candidate of foeGrid(source).findNear(x, z, reach + MAX_UNIT_RADIUS, nearbyScratch)) {
            if (!isAlive(candidate) || skip?.includes(candidate) === true) {
                continue;
            }
            const distance = Math.hypot(candidate.x - x, candidate.z - z);
            if (distance - candidate.stats.radius <= reach && distance < bestDistance) {
                best = candidate;
                bestDistance = distance;
            }
        }

        return best;
    }

    function blastIfSlain(killer: Unit, target: Unit, wasAlive: boolean) {
        const { deathBurst } = killer.stats;
        if (deathBurst <= 0 || !wasAlive || isAlive(target)) {
            return;
        }

        const blast = target.stats.hp * deathBurst;
        const victims: Unit[] = [];
        foeGrid(killer).findNear(target.x, target.z, DEATH_BURST_RADIUS + MAX_UNIT_RADIUS, victims);

        emit({ kind: 'blasted', x: target.x, z: target.z, radius: DEATH_BURST_RADIUS });
        for (const victim of victims) {
            const distance = Math.hypot(victim.x - target.x, victim.z - target.z) - victim.stats.radius;
            if (victim !== target && isAlive(victim) && distance <= DEATH_BURST_RADIUS) {
                dealBonusDamage(killer, victim, blast);
            }
        }
    }

    // Extra damage from thorns, lightning and death burst. It ignores armor and projectile block, doesn't heal through
    // lifesteal, and sets off no on-hit effects except death burst.
    function dealBonusDamage(source: Unit, target: Unit, amount: number) {
        const wasAlive = isAlive(target);
        damageUnit(target, amount);
        emit({ kind: 'hit', target, attacker: source, amount, crit: false });
        blastIfSlain(source, target, wasAlive);
    }

    function foeGrid(unit: Unit) {
        return unit.kind === 'squad' ? grids.enemy : grids.squad;
    }

    return {
        projectiles,
        enemyGrid: grids.enemy,
        rebuildGrids,
        findTarget,
        updateAim,
        startAttack,
        tickStrikes,
        tickProjectiles,
    };
}

export function trackTarget(aim: Aim) {
    const { target } = aim;
    if (target === undefined) {
        return;
    }
    if (!isAlive(target)) {
        aim.target = undefined;
        return;
    }

    aim.x = target.x;
    aim.z = target.z;
}

function missingHealthShare(member: SquadMember) {
    const maxHp = groupMaxHp(member.group);

    return 1 - member.group.hp / maxHp;
}

function stealLife(attacker: Unit, dealt: number) {
    if (attacker.kind === 'squad' && attacker.alive) {
        healGroup(attacker.group, dealt * attacker.stats.lifesteal);
    }
}

// Living non-boss enemies below the attacker's execute threshold of their max HP can be executed.
function canExecute(attacker: Unit, target: Unit): target is Enemy {
    const { executeThreshold } = attacker.stats;
    if (executeThreshold <= 0 || target.kind !== 'enemy' || target.definition.isBoss || !isAlive(target)) {
        return false;
    }

    return target.hp < target.stats.hp * executeThreshold;
}
