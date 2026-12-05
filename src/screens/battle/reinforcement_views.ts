import { Material } from '@babylonjs/core/Materials/material';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { createUnlitMaterial } from '../../render/materials';
import { TERRAIN_ALPHA_INDEX } from '../../render/terrain';
import { FIELD_HALF_WIDTH, SPAWN_Z } from '../../rulebook/rules';
import { SQUAD_UNITS } from '../../rulebook/squad';
import { preloadedIconImage, unitIcon } from './icons';
import type { Reinforcement, ReinforcementOffer, ReinforcementSide } from '../../sim/entities';
import type { Game } from '../../sim/game';
import { lerp } from '../../util/math';

interface Panel {
    side: ReinforcementSide;
    x: number;
    mesh: Mesh;
    material: Material;
    texture: DynamicTexture;
}

const TEXTURE_WIDTH = 1024;
const TEXTURE_HEIGHT = 470;
const MIDDLE_GAP = 0.2;
const PANEL_WIDTH = FIELD_HALF_WIDTH - MIDDLE_GAP / 2;
const PANEL_HEIGHT = (PANEL_WIDTH * TEXTURE_HEIGHT) / TEXTURE_WIDTH;
const GROUND_LIFT = 0.05;
const FADE_DISTANCE = 2;
const CHOSEN_OPACITY = 1;
const UNCHOSEN_OPACITY = 0.55;
const PILLAR_WIDTH = 26;
const PILLAR_INSET = 6;
const BEAM_HEIGHT = 10;
const BEAM_TOP = 26;
const EDGE_GLOW_WIDTH = 150;
const PORTRAIT_SIZE = 250;
const PORTRAIT_RING_WIDTH = 10;
const CONTENT_GAP = 36;
const AMOUNT_FONT_SIZE = 210;
const NAME_FONT_SIZE = 84;
const GLOW_BLUR = 30;
const FONT_FAMILY = "'Friz Quadrata', 'Marcellus', Georgia, serif";

export const REINFORCEMENT_COLORS: { [Key in ReinforcementOffer['kind']]: Color3 } = {
    add: new Color3(0.25, 0.7, 1),
    multiply: new Color3(0.8, 0.45, 1),
    recruit: new Color3(0.25, 0.7, 1),
};

export function reinforcementPanelX(side: ReinforcementSide) {
    return ((side === 0 ? -1 : 1) * (MIDDLE_GAP + PANEL_WIDTH)) / 2;
}

export function createReinforcementViews(root: TransformNode) {
    const panels = [createPanel(root, 0), createPanel(root, 1)];
    let shownReinforcement: Reinforcement | undefined;

    function draw(game: Game, interpolation: number) {
        const reinforcement = game.reinforcements[0];
        if (!reinforcement) {
            clear();
            return;
        }

        if (reinforcement !== shownReinforcement) {
            shownReinforcement = reinforcement;
            for (const panel of panels) {
                drawReinforcementTexture(panel.texture, reinforcement.sides[panel.side]);
            }
        }

        const z = lerp(reinforcement.previousZ, reinforcement.z, interpolation);
        const fadeIn = Math.min(1, (SPAWN_Z - z) / FADE_DISTANCE);
        for (const panel of panels) {
            const opacity = panel.side === game.reinforcementSide ? CHOSEN_OPACITY : UNCHOSEN_OPACITY;
            placePanel(panel, z, fadeIn * opacity);
        }
    }

    function warmUp(z: number) {
        for (const panel of panels) {
            drawReinforcementTexture(panel.texture, { kind: 'recruit', unit: 'footmen', amount: 2 });
            placePanel(panel, z, 1);
        }
    }

    function clear() {
        shownReinforcement = undefined;
        for (const panel of panels) {
            panel.mesh.setEnabled(false);
        }
    }

    return { draw, warmUp };
}

function reinforcementOfferLabel(offer: ReinforcementOffer) {
    return offer.kind === 'multiply' ? `×${offer.factor}` : `+${offer.amount}`;
}

function placePanel(panel: Panel, z: number, opacity: number) {
    panel.mesh.position.set(panel.x, GROUND_LIFT, z + PANEL_HEIGHT / 2);
    panel.material.alpha = opacity;
    panel.mesh.setEnabled(true);
}

function createPanel(root: TransformNode, side: ReinforcementSide) {
    const scene = root.getScene();
    const texture = new DynamicTexture('reinforcement', { width: TEXTURE_WIDTH, height: TEXTURE_HEIGHT }, scene, true);
    texture.hasAlpha = true;

    const material = createUnlitMaterial('reinforcement', scene, texture);
    material.useAlphaFromDiffuseTexture = true;
    material.transparencyMode = Material.MATERIAL_ALPHABLEND;
    material.disableDepthWrite = true;

    const mesh = CreatePlane('reinforcement', { width: PANEL_WIDTH, height: PANEL_HEIGHT }, scene);
    mesh.material = material;
    mesh.rotation.x = Math.PI / 2;
    mesh.parent = root;
    mesh.alphaIndex = TERRAIN_ALPHA_INDEX + 2;
    mesh.setEnabled(false);

    const x = reinforcementPanelX(side);

    return { side, x, mesh, material, texture };
}

