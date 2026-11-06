import { TargetCamera } from '@babylonjs/core/Cameras/targetCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Scene } from '@babylonjs/core/scene';

const HEIGHT = 18;
const BACK = 8;

export function createCamera(scene: Scene): TargetCamera {
  const camera = new TargetCamera('cam', new Vector3(0, HEIGHT, -BACK), scene);

  camera.setTarget(Vector3.Zero());
  camera.minZ = 0.1;

  return camera;
}
