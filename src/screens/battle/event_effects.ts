import type { AssetContainer } from '@babylonjs/core/assetContainer';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import type { Sfx } from '../../audio/sfx';
import { ENEMY_DEATH_SOUNDS, SQUAD_DEATH_SOUNDS } from '../../audio/death_sounds';
import { WEAPON_SOUNDS } from '../../audio/weapon_sounds';
import type { DamageNumbers, DamageNumberStyle } from '../../render/damage_numbers';
import type { Particles } from '../../render/particles';
import { headingOf, type UnitViews } from '../../render/unit_views';
import type { ModelId } from '../../rulebook/models';
import { FLY_HEIGHT, SQUAD_Z } from '../../rulebook/rules';
import { GATE_COLORS, gatePanelX } from './gate_views';
import { ORB_COLORS, ORB_Y } from './markers';
import { definitionOf, type Gate, type GateSide, type Orb, type SimEvent, type Unit } from '../../sim/entities';
import { swapRemove } from '../../util/swap_remove';

interface PickupGlow {
    orb: Orb;
    age: number;
}

export interface EventEffectsOptions {
    particles: Particles;
    damageNumbers: DamageNumbers;
    unitViews: UnitViews<Unit>;
    modelContainers: Map<ModelId, AssetContainer>;
    sfx: Sfx;
    shake: (amount: number) => void;
    squadX: () => number;
}

const SQUAD_HEADING = headingOf(0, 1);
const ENEMY_HEADING = headingOf(0, -1);
const ENEMY_FLASH = Color3.White();
const SQUAD_FLASH = new Color3(1, 0.25, 0.2);

const ENEMY_HIT_NUMBER: DamageNumberStyle = { size: 0.55, lifetime: 0.7, color: new Color3(1, 0.96, 0.82) };
const CRIT_HIT_NUMBER: DamageNumberStyle = { size: 0.95, lifetime: 1, color: new Color3(1, 0.72, 0.15) };
const SQUAD_HIT_NUMBER: DamageNumberStyle = { size: 0.45, lifetime: 0.6, color: new Color3(1, 0.35, 0.3) };
const NUMBER_BASE_Y = 1.1;
const NUMBER_Y_PER_RADIUS = 2.2;

const CRIT_SPARK_COLOR = new Color3(1, 0.75, 0.3);
const ENEMY_BURST_COLOR = new Color3(1, 0.4, 0.15);
const BOSS_BURST_COLOR = new Color3(1, 0.55, 0.9);
const SQUAD_BURST_COLOR = new Color3(0.5, 0.75, 1);
const LEVEL_UP_COLOR = new Color3(1, 0.82, 0.3);
const LIGHTNING_COLOR = new Color3(0.55, 0.8, 1);
const BLAST_COLOR = new Color3(1, 0.5, 0.15);
const LIGHTNING_Y = 0.8;
const BLAST_RING_SPEED_PER_RADIUS = 4;

const PICKUP_GLOW_DURATION = 0.2;
const PICKUP_GLOW_SIZE = 0.5;

const SHAKE_CRIT = 0.06;
const SHAKE_DEATH = 0.05;
const SHAKE_SQUAD_DEATH = 0.3;
const SHAKE_BOSS_DEATH = 0.8;

