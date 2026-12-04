import {
    CHAIN_DAMAGE_RATIO,
    CHAIN_RANGE,
    CRIT_MULTIPLIER,
    DEATH_BURST_RADIUS,
    MAX_PROJECTILE_BLOCK,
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
    type SquadMember,
    type PendingStrike,
    type Unit,
} from './entities';
import { swapRemove } from '../util/swap_remove';
import { createSpatialGrid } from './grid';
import type { Rng } from './rng';

export interface Projectile {
    source: Unit;
    crit: boolean;
    straight: boolean;
    speed: number;
    alreadyHit: Set<Unit>;
    aim: Aim;
    x: number;
    z: number;
    previousX: number;
    previousZ: number;
    velocityX: number;
    velocityZ: number;
    damage: number;
    timeToLive: number;
    piercesLeft: number;
    bouncesLeft: number;
}

const PROJECTILE_HIT_RADIUS = 0.25;
const HOMING_PROJECTILE_LIFETIME = 10;
const MAX_SLOW = 0.6;

function aliveOrUndefined(unit: Unit | undefined) {
    return unit !== undefined && isAlive(unit) ? unit : undefined;
}

function trackTarget(aim: Aim) {
    aim.target = aliveOrUndefined(aim.target);
    if (aim.target) {
        aim.x = aim.target.x;
        aim.z = aim.target.z;
    }
}

