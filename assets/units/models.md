# Unit models

65 animated GLB models (31 units, 34 heroes). File names are snake_case and match the ids in
`src/rulebook/models.ts` (`banshee_queen.glb` is `'banshee_queen'`).

These are the source files. `pnpm models` writes optimized copies to `public/units/`, which the game loads
(`pnpm models skeleton ogre` only those). The 18 enemy models added later (`skeleton` through `naga_myrmidon` in
`models.ts`) come from `pnpm units`, which converts MDX models from a local install
(`scripts/import_units.ts`). It keeps only the Stand, Walk, Death and Attack N clips, and drops glow and effect
geosets.

## Conventions

- Scale: a swordsman is about 1 unit tall. Y is up.
- Models face +X in glTF. After Babylon's glTF import they face -X, so a unit moving along (vx, vz)
  needs `rotation.y = Math.atan2(vz, -vx)`.
- Team colour is baked in as red.
- Clip names are inconsistent between models (`Walk` / `walk`, `Attack - 1` / `Attack -1`,
  `Stand -1` / `Stand - 1`). Match them case-insensitively.
- Attachment points are named nodes: `Hand Right Ref`, `Weapon Ref`, `OverHead Ref`, `Origin Ref`,
  `Chest Ref`. Use them for health bars, projectiles and effects.
- Parts that only show in some clips (death gore, alternate weapons, demon-form parts) are hidden by a
  morph target the clips drive. If no clip is playing, those parts show.
- Hero glow meshes are named `HeroGlow` (possibly with a suffix). `render/unit_crowd.ts` leaves them out.
- Flying units (griffin rider, bone dragon) have no built-in altitude; place them above the ground.
- Not included: particle effects, swing trails, scrolling textures, sounds.

## Loading in Babylon

```ts
const container = await LoadAssetContainerAsync('/units/swordsman.glb', scene);
const entry = container.instantiateModelsToScene((name) => name, false, { doNotInstantiate: true });
```

Pass `(name) => name`. Without it every cloned clip is renamed `Clone of Walk` and name lookups fail.
