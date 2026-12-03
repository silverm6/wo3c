import { CRIT_MULTIPLIER, MAX_PROJECTILE_BLOCK, STRIKE_SWING_FRACTION, swingTime } from '../rulebook/combat';
import { BOUNCE_FALLOFF, BOUNCE_RANGE, RETARGET_RANGE, SLOW_DURATION } from '../rulebook/rules';
import { damageAgainst } from './damage';
import {
    isAlive,
    MAX_UNIT_RADIUS,
    healUnit,
    damageUnit,
    type Aim,
    type Emit,
    type Enemy,
    type SquadMember,
    type Strike,
    type Unit,
} from './entities';
import { swapRemove } from '../util/swap_remove';
import { createGrid } from './grid';
import type { Rng } from './rng';

export interface Projectile {
    source: Unit;
    crit: boolean;
    straight: boolean;
    speed: number;
    hits: Set<Unit>;
    aim: Aim;
    x: number;
    z: number;
    previousX: number;
    previousZ: number;
    velocityX: number;
    velocityZ: number;
    damage: number;
    timeToLive: number;
    passLeft: number;
    bouncesLeft: number;
}

const HIT_RADIUS = 0.25;
const HOMING_TTL = 10;
const MAX_SLOW = 0.6;

function living(unit: Unit | undefined) {
    return unit !== undefined && isAlive(unit) ? unit : undefined;
}

function follow(aim: Aim) {
    aim.target = living(aim.target);
    if (aim.target) {
        aim.x = aim.target.x;
        aim.z = aim.target.z;
    }
}

