import { TargetCamera } from '@babylonjs/core/Cameras/targetCamera';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Scene } from '@babylonjs/core/scene';
import { createLighting, type Daylight } from '../../render/lighting';
import { createProps, type PropId, type PropPlacement } from '../../render/props';
import { createTerrain, hashNoise, patchNoise, type TileId } from '../../render/terrain';
import { FIELD_HALF_WIDTH, SPAWN_Z } from '../../rulebook/rules';
import { clamp01, lerp, smoothstep } from '../../util/math';

export const CAMERA_PITCH = 0.8;
const CAMERA_FOV = 0.5;
const NEAR_EDGE_Z = -5;
const FAR_EDGE_Z = SPAWN_Z;
const VIEW_MARGIN = 0.8;
const VIEW_HALF_WIDTH = FIELD_HALF_WIDTH + VIEW_MARGIN;
const LANE_TILES = 7;
const TILE_SIZE = (2 * FIELD_HALF_WIDTH) / LANE_TILES;
const GROUND_TILES = 140;
const PATCH_SIZE = 6;
const TERRAIN_SEED = 7;
const ROUGH_DIRT_ABOVE = 0.57;
const ROCK_ABOVE = 0.66;
const GRASS_ABOVE = 0.45;
const BANK_START = FIELD_HALF_WIDTH + 0.7;
const BANK_WOBBLE = 0.6;
const BANK_WOBBLE_SIZE = 5;
const BANK_SIDE_OFFSET = 50;
const BANK_WIDTH = 3.2;
const BANK_HEIGHT = 1.3;
const HILL_SIZE = 8;
const HILL_HEIGHT = 2.2;
const BANK_FOOT_BELOW = 0.12;
const BANK_TOP_ABOVE = 0.8;
const BANK_ROCK_ABOVE = 0.48;
const PROP_CELL = 1.1;
const PROP_MIN_Z = -16;
const PROP_MAX_Z = 36;
const PROP_MAX_X = 28;
const FOREST_SIZE = 6;
const FOREST_ABOVE = 0.42;
const TREE_RISE_ABOVE = 0.85;
const TREE_CHANCE = 0.75;
const ROCK_CHANCE = 0.07;
const ROCK_CHUNK_CHANCE = 0.11;
const DEBRIS_CHANCE = 0.025;
const GRASS_TUFT_CHANCE = 0.32;
const DEBRIS_RISE_BELOW = 0.4;
const PROP_CLEARANCE = 1.1;
const GRASS_TUFT_CLEARANCE = 0.35;
const TREE_SCALE = { min: 0.85, max: 1.25 };
const TREE_YAW_JITTER = 0.25;
const PROP_SCALE = { min: 0.7, max: 1.1 };
const SINK_DEPTH = 0.05;
const TREES: PropId[] = ['tree0', 'tree1', 'tree2', 'tree3', 'tree4', 'tree5'];
const ROCKS: PropId[] = ['rock0', 'rock1', 'rock2', 'rock3'];
const ROCK_CHUNKS: PropId[] = ['rockChunks0', 'rockChunks1', 'rockChunks2'];
const GRASS_TUFTS: PropId[] = ['grassTuft0', 'grassTuft1', 'grassTuft2', 'grassTuft3'];
const DEBRIS: PropId[] = ['skullPile0', 'skullPile1', 'ribBones0', 'ribBones1', 'weapons', 'barricade0', 'barricade1'];
const LANE_BRIGHTNESS = 0.62;
const SURROUNDINGS_BRIGHTNESS = 0.55;
const TILE_BRIGHTNESS = {
    dirt: LANE_BRIGHTNESS,
    dirtRough: LANE_BRIGHTNESS,
    dirtGrass: SURROUNDINGS_BRIGHTNESS,
    rock: SURROUNDINGS_BRIGHTNESS,
    grass: SURROUNDINGS_BRIGHTNESS,
    grassDark: SURROUNDINGS_BRIGHTNESS,
};
const SKY_COLOR = new Color3(0.07, 0.06, 0.05);
const SHAKE_DISTANCE = 0.6;
const SHAKE_DECAY = 1.8;
const SHAKE_RATE_X = 71;
const SHAKE_RATE_Z = 53;

