import '@babylonjs/core/Animations/animatable';
import type { AssetContainer, InstantiatedEntries } from '@babylonjs/core/assetContainer';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import type { World } from '@/sim/world';

interface UnitView {
  readonly holder: TransformNode;
  readonly entry: InstantiatedEntries;
}

// Every unit is a full model copy with its own skeleton and animation groups. That costs several
// draw calls and a skeleton update per unit, so it stops scaling somewhere around 100-200 units.
// If crowds get slower than that, bake each unit type's clips into a vertex animation texture
// and draw each type as thin instances (BakedVertexAnimationManager). Only this file changes.
export function createUnitViews(scene: Scene, world: World) {
  const views: UnitView[] = [];

  function add(i: number, container: AssetContainer, flyHeight = 0) {
    const holder = new TransformNode('unit', scene);
    holder.position.y = flyHeight;

    const entry = container.instantiateModelsToScene((name) => name, false, { doNotInstantiate: true });
    for (const root of entry.rootNodes) {
      root.parent = holder;
      for (const glow of root.getChildMeshes(false, (node) => node.name.startsWith('HeroGlow'))) {
        glow.setEnabled(false);
      }
    }
    for (const group of entry.animationGroups) {
      group.stop();
    }

    const walk = entry.animationGroups.find((g) => g.name.toLowerCase() === 'walk');
    if (walk) {
      walk.start(true);
      walk.goToFrame(walk.from + Math.random() * (walk.to - walk.from));
    }

    views[i] = { holder, entry };
  }

  function sync(alpha: number) {
    for (let i = 0; i < world.count; i++) {
      const view = views[i];
      if (!view) {
        continue;
      }

      const px = world.prevX[i]!;
      const pz = world.prevZ[i]!;
      const vx = world.vx[i]!;
      const vz = world.vz[i]!;
      const { position, rotation } = view.holder;
      position.x = px + (world.x[i]! - px) * alpha;
      position.z = pz + (world.z[i]! - pz) * alpha;
      if (vx !== 0 || vz !== 0) {
        rotation.y = Math.atan2(vz, -vx);
      }
    }
  }

  function dispose() {
    for (const view of views) {
      for (const group of view.entry.animationGroups) {
        group.dispose();
      }
      for (const skeleton of view.entry.skeletons) {
        skeleton.dispose();
      }
      view.holder.dispose();
    }
    views.length = 0;
  }

  return { add, sync, dispose };
}
