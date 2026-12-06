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
    MAX_UNIT_RADIUS,
    groupMaxHp,
    healUnit,
    damageUnit,
    type Aim,
    type Emit,
    type Enemy,
    type MovingEntity,
    type SquadMember,
    type PendingStrike,
    type Unit,
} from './entities';
import { swapRemove } from '../util/swap_remove';
import { createSpatialGrid } from './grid';
import type { Rng } from './rng';

export type Combat = ReturnType<typeof createCombat>;

interface Projectile extends MovingEntity {
    source: Unit;
    crit: boolean;
    straight: boolean;
    speed: number;
    alreadyHit: Unit[];
    aim: Aim;
    damage: number;
    timeToLive: number;
    piercesLeft: number;
    bouncesLeft: number;
}

export function trackTarget(aim: Aim) {
    const { target } = aim;
    if (!target) {
        return;
    }
    if (!isAlive(target)) {
        aim.target = undefined;
        return;
    }

    aim.x = target.x;
    aim.z = target.z;
}

export function createCombat(rng: Rng, squad: SquadMember[], enemies: Enemy[], emit: Emit) {
    const projectileHitRadius = 0.25;
    const homingProjectileLifetime = 10;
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

    function foeGrid(unit: Unit) {
        return unit.kind === 'squad' ? grids.enemy : grids.squad;
    }

    // Distance counts to the foe's edge, not its center.
    // `skip` holds foes that must not be picked even when closest: the main target for a multishot extra arrow,
    // and the units a bouncing or homing projectile has already hit.
    function closestFoe(source: Unit, x: number, z: number, reach: number, skip?: Unit[]) {
        let best: Unit | undefined;
        let bestDistance = Infinity;

        for (const candidate of foeGrid(source).findNear(x, z, reach + MAX_UNIT_RADIUS, nearbyScratch)) {
            if (!isAlive(candidate) || skip?.includes(candidate)) {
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

    // Distance counts from the unit's edge to the foe's edge.
    function findTarget(unit: Unit, reach: number) {
        return closestFoe(unit, unit.x, unit.z, reach + unit.stats.radius);
    }

    // Keeps aiming at the target while it lives. If it died, units that seek new targets switch to the closest living
    // foe near where it was.
    function updateAim(source: Unit, aim: Aim, skip?: Unit[]) {
        trackTarget(aim);
        if (!aim.target && source.stats.seeksNewTarget) {
            aim.target = closestFoe(source, aim.x, aim.z, RETARGET_RANGE, skip);
            trackTarget(aim);
        }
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
                if (!pendingStrike) {
                    continue;
                }

                pendingStrike.timeLeft -= secondsSinceLastUpdate;
                trackTarget(pendingStrike.aim);
                if (isAlive(unit) && pendingStrike.timeLeft > 0) {
                    continue;
                }

                unit.pendingStrike = undefined;
                if (isAlive(unit)) {
                    releaseStrike(unit, pendingStrike);
                }
            }
        }
    }

    // Melee units hit right away. Ranged units fire a projectile, and with multishot can fire a second one at another
    // foe near the target.
    function releaseStrike(source: Unit, strike: PendingStrike) {
        const { stats } = source;
        const { aim, damage, crit } = strike;
        if (stats.projectileSpeed <= 0) {
            hitWithSplash(source, damage, crit, aim.target, aim.x, aim.z);
            return;
        }

        updateAim(source, aim);
        emit({ kind: 'fired', unit: source });
        launchProjectile(source, aim, damage, crit);
        if (stats.multishotChance > 0 && rng.next() < stats.multishotChance) {
            fireExtraShot(source, aim, damage, crit);
        }
    }

    function fireExtraShot(source: Unit, aim: Aim, damage: number, crit: boolean) {
        const skip = aim.target ? [aim.target] : [];

        const extraTarget = closestFoe(source, aim.x, aim.z, MULTISHOT_RANGE, skip);
        if (extraTarget) {
            launchProjectile(source, { target: extraTarget, x: extraTarget.x, z: extraTarget.z }, damage, crit);
        }
    }

    // Piercing projectiles fly straight and disappear once they've covered the unit's range. All others home in on the
    // target.
    function launchProjectile(source: Unit, aim: Aim, damage: number, crit: boolean) {
        const { stats } = source;
        const straight = stats.pierceCount > 0;
        const speed = stats.projectileSpeed;

        const deltaX = aim.x - source.x;
        const deltaZ = aim.z - source.z;
        const length = Math.hypot(deltaX, deltaZ);
        const distance = length === 0 ? 1 : length;

        const alreadyHit: Unit[] = [];
        projectiles.push({
            source,
            crit,
            straight,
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
            timeToLive: straight ? (stats.range + stats.radius + MAX_UNIT_RADIUS) / speed : homingProjectileLifetime,
            piercesLeft: stats.pierceCount,
            bouncesLeft: stats.bounceCount,
        });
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

        if (primary) {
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

    // Projectile block reduces ranged hits, then armor reduces what is left. Then come on-hit effects: execute, slow
    // (only on enemies, capped, short, and replacing any earlier slow), thorns and death burst.
    function applyHit(attacker: Unit, target: Unit, rawDamage: number, crit: boolean) {
        const blockedFraction = attacker.stats.projectileSpeed > 0 ? target.stats.projectileBlock : 0;
        const wasAlive = isAlive(target);
        const dealt = damageAfterArmor(rawDamage, attacker.stats, target.stats) * (1 - blockedFraction);
        damageUnit(target, dealt);
        const amount = dealt + executeIfLow(attacker, target);

        const { slowOnHit } = attacker.stats;
        if (slowOnHit > 0 && target.kind === 'enemy') {
            target.slowAmount = Math.min(maxSlow, slowOnHit);
            target.slowTimeLeft = SLOW_DURATION;
        }

        emit({ kind: 'hit', target, attacker, amount, crit });
        reflectThorns(attacker, target, amount);
        blastIfSlain(attacker, target, wasAlive);

        return amount;
    }

    // Only melee attackers get hurt back, for a share of the damage they dealt, ignoring armor.
    function reflectThorns(attacker: Unit, target: Unit, amount: number) {
        const { thorns } = target.stats;
        const meleeAttack = attacker.stats.projectileSpeed <= 0;
        if (thorns > 0 && meleeAttack && isAlive(attacker)) {
            dealBonusDamage(target, attacker, amount * thorns);
        }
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

        if (closest) {
            emit({ kind: 'arced', from: primary, to: closest });
            dealBonusDamage(source, closest, damage * CHAIN_DAMAGE_RATIO);
        }
    }

    // If the killer has death burst, a kill explodes: every other foe nearby takes a share of the dead foe's max HP,
    // ignoring armor. Kills from the blast can explode too.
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

    function tickProjectiles(secondsSinceLastUpdate: number) {
        for (let index = projectiles.length - 1; index >= 0; index--) {
            const projectile = projectiles[index]!;
            projectile.timeToLive -= secondsSinceLastUpdate;
            if (
                projectile.timeToLive <= 0 ||
                !(projectile.straight
                    ? flyStraight(projectile, secondsSinceLastUpdate)
                    : flyHoming(projectile, secondsSinceLastUpdate))
            ) {
                swapRemove(projectiles, index);
            }
        }
    }

    // Hits every living foe it passes through, each only once, until it has hit one more foe than its pierce count.
    function flyStraight(projectile: Projectile, secondsSinceLastUpdate: number) {
        projectile.x += projectile.velocityX * secondsSinceLastUpdate;
        projectile.z += projectile.velocityZ * secondsSinceLastUpdate;

        for (const candidate of foeGrid(projectile.source).findNear(
            projectile.x,
            projectile.z,
            projectileHitRadius + MAX_UNIT_RADIUS,
            nearbyScratch,
        )) {
            const touching =
                Math.hypot(candidate.x - projectile.x, candidate.z - projectile.z) <=
                candidate.stats.radius + projectileHitRadius;
            if (!touching || !isAlive(candidate) || projectile.alreadyHit.includes(candidate)) {
                continue;
            }

            hitWithSplash(projectile.source, projectile.damage, projectile.crit, candidate, candidate.x, candidate.z);
            projectile.alreadyHit.push(candidate);
            projectile.piercesLeft--;
            if (projectile.piercesLeft < 0) {
                return false;
            }
        }

        return true;
    }

    // Flies toward the target. If the target dies, it may switch to a new one it hasn't hit yet. On arrival it hits
    // that spot with splash, even if the target is gone. If it can bounce, it then jumps to the closest nearby foe it
    // hasn't hit yet, losing 15% damage each bounce.
    function flyHoming(projectile: Projectile, secondsSinceLastUpdate: number) {
        const { source, aim } = projectile;
        updateAim(source, aim, projectile.alreadyHit);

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
        if (!target || projectile.bouncesLeft <= 0) {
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

function missingHealthShare(member: SquadMember) {
    const maxHp = groupMaxHp(member.group);

    return maxHp > 0 ? 1 - member.group.hp / maxHp : 0;
}

function stealLife(attacker: Unit, dealt: number) {
    const { lifesteal } = attacker.stats;
    if (lifesteal > 0 && dealt > 0 && isAlive(attacker)) {
        healUnit(attacker, dealt * lifesteal);
    }
}

// Non-boss enemies that drop below the execute threshold of their max HP die instantly. Returns the HP that removed.
function executeIfLow(attacker: Unit, target: Unit) {
    const { executeThreshold } = attacker.stats;
    if (executeThreshold <= 0 || target.kind !== 'enemy' || target.definition.isBoss || !isAlive(target)) {
        return 0;
    }
    if (target.hp >= target.stats.hp * executeThreshold) {
        return 0;
    }

    const remaining = target.hp;
    damageUnit(target, remaining);

    return remaining;
}
