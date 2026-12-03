import { TargetCamera } from '@babylonjs/core/Cameras/targetCamera';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Scene } from '@babylonjs/core/scene';
import { createLighting } from '../../render/lighting';
import { createTerrain, patchNoise, type TileId } from '../../render/terrain';
import { FIELD_HALF_WIDTH, SPAWN_Z } from '../../rulebook/rules';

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
const SKY = new Color3(0.07, 0.06, 0.05);
const SHAKE_DISTANCE = 0.6;
const SHAKE_DECAY = 1.8;
const SHAKE_RATE_X = 71;
const SHAKE_RATE_Z = 53;

function tileAt(x: number, z: number): TileId {
    const patch = patchNoise(x / PATCH_SIZE, z / PATCH_SIZE, TERRAIN_SEED);
    if (Math.abs(x) < FIELD_HALF_WIDTH) {
        return patch > ROUGH_DIRT_ABOVE ? 'dirtRough' : 'dirt';
    }

    if (patch > ROCK_ABOVE) {
        return 'rock';
    }

    return patch > GRASS_ABOVE ? 'grass' : 'grassDark';
}

export function createBattlefield(scene: Scene) {
    const engine = scene.getEngine();
    scene.clearColor = Color4.FromColor3(SKY);

    const cameraPosition = Vector3.Zero();
    const camera = new TargetCamera('battle-camera', cameraPosition, scene);
    camera.rotation.x = CAMERA_PITCH;
    camera.fov = CAMERA_FOV;
    camera.minZ = 1;
    camera.maxZ = 500;
    scene.activeCamera = camera;

    const lighting = createLighting(scene);
    const ground = createTerrain(scene, {
        name: 'battle-ground',
        columns: GROUND_TILES,
        rows: GROUND_TILES,
        tileSize: TILE_SIZE,
        seed: TERRAIN_SEED,
        brightness: TILE_BRIGHTNESS,
        tileAt,
    });

    let aspect = 0;
    let restY = 0;
    let restZ = 0;
    let trauma = 0;
    let shakeTime = 0;

    function fit() {
        const width = engine.getRenderWidth();
        const height = engine.getRenderHeight();
        if (height === 0 || width / height === aspect) {
            return;
        }

        aspect = width / height;
        const sin = Math.sin(CAMERA_PITCH);
        const cos = Math.cos(CAMERA_PITCH);
        const tanVertical = Math.tan(CAMERA_FOV / 2);
        const tanHorizontal = tanVertical * aspect;
        const depthForWidth = VIEW_HALF_WIDTH / tanHorizontal;
        const depthForLength = ((FAR_EDGE_Z - NEAR_EDGE_Z) * (sin - tanVertical * cos)) / (2 * tanVertical);
        const nearDepth = Math.max(depthForWidth, depthForLength);

        restY = nearDepth * (sin + tanVertical * cos);
        restZ = NEAR_EDGE_Z - nearDepth * (cos - tanVertical * sin);
    }

    function shake(amount: number) {
        trauma = Math.min(1, trauma + amount);
    }

    function sync(deltaTime: number) {
        fit();
        trauma = Math.max(0, trauma - SHAKE_DECAY * deltaTime);
        shakeTime += deltaTime;
        const reach = trauma * trauma * SHAKE_DISTANCE;
        camera.position.set(
            reach * Math.sin(shakeTime * SHAKE_RATE_X),
            restY,
            restZ + reach * Math.sin(shakeTime * SHAKE_RATE_Z),
        );
    }

    function setEnabled(enabled: boolean) {
        ground.setEnabled(enabled);
        lighting.setEnabled(enabled);
        if (enabled) {
            trauma = 0;
            scene.clearColor = Color4.FromColor3(SKY);
            scene.activeCamera = camera;
        }
    }

    sync(0);

    return { shake, sync, setEnabled };
}
