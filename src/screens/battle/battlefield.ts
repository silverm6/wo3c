import { TargetCamera } from '@babylonjs/core/Cameras/targetCamera';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import type { Scene } from '@babylonjs/core/scene';
import { createLighting } from '@/render/lighting';
import { FIELD_HALF_WIDTH, SPAWN_Z } from '@/rulebook/rules';

export const CAMERA_PITCH = 0.8;
const CAMERA_FOV = 0.5;
const NEAR_EDGE_Z = -5;
const FAR_EDGE_Z = SPAWN_Z;
const SIDE_MARGIN = 0.8;
const LANE_LENGTH = 200;
const GROUND_SIZE = 400;
const SKY = new Color3(0.07, 0.06, 0.05);
const GROUND_COLOR = new Color3(0.13, 0.12, 0.09);
const LANE_COLOR = new Color3(0.24, 0.22, 0.16);
const SHAKE_DISTANCE = 0.6;
const SHAKE_DECAY = 1.8;
const SHAKE_RATE_X = 71;
const SHAKE_RATE_Z = 53;

export function createBattlefield(scene: Scene) {
    const engine = scene.getEngine();
    scene.clearColor = Color4.FromColor3(SKY);

    const camera = new TargetCamera('battle-camera', Vector3.Zero(), scene);
    camera.rotation.x = CAMERA_PITCH;
    camera.fov = CAMERA_FOV;
    camera.minZ = 1;
    camera.maxZ = 500;
    scene.activeCamera = camera;

    const lighting = createLighting(scene);
    const ground = createFlatGround('battle-ground', GROUND_SIZE, GROUND_SIZE, GROUND_COLOR, 0);
    const lane = createFlatGround('battle-lane', 2 * (FIELD_HALF_WIDTH + SIDE_MARGIN), LANE_LENGTH, LANE_COLOR, 0.01);

    let aspect = 0;
    let restY = 0;
    let restZ = 0;
    let trauma = 0;
    let shakeTime = 0;

    function createFlatGround(name: string, width: number, height: number, color: Color3, y: number) {
        const material = new StandardMaterial(name, scene);
        material.diffuseColor = color;
        material.specularColor = Color3.Black();
        const mesh = CreateGround(name, { width, height }, scene);
        mesh.material = material;
        mesh.position.y = y;
        mesh.freezeWorldMatrix();

        return mesh;
    }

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
        const depthForWidth = (FIELD_HALF_WIDTH + SIDE_MARGIN) / tanHorizontal;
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

    function dispose() {
        lane.material?.dispose();
        lane.dispose();
        ground.material?.dispose();
        ground.dispose();
        lighting.dispose();
        camera.dispose();
    }

    sync(0);

    return { shake, sync, dispose };
}
