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
import type { UnitId } from '@/data/units';
import type { ScreenContext } from '@/engine/screen';
import { createUnitViews } from '@/render/unit_views';
import { createWorld } from '@/sim/world';

interface Troop {
  readonly id: UnitId;
  readonly weight: number;
  readonly speed: number;
  readonly fly?: number;
}

interface Army {
  readonly troops: readonly Troop[];
  readonly dir: 1 | -1;
  readonly zMin: number;
  readonly zMax: number;
}

const ARMIES: readonly Army[] = [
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
    dir: 1,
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
    dir: -1,
    zMin: -2,
    zMax: 0,
  },
];

const PER_ARMY = 30;
const HALF_SPAN = 24;
const SKY = new Color3(0.13, 0.1, 0.09);

export async function createMenuBackdrop({ scene, loadUnit }: ScreenContext) {
  const world = createWorld(PER_ARMY * ARMIES.length);

  scene.clearColor = Color4.FromColor3(SKY);
  scene.fogMode = Scene.FOGMODE_EXP2;
  scene.fogDensity = 0.045;
  scene.fogColor = SKY;

  const target = new Vector3(0, 1.1, 0);
  const camera = new TargetCamera('menu-camera', new Vector3(0, 1.6, -11), scene);
  camera.lockedTarget = target;
  camera.fov = 0.7;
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

  const embers = createEmbers(scene);
  const views = createUnitViews(scene, world);

  const containers = await Promise.all(
    ARMIES.map((army) => Promise.all(army.troops.map((troop) => loadUnit(troop.id)))),
  );

  ARMIES.forEach((army, team) => {
    for (let n = 0; n < PER_ARMY; n++) {
      const pick = pickTroop(army.troops);
      const troop = army.troops[pick]!;

      const x = (Math.random() * 2 - 1) * HALF_SPAN;
      const z = army.zMin + Math.random() * (army.zMax - army.zMin);
      const i = world.spawn(pick, team, x, z, 1);

      world.vx[i] = army.dir * troop.speed;
      views.add(i, containers[team]![pick]!, troop.fly);
    }
  });

  function tick(dt: number) {
    world.tick(dt);
    for (let i = 0; i < world.count; i++) {
      const x = world.x[i]!;
      if (x > HALF_SPAN) {
        shift(i, -2 * HALF_SPAN);
      } else if (x < -HALF_SPAN) {
        shift(i, 2 * HALF_SPAN);
      }
    }
  }

  function shift(i: number, dx: number) {
    world.x[i] = world.x[i]! + dx;
    world.prevX[i] = world.prevX[i]! + dx;
  }

  let time = 0;

  function render(alpha: number, dt: number) {
    time += dt;
    views.sync(alpha);
    camera.position.x = Math.sin(time * 0.08) * 4;
    target.x = camera.position.x * 0.5;
  }

  function dispose() {
    views.dispose();
    embers.dispose();
    ground.dispose();
    groundMat.dispose();
    sun.dispose();
    ambient.dispose();
    camera.dispose();
    scene.fogMode = Scene.FOGMODE_NONE;
  }

  return { tick, render, dispose };
}

function createEmbers(scene: Scene) {
  const texture = new DynamicTexture('ember', 64, scene, false);
  const ctx = texture.getContext();
  const glow = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  glow.addColorStop(0, 'rgba(255, 240, 200, 1)');
  glow.addColorStop(0.3, 'rgba(255, 170, 70, 0.9)');
  glow.addColorStop(1, 'rgba(255, 120, 20, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 64, 64);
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

function pickTroop(troops: readonly Troop[]) {
  let total = 0;
  for (const troop of troops) {
    total += troop.weight;
  }

  let roll = Math.random() * total;
  for (let t = 0; t < troops.length; t++) {
    roll -= troops[t]!.weight;
    if (roll <= 0) {
      return t;
    }
  }

  return troops.length - 1;
}