export function createCombat(rng: Rng, squad: SquadMember[], enemies: Enemy[], emit: Emit) {
    const grids = { squad: createGrid<Unit>(), enemy: createGrid<Unit>() };
    const projectiles: Projectile[] = [];
    const nearby: Unit[] = [];
    const splashed: Unit[] = [];

    function rebuild() {
        grids.squad.build(squad);
        grids.enemy.build(enemies);
    }

    function foes(unit: Unit) {
        return unit.kind === 'squad' ? grids.enemy : grids.squad;
    }

    function closest(source: Unit, x: number, z: number, reach: number, skip?: Set<Unit>) {
        let best: Unit | undefined;
        let bestDistance = Infinity;
        for (const candidate of foes(source).query(x, z, reach + MAX_UNIT_RADIUS, nearby)) {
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
        return closest(unit, unit.x, unit.z, reach + unit.stats.radius);
    }

    function pursue(source: Unit, aim: Aim, skip?: Set<Unit>) {
        aim.target = living(aim.target) ?? closest(source, aim.x, aim.z, RETARGET_RANGE, skip);
        follow(aim);
    }

    function attack(source: Unit, target: Unit) {
        const { stats } = source;
        const crit = rng.next() < stats.critChance;
        const damage = stats.damage * (crit ? CRIT_MULTIPLIER : 1);
        const swing = swingTime(stats);
        source.cooldown = stats.cooldown;
        source.strike = {
            aim: { target, x: target.x, z: target.z },
            damage,
            crit,
            timeLeft: swing * STRIKE_SWING_FRACTION,
        };
        emit({ kind: 'attacked', unit: source, target, swing });
    }

    function tickStrikes(deltaTime: number) {
        for (const group of [squad, enemies]) {
            for (const unit of group) {
                const { strike } = unit;
                if (!strike) {
                    continue;
                }

                strike.timeLeft -= deltaTime;
                follow(strike.aim);
                if (isAlive(unit) && strike.timeLeft > 0) {
                    continue;
                }

                unit.strike = undefined;
                if (isAlive(unit)) {
                    land(unit, strike);
                }
            }
        }
    }

    function land(source: Unit, strike: Strike) {
        const { stats } = source;
        const { aim, damage, crit } = strike;
        if (stats.projectileSpeed <= 0) {
            hit(source, damage, crit, aim.target, aim.x, aim.z);
            return;
        }

        pursue(source, aim);
        emit({ kind: 'fired', unit: source });
        const straight = stats.passThrough > 0;
        const speed = stats.projectileSpeed;
        const deltaX = aim.x - source.x;
        const deltaZ = aim.z - source.z;
        const length = Math.hypot(deltaX, deltaZ);
        const distance = length === 0 ? 1 : length;
        projectiles.push({
            source,
            crit,
            straight,
            speed,
            hits: new Set(),
            aim,
            x: source.x,
            z: source.z,
            previousX: source.x,
            previousZ: source.z,
            velocityX: (deltaX / distance) * speed,
            velocityZ: (deltaZ / distance) * speed,
            damage,
            timeToLive: straight ? (stats.range + stats.radius + MAX_UNIT_RADIUS) / speed : HOMING_TTL,
            passLeft: stats.passThrough,
            bouncesLeft: stats.bounces,
        });
    }

    function hit(source: Unit, damage: number, crit: boolean, primary: Unit | undefined, x: number, z: number) {
        const { stats } = source;
        if (primary) {
            landAttack(source, primary, damage, crit);
        }
        if (stats.splash <= 0 || stats.splashRatio <= 0) {
            return;
        }

        for (const candidate of foes(source).query(x, z, stats.splash + MAX_UNIT_RADIUS, splashed)) {
            if (
                candidate !== primary &&
                isAlive(candidate) &&
                Math.hypot(candidate.x - x, candidate.z - z) - candidate.stats.radius <= stats.splash
            ) {
                landAttack(source, candidate, damage * stats.splashRatio, crit);
            }
        }
    }

    function landAttack(source: Unit, target: Unit, raw: number, crit: boolean) {
        const blocked = source.stats.projectileSpeed > 0 ? Math.min(MAX_PROJECTILE_BLOCK, target.stats.defend) : 0;
        const amount = damageAgainst(raw, source.stats, target.stats) * (1 - blocked);
        const { lifesteal, slowOnHit } = source.stats;
        damageUnit(target, amount);
        if (lifesteal > 0 && isAlive(source)) {
            healUnit(source, amount * lifesteal);
        }
        if (slowOnHit > 0 && target.kind === 'enemy') {
            target.slowBy = Math.min(MAX_SLOW, slowOnHit);
            target.slowFor = SLOW_DURATION;
        }
        emit({ kind: 'hit', unit: target, source, amount, crit });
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

        for (const candidate of foes(projectile.source).query(
            projectile.x,
            projectile.z,
            HIT_RADIUS + MAX_UNIT_RADIUS,
            nearby,
        )) {
            const touching =
                Math.hypot(candidate.x - projectile.x, candidate.z - projectile.z) <=
                candidate.stats.radius + HIT_RADIUS;
            if (!touching || !isAlive(candidate) || projectile.hits.has(candidate)) {
                continue;
            }

            hit(projectile.source, projectile.damage, projectile.crit, candidate, candidate.x, candidate.z);
            projectile.hits.add(candidate);
            projectile.passLeft--;
            if (projectile.passLeft < 0) {
                return false;
            }
        }
        return true;
    }

    function flyHoming(projectile: Projectile, deltaTime: number) {
        const { source, aim } = projectile;
        pursue(source, aim, projectile.hits);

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
        hit(source, projectile.damage, projectile.crit, target, aim.x, aim.z);
        if (!target || projectile.bouncesLeft <= 0) {
            return false;
        }

        projectile.damage *= BOUNCE_FALLOFF;
        projectile.hits.add(target);
        aim.target = closest(source, aim.x, aim.z, BOUNCE_RANGE, projectile.hits);
        projectile.x = aim.x;
        projectile.z = aim.z;
        projectile.bouncesLeft--;

        return aim.target !== undefined;
    }

    return {
        projectiles,
        enemyGrid: grids.enemy,
        rebuild,
        findTarget,
        attack,
        tickStrikes,
        tickProjectiles,
    };
}

export type Combat = ReturnType<typeof createCombat>;
