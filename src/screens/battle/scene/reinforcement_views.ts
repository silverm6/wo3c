import { Material } from '@babylonjs/core/Materials/material';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Lerp } from '@babylonjs/core/Maths/math.scalar.functions';
import { createUnlitMaterial } from '../../../render/materials';
import { TERRAIN_ALPHA_INDEX } from '../../../render/terrain';
import { FIELD_HALF_WIDTH, SPAWN_Z } from '../../../rulebook/rules';
import { SQUAD_UNITS } from '../../../rulebook/squad';
import { preloadedIconImages, unitIcon } from '../icons';
import type { Reinforcement, ReinforcementOffer, ReinforcementSide } from '../../../sim/entities';
import type { BattleFrame, WarmUpSpot } from './battle_visual';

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

export const REINFORCEMENT_COLORS: { [Key in ReinforcementOffer['kind']]: Color3 } = {
    add: new Color3(0.25, 0.7, 1),
    multiply: new Color3(0.8, 0.45, 1),
    recruit: new Color3(0.25, 0.7, 1),
};

export function createReinforcementViews(root: TransformNode) {
    const fadeDistance = 2;
    const chosenOpacity = 1;
    const unchosenOpacity = 0.55;

    const panels = [createPanel(root, 0), createPanel(root, 1)];
    let shownReinforcement: Reinforcement | undefined;

    function draw({ game, interpolation }: BattleFrame) {
        const reinforcement = game.reinforcements[0];
        if (reinforcement === undefined) {
            clear();
            return;
        }

        if (reinforcement !== shownReinforcement) {
            shownReinforcement = reinforcement;
            for (const panel of panels) {
                drawReinforcementTexture(panel.texture, reinforcement.sides[panel.side]);
            }
        }

        const z = Lerp(reinforcement.previousZ, reinforcement.z, interpolation);
        const fadeIn = Math.min(1, (SPAWN_Z - z) / fadeDistance);
        for (const panel of panels) {
            const opacity = panel.side === game.reinforcementSide ? chosenOpacity : unchosenOpacity;
            placePanel(panel, z, fadeIn * opacity);
        }
    }

    function warmUp({ z }: WarmUpSpot) {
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

    return { draw, warmUp, clear };
}

function placePanel(panel: Panel, z: number, opacity: number) {
    const groundLift = 0.05;

    panel.mesh.position.set(panel.x, groundLift, z + PANEL_HEIGHT / 2);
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

export function reinforcementPanelX(side: ReinforcementSide) {
    return ((side === 0 ? -1 : 1) * (MIDDLE_GAP + PANEL_WIDTH)) / 2;
}

function drawReinforcementTexture(texture: DynamicTexture, offer: ReinforcementOffer) {
    const pillarWidth = 26;
    const pillarInset = 6;
    const beamHeight = 10;
    const beamTop = 26;
    const edgeGlowWidth = 150;
    const portraitSize = 250;
    const portraitRingWidth = 10;
    const contentGap = 36;
    const amountFontSize = 210;
    const nameFontSize = 84;
    const glowBlur = 30;
    const fontFamily = "'Friz Quadrata', 'Marcellus', Georgia, serif";
    const white = Color3.White();
    const lightBlend = 0.75;

    const iconUrl = unitIcon(offer.unit);
    const icon = preloadedIconImages[iconUrl]!;
    const context = texture.getContext() as CanvasRenderingContext2D;

    const color = REINFORCEMENT_COLORS[offer.kind];
    const glowColor = rgba(color, 1);
    const light = Color3.Lerp(color, white, lightBlend);
    const lightColor = rgba(light, 1);
    const curtainTop = rgba(color, 0.35);
    const curtainMiddle = rgba(color, 0.12);
    const curtainBottom = rgba(color, 0.4);
    const edgeInner = rgba(color, 0.55);
    const edgeOuter = rgba(color, 0);

    context.clearRect(0, 0, TEXTURE_WIDTH, TEXTURE_HEIGHT);
    context.save();

    const left = pillarInset + pillarWidth / 2;
    const right = TEXTURE_WIDTH - left;

    const curtain = context.createLinearGradient(0, beamTop, 0, TEXTURE_HEIGHT);
    curtain.addColorStop(0, curtainTop);
    curtain.addColorStop(0.5, curtainMiddle);
    curtain.addColorStop(1, curtainBottom);
    context.fillStyle = curtain;
    context.fillRect(left, beamTop, right - left, TEXTURE_HEIGHT - beamTop);
    for (const [from, to] of [
        [left, left + edgeGlowWidth],
        [right, right - edgeGlowWidth],
    ] as const) {
        const edge = context.createLinearGradient(from, 0, to, 0);
        edge.addColorStop(0, edgeInner);
        edge.addColorStop(1, edgeOuter);
        context.fillStyle = edge;
        context.fillRect(Math.min(from, to), beamTop, edgeGlowWidth, TEXTURE_HEIGHT - beamTop);
    }

    context.shadowColor = glowColor;
    context.shadowBlur = glowBlur;
    context.fillStyle = lightColor;
    context.beginPath();
    context.roundRect(pillarInset, beamTop - beamHeight, pillarWidth, TEXTURE_HEIGHT - beamTop, pillarWidth / 2);
    context.roundRect(
        TEXTURE_WIDTH - pillarInset - pillarWidth,
        beamTop - beamHeight,
        pillarWidth,
        TEXTURE_HEIGHT - beamTop,
        pillarWidth / 2,
    );
    context.roundRect(left, beamTop - beamHeight / 2, right - left, beamHeight, beamHeight / 2);
    context.fill();

    const amount = reinforcementOfferLabel(offer);
    const name = SQUAD_UNITS[offer.unit].name;
    const amountFont = `bold ${amountFontSize}px ${fontFamily}`;
    const nameFont = `bold ${nameFontSize}px ${fontFamily}`;

    context.font = amountFont;
    const amountWidth = context.measureText(amount).width;
    context.font = nameFont;
    const nameWidth = context.measureText(name).width;

    const maxTextWidth = right - left - pillarWidth * 2 - portraitSize - contentGap;
    const textWidth = Math.min(maxTextWidth, Math.max(amountWidth, nameWidth));
    const contentLeft = (TEXTURE_WIDTH - (portraitSize + contentGap + textWidth)) / 2;
    const centerY = (beamTop + TEXTURE_HEIGHT) / 2;
    const portraitX = contentLeft + portraitSize / 2;

    context.beginPath();
    context.arc(portraitX, centerY, portraitSize / 2 + portraitRingWidth / 2, 0, Math.PI * 2);
    context.lineWidth = portraitRingWidth;
    context.strokeStyle = lightColor;
    context.stroke();

    context.shadowBlur = 0;
    context.save();
    context.beginPath();
    context.arc(portraitX, centerY, portraitSize / 2, 0, Math.PI * 2);
    context.clip();
    context.fillStyle = 'rgba(0, 0, 0, 0.6)';
    context.fill();
    context.drawImage(icon, contentLeft, centerY - portraitSize / 2, portraitSize, portraitSize);
    context.restore();

    const textX = contentLeft + portraitSize + contentGap;

    context.textBaseline = 'alphabetic';
    context.shadowColor = glowColor;
    context.shadowBlur = glowBlur;
    context.fillStyle = '#ffffff';
    context.font = amountFont;
    context.fillText(amount, textX, centerY + amountFontSize * 0.28, textWidth);

    context.shadowColor = 'rgba(0, 0, 0, 0.9)';
    context.shadowBlur = 10;
    context.font = nameFont;
    context.fillText(name, textX, centerY + amountFontSize * 0.28 + nameFontSize * 1.1, textWidth);

    context.restore();
    texture.update();
}

function reinforcementOfferLabel(offer: ReinforcementOffer) {
    return offer.kind === 'multiply' ? `×${offer.factor}` : `+${offer.amount}`;
}

function rgba(color: Color3, alpha: number) {
    return `rgba(${Math.round(color.r * 255)}, ${Math.round(color.g * 255)}, ${Math.round(color.b * 255)}, ${alpha})`;
}