function bankRise(x: number, z: number) {
    const side = x < 0 ? -1 : 1;
    const wobble = patchNoise(z / BANK_WOBBLE_SIZE, side * BANK_SIDE_OFFSET, TERRAIN_SEED + 1);
    const distance = Math.abs(x) - BANK_START - wobble * BANK_WOBBLE;

    return smoothstep(clamp01(distance / BANK_WIDTH));
}

function groundHeightAt(x: number, z: number) {
    const hill = patchNoise(x / HILL_SIZE, z / HILL_SIZE, TERRAIN_SEED + 2);
    const rise = bankRise(x, z);

    return rise * BANK_HEIGHT + rise * rise * hill * HILL_HEIGHT;
}

function tileAt(x: number, z: number): TileId {
    const patch = patchNoise(x / PATCH_SIZE, z / PATCH_SIZE, TERRAIN_SEED);
    if (Math.abs(x) < FIELD_HALF_WIDTH) {
        return patch > ROUGH_DIRT_ABOVE ? 'dirtRough' : 'dirt';
    }

    const rise = bankRise(x, z);
    if (rise < BANK_FOOT_BELOW) {
        return 'dirtGrass';
    }

    if (rise < BANK_TOP_ABOVE) {
        return patch > BANK_ROCK_ABOVE ? 'rock' : 'dirtGrass';
    }

    if (patch > ROCK_ABOVE) {
        return 'rock';
    }

    return patch > GRASS_ABOVE ? 'grass' : 'grassDark';
}

function pickVariant(variants: PropId[], roll: number) {
    return variants[Math.floor(roll * variants.length)]!;
}

function pickProp(x: number, z: number, roll: number, variantRoll: number): PropId | undefined {
    const clearance = Math.abs(x) - FIELD_HALF_WIDTH;
    if (clearance < GRASS_TUFT_CLEARANCE) {
        return undefined;
    }

    const rise = bankRise(x, z);
    const forest = patchNoise(x / FOREST_SIZE, z / FOREST_SIZE, TERRAIN_SEED + 3);
    if (rise > TREE_RISE_ABOVE && forest > FOREST_ABOVE && roll < TREE_CHANCE) {
        return pickVariant(TREES, variantRoll);
    }

    if (clearance >= PROP_CLEARANCE) {
        if (rise > BANK_FOOT_BELOW && roll < ROCK_CHANCE) {
            return pickVariant(ROCKS, variantRoll);
        }

        if (rise > BANK_FOOT_BELOW && roll < ROCK_CHUNK_CHANCE) {
            return pickVariant(ROCK_CHUNKS, variantRoll);
        }

        if (rise < DEBRIS_RISE_BELOW && roll < DEBRIS_CHANCE) {
            return pickVariant(DEBRIS, variantRoll);
        }
    }

    return roll < GRASS_TUFT_CHANCE ? pickVariant(GRASS_TUFTS, variantRoll) : undefined;
}

function scatterProps(surfaceHeightAt: (x: number, z: number) => number) {
    const placements: PropPlacement[] = [];
    const lastColumn = Math.ceil(PROP_MAX_X / PROP_CELL);
    for (let row = Math.floor(PROP_MIN_Z / PROP_CELL); row <= PROP_MAX_Z / PROP_CELL; row++) {
        for (let column = -lastColumn; column < lastColumn; column++) {
            const x = (column + hashNoise(column, row, TERRAIN_SEED + 10)) * PROP_CELL;
            const z = (row + hashNoise(column, row, TERRAIN_SEED + 11)) * PROP_CELL;
            const roll = hashNoise(column, row, TERRAIN_SEED + 12);
            const variantRoll = hashNoise(column, row, TERRAIN_SEED + 13);
            const prop = pickProp(x, z, roll, variantRoll);
            if (!prop) {
                continue;
            }

            const isTree = TREES.includes(prop);
            const scale = isTree ? TREE_SCALE : PROP_SCALE;
            const yawRoll = hashNoise(column, row, TERRAIN_SEED + 14);
            placements.push({
                prop,
                x,
                y: surfaceHeightAt(x, z) - SINK_DEPTH,
                z,
                yaw: isTree ? (yawRoll - 0.5) * 2 * TREE_YAW_JITTER : yawRoll * 2 * Math.PI,
                scale: lerp(scale.min, scale.max, hashNoise(column, row, TERRAIN_SEED + 15)),
            });
        }
    }

    return placements;
}