function drawReinforcementTexture(texture: DynamicTexture, offer: ReinforcementOffer) {
    const iconUrl = unitIcon(offer.unit);
    const icon = preloadedIconImage(iconUrl);
    const context = texture.getContext() as CanvasRenderingContext2D;

    const color = REINFORCEMENT_COLORS[offer.kind];
    const glowColor = rgba(color, 1);
    const light = mixColor(color, 1, 0.75);
    const lightColor = rgba(light, 1);
    const curtainTop = rgba(color, 0.35);
    const curtainMiddle = rgba(color, 0.12);
    const curtainBottom = rgba(color, 0.4);
    const edgeInner = rgba(color, 0.55);
    const edgeOuter = rgba(color, 0);

    context.clearRect(0, 0, TEXTURE_WIDTH, TEXTURE_HEIGHT);
    context.save();

    const left = PILLAR_INSET + PILLAR_WIDTH / 2;
    const right = TEXTURE_WIDTH - left;

    const curtain = context.createLinearGradient(0, BEAM_TOP, 0, TEXTURE_HEIGHT);
    curtain.addColorStop(0, curtainTop);
    curtain.addColorStop(0.5, curtainMiddle);
    curtain.addColorStop(1, curtainBottom);
    context.fillStyle = curtain;
    context.fillRect(left, BEAM_TOP, right - left, TEXTURE_HEIGHT - BEAM_TOP);
    for (const [from, to] of [
        [left, left + EDGE_GLOW_WIDTH],
        [right, right - EDGE_GLOW_WIDTH],
    ] as const) {
        const edge = context.createLinearGradient(from, 0, to, 0);
        edge.addColorStop(0, edgeInner);
        edge.addColorStop(1, edgeOuter);
        context.fillStyle = edge;
        context.fillRect(Math.min(from, to), BEAM_TOP, EDGE_GLOW_WIDTH, TEXTURE_HEIGHT - BEAM_TOP);
    }

    context.shadowColor = glowColor;
    context.shadowBlur = GLOW_BLUR;
    context.fillStyle = lightColor;
    context.beginPath();
    context.roundRect(PILLAR_INSET, BEAM_TOP - BEAM_HEIGHT, PILLAR_WIDTH, TEXTURE_HEIGHT - BEAM_TOP, PILLAR_WIDTH / 2);
    context.roundRect(
        TEXTURE_WIDTH - PILLAR_INSET - PILLAR_WIDTH,
        BEAM_TOP - BEAM_HEIGHT,
        PILLAR_WIDTH,
        TEXTURE_HEIGHT - BEAM_TOP,
        PILLAR_WIDTH / 2,
    );
    context.roundRect(left, BEAM_TOP - BEAM_HEIGHT / 2, right - left, BEAM_HEIGHT, BEAM_HEIGHT / 2);
    context.fill();

    const amount = reinforcementOfferLabel(offer);
    const name = SQUAD_UNITS[offer.unit].name;
    const amountFont = `bold ${AMOUNT_FONT_SIZE}px ${FONT_FAMILY}`;
    const nameFont = `bold ${NAME_FONT_SIZE}px ${FONT_FAMILY}`;

    context.font = amountFont;
    const amountWidth = context.measureText(amount).width;
    context.font = nameFont;
    const nameWidth = context.measureText(name).width;

    const maxTextWidth = right - left - PILLAR_WIDTH * 2 - PORTRAIT_SIZE - CONTENT_GAP;
    const textWidth = Math.min(maxTextWidth, Math.max(amountWidth, nameWidth));
    const contentLeft = (TEXTURE_WIDTH - (PORTRAIT_SIZE + CONTENT_GAP + textWidth)) / 2;
    const centerY = (BEAM_TOP + TEXTURE_HEIGHT) / 2;
    const portraitX = contentLeft + PORTRAIT_SIZE / 2;

    context.beginPath();
    context.arc(portraitX, centerY, PORTRAIT_SIZE / 2 + PORTRAIT_RING_WIDTH / 2, 0, Math.PI * 2);
    context.lineWidth = PORTRAIT_RING_WIDTH;
    context.strokeStyle = lightColor;
    context.stroke();

    context.shadowBlur = 0;
    context.save();
    context.beginPath();
    context.arc(portraitX, centerY, PORTRAIT_SIZE / 2, 0, Math.PI * 2);
    context.clip();
    context.fillStyle = 'rgba(0, 0, 0, 0.6)';
    context.fill();
    context.drawImage(icon, contentLeft, centerY - PORTRAIT_SIZE / 2, PORTRAIT_SIZE, PORTRAIT_SIZE);
    context.restore();

    const textX = contentLeft + PORTRAIT_SIZE + CONTENT_GAP;

    context.textBaseline = 'alphabetic';
    context.shadowColor = glowColor;
    context.shadowBlur = GLOW_BLUR;
    context.fillStyle = '#ffffff';
    context.font = amountFont;
    context.fillText(amount, textX, centerY + AMOUNT_FONT_SIZE * 0.28, textWidth);

    context.shadowColor = 'rgba(0, 0, 0, 0.9)';
    context.shadowBlur = 10;
    context.font = nameFont;
    context.fillText(name, textX, centerY + AMOUNT_FONT_SIZE * 0.28 + NAME_FONT_SIZE * 1.1, textWidth);

    context.restore();
    texture.update();
}

function mixColor(color: Color3, target: number, amount: number) {
    return new Color3(
        color.r + (target - color.r) * amount,
        color.g + (target - color.g) * amount,
        color.b + (target - color.b) * amount,
    );
}

function rgba(color: Color3, alpha: number) {
    return `rgba(${Math.round(color.r * 255)}, ${Math.round(color.g * 255)}, ${Math.round(color.b * 255)}, ${alpha})`;
}
