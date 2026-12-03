import './card_picker.css';
import { For, Show } from 'solid-js';
import { SQUAD_UNITS } from '../../rulebook/squad';
import { describeStat } from '../../rulebook/stats';
import { GLOBAL_UPGRADES, type GlobalUpgradeId, type Rarity } from '../../rulebook/upgrades';
import { globalUpgradeIcon, HEAL_ICON, perkIcon, uniqueIcon } from './icons';
import { StatIcon, type GlyphId } from './stat_icon';
import type { Card } from '../../sim/progression';

interface CardPickerProps {
    cards: Card[];
    onChoose: (index: number) => void;
}

interface CardFace {
    category: string;
    title: string;
    effect: string;
    rarity: Rarity['id'];
    icon: string;
    statGlyph: GlyphId | undefined;
}

function describeGlobalUpgrade(id: GlobalUpgradeId, amount: number) {
    const { stat, only } = GLOBAL_UPGRADES[id];
    const effect = describeStat(stat, amount);

    return only === 'ranged' ? `${effect} for ranged units` : effect;
}

function cardFace(card: Card): CardFace {
    switch (card.kind) {
        case 'train':
            return {
                category: SQUAD_UNITS[card.unit].name,
                title: SQUAD_UNITS[card.unit].perkItemNames[card.perk]!,
                effect: describeStat(card.perk, card.amount),
                rarity: card.rarity.id,
                icon: perkIcon(card.unit, card.perk),
                statGlyph: card.perk,
            };
        case 'unique':
            return {
                category: SQUAD_UNITS[card.unit].name,
                title: SQUAD_UNITS[card.unit].uniqueUpgrade.name,
                effect: SQUAD_UNITS[card.unit].uniqueUpgrade.effect,
                rarity: 'epic',
                icon: uniqueIcon(card.unit),
                statGlyph: 'unique',
            };
        case 'globalUpgrade':
            return {
                category: 'Global',
                title: GLOBAL_UPGRADES[card.upgrade].name,
                effect: describeGlobalUpgrade(card.upgrade, card.amount),
                rarity: card.rarity.id,
                icon: globalUpgradeIcon(card.upgrade),
                statGlyph: GLOBAL_UPGRADES[card.upgrade].stat,
            };
        case 'heal':
            return {
                category: 'Rest',
                title: 'Heal',
                effect: 'Restores the squad',
                rarity: 'common',
                icon: HEAL_ICON,
                statGlyph: undefined,
            };
    }
}

export function CardPicker(props: CardPickerProps) {
    return (
        <div class="overlay card-picker">
            <div class="card-picker-heading">Choose one</div>
            <div class="card-row">
                <For each={props.cards}>
                    {(card, index) => {
                        const face = cardFace(card);

                        return (
                            <button
                                class="card"
                                type="button"
                                data-rarity={face.rarity}
                                style={{ '--card-order': index() }}
                                onClick={() => props.onChoose(index())}
                            >
                                <span class="card-kind">{face.category}</span>
                                <span class="card-art">
                                    <img class="card-icon" src={face.icon} alt="" draggable={false} />
                                    <Show when={face.statGlyph}>
                                        {(glyph) => (
                                            <span class="card-badge">
                                                <StatIcon glyph={glyph()} />
                                            </span>
                                        )}
                                    </Show>
                                </span>
                                <span class="card-title">{face.title}</span>
                                <span class="card-effect">{face.effect}</span>
                                <span class="card-rarity">{face.rarity}</span>
                            </button>
                        );
                    }}
                </For>
            </div>
        </div>
    );
}