export async function createBattlefield(scene: Scene) {
    const engine = scene.getEngine();
    scene.clearColor = Color4.FromColor3(SKY_COLOR);

    const cameraPosition = Vector3.Zero();
    const camera = new TargetCamera('battle-camera', cameraPosition, scene);
    camera.rotation.x = CAMERA_PITCH;
    camera.fov = CAMERA_FOV;
    camera.minZ = 1;
    camera.maxZ = 500;
    scene.activeCamera = camera;

    const lighting = createLighting(scene);
    const terrain = createTerrain(scene, {
        name: 'battle-ground',
        columns: GROUND_TILES,
        rows: GROUND_TILES,
        tileSize: TILE_SIZE,
        seed: TERRAIN_SEED,
        brightness: TILE_BRIGHTNESS,
        tileAt,
        heightAt: groundHeightAt,
    });
    const placements = scatterProps(terrain.surfaceHeightAt);
    const props = await createProps(scene, placements);

    let fittedAspect = 0;
    let cameraRestY = 0;
    let cameraRestZ = 0;
    let shakeTrauma = 0;
    let shakeTime = 0;

    function fitCameraToField() {
        const width = engine.getRenderWidth();
        const height = engine.getRenderHeight();
        if (height === 0 || width / height === fittedAspect) {
            return;
        }

        fittedAspect = width / height;
        const sin = Math.sin(CAMERA_PITCH);
        const cos = Math.cos(CAMERA_PITCH);
        const tanVertical = Math.tan(CAMERA_FOV / 2);
        const tanHorizontal = tanVertical * fittedAspect;
        const depthForWidth = VIEW_HALF_WIDTH / tanHorizontal;
        const depthForLength = ((FAR_EDGE_Z - NEAR_EDGE_Z) * (sin - tanVertical * cos)) / (2 * tanVertical);
        const nearDepth = Math.max(depthForWidth, depthForLength);

        cameraRestY = nearDepth * (sin + tanVertical * cos);
        cameraRestZ = NEAR_EDGE_Z - nearDepth * (cos - tanVertical * sin);
    }

    function shake(amount: number) {
        shakeTrauma = Math.min(1, shakeTrauma + amount);
    }

    function update(deltaTime: number) {
        fitCameraToField();
        shakeTrauma = Math.max(0, shakeTrauma - SHAKE_DECAY * deltaTime);
        shakeTime += deltaTime;
        const shakeOffset = shakeTrauma * shakeTrauma * SHAKE_DISTANCE;
        camera.position.set(
            shakeOffset * Math.sin(shakeTime * SHAKE_RATE_X),
            cameraRestY,
            cameraRestZ + shakeOffset * Math.sin(shakeTime * SHAKE_RATE_Z),
        );
    }

    function setDaylight(daylight: Daylight) {
        lighting.apply(daylight);
    }

    function setEnabled(enabled: boolean) {
        terrain.setEnabled(enabled);
        props.setEnabled(enabled);
        lighting.setEnabled(enabled);
        if (enabled) {
            shakeTrauma = 0;
            scene.clearColor = Color4.FromColor3(SKY_COLOR);
            scene.activeCamera = camera;
        }
    }

    update(0);

    return { shake, update, setDaylight, setEnabled };
}
