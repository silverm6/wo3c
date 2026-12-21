import type { AssetContainer } from '@babylonjs/core/assetContainer';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Lerp } from '@babylonjs/core/Maths/math.scalar.functions';
import { BAKE_FPS, type BakedClip } from './animation_bake';
import type { BlobShadows } from './blob_shadows';
import type { CrowdModel, CrowdPose, UnitCrowd } from './unit_crowd';
import type { MovingEntity } from '../sim/entities';

export type UnitViews<T extends MovingEntity> = ReturnType<typeof createUnitViews<T>>;

interface UnitView extends CrowdPose {
    model: CrowdModel;
    clipTime: number;
    clipSpeed: number;
    looping: boolean;
    shadowSize: number;
    flyHeight: number;
    flashTimeLeft: number;
    attackTimeLeft: number;
    lockedHeading: number | undefined;
    alwaysDrawn: boolean;
}

interface Corpse {
    view: UnitView;
    timeLeft: number;
    duration: number;
}

interface UnitViewOptions {
    flyHeight?: number;
    scale?: number;
    heading?: number;
    lockHeading?: boolean;
    castsShadow?: boolean;
    travelsFarFromOrigin?: boolean;
}

const FLASH_DURATION = 0.14;
const FLASH_STRENGTH = 0.75;
const NO_FLASH = Color3.Black();

export function createUnitViews<T extends MovingEntity>(
    crowd: UnitCrowd,
    shadows: BlobShadows,
    groundHeightAt?: (x: number, z: number) => number,
) {
    const maxCorpseTime = 2.5;

    const views = new Map<T, UnitView>();
    const corpses: Corpse[] = [];

    function addUnit(unit: T, container: AssetContainer, options: UnitViewOptions = {}) {
        const {
            flyHeight = 0,
            scale = 1,
            heading = 0,
            lockHeading = false,
            castsShadow = true,
            travelsFarFromOrigin = false,
        } = options;

        const model = crowd.modelOf(container);
        const groundY = groundHeightAt?.(unit.x, unit.z) ?? 0;
        const view: UnitView = {
            model,
            x: unit.x,
            y: groundY + flyHeight,
            z: unit.z,
            heading,
            scale,
            clip: model.clips.stand,
            clipTime: 0,
            clipSpeed: 1,
            frame: 0,
            looping: false,
            shadowSize: castsShadow ? model.shadowSize * scale : 0,
            flyHeight,
            flashColor: NO_FLASH,
            flashStrength: 0,
            flashTimeLeft: 0,
            attackTimeLeft: 0,
            lockedHeading: lockHeading ? heading : undefined,
            alwaysDrawn: travelsFarFromOrigin,
        };

        const moving = isMoving(unit);
        loopIdleOrWalk(view, moving);
        views.set(unit, view);
    }

    // Turns to face the target and plays a random attack animation, sped up or slowed down to fit the swing time.
    function playAttack(unit: T, targetX: number, targetZ: number, swingTime: number) {
        const view = views.get(unit);
        if (view === undefined) {
            return;
        }

        const { attacks } = view.model.clips;
        if (attacks.length === 0) {
            return;
        }

        view.heading = headingOf(targetX - unit.x, targetZ - unit.z);
        const clip = attacks[Math.floor(Math.random() * attacks.length)]!;

        playClip(view, clip, false, clip.duration / swingTime, false);
        view.attackTimeLeft = swingTime;
    }

    function flash(unit: T, color: Color3) {
        const view = views.get(unit);
        if (view === undefined) {
            return;
        }

        view.flashTimeLeft = FLASH_DURATION;
        view.flashColor = color;
        view.flashStrength = FLASH_STRENGTH;
    }

    function playDeath(unit: T) {
        const view = views.get(unit);
        if (view === undefined) {
            return;
        }

        views.delete(unit);
        const { death } = view.model.clips;
        if (death === undefined) {
            return;
        }

        playClip(view, death, false, 1, false);
        const duration = Math.min(death.duration, maxCorpseTime);
        corpses.push({ view, timeLeft: duration, duration });
    }

    // Units face the way they move unless their facing is fixed, and go back to walking or standing once their attack
    // animation ends. Dead units stay for their death animation, up to a time limit, while their shadow fades.
    function update(interpolation: number, secondsSinceLastUpdate: number) {
        for (const [unit, view] of views) {
            view.x = Lerp(unit.previousX, unit.x, interpolation);
            view.z = Lerp(unit.previousZ, unit.z, interpolation);
            view.y = (groundHeightAt?.(view.x, view.z) ?? 0) + view.flyHeight;
            fadeFlash(view, secondsSinceLastUpdate);

            view.attackTimeLeft = Math.max(0, view.attackTimeLeft - secondsSinceLastUpdate);
            if (view.attackTimeLeft === 0) {
                const moving = isMoving(unit);
                if (view.lockedHeading !== undefined) {
                    view.heading = view.lockedHeading;
                } else if (moving) {
                    view.heading = headingOf(unit.velocityX, unit.velocityZ);
                }
                loopIdleOrWalk(view, moving);
            }
            advanceClip(view, secondsSinceLastUpdate);
            drawIfOnScreen(view, 1);
        }

        for (let index = corpses.length - 1; index >= 0; index--) {
            const corpse = corpses[index]!;
            fadeFlash(corpse.view, secondsSinceLastUpdate);
            corpse.timeLeft -= secondsSinceLastUpdate;
            if (corpse.timeLeft <= 0) {
                corpses.splice(index, 1);
                continue;
            }

            advanceClip(corpse.view, secondsSinceLastUpdate);
            drawIfOnScreen(corpse.view, corpse.timeLeft / corpse.duration);
        }
    }

    function drawIfOnScreen(view: UnitView, shadowOpacity: number) {
        const { model, x, y, z, scale, flyHeight, shadowSize } = view;
        if (!view.alwaysDrawn && !crowd.isOnScreen(model, x, y, z, scale)) {
            return;
        }

        crowd.add(model, view);
        if (shadowSize > 0) {
            shadows.add(x, y - flyHeight, z, shadowSize, flyHeight, shadowOpacity);
        }
    }

    function dispose() {
        views.clear();
        corpses.length = 0;
    }

    return { addUnit, playAttack, flash, playDeath, update, dispose };
}

