import { TargetCamera } from '@babylonjs/core/Cameras/targetCamera';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { createLighting } from '../../render/lighting';
import { createProps, type PropId, type PropPlacement } from '../../render/props';
import { createTerrain, hashNoise, patchNoise, roadTile, tilePatch, wildTile, type TileId } from '../../render/terrain';
import { FIELD_HALF_WIDTH, SPAWN_Z } from '../../rulebook/rules';
import { clamp01, lerp, smoothstep } from '../../util/math';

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
    scene.activeCamera = camera;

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

    // Moves the camera back along its fixed pitch until both the lane width plus 0.8 margin and the stretch from z = −5
    // to the spawn line fit in view.
    function fitCameraToField() {
        const width = engine.getRenderWidth();
        const height = engine.getRenderHeight();
        if (height === 0 || width / height === fittedAspect) {
            return;
        }

        fittedAspect = width / height;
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

    // Adds to the shake up to the given limit. A shake already above the limit is left as it is.
    function shake(amount: number, limit: number) {
        if (shakeTrauma < limit) {
            shakeTrauma = Math.min(limit, shakeTrauma + amount);
        }
    }

    // Shake fades by 1.8 per second. The camera wobbles along x and z at different rates, up to 0.6 away at full shake;
    // small shakes move it much less than big ones.
    function update(deltaTime: number) {
        fitCameraToField();

        shakeTrauma = Math.max(0, shakeTrauma - shakeDecay * deltaTime);
        shakeTime += deltaTime;

        const shakeOffset = shakeTrauma * shakeTrauma * shakeDistance;
        camera.position.set(
            shakeOffset * Math.sin(shakeTime * shakeRateX),
            cameraRestY,
            cameraRestZ + shakeOffset * Math.sin(shakeTime * shakeRateZ),
        );
    }

    function generate(seed: number) {
        terrain.generate({
            seed,
            tileAt: (x, z) => tileAt(x, z, seed),
            heightAt: (x, z) => groundHeightAt(x, z, seed),
        });
        const placements = scatterProps(terrain.surfaceHeightAt, seed);
        props.place(placements);
    }

    function activate() {
        shakeTrauma = 0;
        scene.clearColor = Color4.FromColor3(skyColor);
        scene.activeCamera = camera;
    }

    generate(0);
    activate();
    update(0);

    return { groundHeightAt: terrain.surfaceHeightAt, generate, shake, update, setDaylight: lighting.apply, activate };
}

// Flat until 0.7–1.3 outside the lane edge (the start wobbles along z), then a bank that rises smoothly to full height
// over 3.2 units. Returns 0 for flat and 1 for the top of the bank.
function bankRise(x: number, z: number, seed: number) {
    const bankStart = FIELD_HALF_WIDTH + 0.7;
    const bankWobble = 0.6;
    const bankWobbleSize = 5;
    const bankSideOffset = 50;
    const bankWidth = 3.2;

    const side = x < 0 ? -1 : 1;
    const wobble = patchNoise(z / bankWobbleSize, side * bankSideOffset, seed + 1);
    const distance = Math.abs(x) - bankStart - wobble * bankWobble;

    const progress = clamp01(distance / bankWidth);

    return smoothstep(progress);
}

// Banks rise to 1.3 high, and hills of up to 2.2 fade in on top of them with the square of the bank rise.
function groundHeightAt(x: number, z: number, seed: number) {
    const bankHeight = 1.3;
    const hillSize = 8;
    const hillHeight = 2.2;

    const hill = patchNoise(x / hillSize, z / hillSize, seed + 2);
    const rise = bankRise(x, z, seed);

    return rise * bankHeight + rise * rise * hill * hillHeight;
}

// Dirt in the lane (rough dirt in some patches), dirt-grass at the foot of the bank, rock or dirt-grass on the slope,
// and grass, dark grass or rock on top.
function tileAt(x: number, z: number, seed: number): TileId {
    const bankTopAbove = 0.8;
    const bankRockAbove = 0.48;

    const patch = tilePatch(x, z, seed);
    if (Math.abs(x) < FIELD_HALF_WIDTH) {
        return roadTile(patch);
    }

    const rise = bankRise(x, z, seed);
    if (rise < BANK_FOOT_BELOW) {
        return 'dirtGrass';
    }

    if (rise < bankTopAbove) {
        return patch > bankRockAbove ? 'rock' : 'dirtGrass';
    }

    return wildTile(patch);
}

function pickVariant(variants: PropId[], roll: number) {
    return variants[Math.floor(roll * variants.length)]!;
}

// Nothing within 0.35 of the lane. High on the bank (rise above 0.85) inside forest patches, a tree 75% of the time. At
// least 1.1 from the lane and past the foot of the bank, a rock 7% and rock chunks 4% of the time. Otherwise a grass
// tuft 32% of the time.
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

// One candidate prop per 1.1-unit square, at a random spot in the square. Trees get a slight random turn, everything
// else any turn, and a random size within treeScale or propScale. Props sink 0.05 into the ground.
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
            if (!prop) {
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
                scale: lerp(scale.min, scale.max, scaleRoll),
            });
        }
    }

    return placements;
}
