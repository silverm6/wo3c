import { Color3 } from '@babylonjs/core/Maths/math.color';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Sfx } from '../../../audio/sfx';
import { ENEMY_DEATH_SOUNDS, SQUAD_DEATH_SOUNDS } from '../../../audio/death_sounds';
import { WEAPON_SOUNDS } from '../../../audio/weapon_sounds';
import { createLightningArcs } from '../../../render/lightning_arcs';
import { createDamageNumbers, type DamageNumberStyle } from '../../../render/damage_numbers';
import { createParticles, type BurstStyle } from '../../../render/particles';
import { FLY_HEIGHT, SQUAD_Z } from '../../../rulebook/rules';
import type { BattleFrame, WarmUpSpot } from './battle_visual';
import { CAMERA_PITCH } from './battlefield';
import { ORB_COLORS, ORB_Y } from './orbs';
import { REINFORCEMENT_COLORS, reinforcementPanelX } from './reinforcement_views';
import type { Units } from './units';
import {
    definitionOf,
    type Reinforcement,
    type ReinforcementSide,
    type Orb,
    type SimEvent,
    type Unit,
} from '../../../sim/entities';

interface PickupGlow {
    orb: Orb;
    age: number;
}

interface EventEffectsOptions {
    units: Units;
    sfx: Sfx;
    shake: (amount: number, limit: number) => void;
}

