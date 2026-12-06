import { Constants } from '@babylonjs/core/Engines/constants';
import { Material } from '@babylonjs/core/Materials/material';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { createInstanceBatch } from './instance_batch';
import { createRadialTexture, createUnlitMaterial } from './materials';
import { swapRemove } from '../util/swap_remove';

export interface BurstStyle {
    count: number;
    speed: number;
    upwardSpeed: number;
    size: number;
    lifetime: number;
    isRing?: boolean;
}

interface Particle {
    x: number;
    y: number;
    z: number;
    velocityX: number;
    velocityY: number;
    velocityZ: number;
    gravity: number;
    size: number;
    age: number;
    lifetime: number;
    color: Color3;
}

export type Particles = ReturnType<typeof createParticles>;

export function createParticles(root: TransformNode, tilt: number) {
    const gravity = 9;
    const dragPerSecond = 2.5;
    const maxParticles = 800;
    const glowPixels = 64;

    const scene = root.getScene();
    const texture = createRadialTexture('particle-glow', scene, glowPixels, [
        [0, '#ffffff'],
        [0.25, '#bbbbbb'],
        [1, '#000000'],
    ]);

    const material = createUnlitMaterial('particles', scene, texture);
    material.alphaMode = Constants.ALPHA_ADD;
    material.transparencyMode = Material.MATERIAL_ALPHABLEND;

    const mesh = CreatePlane('particles', { size: 1 }, scene);
    mesh.material = material;
    mesh.parent = root;

    const batch = createInstanceBatch(mesh, tilt);
    const particles: Particle[] = [];

    // Ring bursts send particles out evenly in a flat circle, all at the same speed and not falling. Other bursts spray
    // them in random directions, with random speed, size and lifetime.
    function burst(style: BurstStyle, color: Color3, x: number, y: number, z: number) {
        const { count, speed, upwardSpeed, size, lifetime, isRing = false } = style;
        for (let index = 0; index < count && particles.length < maxParticles; index++) {
            const angle = (isRing ? index / count : Math.random()) * Math.PI * 2;
            const speedFactor = isRing ? 1 : 0.3 + Math.random() * 0.7;
            particles.push({
                x,
                y,
                z,
                velocityX: Math.cos(angle) * speed * speedFactor,
                velocityY: isRing ? upwardSpeed : upwardSpeed * Math.random(),
                velocityZ: Math.sin(angle) * speed * speedFactor,
                gravity: isRing ? 0 : gravity,
                size: isRing ? size : size * (0.6 + Math.random() * 0.4),
                age: 0,
                lifetime: isRing ? lifetime : lifetime * (0.6 + Math.random() * 0.4),
                color,
            });
        }
    }

    // Particles slow down sideways over time, fall, and stop when they reach the ground. Each shrinks to nothing by the
    // end of its life.
    function update(secondsSinceLastUpdate: number) {
        const drag = Math.max(0, 1 - dragPerSecond * secondsSinceLastUpdate);
        batch.clear();
        for (let index = particles.length - 1; index >= 0; index--) {
            const particle = particles[index]!;
            particle.age += secondsSinceLastUpdate;
            if (particle.age >= particle.lifetime) {
                swapRemove(particles, index);
                continue;
            }

            particle.velocityX *= drag;
            particle.velocityZ *= drag;
            particle.velocityY -= particle.gravity * secondsSinceLastUpdate;

            particle.x += particle.velocityX * secondsSinceLastUpdate;
            particle.y += particle.velocityY * secondsSinceLastUpdate;
            particle.z += particle.velocityZ * secondsSinceLastUpdate;
            if (particle.y < 0) {
                particle.y = 0;
                particle.velocityY = 0;
            }

            const size = particle.size * (1 - particle.age / particle.lifetime);
            batch.add(particle.x, particle.y, particle.z, size, size, 1, particle.color);
        }
    }

    function drawGlow(x: number, y: number, z: number, size: number, color: Color3) {
        batch.add(x, y, z, size, size, 1, color);
    }

    function clear() {
        particles.length = 0;
    }

    return { burst, update, drawGlow, flush: batch.flush, clear };
}
