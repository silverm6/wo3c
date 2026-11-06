Fantasy unit models - GLB versions for three.js
================================================

47 animated models (13 units + 34 heroes) as GLB files, with generic names.

Loading in three.js
-------------------

import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const gltf = await new GLTFLoader().loadAsync('GLB/Swordsman.glb');
scene.add(gltf.scene);
const mixer = new THREE.AnimationMixer(gltf.scene);
mixer.clipAction(THREE.AnimationClip.findByName(gltf.animations, 'Walk')).play();
// every frame: mixer.update(deltaSeconds);

Death/Decay clips: action.setLoop(THREE.LoopOnce); action.clampWhenFinished = true;

Notes
-----

- Scale: a Swordsman is ~1 unit tall. Y is up. Models face +X.
- Team colour is baked in as red.
- Attachment points are named nodes: "Hand Right Ref", "Weapon Ref",
  "OverHead Ref", "Origin Ref", "Chest Ref"... use
  gltf.scene.getObjectByName('OverHead Ref') for health bars, weapons, effects.
- Parts that only show in some animations (death gore, alternate weapons,
  demon-form parts) are switched by a morph target named "hidden", driven by
  the clips themselves.
- Hero glow meshes are named "HeroGlow" (three.js may add _1, _2...). Hide:
  gltf.scene.traverse(o => { if (o.name.startsWith('HeroGlow')) o.visible = false; });
- Not included: particle effects, swing trails, scrolling textures, sounds.
