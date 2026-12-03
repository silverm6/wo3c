import { Constants } from '@babylonjs/core/Engines/constants';
import { Material } from '@babylonjs/core/Materials/material';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import type { Scene } from '@babylonjs/core/scene';
import { createInstanceBatch } from './instance_batch';
import { swapRemove } from '../util/swap_remove';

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

export interface Burst {
    x: number;
    y: number;
    z: number;
    count: number;
    speed: number;
    upwardSpeed: number;
    size: number;
    lifetime: number;
    color: Color3;
    isRing?: boolean;
}

const GRAVITY = 9;
const DRAG = 2.5;
const MAX_PARTICLES = 800;
const GLOW_PIXELS = 64;

export function createParticles(scene: Scene, tilt: number) {
    const texture = createGlowTexture(scene);
    const material = new StandardMaterial('particles', scene);
    material.disableLighting = true;
    material.emissiveColor = Color3.White();
    material.diffuseTexture = texture;
    material.alphaMode = Constants.ALPHA_ADD;
    material.transparencyMode = Material.MATERIAL_ALPHABLEND;
    material.backFaceCulling = false;

    const mesh = CreatePlane('particles', { size: 1 }, scene);
    mesh.material = material;
    mesh.isPickable = false;

    const batch = createInstanceBatch(mesh, tilt);
    const particles: Particle[] = [];

    function burst({ x, y, z, count, speed, upwardSpeed, size, lifetime, color, isRing = false }: Burst) {
        for (let index = 0; index < count && particles.length < MAX_PARTICLES; index++) {
            const angle = (isRing ? index / count : Math.random()) * Math.PI * 2;
            const speedFactor = isRing ? 1 : 0.3 + Math.random() * 0.7;
            particles.push({
                x,
                y,
                z,
                velocityX: Math.cos(angle) * speed * speedFactor,
                velocityY: isRing ? upwardSpeed : upwardSpeed * Math.random(),
                velocityZ: Math.sin(angle) * speed * speedFactor,
                gravity: isRing ? 0 : GRAVITY,
                size: isRing ? size : size * (0.6 + Math.random() * 0.4),
                age: 0,
                lifetime: isRing ? lifetime : lifetime * (0.6 + Math.random() * 0.4),
                color,
            });
        }
    }

    function update(deltaTime: number) {
        const drag = Math.max(0, 1 - DRAG * deltaTime);
        batch.clear();
        for (let index = particles.length - 1; index >= 0; index--) {
            const particle = particles[index]!;
            particle.age += deltaTime;
            if (particle.age >= particle.lifetime) {
                swapRemove(particles, index);
                continue;
            }

            particle.velocityX *= drag;
            particle.velocityZ *= drag;
            particle.velocityY -= particle.gravity * deltaTime;
            particle.x += particle.velocityX * deltaTime;
            particle.y += particle.velocityY * deltaTime;
            particle.z += particle.velocityZ * deltaTime;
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
        batch.clear();
        batch.flush();
    }

    return { burst, update, drawGlow, flush: batch.flush, clear };
}

export type Particles = ReturnType<typeof createParticles>;

function createGlowTexture(scene: Scene) {
    const texture = new DynamicTexture('particle-glow', GLOW_PIXELS, scene, false);
    const context = texture.getContext();
    const half = GLOW_PIXELS / 2;
    const gradient = context.createRadialGradient(half, half, 0, half, half, half);
    gradient.addColorStop(0, '#ffffff');
    gradient.addColorStop(0.25, '#bbbbbb');
    gradient.addColorStop(1, '#000000');
    context.fillStyle = gradient;
    context.fillRect(0, 0, GLOW_PIXELS, GLOW_PIXELS);
    texture.update();

    return texture;
}
