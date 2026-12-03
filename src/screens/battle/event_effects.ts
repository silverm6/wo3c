import { Color3 } from '@babylonjs/core/Maths/math.color';
import type { Sfx } from '../../audio/sfx';
import { ENEMY_DEATH_SOUNDS, SQUAD_DEATH_SOUNDS } from '../../audio/death_sounds';
import { WEAPON_SOUNDS } from '../../audio/weapon_sounds';
import type { DamageNumbers, NumberStyle } from '../../render/damage_numbers';
import type { Particles } from '../../render/particles';
import { FLY_HEIGHT, SQUAD_Z } from '../../rulebook/rules';
import { GATE_COLORS, gateX } from './gate_views';
import { ORB_COLORS, ORB_Y } from './markers';
import { definitionOf, type Gate, type GateSide, type Orb, type SimEvent, type Unit } from '../../sim/entities';
import { swapRemove } from '../../util/swap_remove';

interface Pickup {
    orb: Orb;
    age: number;
}

export interface EventEffectsOptions {
    particles: Particles;
    numbers: DamageNumbers;
    sfx: Sfx;
    shake: (amount: number) => void;
    squadX: () => number;
}

const ENEMY_HIT: NumberStyle = { size: 0.55, life: 0.7, color: new Color3(1, 0.96, 0.82) };
const CRIT_HIT: NumberStyle = { size: 0.95, life: 1, color: new Color3(1, 0.72, 0.15) };
const SQUAD_HIT: NumberStyle = { size: 0.45, life: 0.6, color: new Color3(1, 0.35, 0.3) };
const NUMBER_BASE_Y = 1.1;
const NUMBER_Y_PER_RADIUS = 2.2;

const CRIT_SPARK = new Color3(1, 0.75, 0.3);
const ENEMY_BURST = new Color3(1, 0.4, 0.15);
const BOSS_BURST = new Color3(1, 0.55, 0.9);
const SQUAD_BURST = new Color3(0.5, 0.75, 1);
const LEVEL_UP = new Color3(1, 0.82, 0.3);

const PICKUP_TIME = 0.2;
const PICKUP_SIZE = 0.5;

const SHAKE_CRIT = 0.06;
const SHAKE_DEATH = 0.05;
const SHAKE_SQUAD_DEATH = 0.3;
const SHAKE_BOSS_DEATH = 0.8;

export function createEventEffects({ particles, numbers, sfx, shake, squadX }: EventEffectsOptions) {
    const pickups: Pickup[] = [];

    function onFired(unit: Unit) {
        const { launch } = WEAPON_SOUNDS[definitionOf(unit).weapon];
        if (launch) {
            sfx.play(launch);
        }
    }

    function onHit(unit: Unit, source: Unit, amount: number, crit: boolean) {
        const { impact } = WEAPON_SOUNDS[definitionOf(source).weapon];
        const { radius, flying } = unit.stats;
        const y = (flying ? FLY_HEIGHT : 0) + NUMBER_BASE_Y + radius * NUMBER_Y_PER_RADIUS;
        if (unit.kind === 'squad') {
            numbers.add(unit.x, y, unit.z, amount, SQUAD_HIT);
            sfx.play(impact);
            return;
        }

        numbers.add(unit.x, y, unit.z, amount, crit ? CRIT_HIT : ENEMY_HIT);
        sfx.play(crit ? 'crit' : impact);
        if (crit) {
            shake(SHAKE_CRIT);
            particles.burst({
                x: unit.x,
                y: y - radius,
                z: unit.z,
                count: 6,
                speed: 5,
                lift: 4,
                size: 0.3,
                life: 0.35,
                color: CRIT_SPARK,
            });
        }
    }

    function onDeath(unit: Unit) {
        const { radius, flying } = unit.stats;
        const y = (flying ? FLY_HEIGHT : 0) + radius;
        if (unit.kind === 'squad') {
            particles.burst({
                x: unit.x,
                y,
                z: unit.z,
                count: 14,
                speed: 4,
                lift: 5,
                size: 0.4,
                life: 0.6,
                color: SQUAD_BURST,
            });
            shake(SHAKE_SQUAD_DEATH);
            sfx.play(SQUAD_DEATH_SOUNDS[unit.owned.id]);
            return;
        }

        const { boss } = unit.definition;
        particles.burst({
            x: unit.x,
            y,
            z: unit.z,
            count: boss ? 80 : Math.round(6 + radius * 12),
            speed: boss ? 9 : 3 + radius * 3,
            lift: boss ? 9 : 5,
            size: boss ? 0.8 : 0.4,
            life: boss ? 1.2 : 0.5,
            color: boss ? BOSS_BURST : ENEMY_BURST,
        });
        if (boss) {
            ring(unit.x, unit.z, 48, 10, 1, BOSS_BURST);
        }
        shake(boss ? SHAKE_BOSS_DEATH : SHAKE_DEATH);
        sfx.play(ENEMY_DEATH_SOUNDS[unit.id]);
    }

    function ring(x: number, z: number, count: number, speed: number, life: number, color: Color3) {
        particles.burst({ x, y: 0.15, z, count, speed, lift: 0, size: 0.6, life, color, ring: true });
    }

    function onLevelUp() {
        const x = squadX();
        ring(x, SQUAD_Z, 40, 9, 0.8, LEVEL_UP);
        particles.burst({ x, y: 0.5, z: SQUAD_Z, count: 40, speed: 3, lift: 11, size: 0.5, life: 1, color: LEVEL_UP });
        sfx.play('levelUp');
    }

    function onGate(gate: Gate, side: GateSide, added: number) {
        if (added === 0) {
            return;
        }

        const color = GATE_COLORS[gate.sides[side].kind];
        const x = gateX(side);
        particles.burst({ x, y: 0.8, z: SQUAD_Z, count: 50, speed: 6, lift: 7, size: 0.45, life: 0.8, color });
        ring(squadX(), SQUAD_Z, 36, 8, 0.7, color);
        sfx.play('gate');
    }

    function onEvent(event: SimEvent) {
        switch (event.kind) {
            case 'hit':
                onHit(event.unit, event.source, event.amount, event.crit);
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
            case 'gated':
                onGate(event.gate, event.side, event.added);
                break;
            case 'defeated':
                sfx.play('defeat');
                break;
            case 'fired':
                onFired(event.unit);
                break;
            case 'spawned':
            case 'attacked':
                break;
        }
    }

    function sync(deltaTime: number) {
        particles.sync(deltaTime);
        const targetX = squadX();
        for (let index = pickups.length - 1; index >= 0; index--) {
            const pickup = pickups[index]!;
            pickup.age += deltaTime;
            const progress = pickup.age / PICKUP_TIME;
            if (progress >= 1) {
                swapRemove(pickups, index);
                continue;
            }

            const { orb } = pickup;
            const pull = progress * progress;
            const size = PICKUP_SIZE * (orb.kind === 'chest' ? 2 : 1) * (1 + progress);
            particles.glow(
                orb.x + (targetX - orb.x) * pull,
                ORB_Y + progress,
                orb.z + (SQUAD_Z - orb.z) * pull,
                size,
                ORB_COLORS[orb.kind],
            );
        }
        particles.flush();
        numbers.sync(deltaTime);
    }

    return { onEvent, sync };
}
