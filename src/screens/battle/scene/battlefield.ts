import { TargetCamera } from '@babylonjs/core/Cameras/targetCamera';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Lerp, SmoothStep } from '@babylonjs/core/Maths/math.scalar.functions';
import { createLighting } from '../../../render/lighting';
import { createProps, type PropId, type PropPlacement } from '../../../render/props';
import {
    createTerrain,
    hashNoise,
    patchNoise,
    roadTile,
    tilePatch,
    wildTile,
    type TerrainCorner,
    type TileId,
} from '../../../render/terrain';
import { FIELD_HALF_WIDTH, SPAWN_Z } from '../../../rulebook/rules';
import type { BattleFrame } from './battle_visual';

export const CAMERA_PITCH = 0.8;

const BANK_FOOT_BELOW = 0.12;
const TREES: PropId[] = ['tree0', 'tree1', 'tree2', 'tree3', 'tree4', 'tree5'];

export async function createBattlefield(root: TransformNode) {
    const cameraFov = 0.5;
    const nearEdgeZ = -5;
    const farEdgeZ = SPAWN_Z;
    const viewMargin = 0.8;
    const viewHalfWidth = FIELD_HALF_WIDTH + viewMargin;
    const laneTiles = 7;
    const tileSize = (2 * FIELD_HALF_WIDTH) / laneTiles;
    const groundTiles = 140;
    const laneBrightness = 0.62;
    const surroundingsBrightness = 0.55;
    const tileBrightness = {
        dirt: laneBrightness,
        dirtRough: laneBrightness,
        dirtGrass: surroundingsBrightness,
        rock: surroundingsBrightness,
        grass: surroundingsBrightness,
        grassDark: surroundingsBrightness,
    };
    const skyColor = new Color3(0.07, 0.06, 0.05);
    const shakeDistance = 0.6;
    const shakeDecay = 1.8;
    const shakeRateX = 71;
    const shakeRateZ = 53;

    const scene = root.getScene();
    const engine = scene.getEngine();

    const cameraPosition = Vector3.Zero();
    const camera = new TargetCamera('battle-camera', cameraPosition, scene);
    camera.rotation.x = CAMERA_PITCH;
    camera.fov = cameraFov;
    camera.minZ = 1;
    camera.maxZ = 500;

    const lighting = createLighting(root);
    const terrain = createTerrain(root, {
        name: 'battle-ground',
        columns: groundTiles,
        rows: groundTiles,
        tileSize,
        brightness: tileBrightness,
    });
    const props = await createProps(root);

    let fittedAspect = 0;
    let cameraRestY = 0;
    let cameraRestZ = 0;
    let shakeTrauma = 0;
    let shakeTime = 0;

    // Adds to the shake up to the given limit. A shake already above the limit is left as it is.
    function shake(amount: number, limit: number) {
        if (shakeTrauma < limit) {
            shakeTrauma = Math.min(limit, shakeTrauma + amount);
        }
    }

    function draw({ secondsSinceLastUpdate, daylight }: BattleFrame) {
        lighting.apply(daylight);
        placeCamera(secondsSinceLastUpdate);
    }

    function placeCamera(secondsSinceLastUpdate: number) {
        fitCameraToField();

        shakeTrauma = Math.max(0, shakeTrauma - shakeDecay * secondsSinceLastUpdate);
        shakeTime += secondsSinceLastUpdate;

        const shakeOffset = shakeTrauma * shakeTrauma * shakeDistance;
        camera.position.set(
            shakeOffset * Math.sin(shakeTime * shakeRateX),
            cameraRestY,
            cameraRestZ + shakeOffset * Math.sin(shakeTime * shakeRateZ),
        );
    }

    // Pulls the camera back just far enough that both the full lane width and the whole stretch from just behind the
    // squad to where enemies spawn are on screen.
    function fitCameraToField() {
        const width = engine.getRenderWidth();
        const height = engine.getRenderHeight();
        if (height === 0) {
            return;
        }

        const aspect = width / height;
        if (aspect === fittedAspect) {
            return;
        }

        fittedAspect = aspect;
        const sin = Math.sin(CAMERA_PITCH);
        const cos = Math.cos(CAMERA_PITCH);
        const tanVertical = Math.tan(cameraFov / 2);
        const tanHorizontal = tanVertical * fittedAspect;
        const depthForWidth = viewHalfWidth / tanHorizontal;
        const depthForLength = ((farEdgeZ - nearEdgeZ) * (sin - tanVertical * cos)) / (2 * tanVertical);
        const nearDepth = Math.max(depthForWidth, depthForLength);

        cameraRestY = nearDepth * (sin + tanVertical * cos);
        cameraRestZ = nearEdgeZ - nearDepth * (cos - tanVertical * sin);
    }

    function generate(seed: number) {
        terrain.generate({ seed, cornerAt: (x, z) => cornerAt(x, z, seed) });
        const placements = scatterProps(terrain.surfaceHeightAt, seed);
        props.place(placements);
    }

    function activate() {
        scene.clearColor = Color4.FromColor3(skyColor);
        scene.activeCamera = camera;
    }

    function start(seed: number) {
        generate(seed);
        activate();
    }

    function warmUp() {
        placeCamera(0);
    }

    function clear() {
        shakeTrauma = 0;
    }

    start(0);

    return { groundHeightAt: terrain.surfaceHeightAt, start, shake, draw, warmUp, clear };
}

function cornerAt(x: number, z: number, seed: number): TerrainCorner {
    const rise = bankRise(x, z, seed);
    const tile = tileAt(x, z, rise, seed);
    const height = groundHeightAt(x, z, rise, seed);

    return { tile, height };
}

