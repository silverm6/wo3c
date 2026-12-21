import type { AssetContainer } from '@babylonjs/core/assetContainer';
import { TargetCamera } from '@babylonjs/core/Cameras/targetCamera';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { ParticleSystem } from '@babylonjs/core/Particles/particleSystem';
import '@babylonjs/core/Particles/particleSystemComponent';
import { Scene } from '@babylonjs/core/scene';
import type { ModelId } from '../../rulebook/models';
import { createBlobShadows } from '../../render/blob_shadows';
import { createLighting } from '../../render/lighting';
import { createRadialTexture } from '../../render/materials';
import type { UnitLoader } from '../../render/unit_loader';
import { createTerrain, roadTile, tilePatch, wildTile, type TerrainCorner } from '../../render/terrain';
import type { UnitCrowd } from '../../render/unit_crowd';
import { createUnitViews, headingOf, type UnitViews } from '../../render/unit_views';
import { moveByVelocity, savePreviousPositions, type MovingEntity } from '../../sim/entities';
import { createRng } from '../../sim/rng';

export interface LoadedArmy {
    army: Army;
    troops: { troop: Troop; container: AssetContainer }[];
}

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

const MARCH_HALF_LENGTH = 24;
const TERRAIN_SEED = 3;

export function loadMenuArmies(loadUnit: UnitLoader) {
    const armies: Army[] = [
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

    const loading = armies.map(async (army): Promise<LoadedArmy> => {
        const loadingTroops = army.troops.map(async (troop) => ({ troop, container: await loadUnit(troop.model) }));
        const troops = await Promise.all(loadingTroops);

        return { army, troops };
    });

    return Promise.all(loading);
}

export function createMenuBackdrop(scene: Scene, unitCrowd: UnitCrowd, armies: LoadedArmy[]) {
    const root = new TransformNode('menu', scene);
    const scenery = createScenery(root);
    const embers = createEmbers(scene);
    const shadows = createBlobShadows(root);
    const unitViews = createUnitViews<MovingEntity>(unitCrowd, shadows);
    const marchers = spawnArmies(unitViews, armies);

    function tick(secondsSinceLastUpdate: number) {
        savePreviousPositions(marchers);
        moveByVelocity(marchers, secondsSinceLastUpdate);

        for (const marcher of marchers) {
            if (Math.abs(marcher.x) > MARCH_HALF_LENGTH) {
                const wrapOffset = -2 * MARCH_HALF_LENGTH * Math.sign(marcher.x);
                marcher.x += wrapOffset;
                marcher.previousX += wrapOffset;
            }
        }
    }

    let time = 0;

    function render(interpolation: number, secondsSinceLastUpdate: number) {
        time += secondsSinceLastUpdate;
        scenery.swayCamera(time);
        shadows.clear();
        unitCrowd.beginFrame();
        unitViews.update(interpolation, secondsSinceLastUpdate);
        unitCrowd.endFrame();
        shadows.flush();
    }

    function dispose() {
        unitViews.dispose();
        embers.dispose();
        root.dispose(false, true);
        scene.fogMode = Scene.FOGMODE_NONE;
    }

    return { tick, render, dispose };
}

function cornerAt(x: number, z: number): TerrainCorner {
    const roadNearZ = -4;
    const roadFarZ = 8;

    const patch = tilePatch(x, z, TERRAIN_SEED);
    const tile = z > roadNearZ && z < roadFarZ ? roadTile(patch) : wildTile(patch);

    return { tile, height: 0 };
}

function createScenery(root: TransformNode) {
    const skyColor = new Color3(0.13, 0.1, 0.09);
    const fogDensity = 0.045;
    const cameraHeight = 1.6;
    const cameraDistance = 11;
    const cameraFov = 0.7;
    const targetHeight = 1.1;
    const swaySpeed = 0.08;
    const swayAmplitude = 4;
    const targetFollowRatio = 0.5;
    const tileSize = 1.25;
    const groundTiles = 120;
    const groundBrightness = 0.6;
    const tileBrightness = {
        dirt: groundBrightness,
        dirtRough: groundBrightness,
        dirtGrass: groundBrightness,
        rock: groundBrightness,
        grass: groundBrightness,
        grassDark: groundBrightness,
    };

    const scene = root.getScene();
    scene.clearColor = Color4.FromColor3(skyColor);
    scene.fogMode = Scene.FOGMODE_EXP2;
    scene.fogDensity = fogDensity;
    scene.fogColor = skyColor;

    const target = new Vector3(0, targetHeight, 0);
    const cameraPosition = new Vector3(0, cameraHeight, -cameraDistance);
    const camera = new TargetCamera('menu-camera', cameraPosition, scene);
    camera.lockedTarget = target;
    camera.fov = cameraFov;
    camera.minZ = 0.1;
    camera.parent = root;
    scene.activeCamera = camera;

    createLighting(root);
    const terrain = createTerrain(root, {
        name: 'menu-ground',
        columns: groundTiles,
        rows: groundTiles,
        tileSize,
        brightness: tileBrightness,
    });
    terrain.generate({ seed: TERRAIN_SEED, cornerAt });

    function swayCamera(time: number) {
        camera.position.x = Math.sin(time * swaySpeed) * swayAmplitude;
        target.x = camera.position.x * targetFollowRatio;
    }

    return { swayCamera };
}

function spawnArmies(unitViews: UnitViews<MovingEntity>, armies: LoadedArmy[]) {
    const troopsPerArmy = 30;

    const seed = Date.now();
    const rng = createRng(seed);
    const marchers: MovingEntity[] = [];

    for (const { army, troops } of armies) {
        for (let index = 0; index < troopsPerArmy; index++) {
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
    const texture = createRadialTexture('ember', scene, 64, [
        [0, 'rgba(255, 240, 200, 1)'],
        [0.3, 'rgba(255, 170, 70, 0.9)'],
        [1, 'rgba(255, 120, 20, 0)'],
    ]);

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
