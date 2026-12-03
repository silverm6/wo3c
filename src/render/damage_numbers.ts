import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import type { Scene } from '@babylonjs/core/scene';
import { createInstanceBatch } from './instance_batch';
import { swapRemove } from '../util/swap_remove';

interface FloatingNumber {
    x: number;
    y: number;
    z: number;
    driftSpeedX: number;
    digits: number[];
    size: number;
    age: number;
    lifetime: number;
    color: Color3;
}

export interface DamageNumberStyle {
    size: number;
    lifetime: number;
    color: Color3;
}

const DIGIT_COUNT = 10;
const DIGIT_CELL_PIXELS = 64;
const FONT = `${DIGIT_CELL_PIXELS * 0.8}px 'Friz Quadrata', 'Marcellus', Georgia, serif`;
const DIGIT_SPACING = 0.5;
const RISE_SPEED = 1.3;
const SPAWN_JITTER = 0.35;
const POP_END_PROGRESS = 0.15;
const POP_SCALE = 1.4;
const FADE_START_PROGRESS = 0.7;
const MAX_NUMBERS = 150;
const OVERLAY_RENDERING_GROUP = 1;

export function createDamageNumbers(scene: Scene, tilt: number) {
    const texture = createDigitAtlas(scene);
    const material = new StandardMaterial('damage-numbers', scene);
    material.disableLighting = true;
    material.emissiveColor = Color3.White();
    material.diffuseTexture = texture;
    material.useAlphaFromDiffuseTexture = true;
    material.backFaceCulling = false;

    const batches = Array.from({ length: DIGIT_COUNT }, (_, digit) => {
        const mesh = CreatePlane(`digit-${digit}`, { size: 1 }, scene);
        const uvs = mesh.getVerticesData(VertexBuffer.UVKind)!;
        for (let index = 0; index < uvs.length; index += 2) {
            uvs[index] = (digit + uvs[index]!) / DIGIT_COUNT;
        }

        mesh.setVerticesData(VertexBuffer.UVKind, uvs);
        mesh.material = material;
        mesh.isPickable = false;
        mesh.renderingGroupId = OVERLAY_RENDERING_GROUP;

        return createInstanceBatch(mesh, tilt);
    });
    const numbers: FloatingNumber[] = [];

    function add(x: number, y: number, z: number, amount: number, { size, lifetime, color }: DamageNumberStyle) {
        if (numbers.length >= MAX_NUMBERS) {
            swapRemove(numbers, 0);
        }

        numbers.push({
            x: x + (Math.random() - 0.5) * SPAWN_JITTER,
            y,
            z,
            driftSpeedX: (Math.random() - 0.5) * SPAWN_JITTER,
            digits: [...String(Math.max(1, Math.round(amount)))].map(Number),
            size,
            age: 0,
            lifetime,
            color,
        });
    }

    function update(deltaTime: number) {
        for (const batch of batches) {
            batch.clear();
        }

        for (let index = numbers.length - 1; index >= 0; index--) {
            const number = numbers[index]!;
            number.age += deltaTime;
            if (number.age >= number.lifetime) {
                swapRemove(numbers, index);
                continue;
            }

            const size = number.size * scaleAtProgress(number.age / number.lifetime);
            const digitSpacing = size * DIGIT_SPACING;
            const firstDigitX =
                number.x + number.driftSpeedX * number.age - (digitSpacing * (number.digits.length - 1)) / 2;
            const y = number.y + RISE_SPEED * number.age;
            number.digits.forEach((digit, digitIndex) => {
                batches[digit]!.add(firstDigitX + digitIndex * digitSpacing, y, number.z, size, size, 1, number.color);
            });
        }

        for (const batch of batches) {
            batch.flush();
        }
    }

    function clear() {
        numbers.length = 0;
        for (const batch of batches) {
            batch.clear();
            batch.flush();
        }
    }

    return { add, update, clear };
}

export type DamageNumbers = ReturnType<typeof createDamageNumbers>;

function scaleAtProgress(progress: number) {
    if (progress < POP_END_PROGRESS) {
        return (progress / POP_END_PROGRESS) * POP_SCALE;
    }
    if (progress < POP_END_PROGRESS * 2) {
        return POP_SCALE - ((progress - POP_END_PROGRESS) / POP_END_PROGRESS) * (POP_SCALE - 1);
    }
    if (progress < FADE_START_PROGRESS) {
        return 1;
    }

    return (1 - progress) / (1 - FADE_START_PROGRESS);
}

function createDigitAtlas(scene: Scene) {
    const texture = new DynamicTexture(
        'digit-atlas',
        { width: DIGIT_CELL_PIXELS * DIGIT_COUNT, height: DIGIT_CELL_PIXELS },
        scene,
        true,
    );
    texture.hasAlpha = true;

    function drawDigits() {
        const context = texture.getContext() as CanvasRenderingContext2D;
        context.clearRect(0, 0, DIGIT_CELL_PIXELS * DIGIT_COUNT, DIGIT_CELL_PIXELS);
        context.font = FONT;
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.lineJoin = 'round';
        context.lineWidth = DIGIT_CELL_PIXELS * 0.16;
        context.strokeStyle = '#0b0806';
        context.fillStyle = '#ffffff';
        for (let digit = 0; digit < DIGIT_COUNT; digit++) {
            const x = (digit + 0.5) * DIGIT_CELL_PIXELS;
            const y = DIGIT_CELL_PIXELS * 0.54;
            context.strokeText(String(digit), x, y);
            context.fillText(String(digit), x, y);
        }
        texture.update();
    }

    drawDigits();
    void document.fonts.load(FONT).then(drawDigits);

    return texture;
}
