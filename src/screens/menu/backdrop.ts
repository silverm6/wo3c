import type { AssetContainer } from '@babylonjs/core/assetContainer';
import { TargetCamera } from '@babylonjs/core/Cameras/targetCamera';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { ParticleSystem } from '@babylonjs/core/Particles/particleSystem';
import '@babylonjs/core/Particles/particleSystemComponent';
import { Scene } from '@babylonjs/core/scene';
import type { ModelId } from '../../rulebook/models';
import type { ScreenContext } from '../../engine/screen';
import { createBlobShadows } from '../../render/blob_shadows';
import { createLighting } from '../../render/lighting';
import { createTerrain, patchNoise, type TileId } from '../../render/terrain';
import { createUnitViews, headingOf, type UnitPool, type UnitViews } from '../../render/unit_views';
import { moveByVelocity, savePreviousPositions, type MovingEntity } from '../../sim/entities';
import { createRng } from '../../sim/rng';

interface Troop {
    model: ModelId;
    spawnWeight: number;
    speed: number;
    flyHeight?: number;
}

interface Army {
    troops: Troop[];
    marchDirection: 1 | -1;
    minZ: number;
    maxZ: number;
}

interface LoadedArmy {
    army: Army;
    troops: { troop: Troop; container: AssetContainer }[];
}

const ARMIES: Army[] = [
    {
        troops: [
            { model: 'swordsman', spawnWeight: 4, speed: 1 },
            { model: 'elf_archer', spawnWeight: 3, speed: 1 },
            { model: 'knight', spawnWeight: 2, speed: 1.8 },
            { model: 'panther_rider', spawnWeight: 1.5, speed: 1.8 },
            { model: 'dwarf_warrior', spawnWeight: 1, speed: 1 },
            { model: 'rock_giant', spawnWeight: 0.7, speed: 0.8 },
            { model: 'treant', spawnWeight: 0.7, speed: 0.8 },
            { model: 'griffin_rider', spawnWeight: 1, speed: 2, flyHeight: 2.2 },
            { model: 'paladin', spawnWeight: 0.4, speed: 1.1 },
            { model: 'archmage', spawnWeight: 0.4, speed: 1.8 },
        ],
        marchDirection: 1,
        minZ: 1,
        maxZ: 6,
    },
    {
        troops: [
            { model: 'orc_warrior', spawnWeight: 4, speed: 1 },
            { model: 'ghoul', spawnWeight: 3, speed: 1.1 },
            { model: 'wolf_raider', spawnWeight: 2, speed: 1.8 },
            { model: 'bull_warrior', spawnWeight: 1.5, speed: 1.2 },
            { model: 'flesh_golem', spawnWeight: 0.8, speed: 0.8 },
            { model: 'bone_dragon', spawnWeight: 0.6, speed: 2, flyHeight: 2.4 },
            { model: 'death_knight', spawnWeight: 0.4, speed: 1.8 },
            { model: 'orc_warchief', spawnWeight: 0.4, speed: 1.1 },
            { model: 'lich', spawnWeight: 0.4, speed: 1 },
        ],
        marchDirection: -1,
        minZ: -2,
        maxZ: 0,
    },
];

const TROOPS_PER_ARMY = 30;
const MARCH_HALF_LENGTH = 24;
const SKY_COLOR = new Color3(0.13, 0.1, 0.09);
const FOG_DENSITY = 0.045;
const CAMERA_HEIGHT = 1.6;
const CAMERA_DISTANCE = 11;
const CAMERA_FOV = 0.7;
const TARGET_HEIGHT = 1.1;
const SWAY_SPEED = 0.08;
const SWAY_AMPLITUDE = 4;
const TARGET_FOLLOW_RATIO = 0.5;
const TILE_SIZE = 1.25;
const GROUND_TILES = 120;
const ROAD_NEAR_Z = -4;
const ROAD_FAR_Z = 8;
const PATCH_SIZE = 6;
const TERRAIN_SEED = 3;
const ROUGH_DIRT_ABOVE = 0.57;
const ROCK_ABOVE = 0.66;
const GRASS_ABOVE = 0.45;
const GROUND_BRIGHTNESS = 0.6;
const TILE_BRIGHTNESS = {
    dirt: GROUND_BRIGHTNESS,
    dirtRough: GROUND_BRIGHTNESS,
    dirtGrass: GROUND_BRIGHTNESS,
    rock: GROUND_BRIGHTNESS,
    grass: GROUND_BRIGHTNESS,
    grassDark: GROUND_BRIGHTNESS,
};

export async function loadMenuBackdrop({ scene, loadUnit, unitPool }: ScreenContext) {
    async function loadTroop(troop: Troop) {
        const container = await loadUnit(troop.model);

        return { troop, container };
    }

    async function loadArmy(army: Army) {
        const loading = army.troops.map(loadTroop);
        const troops = await Promise.all(loading);

        return { army, troops };
    }

    const loading = ARMIES.map(loadArmy);
    const armies = await Promise.all(loading);

    return () => createMenuBackdrop(scene, unitPool, armies);
}

