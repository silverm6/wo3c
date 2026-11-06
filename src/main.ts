import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Scene } from '@babylonjs/core/scene';
import '@babylonjs/core/Animations/animatable';
import { createEngine } from '@/engine/create_engine';
import { startLoop } from '@/engine/loop';
import { createUnitLoader } from '@/assets/unit_loader';
import { createWorld } from '@/sim/world';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const fpsEl = document.getElementById('fps')!;

const engine = createEngine(canvas);
const scene = new Scene(engine);
scene.clearColor = new Color4(0.106, 0.141, 0.125, 1);
scene.skipPointerMovePicking = true;

const camera = new ArcRotateCamera('cam', -Math.PI / 2, 0.6, 8, new Vector3(0, 0.5, 0), scene);
camera.attachControl(canvas, true);
camera.minZ = 0.1;

new HemisphericLight('sky', new Vector3(0.3, 1, 0.2), scene).intensity = 1.2;

const ground = CreateGround('ground', { width: 40, height: 40 }, scene);
const groundMat = new StandardMaterial('groundMat', scene);
groundMat.diffuseColor = new Color3(0.18, 0.24, 0.17);
groundMat.specularColor = Color3.Black();
ground.material = groundMat;
ground.freezeWorldMatrix();

const world = createWorld();
const units = createUnitLoader(scene);

const container = await units.load('Swordsman');
const entry = container.instantiateModelsToScene((name) => name, false, { doNotInstantiate: true });
const root = entry.rootNodes[0];
if (root instanceof TransformNode) root.scaling.scaleInPlace(2);
const walk = entry.animationGroups.find((g) => g.name.toLowerCase() === 'walk');
entry.animationGroups.forEach((g) => g.stop());
walk?.start(true);

let fpsTimer = 0;
startLoop(engine, {
  tick: (dt) => world.tick(dt),
  render: (_alpha, frameDt) => {
    scene.render();
    fpsTimer += frameDt;
    if (fpsTimer > 0.5) {
      fpsTimer = 0;
      fpsEl.textContent = `${engine.getFps().toFixed(0)} fps`;
    }
  },
});
