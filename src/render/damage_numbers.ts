import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import type { Scene } from '@babylonjs/core/scene';
import { createInstanceBatch } from '@/render/instance_batch';
import { removeAt } from '@/util/remove_at';

interface FloatingNumber {
    x: number;
    y: number;
    z: number;
    drift: number;
    digits: number[];
    size: number;
    age: number;
    life: number;
    color: Color3;
}

export interface NumberStyle {
    size: number;
    life: number;
    color: Color3;
}

const DIGITS = 10;
const CELL_PIXELS = 64;
const FONT = `${CELL_PIXELS * 0.8}px 'Friz Quadrata', 'Marcellus', Georgia, serif`;
const ADVANCE = 0.5;
const RISE_SPEED = 1.3;
const JITTER = 0.35;
const POP_END = 0.15;
const POP_SCALE = 1.4;
const FADE_START = 0.7;
const MAX_NUMBERS = 150;
const OVERLAY_GROUP = 1;

export function createDamageNumbers(scene: Scene, tilt: number) {
    const texture = createDigitAtlas(scene);
    const material = new StandardMaterial('damage-numbers', scene);
    material.disableLighting = true;
    material.emissiveColor = Color3.White();
    material.diffuseTexture = texture;
    material.useAlphaFromDiffuseTexture = true;
    material.backFaceCulling = false;

    const meshes = Array.from({ length: DIGITS }, (_, digit) => {
        const mesh = CreatePlane(`digit-${digit}`, { size: 1 }, scene);
        const uvs = mesh.getVerticesData(VertexBuffer.UVKind)!;
        for (let index = 0; index < uvs.length; index += 2) {
            uvs[index] = (digit + uvs[index]!) / DIGITS;
        }
        mesh.setVerticesData(VertexBuffer.UVKind, uvs);
        mesh.material = material;
        mesh.isPickable = false;
        mesh.renderingGroupId = OVERLAY_GROUP;

        return mesh;
    });
    const batches = meshes.map((mesh) => createInstanceBatch(mesh, tilt));
    const numbers: FloatingNumber[] = [];

    function add(x: number, y: number, z: number, amount: number, { size, life, color }: NumberStyle) {
        if (numbers.length >= MAX_NUMBERS) {
            removeAt(numbers, 0);
        }

        numbers.push({
            x: x + (Math.random() - 0.5) * JITTER,
            y,
            z,
            drift: (Math.random() - 0.5) * JITTER,
            digits: [...String(Math.max(1, Math.round(amount)))].map(Number),
            size,
            age: 0,
            life,
            color,
        });
    }

    function sync(deltaTime: number) {
        for (const batch of batches) {
            batch.clear();
        }

        for (let index = numbers.length - 1; index >= 0; index--) {
            const number = numbers[index]!;
            number.age += deltaTime;
            if (number.age >= number.life) {
                removeAt(numbers, index);
                continue;
            }

            const size = number.size * scaleAt(number.age / number.life);
            const advance = size * ADVANCE;
            const left = number.x + number.drift * number.age - (advance * (number.digits.length - 1)) / 2;
            const y = number.y + RISE_SPEED * number.age;
            number.digits.forEach((digit, place) => {
                batches[digit]!.add(left + place * advance, y, number.z, size, size, 1, number.color);
            });
        }

        for (const batch of batches) {
            batch.flush();
        }
    }

    function dispose() {
        for (const mesh of meshes) {
            mesh.dispose();
        }
        material.dispose();
        texture.dispose();
    }

    return { add, sync, dispose };
}

function scaleAt(progress: number) {
    if (progress < POP_END) {
        return (progress / POP_END) * POP_SCALE;
    }
    if (progress < POP_END * 2) {
        return POP_SCALE - ((progress - POP_END) / POP_END) * (POP_SCALE - 1);
    }
    if (progress < FADE_START) {
        return 1;
    }

    return (1 - progress) / (1 - FADE_START);
}

function createDigitAtlas(scene: Scene) {
    const texture = new DynamicTexture(
        'digit-atlas',
        { width: CELL_PIXELS * DIGITS, height: CELL_PIXELS },
        scene,
        true,
    );
    texture.hasAlpha = true;

    function draw() {
        const context = texture.getContext() as CanvasRenderingContext2D;
        context.clearRect(0, 0, CELL_PIXELS * DIGITS, CELL_PIXELS);
        context.font = FONT;
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.lineJoin = 'round';
        context.lineWidth = CELL_PIXELS * 0.16;
        context.strokeStyle = '#0b0806';
        context.fillStyle = '#ffffff';
        for (let digit = 0; digit < DIGITS; digit++) {
            const x = (digit + 0.5) * CELL_PIXELS;
            const y = CELL_PIXELS * 0.54;
            context.strokeText(String(digit), x, y);
            context.fillText(String(digit), x, y);
        }
        texture.update();
    }

    draw();
    void document.fonts.load(FONT).then(() => {
        if (texture.getInternalTexture()) {
            draw();
        }
    });

    return texture;
}