export function createEventEffects(options: EventEffectsOptions) {
    const { particles, damageNumbers, unitViews, modelContainers, sfx, shake, squadX } = options;
    const pickups: PickupGlow[] = [];

    function onSpawn(unit: Unit) {
        const isSquad = unit.kind === 'squad';
        const { model, modelScale } = definitionOf(unit);
        unitViews.addUnit(unit, modelContainers.get(model)!, {
            scale: modelScale,
            flyHeight: unit.stats.flying ? FLY_HEIGHT : 0,
            heading: isSquad ? SQUAD_HEADING : ENEMY_HEADING,
            lockHeading: isSquad,
        });
    }

    function onFired(unit: Unit) {
        const { launch } = WEAPON_SOUNDS[definitionOf(unit).weapon];
        if (launch) {
            sfx.play(launch);
        }
    }

    function onHit(target: Unit, attacker: Unit, amount: number, crit: boolean) {
        const { impact } = WEAPON_SOUNDS[definitionOf(attacker).weapon];
        const { radius, flying } = target.stats;
        const y = (flying ? FLY_HEIGHT : 0) + NUMBER_BASE_Y + radius * NUMBER_Y_PER_RADIUS;
        if (target.kind === 'squad') {
            unitViews.flash(target, SQUAD_FLASH);
            damageNumbers.add(target.x, y, target.z, amount, SQUAD_HIT_NUMBER);
            sfx.play(impact);
            return;
        }

        unitViews.flash(target, ENEMY_FLASH);
        damageNumbers.add(target.x, y, target.z, amount, crit ? CRIT_HIT_NUMBER : ENEMY_HIT_NUMBER);
        sfx.play(crit ? 'crit' : impact);
        if (crit) {
            shake(SHAKE_CRIT);
            particles.burst({
                x: target.x,
                y: y - radius,
                z: target.z,
                count: 6,
                speed: 5,
                upwardSpeed: 4,
                size: 0.3,
                lifetime: 0.35,
                color: CRIT_SPARK_COLOR,
            });
        }
    }

    function onDeath(unit: Unit) {
        unitViews.playDeath(unit);
        const { radius, flying } = unit.stats;
        const y = (flying ? FLY_HEIGHT : 0) + radius;
        if (unit.kind === 'squad') {
            particles.burst({
                x: unit.x,
                y,
                z: unit.z,
                count: 14,
                speed: 4,
                upwardSpeed: 5,
                size: 0.4,
                lifetime: 0.6,
                color: SQUAD_BURST_COLOR,
            });
            shake(SHAKE_SQUAD_DEATH);
            sfx.play(SQUAD_DEATH_SOUNDS[unit.ownedUnit.id]);
            return;
        }

        const { isBoss } = unit.definition;
        particles.burst({
            x: unit.x,
            y,
            z: unit.z,
            count: isBoss ? 80 : Math.round(6 + radius * 12),
            speed: isBoss ? 9 : 3 + radius * 3,
            upwardSpeed: isBoss ? 9 : 5,
            size: isBoss ? 0.8 : 0.4,
            lifetime: isBoss ? 1.2 : 0.5,
            color: isBoss ? BOSS_BURST_COLOR : ENEMY_BURST_COLOR,
        });
        if (isBoss) {
            burstRing(unit.x, unit.z, 48, 10, 1, BOSS_BURST_COLOR);
        }
        shake(isBoss ? SHAKE_BOSS_DEATH : SHAKE_DEATH);
        sfx.play(ENEMY_DEATH_SOUNDS[unit.id]);
    }

    function burstRing(x: number, z: number, count: number, speed: number, lifetime: number, color: Color3) {
        particles.burst({ x, y: 0.15, z, count, speed, upwardSpeed: 0, size: 0.6, lifetime, color, isRing: true });
    }

    function onArc(from: Unit, to: Unit) {
        for (const unit of [from, to]) {
            particles.burst({
                x: unit.x,
                y: LIGHTNING_Y,
                z: unit.z,
                count: 8,
                speed: 6,
                upwardSpeed: 3,
                size: 0.25,
                lifetime: 0.25,
                color: LIGHTNING_COLOR,
            });
        }
    }

    function onBlast(x: number, z: number, radius: number) {
        burstRing(x, z, 24, radius * BLAST_RING_SPEED_PER_RADIUS, 0.4, BLAST_COLOR);
    }

    function onLevelUp() {
        const x = squadX();
        burstRing(x, SQUAD_Z, 40, 9, 0.8, LEVEL_UP_COLOR);
        particles.burst({
            x,
            y: 0.5,
            z: SQUAD_Z,
            count: 40,
            speed: 3,
            upwardSpeed: 11,
            size: 0.5,
            lifetime: 1,
            color: LEVEL_UP_COLOR,
        });
        sfx.play('levelUp');
    }

    function onPassedGate(gate: Gate, side: GateSide, bodiesAdded: number) {
        if (bodiesAdded === 0) {
            return;
        }

        const color = GATE_COLORS[gate.sides[side].kind];
        const x = gatePanelX(side);
        particles.burst({
            x,
            y: 0.8,
            z: SQUAD_Z,
            count: 50,
            speed: 6,
            upwardSpeed: 7,
            size: 0.45,
            lifetime: 0.8,
            color,
        });
        burstRing(squadX(), SQUAD_Z, 36, 8, 0.7, color);
        sfx.play('gate');
    }

    function onEvent(event: SimEvent) {
        switch (event.kind) {
            case 'hit':
                onHit(event.target, event.attacker, event.amount, event.crit);
                break;
            case 'died':
                onDeath(event.unit);
                break;
            case 'collected':
                pickups.push({ orb: event.orb, age: 0 });
                sfx.play(event.orb.kind === 'chest' ? 'chest' : 'xpPickup');
                break;
            case 'leveled':
                onLevelUp();
                break;
            case 'passedGate':
                onPassedGate(event.gate, event.side, event.bodiesAdded);
                break;
            case 'defeated':
                sfx.play('defeat');
                break;
            case 'fired':
                onFired(event.unit);
                break;
            case 'arced':
                onArc(event.from, event.to);
                break;
            case 'blasted':
                onBlast(event.x, event.z, event.radius);
                break;
            case 'spawned':
                onSpawn(event.unit);
                break;
            case 'attacked':
                unitViews.playAttack(event.attacker, event.target.x, event.target.z, event.swingTime);
                break;
        }
    }

    function update(deltaTime: number) {
        particles.update(deltaTime);
        const squadPositionX = squadX();
        for (let index = pickups.length - 1; index >= 0; index--) {
            const pickup = pickups[index]!;
            pickup.age += deltaTime;
            const progress = pickup.age / PICKUP_GLOW_DURATION;
            if (progress >= 1) {
                swapRemove(pickups, index);
                continue;
            }

            const { orb } = pickup;
            const pullProgress = progress * progress;
            const size = PICKUP_GLOW_SIZE * (orb.kind === 'chest' ? 2 : 1) * (1 + progress);
            particles.drawGlow(
                orb.x + (squadPositionX - orb.x) * pullProgress,
                ORB_Y + progress,
                orb.z + (SQUAD_Z - orb.z) * pullProgress,
                size,
                ORB_COLORS[orb.kind],
            );
        }
        particles.flush();
        damageNumbers.update(deltaTime);
    }

    return { onEvent, update };
}
