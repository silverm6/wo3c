import '@babylonjs/core/Animations/animatable';
import type { AssetContainer, InstantiatedEntries } from '@babylonjs/core/assetContainer';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Node } from '@babylonjs/core/node';
import type { Scene } from '@babylonjs/core/scene';
import type { Moving } from '@/sim/entities';

interface UnitView {
    holder: TransformNode;
    entry: InstantiatedEntries;
}

// Every unit is a full model copy with its own skeleton and animation groups. That costs several
// draw calls and a skeleton update per unit, so it stops scaling somewhere around 100-200 units.
// If crowds get slower than that, bake each unit type's clips into a vertex animation texture
// and draw each type as thin instances (BakedVertexAnimationManager). Only this file changes.
export function createUnitViews<T extends Moving>(scene: Scene) {
    const views = new Map<T, UnitView>();

    function add(unit: T, container: AssetContainer, flyHeight = 0) {
        const holder = new TransformNode('unit', scene);
        holder.position.y = flyHeight;

        const entry = container.instantiateModelsToScene((name) => name, false, { doNotInstantiate: true });
        for (const root of entry.rootNodes) {
            root.parent = holder;
            hideHeroGlow(root);
        }
        startWalk(entry);

        views.set(unit, { holder, entry });
    }

    function remove(unit: T) {
        const view = views.get(unit);
        if (view) {
            disposeView(view);
            views.delete(unit);
        }
    }

    function sync(alpha: number) {
        for (const [unit, view] of views) {
            const { position, rotation } = view.holder;
            position.x = unit.previousX + (unit.x - unit.previousX) * alpha;
            position.z = unit.previousZ + (unit.z - unit.previousZ) * alpha;
            if (unit.velocityX !== 0 || unit.velocityZ !== 0) {
                // Models face -X after glTF import, so the heading is measured from -X.
                rotation.y = Math.atan2(unit.velocityZ, -unit.velocityX);
            }
        }
    }

    function dispose() {
        views.forEach(disposeView);
        views.clear();
    }

    return { add, remove, sync, dispose };
}

export type UnitViews<T extends Moving> = ReturnType<typeof createUnitViews<T>>;

function disposeView(view: UnitView) {
    view.entry.dispose();
    view.holder.dispose();
}

function hideHeroGlow(root: Node) {
    for (const glow of root.getChildMeshes(false, (node) => node.name.startsWith('HeroGlow'))) {
        glow.setEnabled(false);
    }
}

function startWalk(entry: InstantiatedEntries) {
    for (const group of entry.animationGroups) {
        group.stop();
    }

    const walk = entry.animationGroups.find((group) => group.name.toLowerCase() === 'walk');
    if (!walk) {
        return;
    }

    walk.start(true);
    walk.goToFrame(walk.from + Math.random() * (walk.to - walk.from));
}