function createMenuBackdrop(scene: Scene, unitPool: UnitPool, armies: LoadedArmy[]) {
    const scenery = createScenery(scene);
    const embers = createEmbers(scene);
    const shadows = createBlobShadows(scene);
    const unitViews = createUnitViews<MovingEntity>(unitPool, shadows);
    const marchers = spawnArmies(unitViews, armies);

    function tick(deltaTime: number) {
        savePreviousPositions(marchers);
        moveByVelocity(marchers, deltaTime);
        for (const marcher of marchers) {
            if (Math.abs(marcher.x) > MARCH_HALF_LENGTH) {
                const wrapOffset = -2 * MARCH_HALF_LENGTH * Math.sign(marcher.x);
                marcher.x += wrapOffset;
                marcher.previousX += wrapOffset;
            }
        }
    }

    let time = 0;

    function render(interpolation: number, deltaTime: number) {
        time += deltaTime;
        unitViews.update(interpolation, deltaTime);
        scenery.swayCamera(time);
    }

    function dispose() {
        unitViews.dispose();
        shadows.dispose();
        embers.dispose();
        scenery.dispose();
    }

    return { tick, render, dispose };
}

function flatGround() {
    return 0;
}

function tileAt(x: number, z: number): TileId {
    const patch = patchNoise(x / PATCH_SIZE, z / PATCH_SIZE, TERRAIN_SEED);
    if (z > ROAD_NEAR_Z && z < ROAD_FAR_Z) {
        return patch > ROUGH_DIRT_ABOVE ? 'dirtRough' : 'dirt';
    }

    if (patch > ROCK_ABOVE) {
        return 'rock';
    }

    return patch > GRASS_ABOVE ? 'grass' : 'grassDark';
}

function createScenery(scene: Scene) {
    scene.clearColor = Color4.FromColor3(SKY_COLOR);
    scene.fogMode = Scene.FOGMODE_EXP2;
    scene.fogDensity = FOG_DENSITY;
    scene.fogColor = SKY_COLOR;

    const target = new Vector3(0, TARGET_HEIGHT, 0);
    const cameraPosition = new Vector3(0, CAMERA_HEIGHT, -CAMERA_DISTANCE);
    const camera = new TargetCamera('menu-camera', cameraPosition, scene);
    camera.lockedTarget = target;
    camera.fov = CAMERA_FOV;
    camera.minZ = 0.1;
    scene.activeCamera = camera;

    const lighting = createLighting(scene);

    const terrain = createTerrain(scene, {
        name: 'menu-ground',
        columns: GROUND_TILES,
        rows: GROUND_TILES,
        tileSize: TILE_SIZE,
        seed: TERRAIN_SEED,
        brightness: TILE_BRIGHTNESS,
        tileAt,
        heightAt: flatGround,
    });

    function swayCamera(time: number) {
        camera.position.x = Math.sin(time * SWAY_SPEED) * SWAY_AMPLITUDE;
        target.x = camera.position.x * TARGET_FOLLOW_RATIO;
    }

    function dispose() {
        terrain.dispose();
        lighting.dispose();
        camera.dispose();
        scene.fogMode = Scene.FOGMODE_NONE;
    }

    return { swayCamera, dispose };
}

function spawnArmies(unitViews: UnitViews<MovingEntity>, armies: LoadedArmy[]) {
    const rng = createRng(Date.now());
    const marchers: MovingEntity[] = [];

    for (const { army, troops } of armies) {
        for (let index = 0; index < TROOPS_PER_ARMY; index++) {
            const { troop, container } = rng.pickWeighted(troops, (candidate) => candidate.troop.spawnWeight);
            const x = rng.float(-MARCH_HALF_LENGTH, MARCH_HALF_LENGTH);
            const z = rng.float(army.minZ, army.maxZ);
            const marcher = {
                x,
                z,
                previousX: x,
                previousZ: z,
                velocityX: army.marchDirection * troop.speed,
                velocityZ: 0,
            };
            marchers.push(marcher);
            unitViews.addUnit(marcher, container, {
                flyHeight: troop.flyHeight,
                heading: headingOf(marcher.velocityX, marcher.velocityZ),
            });
        }
    }

    return marchers;
}

function createEmbers(scene: Scene) {
    const texture = new DynamicTexture('ember', 64, scene, false);
    const context = texture.getContext();
    const emberGradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
    emberGradient.addColorStop(0, 'rgba(255, 240, 200, 1)');
    emberGradient.addColorStop(0.3, 'rgba(255, 170, 70, 0.9)');
    emberGradient.addColorStop(1, 'rgba(255, 120, 20, 0)');
    context.fillStyle = emberGradient;
    context.fillRect(0, 0, 64, 64);
    texture.hasAlpha = true;
    texture.update();

    const embers = new ParticleSystem('embers', 400, scene);
    embers.particleTexture = texture;
    embers.blendMode = ParticleSystem.BLENDMODE_ADD;
    embers.emitter = new Vector3(0, 0, 3);
    embers.minEmitBox = new Vector3(-14, 0, -6);
    embers.maxEmitBox = new Vector3(14, 0.5, 10);
    embers.direction1 = new Vector3(-0.3, 1, -0.1);
    embers.direction2 = new Vector3(0.3, 1, 0.1);
    embers.gravity = new Vector3(0, 0.05, 0);
    embers.minEmitPower = 0.3;
    embers.maxEmitPower = 0.7;
    embers.minLifeTime = 6;
    embers.maxLifeTime = 12;
    embers.minSize = 0.03;
    embers.maxSize = 0.08;
    embers.emitRate = 25;
    embers.color1 = new Color4(1, 0.75, 0.4, 1);
    embers.color2 = new Color4(1, 0.5, 0.15, 0.8);
    embers.colorDead = new Color4(1, 0.3, 0, 0);
    embers.preWarmCycles = 400;
    embers.preWarmStepOffset = 5;
    embers.start();

    return embers;
}
