import { TargetCamera } from '@babylonjs/core/Cameras/targetCamera';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import { ParticleSystem } from '@babylonjs/core/Particles/particleSystem';
import '@babylonjs/core/Particles/particleSystemComponent';
import { Scene } from '@babylonjs/core/scene';
import type { ModelId } from '@/rulebook/models';
import type { ScreenContext } from '@/engine/screen';
import type { UnitLoader } from '@/render/unit_loader';
import { createUnitViews, type UnitViews } from '@/render/unit_views';
import { advance, type Moving } from '@/sim/entities';
import { createRng } from '@/sim/rng';

interface Troop {
    id: ModelId;
    weight: number;
    speed: number;
    fly?: number;
}

interface Army {
    troops: Troop[];
    direction: 1 | -1;
    zMin: number;
    zMax: number;
}

const ARMIES: Army[] = [
    {
        troops: [
            { id: 'swordsman', weight: 4, speed: 1 },
            { id: 'elf_archer', weight: 3, speed: 1 },
            { id: 'knight', weight: 2, speed: 1.8 },
            { id: 'panther_rider', weight: 1.5, speed: 1.8 },
            { id: 'dwarf_warrior', weight: 1, speed: 1 },
            { id: 'rock_giant', weight: 0.7, speed: 0.8 },
            { id: 'treant', weight: 0.7, speed: 0.8 },
            { id: 'griffin_rider', weight: 1, speed: 2, fly: 2.2 },
            { id: 'paladin', weight: 0.4, speed: 1.1 },
            { id: 'archmage', weight: 0.4, speed: 1.8 },
        ],
        direction: 1,
        zMin: 1,
        zMax: 6,
    },
    {
        troops: [
            { id: 'orc_warrior', weight: 4, speed: 1 },
            { id: 'ghoul', weight: 3, speed: 1.1 },
            { id: 'wolf_raider', weight: 2, speed: 1.8 },
            { id: 'bull_warrior', weight: 1.5, speed: 1.2 },
            { id: 'flesh_golem', weight: 0.8, speed: 0.8 },
            { id: 'bone_dragon', weight: 0.6, speed: 2, fly: 2.4 },
            { id: 'death_knight', weight: 0.4, speed: 1.8 },
            { id: 'orc_warchief', weight: 0.4, speed: 1.1 },
            { id: 'lich', weight: 0.4, speed: 1 },
        ],
        direction: -1,
        zMin: -2,
        zMax: 0,
    },
];

const PER_ARMY = 30;
const HALF_SPAN = 24;
const SKY = new Color3(0.13, 0.1, 0.09);
const FOG_DENSITY = 0.045;
const CAMERA_HEIGHT = 1.6;
const CAMERA_DISTANCE = 11;
const CAMERA_FOV = 0.7;
const TARGET_HEIGHT = 1.1;
const SWAY_SPEED = 0.08;
const SWAY_AMPLITUDE = 4;
const TARGET_FOLLOW = 0.5;

export async function createMenuBackdrop({ scene, loadUnit }: ScreenContext) {
    const environment = createEnvironment(scene);
    const embers = createEmbers(scene);
    const views = createUnitViews<Moving>(scene);
    const marchers = await spawnArmies(views, loadUnit);

    function tick(deltaTime: number) {
        advance(marchers, deltaTime);
        for (const marcher of marchers) {
            if (Math.abs(marcher.x) > HALF_SPAN) {
                const wrap = -2 * HALF_SPAN * Math.sign(marcher.x);
                marcher.x += wrap;
                marcher.previousX += wrap;
            }
        }
    }

    let time = 0;

    function render(alpha: number, deltaTime: number) {
        time += deltaTime;
        views.sync(alpha);
        environment.sway(time);
    }

    function dispose() {
        views.dispose();
        embers.dispose();
        environment.dispose();
    }

    return { tick, render, dispose };
}

function createEnvironment(scene: Scene) {
    scene.clearColor = Color4.FromColor3(SKY);
    scene.fogMode = Scene.FOGMODE_EXP2;
    scene.fogDensity = FOG_DENSITY;
    scene.fogColor = SKY;

    const target = new Vector3(0, TARGET_HEIGHT, 0);
    const camera = new TargetCamera('menu-camera', new Vector3(0, CAMERA_HEIGHT, -CAMERA_DISTANCE), scene);
    camera.lockedTarget = target;
    camera.fov = CAMERA_FOV;
    camera.minZ = 0.1;
    scene.activeCamera = camera;

    const ambient = new HemisphericLight('ambient', new Vector3(0, 1, 0), scene);
    ambient.intensity = 0.55;
    ambient.diffuse = new Color3(0.55, 0.6, 0.8);
    ambient.groundColor = new Color3(0.25, 0.15, 0.1);

    const sun = new DirectionalLight('sun', new Vector3(-0.7, -0.45, 0.55), scene);
    sun.intensity = 1.6;
    sun.diffuse = new Color3(1, 0.78, 0.55);

    const groundMat = new StandardMaterial('ground', scene);
    groundMat.diffuseColor = new Color3(0.22, 0.2, 0.15);
    groundMat.specularColor = Color3.Black();
    const ground = CreateGround('ground', { width: 200, height: 200 }, scene);
    ground.material = groundMat;
    ground.freezeWorldMatrix();

    function sway(time: number) {
        camera.position.x = Math.sin(time * SWAY_SPEED) * SWAY_AMPLITUDE;
        target.x = camera.position.x * TARGET_FOLLOW;
    }

    function dispose() {
        ground.dispose();
        groundMat.dispose();
        sun.dispose();
        ambient.dispose();
        camera.dispose();
        scene.fogMode = Scene.FOGMODE_NONE;
    }

    return { sway, dispose };
}

async function spawnArmies(views: UnitViews<Moving>, loadUnit: UnitLoader) {
    const rng = createRng(Date.now());
    const marchers: Moving[] = [];
    const armies = await Promise.all(
        ARMIES.map(async (army) => ({
            army,
            troops: await Promise.all(
                army.troops.map(async (troop) => ({ troop, container: await loadUnit(troop.id) })),
            ),
        })),
    );

    for (const { army, troops } of armies) {
        for (let index = 0; index < PER_ARMY; index++) {
            const { troop, container } = rng.weighted(troops, (candidate) => candidate.troop.weight);
            const x = rng.range(-HALF_SPAN, HALF_SPAN);
            const z = rng.range(army.zMin, army.zMax);
            const marcher = { x, z, previousX: x, previousZ: z, velocityX: army.direction * troop.speed, velocityZ: 0 };
            marchers.push(marcher);
            views.add(marcher, container, troop.fly);
        }
    }

    return marchers;
}

function createEmbers(scene: Scene) {
    const texture = new DynamicTexture('ember', 64, scene, false);
    const context = texture.getContext();
    const glow = context.createRadialGradient(32, 32, 0, 32, 32, 32);
    glow.addColorStop(0, 'rgba(255, 240, 200, 1)');
    glow.addColorStop(0.3, 'rgba(255, 170, 70, 0.9)');
    glow.addColorStop(1, 'rgba(255, 120, 20, 0)');
    context.fillStyle = glow;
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