export function createEventEffects(root: TransformNode, { units, sfx, shake }: EventEffectsOptions) {
    const enemyFlash = Color3.White();
    const squadFlash = new Color3(1, 0.25, 0.2);

    const enemyHitNumber: DamageNumberStyle = { size: 0.55, lifetime: 0.7, color: new Color3(1, 0.96, 0.82) };
    const critHitNumber: DamageNumberStyle = { size: 0.95, lifetime: 1, color: new Color3(1, 0.72, 0.15) };
    const squadHitNumber: DamageNumberStyle = { size: 0.45, lifetime: 0.6, color: new Color3(1, 0.35, 0.3) };
    const numberBaseY = 1.1;
    const numberYPerRadius = 2.2;

    const ringY = 0.15;

    const critSparkColor = new Color3(1, 0.75, 0.3);
    const critSparks: BurstStyle = { count: 6, speed: 5, upwardSpeed: 4, size: 0.3, lifetime: 0.35 };

    const enemyBurstColor = new Color3(1, 0.4, 0.15);
    const squadBurstColor = new Color3(0.5, 0.75, 1);
    const squadDeathBurst: BurstStyle = { count: 14, speed: 4, upwardSpeed: 5, size: 0.4, lifetime: 0.6 };

    const bossBurstColor = new Color3(1, 0.55, 0.9);
    const bossDeathBurst: BurstStyle = { count: 80, speed: 9, upwardSpeed: 9, size: 0.8, lifetime: 1.2 };
    const bossDeathRing: BurstStyle = { count: 48, speed: 10, upwardSpeed: 0, size: 0.6, lifetime: 1, isRing: true };

    const lightningColor = new Color3(0.55, 0.8, 1);
    const lightningY = 0.8;
    const lightningSparks: BurstStyle = { count: 8, speed: 6, upwardSpeed: 3, size: 0.25, lifetime: 0.25 };

    const blastColor = new Color3(1, 0.5, 0.15);
    const blastRingSpeedPerRadius = 4;

    const levelUpColor = new Color3(1, 0.82, 0.3);
    const levelUpFountain: BurstStyle = { count: 40, speed: 3, upwardSpeed: 11, size: 0.5, lifetime: 1 };
    const levelUpRing: BurstStyle = { count: 40, speed: 9, upwardSpeed: 0, size: 0.6, lifetime: 0.8, isRing: true };

    const reinforcementFountain: BurstStyle = { count: 50, speed: 6, upwardSpeed: 7, size: 0.45, lifetime: 0.8 };
    const reinforcementRing: BurstStyle = {
        count: 36,
        speed: 8,
        upwardSpeed: 0,
        size: 0.6,
        lifetime: 0.7,
        isRing: true,
    };

    const pickupGlowDuration = 0.2;
    const pickupGlowSize = 0.5;

    const shakeCrit = 0.06;
    const shakeDeath = 0.05;
    const shakeSquadDeath = 0.3;
    const shakeBossDeath = 0.8;
    const shakeLimitSmall = 0.35;
    const shakeLimitSquadDeath = 0.6;
    const shakeLimitBossDeath = 1;

    const warmUpColor = Color3.White();

    const particles = createParticles(root, CAMERA_PITCH);
    const damageNumbers = createDamageNumbers(root, CAMERA_PITCH);
    const lightningArcs = createLightningArcs(root);
    const pickups: PickupGlow[] = [];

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
                onLevelUp(event.squadX);
                break;
            case 'passedReinforcement':
                onPassedReinforcement(event.reinforcement, event.side, event.troopsAdded, event.squadX);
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
                units.spawn(event.unit);
                break;
            case 'attacked':
                units.playAttack(event.attacker, event.target.x, event.target.z, event.swingTime);
                break;
        }
    }

    function onFired(unit: Unit) {
        const { launch } = WEAPON_SOUNDS[definitionOf(unit).weapon];
        if (launch !== undefined) {
            sfx.play(launch);
        }
    }

    function onHit(target: Unit, attacker: Unit, amount: number, crit: boolean) {
        const { impact } = WEAPON_SOUNDS[definitionOf(attacker).weapon];
        const { radius, flying } = target.stats;
        const y = (flying ? FLY_HEIGHT : 0) + numberBaseY + radius * numberYPerRadius;

        if (target.kind === 'squad') {
            units.flash(target, squadFlash);
            damageNumbers.add(target.x, y, target.z, amount, squadHitNumber);
            sfx.play(impact);
            return;
        }

        units.flash(target, enemyFlash);
        damageNumbers.add(target.x, y, target.z, amount, crit ? critHitNumber : enemyHitNumber);
        sfx.play(crit ? 'crit' : impact);
        if (crit) {
            shake(shakeCrit, shakeLimitSmall);
            particles.burst(critSparks, critSparkColor, target.x, y - radius, target.z);
        }
    }

    function onDeath(unit: Unit) {
        units.playDeath(unit);

        const { radius, flying } = unit.stats;
        const y = (flying ? FLY_HEIGHT : 0) + radius;

        if (unit.kind === 'squad') {
            particles.burst(squadDeathBurst, squadBurstColor, unit.x, y, unit.z);
            shake(shakeSquadDeath, shakeLimitSquadDeath);
            sfx.play(SQUAD_DEATH_SOUNDS[unit.group.ownedUnit.id]);
            return;
        }

        if (unit.definition.isBoss) {
            particles.burst(bossDeathBurst, bossBurstColor, unit.x, y, unit.z);
            particles.burst(bossDeathRing, bossBurstColor, unit.x, ringY, unit.z);
            shake(shakeBossDeath, shakeLimitBossDeath);
        } else {
            const style = {
                count: Math.round(6 + radius * 12),
                speed: 3 + radius * 3,
                upwardSpeed: 5,
                size: 0.4,
                lifetime: 0.5,
            };
            particles.burst(style, enemyBurstColor, unit.x, y, unit.z);
            shake(shakeDeath, shakeLimitSmall);
        }

        sfx.play(ENEMY_DEATH_SOUNDS[unit.id]);
    }

    function onArc(from: Unit, to: Unit) {
        lightningArcs.add(from, to, lightningY);
        for (const unit of [from, to]) {
            particles.burst(lightningSparks, lightningColor, unit.x, lightningY, unit.z);
        }
    }

    function onBlast(x: number, z: number, radius: number) {
        const style = {
            count: 24,
            speed: radius * blastRingSpeedPerRadius,
            upwardSpeed: 0,
            size: 0.6,
            lifetime: 0.4,
            isRing: true,
        };
        particles.burst(style, blastColor, x, ringY, z);
    }

    function onLevelUp(squadX: number) {
        particles.burst(levelUpRing, levelUpColor, squadX, ringY, SQUAD_Z);
        particles.burst(levelUpFountain, levelUpColor, squadX, 0.5, SQUAD_Z);
        sfx.play('levelUp');
    }

    function onPassedReinforcement(
        reinforcement: Reinforcement,
        side: ReinforcementSide,
        troopsAdded: number,
        squadX: number,
    ) {
        if (troopsAdded === 0) {
            return;
        }

        const color = REINFORCEMENT_COLORS[reinforcement.sides[side].kind];
        const panelX = reinforcementPanelX(side);

        particles.burst(reinforcementFountain, color, panelX, 0.8, SQUAD_Z);
        particles.burst(reinforcementRing, color, squadX, ringY, SQUAD_Z);
        sfx.play('reinforcement');
    }

    function draw({ game, secondsSinceLastUpdate }: BattleFrame) {
        particles.update(secondsSinceLastUpdate);
        drawPickupGlows(secondsSinceLastUpdate, game.squadX);
        particles.flush();
        damageNumbers.update(secondsSinceLastUpdate);
        lightningArcs.update(secondsSinceLastUpdate);
    }

    // Collected orbs leave a glow that quickly flies to the squad, speeding up, rising and growing as it goes.
    function drawPickupGlows(secondsSinceLastUpdate: number, squadX: number) {
        for (let index = pickups.length - 1; index >= 0; index--) {
            const pickup = pickups[index]!;
            pickup.age += secondsSinceLastUpdate;
            const progress = pickup.age / pickupGlowDuration;
            if (progress >= 1) {
                pickups.splice(index, 1);
                continue;
            }

            const { orb } = pickup;
            const pullProgress = progress * progress;
            const size = pickupGlowSize * (orb.kind === 'chest' ? 2 : 1) * (1 + progress);
            particles.drawGlow(
                orb.x + (squadX - orb.x) * pullProgress,
                ORB_Y + progress,
                orb.z + (SQUAD_Z - orb.z) * pullProgress,
                size,
                ORB_COLORS[orb.kind],
            );
        }
    }

    function warmUp({ y, z }: WarmUpSpot) {
        particles.drawGlow(0, y, z, 1, warmUpColor);
        particles.flush();

        damageNumbers.add(0, y, z, 1_234_567_890, { size: 1, lifetime: 1, color: warmUpColor });
        damageNumbers.update(0.5);

        lightningArcs.warmUp(y, z);
    }

    function clear() {
        particles.clear();
        damageNumbers.clear();
        lightningArcs.clear();
        pickups.length = 0;
    }

    return { onEvent, draw, warmUp, clear };
}
