import { Material } from '@babylonjs/core/Materials/material';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';
import { TERRAIN_ALPHA_INDEX } from '../../render/terrain';
import { FIELD_HALF_WIDTH, SPAWN_Z } from '../../rulebook/rules';
import { SQUAD_UNITS } from '../../rulebook/squad';
import { preloadedIconImage, unitIcon } from './icons';
import type { Gate, GateOffer, GateSide } from '../../sim/entities';
import type { Game } from '../../sim/game';
import { lerp } from '../../util/math';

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

export const GATE_COLORS: { [Key in GateOffer['kind']]: Color3 } = {
    add: new Color3(0.25, 0.7, 1),
    multiply: new Color3(0.8, 0.45, 1),
    recruit: new Color3(0.25, 0.7, 1),
};

export function gatePanelX(side: GateSide) {
    return ((side === 0 ? -1 : 1) * (MIDDLE_GAP + PANEL_WIDTH)) / 2;
}

export function gateOfferLabel(offer: GateOffer) {
    return offer.kind === 'multiply' ? `×${offer.factor}` : `+${offer.amount}`;
}

interface Panel {
    mesh: Mesh;
    material: StandardMaterial;
    texture: DynamicTexture;
    offer: GateOffer | undefined;
}

export function createGateViews(scene: Scene) {
    const freePanels: Panel[] = [];
    const panelsByGate = new Map<Gate, [Panel, Panel]>();

    function createPanel(): Panel {
        const texture = new DynamicTexture('gate', { width: TEXTURE_WIDTH, height: TEXTURE_HEIGHT }, scene, true);
        texture.hasAlpha = true;
        const material = new StandardMaterial('gate', scene);
        material.disableLighting = true;
        material.diffuseColor = Color3.Black();
        material.specularColor = Color3.Black();
        material.emissiveTexture = texture;
        material.opacityTexture = texture;
        material.transparencyMode = Material.MATERIAL_ALPHABLEND;
        material.backFaceCulling = false;
        material.disableDepthWrite = true;

        const mesh = CreatePlane('gate', { width: PANEL_WIDTH, height: PANEL_HEIGHT }, scene);
        mesh.material = material;
        mesh.isPickable = false;
        mesh.rotation.x = Math.PI / 2;
        mesh.alphaIndex = TERRAIN_ALPHA_INDEX + 2;
        mesh.setEnabled(false);

        return { mesh, material, texture, offer: undefined };
    }

    function takePanel() {
        return freePanels.pop() ?? createPanel();
    }

    function returnPanel(panel: Panel) {
        panel.mesh.setEnabled(false);
        panel.offer = undefined;
        freePanels.push(panel);
    }

    function paintOffer(panel: Panel, offer: GateOffer) {
        panel.offer = offer;
        const icon = preloadedIconImage(unitIcon(offer.unit));
        drawGateTexture(panel.texture, offer, icon?.complete ? icon : undefined);
        if (icon && !icon.complete) {
            void icon.decode().then(() => {
                if (panel.offer === offer) {
                    drawGateTexture(panel.texture, offer, icon);
                }
            });
        }
    }

    function showGate(gate: Gate) {
        const panels: [Panel, Panel] = [takePanel(), takePanel()];
        paintOffer(panels[0], gate.sides[0]);
        paintOffer(panels[1], gate.sides[1]);
        panelsByGate.set(gate, panels);

        return panels;
    }

    function placePanel(panel: Panel, x: number, z: number, opacity: number) {
        panel.mesh.position.set(x, GROUND_LIFT, z + PANEL_HEIGHT / 2);
        panel.material.alpha = opacity;
        panel.mesh.setEnabled(true);
    }

    function draw(game: Game, interpolation: number) {
        for (const [gate, panels] of panelsByGate) {
            if (!game.gates.includes(gate)) {
                panelsByGate.delete(gate);
                returnPanel(panels[0]);
                returnPanel(panels[1]);
            }
        }

        for (const gate of game.gates) {
            const panels = panelsByGate.get(gate) ?? showGate(gate);
            const z = lerp(gate.previousZ, gate.z, interpolation);
            const fadeIn = Math.min(1, (SPAWN_Z - z) / FADE_DISTANCE);
            panels.forEach((panel, index) => {
                const chosen = index === game.gateSide;
                placePanel(
                    panel,
                    gatePanelX(index as GateSide),
                    z,
                    fadeIn * (chosen ? CHOSEN_OPACITY : UNCHOSEN_OPACITY),
                );
            });
        }
    }

    function warmUp(z: number) {
        const panel = takePanel();
        paintOffer(panel, { kind: 'recruit', unit: 'footmen', amount: 2 });
        placePanel(panel, 0, z, 1);
        returnPanel(panel);
    }

    function clear() {
        for (const [gate, panels] of panelsByGate) {
            panelsByGate.delete(gate);
            returnPanel(panels[0]);
            returnPanel(panels[1]);
        }
    }

    return { draw, warmUp, clear };
}

function drawGateTexture(texture: DynamicTexture, offer: GateOffer, icon: HTMLImageElement | undefined) {
    const context = texture.getContext() as CanvasRenderingContext2D;
    const color = GATE_COLORS[offer.kind];
    const glowColor = rgba(color, 1);
    const lightColor = rgba(mixColor(color, 1, 0.75), 1);
    context.clearRect(0, 0, TEXTURE_WIDTH, TEXTURE_HEIGHT);
    context.save();

    const left = PILLAR_INSET + PILLAR_WIDTH / 2;
    const right = TEXTURE_WIDTH - left;
    const curtain = context.createLinearGradient(0, BEAM_TOP, 0, TEXTURE_HEIGHT);
    curtain.addColorStop(0, rgba(color, 0.35));
    curtain.addColorStop(0.5, rgba(color, 0.12));
    curtain.addColorStop(1, rgba(color, 0.4));
    context.fillStyle = curtain;
    context.fillRect(left, BEAM_TOP, right - left, TEXTURE_HEIGHT - BEAM_TOP);
    for (const [from, to] of [
        [left, left + EDGE_GLOW_WIDTH],
        [right, right - EDGE_GLOW_WIDTH],
    ] as const) {
        const edge = context.createLinearGradient(from, 0, to, 0);
        edge.addColorStop(0, rgba(color, 0.55));
        edge.addColorStop(1, rgba(color, 0));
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

    const amount = gateOfferLabel(offer);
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
    if (icon) {
        context.drawImage(icon, contentLeft, centerY - PORTRAIT_SIZE / 2, PORTRAIT_SIZE, PORTRAIT_SIZE);
    }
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
