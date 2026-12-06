import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateLathe } from '@babylonjs/core/Meshes/Builders/latheBuilder';
import type { Scene } from '@babylonjs/core/scene';

export function createXpGemMesh(name: string, color: Color3, scene: Scene) {
    const topY = 0.3;
    const girdleY = 0.08;
    const culetY = -0.5;
    const tableRadius = 0.27;
    const girdleRadius = 0.5;
    const specularPower = 48;
    const emissiveStrength = 0.45;

    const shape = [
        new Vector3(0, culetY, 0),
        new Vector3(girdleRadius, girdleY, 0),
        new Vector3(tableRadius, topY, 0),
        new Vector3(0, topY, 0),
    ];
    const mesh = CreateLathe(name, { shape, tessellation: 8 }, scene);
    mesh.convertToFlatShadedMesh();

    const material = new StandardMaterial(name, scene);
    material.diffuseColor = Color3.White();
    material.specularColor = Color3.White();
    material.specularPower = specularPower;
    material.emissiveColor = color.scale(emissiveStrength);
    material.backFaceCulling = false;
    mesh.material = material;

    return mesh;
}