export function createCombat(rng: Rng, squad: SquadMember[], enemies: Enemy[], emit: Emit) {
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

    function closestFoe(source: Unit, x: number, z: number, reach: number, skip?: Set<Unit>) {
        let best: Unit | undefined;
        let bestDistance = Infinity;
        for (const candidate of foeGrid(source).findNear(x, z, reach + MAX_UNIT_RADIUS, nearbyScratch)) {
            if (!isAlive(candidate) || skip?.has(candidate)) {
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

    function findTarget(unit: Unit, reach: number) {
        return closestFoe(unit, unit.x, unit.z, reach + unit.stats.radius);
    }

    function updateAim(source: Unit, aim: Aim, skip?: Set<Unit>) {
        aim.target = aliveOrUndefined(aim.target);
        if (!aim.target && source.stats.seeksNewTarget) {
            aim.target = closestFoe(source, aim.x, aim.z, RETARGET_RANGE, skip);
        }
        trackTarget(aim);
    }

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

    function tickStrikes(deltaTime: number) {
        for (const group of [squad, enemies]) {
            for (const unit of group) {
                const { pendingStrike } = unit;
                if (!pendingStrike) {
                    continue;
                }

                pendingStrike.timeLeft -= deltaTime;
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
        const skip = new Set<Unit>();
        if (aim.target) {
            skip.add(aim.target);
        }

        const extraTarget = closestFoe(source, aim.x, aim.z, MULTISHOT_RANGE, skip);
        if (extraTarget) {
            launchProjectile(source, { target: extraTarget, x: extraTarget.x, z: extraTarget.z }, damage, crit);
        }
    }

    function launchProjectile(source: Unit, aim: Aim, damage: number, crit: boolean) {
        const { stats } = source;
        const straight = stats.pierceCount > 0;
        const speed = stats.projectileSpeed;
        const deltaX = aim.x - source.x;
        const deltaZ = aim.z - source.z;
        const length = Math.hypot(deltaX, deltaZ);
        const distance = length === 0 ? 1 : length;
        const alreadyHit = new Set<Unit>();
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
            timeToLive: straight ? (stats.range + stats.radius + MAX_UNIT_RADIUS) / speed : HOMING_PROJECTILE_LIFETIME,
            piercesLeft: stats.pierceCount,
            bouncesLeft: stats.bounceCount,
        });
    }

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

    function applyHit(attacker: Unit, target: Unit, rawDamage: number, crit: boolean) {
        const blockedFraction =
            attacker.stats.projectileSpeed > 0 ? Math.min(MAX_PROJECTILE_BLOCK, target.stats.projectileBlock) : 0;
        const wasAlive = isAlive(target);
        const dealt = damageAfterArmor(rawDamage, attacker.stats, target.stats) * (1 - blockedFraction);
        damageUnit(target, dealt);
        const amount = dealt + executeIfLow(attacker, target);
        const { slowOnHit } = attacker.stats;
        if (slowOnHit > 0 && target.kind === 'enemy') {
            target.slowAmount = Math.min(MAX_SLOW, slowOnHit);
            target.slowTimeLeft = SLOW_DURATION;
        }
        emit({ kind: 'hit', target, attacker, amount, crit });
        reflectThorns(attacker, target, amount);
        blastIfSlain(attacker, target, wasAlive);

        return amount;
    }

    function reflectThorns(attacker: Unit, target: Unit, amount: number) {
        const { thorns } = target.stats;
        const meleeAttack = attacker.stats.projectileSpeed <= 0;
        if (target.kind === 'squad' && attacker.kind === 'enemy' && meleeAttack && thorns > 0 && isAlive(attacker)) {
            dealBonusDamage(target, attacker, amount * thorns);
        }
    }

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

    function blastIfSlain(killer: Unit, target: Unit, wasAlive: boolean) {
        const { deathBurst } = killer.stats;
        if (!wasAlive || isAlive(target) || target.kind !== 'enemy' || killer.kind !== 'squad' || deathBurst <= 0) {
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

    function dealBonusDamage(source: Unit, target: Unit, amount: number) {
        const wasAlive = isAlive(target);
        damageUnit(target, amount);
        emit({ kind: 'hit', target, attacker: source, amount, crit: false });
        blastIfSlain(source, target, wasAlive);
    }

    function tickProjectiles(deltaTime: number) {
        for (let index = projectiles.length - 1; index >= 0; index--) {
            const projectile = projectiles[index]!;
            projectile.previousX = projectile.x;
            projectile.previousZ = projectile.z;
            projectile.timeToLive -= deltaTime;
            if (
                projectile.timeToLive <= 0 ||
                !(projectile.straight ? flyStraight(projectile, deltaTime) : flyHoming(projectile, deltaTime))
            ) {
                swapRemove(projectiles, index);
            }
        }
    }

    function flyStraight(projectile: Projectile, deltaTime: number) {
        projectile.x += projectile.velocityX * deltaTime;
        projectile.z += projectile.velocityZ * deltaTime;

        for (const candidate of foeGrid(projectile.source).findNear(
            projectile.x,
            projectile.z,
            PROJECTILE_HIT_RADIUS + MAX_UNIT_RADIUS,
            nearbyScratch,
        )) {
            const touching =
                Math.hypot(candidate.x - projectile.x, candidate.z - projectile.z) <=
                candidate.stats.radius + PROJECTILE_HIT_RADIUS;
            if (!touching || !isAlive(candidate) || projectile.alreadyHit.has(candidate)) {
                continue;
            }

            hitWithSplash(projectile.source, projectile.damage, projectile.crit, candidate, candidate.x, candidate.z);
            projectile.alreadyHit.add(candidate);
            projectile.piercesLeft--;
            if (projectile.piercesLeft < 0) {
                return false;
            }
        }
        return true;
    }

    function flyHoming(projectile: Projectile, deltaTime: number) {
        const { source, aim } = projectile;
        updateAim(source, aim, projectile.alreadyHit);

        const deltaX = aim.x - projectile.x;
        const deltaZ = aim.z - projectile.z;
        const distance = Math.hypot(deltaX, deltaZ);
        if (distance - (aim.target?.stats.radius ?? 0) > projectile.speed * deltaTime) {
            projectile.velocityX = (deltaX / distance) * projectile.speed;
            projectile.velocityZ = (deltaZ / distance) * projectile.speed;
            projectile.x += projectile.velocityX * deltaTime;
            projectile.z += projectile.velocityZ * deltaTime;
            return true;
        }

        const { target } = aim;
        hitWithSplash(source, projectile.damage, projectile.crit, target, aim.x, aim.z);
        if (!target || projectile.bouncesLeft <= 0) {
            return false;
        }

        projectile.damage *= BOUNCE_FALLOFF;
        projectile.alreadyHit.add(target);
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
        startAttack,
        tickStrikes,
        tickProjectiles,
    };
}

export type Combat = ReturnType<typeof createCombat>;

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

function executeIfLow(attacker: Unit, target: Unit) {
    if (attacker.kind !== 'squad' || target.kind !== 'enemy' || target.definition.isBoss || !isAlive(target)) {
        return 0;
    }
    if (target.hp >= target.stats.hp * attacker.stats.executeThreshold) {
        return 0;
    }

    const remaining = target.hp;
    damageUnit(target, remaining);

    return remaining;
}