// Models face -X after glTF import, so the heading is measured from -X.
export function headingOf(directionX: number, directionZ: number) {
    return Math.atan2(directionZ, -directionX);
}

function isMoving(unit: MovingEntity) {
    return unit.velocityX !== 0 || unit.velocityZ !== 0;
}

function loopIdleOrWalk(view: UnitView, moving: boolean) {
    const clip = moving ? view.model.clips.walk : view.model.clips.stand;
    if (view.clip === clip && view.looping) {
        return;
    }

    playClip(view, clip, true, 1, true);
}

function playClip(view: UnitView, clip: BakedClip, looping: boolean, speed: number, randomStart: boolean) {
    view.clip = clip;
    view.clipTime = randomStart ? Math.random() * clip.duration : 0;
    view.clipSpeed = speed;
    view.looping = looping;
    view.frame = frameOf(view);
}

function advanceClip(view: UnitView, secondsSinceLastUpdate: number) {
    view.clipTime += secondsSinceLastUpdate * view.clipSpeed;
    view.frame = frameOf(view);
}

// Looping animations start over at the end; others stop on their last frame.
function frameOf({ clip, clipTime, looping }: UnitView) {
    const lastFrame = clip.frameCount - 1;
    const frame = Math.floor(clipTime * BAKE_FPS);
    if (!looping) {
        return Math.min(lastFrame, frame);
    }

    return lastFrame > 0 ? frame % lastFrame : 0;
}

function fadeFlash(view: UnitView, secondsSinceLastUpdate: number) {
    view.flashTimeLeft = Math.max(0, view.flashTimeLeft - secondsSinceLastUpdate);
    view.flashStrength = (FLASH_STRENGTH * view.flashTimeLeft) / FLASH_DURATION;
}