function groundHeightAt(x: number, z: number, rise: number, seed: number) {
    const bankHeight = 1.3;
    const hillSize = 8;
    const hillHeight = 2.2;

    const hill = patchNoise(x / hillSize, z / hillSize, seed + 2);

    return rise * bankHeight + rise * rise * hill * hillHeight;
}

// Dirt in the lane (rough dirt in some patches), dirt-grass at the foot of the bank, rock or dirt-grass on the slope,
// and grass, dark grass or rock on top.
function tileAt(x: number, z: number, rise: number, seed: number): TileId {
    const bankTopAbove = 0.8;
    const bankRockAbove = 0.48;

    const patch = tilePatch(x, z, seed);
    if (Math.abs(x) < FIELD_HALF_WIDTH) {
        return roadTile(patch);
    }

    if (rise < BANK_FOOT_BELOW) {
        return 'dirtGrass';
    }

    if (rise < bankTopAbove) {
        return patch > bankRockAbove ? 'rock' : 'dirtGrass';
    }

    return wildTile(patch);
}

// Props are spread roughly evenly, each at a random spot. Trees get a slight random turn and everything else any turn,
// plus a random size. Props sink slightly into the ground.
function scatterProps(surfaceHeightAt: (x: number, z: number) => number, seed: number) {
    const treeScale = { min: 0.85, max: 1.25 };
    const propScale = { min: 0.7, max: 1.1 };
    const propCell = 1.1;
    const propMinZ = -16;
    const propMaxZ = 36;
    const propMaxX = 28;
    const treeYawJitter = 0.25;
    const sinkDepth = 0.05;

    const placements: PropPlacement[] = [];
    const lastColumn = Math.ceil(propMaxX / propCell);
    for (let row = Math.floor(propMinZ / propCell); row <= propMaxZ / propCell; row++) {
        for (let column = -lastColumn; column < lastColumn; column++) {
            const x = (column + hashNoise(column, row, seed + 10)) * propCell;
            const z = (row + hashNoise(column, row, seed + 11)) * propCell;
            const roll = hashNoise(column, row, seed + 12);
            const variantRoll = hashNoise(column, row, seed + 13);
            const prop = pickProp(x, z, seed, roll, variantRoll);
            if (prop === undefined) {
                continue;
            }

            const isTree = TREES.includes(prop);
            const scale = isTree ? treeScale : propScale;
            const yawRoll = hashNoise(column, row, seed + 14);
            const scaleRoll = hashNoise(column, row, seed + 15);
            placements.push({
                prop,
                x,
                y: surfaceHeightAt(x, z) - sinkDepth,
                z,
                yaw: isTree ? (yawRoll - 0.5) * 2 * treeYawJitter : yawRoll * 2 * Math.PI,
                scale: Lerp(scale.min, scale.max, scaleRoll),
            });
        }
    }

    return placements;
}

// Nothing right next to the lane. Trees grow high up the banks in forest patches. A bit further from the lane, on the
// bank, rocks and rock chunks show up now and then. Anywhere else may get a grass tuft.
function pickProp(x: number, z: number, seed: number, roll: number, variantRoll: number): PropId | undefined {
    const forestSize = 6;
    const forestAbove = 0.42;
    const treeRiseAbove = 0.85;
    const treeChance = 0.75;
    const rockChance = 0.07;
    const rockChunkChance = 0.11;
    const grassTuftChance = 0.32;
    const propClearance = 1.1;
    const grassTuftClearance = 0.35;
    const rocks: PropId[] = ['rock0', 'rock1', 'rock2', 'rock3'];
    const rockChunks: PropId[] = ['rockChunks0', 'rockChunks1', 'rockChunks2'];
    const grassTufts: PropId[] = ['grassTuft0', 'grassTuft1', 'grassTuft2', 'grassTuft3'];

    const clearance = Math.abs(x) - FIELD_HALF_WIDTH;
    if (clearance < grassTuftClearance) {
        return undefined;
    }

    const rise = bankRise(x, z, seed);
    const forest = patchNoise(x / forestSize, z / forestSize, seed + 3);
    if (rise > treeRiseAbove && forest > forestAbove && roll < treeChance) {
        return pickVariant(TREES, variantRoll);
    }

    if (clearance >= propClearance) {
        if (rise > BANK_FOOT_BELOW && roll < rockChance) {
            return pickVariant(rocks, variantRoll);
        }

        if (rise > BANK_FOOT_BELOW && roll < rockChunkChance) {
            return pickVariant(rockChunks, variantRoll);
        }
    }

    return roll < grassTuftChance ? pickVariant(grassTufts, variantRoll) : undefined;
}

// How far up the side bank a spot is: 0 on flat ground, 1 at the top. The bank starts a little way outside the lane,
// closer in some places and further in others so its edge isn't a straight line, and rises smoothly.
function bankRise(x: number, z: number, seed: number) {
    const bankStart = FIELD_HALF_WIDTH + 0.7;
    const bankWobble = 0.6;
    const bankWobbleSize = 5;
    const bankSideOffset = 50;
    const bankWidth = 3.2;

    const side = x < 0 ? -1 : 1;
    const wobble = patchNoise(z / bankWobbleSize, side * bankSideOffset, seed + 1);
    const distance = Math.abs(x) - bankStart - wobble * bankWobble;

    return SmoothStep(0, 1, distance / bankWidth);
}

function pickVariant(variants: PropId[], roll: number) {
    return variants[Math.floor(roll * variants.length)]!;
}
