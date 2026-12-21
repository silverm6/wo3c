import { Material } from '@babylonjs/core/Materials/material';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { createUnlitMaterial, OVERLAY_RENDERING_GROUP } from '../../../render/materials';
import { FIELD_HALF_WIDTH } from '../../../rulebook/rules';
import type { BattleFrame, WarmUpSpot } from './battle_visual';
import { CAMERA_PITCH } from './battlefield';

type Direction = -1 | 1;

interface HintPanel {
    direction: Direction;
    mesh: Mesh;
    material: StandardMaterial;
}

const TEXTURE_WIDTH = 512;
const TEXTURE_HEIGHT = 256;
const PANEL_WIDTH = 3.2;
const PANEL_HEIGHT = (PANEL_WIDTH * TEXTURE_HEIGHT) / TEXTURE_WIDTH;
const PANEL_Y = 1.2;
const PANEL_Z = 4;
const LANE_GAP = 0.8;
const PANEL_X = FIELD_HALF_WIDTH + LANE_GAP + PANEL_WIDTH / 2;

const APPEAR_AT = 0.4;
const FADE_IN_SECONDS = 0.4;
const FADE_OUT_AT = 4.5;
const FADE_OUT_SECONDS = 0.8;
const NUDGE_DISTANCE = 0.18;
const NUDGE_SPEED = 5;

const WHITE = '#ffffff';
const LIGHT_GRAY = '#dcdcdc';
const MID_GRAY = '#9a9a9a';
const DARK_GRAY = '#4a4a4a';
const SHADOW = 'rgba(0, 0, 0, 0.5)';

export function createControlHint(root: TransformNode) {
    const panels = [createHintPanel(root, -1), createHintPanel(root, 1)];

    function draw({ game }: BattleFrame) {
        const { time } = game;
        const opacity = hintOpacity(time);
        if (opacity === 0) {
            clear();
            return;
        }

        const nudge = (1 - Math.cos(time * NUDGE_SPEED)) / 2;
        for (const panel of panels) {
            placePanel(panel, nudge, PANEL_Z, opacity);
        }
    }

    function warmUp({ z }: WarmUpSpot) {
        for (const panel of panels) {
            placePanel(panel, 0, z, 1);
        }
    }

    function clear() {
        for (const panel of panels) {
            panel.mesh.setEnabled(false);
        }
    }

    return { draw, warmUp, clear };
}

function hintOpacity(time: number) {
    if (time < APPEAR_AT || time > FADE_OUT_AT + FADE_OUT_SECONDS) {
        return 0;
    }

    const fadeIn = Math.min(1, (time - APPEAR_AT) / FADE_IN_SECONDS);
    const fadeOut = Math.min(1, (FADE_OUT_AT + FADE_OUT_SECONDS - time) / FADE_OUT_SECONDS);

    return Math.min(fadeIn, fadeOut);
}

function placePanel(panel: HintPanel, nudge: number, z: number, opacity: number) {
    const x = panel.direction * (PANEL_X + nudge * NUDGE_DISTANCE);

    panel.mesh.position.set(x, PANEL_Y, z);
    panel.material.alpha = opacity;
    panel.mesh.setEnabled(true);
}

function createHintPanel(root: TransformNode, direction: Direction) {
    const scene = root.getScene();
    const textureSize = { width: TEXTURE_WIDTH, height: TEXTURE_HEIGHT };
    const texture = new DynamicTexture('control-hint', textureSize, scene, true);
    texture.hasAlpha = true;
    drawHintTexture(texture, direction);

    const material = createUnlitMaterial('control-hint', scene, texture);
    material.useAlphaFromDiffuseTexture = true;
    material.transparencyMode = Material.MATERIAL_ALPHABLEND;
    material.disableDepthWrite = true;

    const mesh = CreatePlane('control-hint', { width: PANEL_WIDTH, height: PANEL_HEIGHT }, scene);
    mesh.material = material;
    mesh.rotation.x = CAMERA_PITCH;
    mesh.renderingGroupId = OVERLAY_RENDERING_GROUP;
    mesh.parent = root;
    mesh.setEnabled(false);

    return { direction, mesh, material };
}

function drawHintTexture(texture: DynamicTexture, direction: Direction) {
    const centerY = TEXTURE_HEIGHT / 2;
    const keySize = 168;
    const keyDepth = 14;
    const keyRadius = 26;
    const keyBorder = 6;
    const keyRight = TEXTURE_WIDTH - 36;
    const keyLeft = keyRight - keySize;
    const keyTop = centerY - (keySize + keyDepth) / 2;
    const glyphLength = 92;
    const pointerTipX = 28;
    const pointerTailX = keyLeft - 34;
    const shadowBlur = 16;

    const context = texture.getContext() as CanvasRenderingContext2D;
    context.clearRect(0, 0, TEXTURE_WIDTH, TEXTURE_HEIGHT);
    context.save();
    if (direction === 1) {
        context.setTransform(-1, 0, 0, 1, TEXTURE_WIDTH, 0);
    }

    const shaft = context.createLinearGradient(pointerTipX, 0, pointerTailX, 0);
    shaft.addColorStop(0, WHITE);
    shaft.addColorStop(0.45, WHITE);
    shaft.addColorStop(1, 'rgba(255, 255, 255, 0)');
    context.shadowColor = SHADOW;
    context.shadowBlur = shadowBlur;
    context.fillStyle = shaft;
    traceArrow(context, pointerTipX, pointerTailX, centerY, 64, 28);
    context.fill();

    context.shadowBlur = 18;
    context.fillStyle = MID_GRAY;
    context.beginPath();
    context.roundRect(keyLeft, keyTop + keyDepth, keySize, keySize, keyRadius);
    context.fill();

    context.shadowBlur = 0;
    const face = context.createLinearGradient(0, keyTop, 0, keyTop + keySize);
    face.addColorStop(0, WHITE);
    face.addColorStop(1, LIGHT_GRAY);
    context.fillStyle = face;
    context.strokeStyle = MID_GRAY;
    context.lineWidth = keyBorder;
    context.beginPath();
    context.roundRect(keyLeft, keyTop, keySize, keySize, keyRadius);
    context.fill();
    context.stroke();

    const glyphCenterX = keyLeft + keySize / 2;
    const glyphCenterY = keyTop + keySize / 2;
    context.fillStyle = DARK_GRAY;
    traceArrow(context, glyphCenterX - glyphLength / 2, glyphCenterX + glyphLength / 2, glyphCenterY, 36, 9);
    context.fill();

    context.restore();
    texture.update();
}

function traceArrow(
    context: CanvasRenderingContext2D,
    tipX: number,
    tailX: number,
    centerY: number,
    headHalfHeight: number,
    shaftHalfHeight: number,
) {
    const headLength = headHalfHeight * 1.1;
    const neckX = tipX + headLength;

    context.beginPath();
    context.moveTo(tipX, centerY);
    context.lineTo(neckX, centerY - headHalfHeight);
    context.lineTo(neckX, centerY - shaftHalfHeight);
    context.lineTo(tailX, centerY - shaftHalfHeight);
    context.lineTo(tailX, centerY + shaftHalfHeight);
    context.lineTo(neckX, centerY + shaftHalfHeight);
    context.lineTo(neckX, centerY + headHalfHeight);
    context.closePath();
}
