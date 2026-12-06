import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import { createInstanceBatch } from './instance_batch';
import { createUnlitMaterial, OVERLAY_RENDERING_GROUP } from './materials';
import { swapRemove } from '../util/swap_remove';

export interface DamageNumberStyle {
    size: number;
    lifetime: number;
    color: Color3;
}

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

export type DamageNumbers = ReturnType<typeof createDamageNumbers>;

const DIGIT_COUNT = 10;

export function createDamageNumbers(root: TransformNode, tilt: number) {
    const digitSpacingRatio = 0.5;
    const riseSpeed = 1.3;
    const spawnJitter = 0.35;
    const maxNumbers = 150;

    const scene = root.getScene();
    const texture = createDigitAtlas(scene);
    const material = createUnlitMaterial('damage-numbers', scene, texture);
    material.useAlphaFromDiffuseTexture = true;

    const batches = Array.from({ length: DIGIT_COUNT }, (_, digit) => {
        const mesh = CreatePlane(`digit-${digit}`, { size: 1 }, scene);
        const uvs = mesh.getVerticesData(VertexBuffer.UVKind)!;
        for (let index = 0; index < uvs.length; index += 2) {
            uvs[index] = (digit + uvs[index]!) / DIGIT_COUNT;
        }

        mesh.setVerticesData(VertexBuffer.UVKind, uvs);
        mesh.material = material;
        mesh.renderingGroupId = OVERLAY_RENDERING_GROUP;
        mesh.parent = root;

        return createInstanceBatch(mesh, tilt);
    });

    const numbers: FloatingNumber[] = [];

    // Starts at a random sideways offset of up to ±0.175 and drifts sideways at up to 0.175 per second. When 150
    // numbers are showing, the one that has been up longest is removed first.
    function add(x: number, y: number, z: number, amount: number, { size, lifetime, color }: DamageNumberStyle) {
        if (numbers.length >= maxNumbers) {
            const oldest = oldestIndex(numbers);
            swapRemove(numbers, oldest);
        }

        const shownAmount = Math.max(1, Math.round(amount));
        const characters = shownAmount.toString().split('');
        const digits = characters.map((character) => parseInt(character, 10));

        numbers.push({
            x: x + (Math.random() - 0.5) * spawnJitter,
            y,
            z,
            driftSpeedX: (Math.random() - 0.5) * spawnJitter,
            digits,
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

            const lifeFraction = number.age / number.lifetime;
            const size = number.size * sizeMultiplierAt(lifeFraction);
            const digitSpacing = size * digitSpacingRatio;
            const firstDigitX =
                number.x + number.driftSpeedX * number.age - (digitSpacing * (number.digits.length - 1)) / 2;
            const y = number.y + riseSpeed * number.age;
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
    }

    return { add, update, clear };
}

function oldestIndex(numbers: FloatingNumber[]) {
    let oldest = 0;
    for (let index = 1; index < numbers.length; index++) {
        if (numbers[index]!.age > numbers[oldest]!.age) {
            oldest = index;
        }
    }

    return oldest;
}

// Grows from 0 to 1.4 over the first 15% of the lifetime, settles back to 1 by 30%, holds, then shrinks to 0 over the
// last 30%.
function sizeMultiplierAt(lifeFraction: number) {
    const overshootSize = 1.4;
    const growEndLifeFraction = 0.15;
    const settleEndLifeFraction = 0.3;
    const shrinkStartLifeFraction = 0.7;

    if (lifeFraction < growEndLifeFraction) {
        const grown = lifeFraction / growEndLifeFraction;
        return overshootSize * grown;
    }
    if (lifeFraction < settleEndLifeFraction) {
        const settled = (lifeFraction - growEndLifeFraction) / (settleEndLifeFraction - growEndLifeFraction);
        return overshootSize + (1 - overshootSize) * settled;
    }
    if (lifeFraction < shrinkStartLifeFraction) {
        return 1;
    }

    const shrunk = (lifeFraction - shrinkStartLifeFraction) / (1 - shrinkStartLifeFraction);
    return 1 - shrunk;
}

// The GPU can't draw text, only textured triangles, so any text has to become an image first.
// Drawing 0-9 into one shared image once lets every damage number reuse it instead of
// rendering and uploading a fresh texture per number.
function createDigitAtlas(scene: Scene) {
    const digitCellPixels = 64;
    const font = `${digitCellPixels * 0.8}px 'Friz Quadrata', 'Marcellus', Georgia, serif`;

    const texture = new DynamicTexture(
        'digit-atlas',
        { width: digitCellPixels * DIGIT_COUNT, height: digitCellPixels },
        scene,
        true,
    );
    texture.hasAlpha = true;

    function drawDigits() {
        const context = texture.getContext() as CanvasRenderingContext2D;
        context.clearRect(0, 0, digitCellPixels * DIGIT_COUNT, digitCellPixels);

        context.font = font;
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.lineJoin = 'round';
        context.lineWidth = digitCellPixels * 0.16;
        context.strokeStyle = '#0b0806';
        context.fillStyle = '#ffffff';

        for (let digit = 0; digit < DIGIT_COUNT; digit++) {
            const x = (digit + 0.5) * digitCellPixels;
            const y = digitCellPixels * 0.54;
            const label = digit.toString();
            context.strokeText(label, x, y);
            context.fillText(label, x, y);
        }

        texture.update();
    }

    drawDigits();
    document.fonts.load(font).then(drawDigits);

    return texture;
}
