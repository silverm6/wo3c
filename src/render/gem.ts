import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';

const SIDES = 8;
const TOP_Y = 0.3;
const GIRDLE_Y = 0.08;
const CULET_Y = -0.5;
const TABLE_RADIUS = 0.27;
const GIRDLE_RADIUS = 0.5;
const SPECULAR_POWER = 48;
const EMISSIVE_STRENGTH = 0.45;

export function createGemMesh(name: string, color: Color3, scene: Scene) {
    const mesh = new Mesh(name, scene);
    const vertexData = buildVertexData();
    vertexData.applyToMesh(mesh);

    const material = new StandardMaterial(name, scene);
    material.diffuseColor = Color3.White();
    material.specularColor = Color3.White();
    material.specularPower = SPECULAR_POWER;
    material.emissiveColor = color.scale(EMISSIVE_STRENGTH);
    material.backFaceCulling = false;
    mesh.material = material;

    return mesh;
}

function ringPoints(radius: number, y: number, offset: number) {
    return Array.from({ length: SIDES }, (_, index) => {
        const angle = ((index + offset) / SIDES) * Math.PI * 2;
        return new Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    });
}

function buildFacets() {
    const top = new Vector3(0, TOP_Y, 0);
    const culet = new Vector3(0, CULET_Y, 0);
    const table = ringPoints(TABLE_RADIUS, TOP_Y, 0.5);
    const girdle = ringPoints(GIRDLE_RADIUS, GIRDLE_Y, 0);
    const facets: [Vector3, Vector3, Vector3][] = [];

    for (let index = 0; index < SIDES; index++) {
        const next = (index + 1) % SIDES;
        facets.push([top, table[index]!, table[next]!]);
        facets.push([girdle[index]!, girdle[next]!, table[index]!]);
        facets.push([table[index]!, girdle[next]!, table[next]!]);
        facets.push([girdle[index]!, girdle[next]!, culet]);
    }

    return facets;
}

function buildVertexData() {
    const center = new Vector3(0, GIRDLE_Y, 0);
    const positions: number[] = [];
    const normals: number[] = [];
    const indices: number[] = [];

    for (const [a, b, c] of buildFacets()) {
        const edgeAB = b.subtract(a);
        const edgeAC = c.subtract(a);
        const normal = Vector3.Cross(edgeAB, edgeAC).normalize();
        const centroid = a
            .add(b)
            .add(c)
            .scale(1 / 3);
        const outward = centroid.subtract(center);
        if (Vector3.Dot(normal, outward) < 0) {
            normal.scaleInPlace(-1);
        }

        for (const corner of [a, b, c]) {
            indices.push(positions.length / 3);
            positions.push(corner.x, corner.y, corner.z);
            normals.push(normal.x, normal.y, normal.z);
        }
    }

    const data = new VertexData();
    data.positions = positions;
    data.normals = normals;
    data.indices = indices;

    return data;
}
