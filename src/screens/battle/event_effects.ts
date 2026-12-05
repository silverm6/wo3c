import type { AssetContainer } from '@babylonjs/core/assetContainer';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import type { Sfx } from '../../audio/sfx';
import { ENEMY_DEATH_SOUNDS, SQUAD_DEATH_SOUNDS } from '../../audio/death_sounds';
import { WEAPON_SOUNDS } from '../../audio/weapon_sounds';
import type { Bolts } from '../../render/bolts';
import type { DamageNumbers, DamageNumberStyle } from '../../render/damage_numbers';
import type { BurstStyle, Particles } from '../../render/particles';
import { headingOf, type UnitViews } from '../../render/unit_views';
import type { ModelId } from '../../rulebook/models';
import { FLY_HEIGHT, SQUAD_Z } from '../../rulebook/rules';
import { REINFORCEMENT_COLORS, reinforcementPanelX } from './reinforcement_views';
import { ORB_COLORS, ORB_Y } from './markers';
import {
    definitionOf,
    type Reinforcement,
    type ReinforcementSide,
    type Orb,
    type SimEvent,
    type Unit,
} from '../../sim/entities';
import { swapRemove } from '../../util/swap_remove';

interface PickupGlow {
    orb: Orb;
    age: number;
}

interface EventEffectsOptions {
    particles: Particles;
    damageNumbers: DamageNumbers;
    bolts: Bolts;
    unitViews: UnitViews<Unit>;
    modelContainers: Map<ModelId, AssetContainer>;
    sfx: Sfx;
    shake: (amount: number, limit: number) => void;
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
const RING_Y = 0.15;
const BLAST_RING_SPEED_PER_RADIUS = 4;

const CRIT_SPARKS: BurstStyle = { count: 6, speed: 5, upwardSpeed: 4, size: 0.3, lifetime: 0.35 };
const SQUAD_DEATH_BURST: BurstStyle = { count: 14, speed: 4, upwardSpeed: 5, size: 0.4, lifetime: 0.6 };
const BOSS_DEATH_BURST: BurstStyle = { count: 80, speed: 9, upwardSpeed: 9, size: 0.8, lifetime: 1.2 };
const BOSS_DEATH_RING: BurstStyle = { count: 48, speed: 10, upwardSpeed: 0, size: 0.6, lifetime: 1, isRing: true };
const LIGHTNING_SPARKS: BurstStyle = { count: 8, speed: 6, upwardSpeed: 3, size: 0.25, lifetime: 0.25 };
const LEVEL_UP_FOUNTAIN: BurstStyle = { count: 40, speed: 3, upwardSpeed: 11, size: 0.5, lifetime: 1 };
const LEVEL_UP_RING: BurstStyle = { count: 40, speed: 9, upwardSpeed: 0, size: 0.6, lifetime: 0.8, isRing: true };
const REINFORCEMENT_FOUNTAIN: BurstStyle = { count: 50, speed: 6, upwardSpeed: 7, size: 0.45, lifetime: 0.8 };
const REINFORCEMENT_RING: BurstStyle = { count: 36, speed: 8, upwardSpeed: 0, size: 0.6, lifetime: 0.7, isRing: true };

const PICKUP_GLOW_DURATION = 0.2;
const PICKUP_GLOW_SIZE = 0.5;

const SHAKE_CRIT = 0.06;
const SHAKE_DEATH = 0.05;
const SHAKE_SQUAD_DEATH = 0.3;
const SHAKE_BOSS_DEATH = 0.8;
const SHAKE_LIMIT_SMALL = 0.35;
const SHAKE_LIMIT_SQUAD_DEATH = 0.6;
const SHAKE_LIMIT_BOSS_DEATH = 1;

export function createEventEffects(options: EventEffectsOptions) {
    const { particles, damageNumbers, bolts, unitViews, modelContainers, sfx, shake, squadX } = options;
    const pickups: PickupGlow[] = [];

    function onSpawn(unit: Unit) {
        const isSquad = unit.kind === 'squad';
        const { model, modelScale } = definitionOf(unit);
        const container = modelContainers.get(model)!;
        unitViews.addUnit(unit, container, {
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
            shake(SHAKE_CRIT, SHAKE_LIMIT_SMALL);
            particles.burst(CRIT_SPARKS, CRIT_SPARK_COLOR, target.x, y - radius, target.z);
        }
    }

    function onDeath(unit: Unit) {
        unitViews.playDeath(unit);

        const { radius, flying } = unit.stats;
        const y = (flying ? FLY_HEIGHT : 0) + radius;

        if (unit.kind === 'squad') {
            particles.burst(SQUAD_DEATH_BURST, SQUAD_BURST_COLOR, unit.x, y, unit.z);
            shake(SHAKE_SQUAD_DEATH, SHAKE_LIMIT_SQUAD_DEATH);
            sfx.play(SQUAD_DEATH_SOUNDS[unit.ownedUnit.id]);
            return;
        }

        if (unit.definition.isBoss) {
            particles.burst(BOSS_DEATH_BURST, BOSS_BURST_COLOR, unit.x, y, unit.z);
            particles.burst(BOSS_DEATH_RING, BOSS_BURST_COLOR, unit.x, RING_Y, unit.z);
            shake(SHAKE_BOSS_DEATH, SHAKE_LIMIT_BOSS_DEATH);
        } else {
            const style = {
                count: Math.round(6 + radius * 12),
                speed: 3 + radius * 3,
                upwardSpeed: 5,
                size: 0.4,
                lifetime: 0.5,
            };
            particles.burst(style, ENEMY_BURST_COLOR, unit.x, y, unit.z);
            shake(SHAKE_DEATH, SHAKE_LIMIT_SMALL);
        }

        sfx.play(ENEMY_DEATH_SOUNDS[unit.id]);
    }

    function onArc(from: Unit, to: Unit) {
        bolts.add(from, to, LIGHTNING_Y);
        for (const unit of [from, to]) {
            particles.burst(LIGHTNING_SPARKS, LIGHTNING_COLOR, unit.x, LIGHTNING_Y, unit.z);
        }
    }

    function onBlast(x: number, z: number, radius: number) {
        const style = {
            count: 24,
            speed: radius * BLAST_RING_SPEED_PER_RADIUS,
            upwardSpeed: 0,
            size: 0.6,
            lifetime: 0.4,
            isRing: true,
        };
        particles.burst(style, BLAST_COLOR, x, RING_Y, z);
    }

    function onLevelUp() {
        const x = squadX();
        particles.burst(LEVEL_UP_RING, LEVEL_UP_COLOR, x, RING_Y, SQUAD_Z);
        particles.burst(LEVEL_UP_FOUNTAIN, LEVEL_UP_COLOR, x, 0.5, SQUAD_Z);
        sfx.play('levelUp');
    }

    function onPassedReinforcement(reinforcement: Reinforcement, side: ReinforcementSide, troopsAdded: number) {
        if (troopsAdded === 0) {
            return;
        }

        const color = REINFORCEMENT_COLORS[reinforcement.sides[side].kind];
        const panelX = reinforcementPanelX(side);
        const ringX = squadX();

        particles.burst(REINFORCEMENT_FOUNTAIN, color, panelX, 0.8, SQUAD_Z);
        particles.burst(REINFORCEMENT_RING, color, ringX, RING_Y, SQUAD_Z);
        sfx.play('reinforcement');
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
            case 'passedReinforcement':
                onPassedReinforcement(event.reinforcement, event.side, event.troopsAdded);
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
        bolts.update(deltaTime);
    }

    return { onEvent, update };
}
