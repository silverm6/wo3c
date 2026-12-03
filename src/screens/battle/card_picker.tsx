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
    kind: string;
    title: string;
    effect: string;
    rarity: Rarity['id'];
    icon: string;
    glyph: GlyphId | undefined;
}

function describeGlobalUpgrade(id: GlobalUpgradeId, amount: number) {
    const { stat, only } = GLOBAL_UPGRADES[id];
    const effect = describeStat(stat, amount);

    return only === 'ranged' ? `${effect} for ranged units` : effect;
}

function describe(card: Card): CardFace {
    switch (card.kind) {
        case 'train':
            return {
                kind: SQUAD_UNITS[card.unit].name,
                title: SQUAD_UNITS[card.unit].items[card.perk]!,
                effect: describeStat(card.perk, card.amount),
                rarity: card.rarity.id,
                icon: perkIcon(card.unit, card.perk),
                glyph: card.perk,
            };
        case 'unique':
            return {
                kind: SQUAD_UNITS[card.unit].name,
                title: SQUAD_UNITS[card.unit].unique.name,
                effect: SQUAD_UNITS[card.unit].unique.effect,
                rarity: 'epic',
                icon: uniqueIcon(card.unit),
                glyph: 'unique',
            };
        case 'globalUpgrade':
            return {
                kind: 'Global',
                title: GLOBAL_UPGRADES[card.upgrade].name,
                effect: describeGlobalUpgrade(card.upgrade, card.amount),
                rarity: card.rarity.id,
                icon: globalUpgradeIcon(card.upgrade),
                glyph: GLOBAL_UPGRADES[card.upgrade].stat,
            };
        case 'heal':
            return {
                kind: 'Rest',
                title: 'Heal',
                effect: 'Restores the squad',
                rarity: 'common',
                icon: HEAL_ICON,
                glyph: undefined,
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
                        const face = describe(card);

                        return (
                            <button
                                class="card"
                                type="button"
                                data-rarity={face.rarity}
                                style={{ '--card-order': index() }}
                                onClick={() => props.onChoose(index())}
                            >
                                <span class="card-kind">{face.kind}</span>
                                <span class="card-art">
                                    <img class="card-icon" src={face.icon} alt="" draggable={false} />
                                    <Show when={face.glyph}>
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
