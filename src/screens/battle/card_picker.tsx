import './card_picker.css';
import { For, Show } from 'solid-js';
import { SQUAD_UNITS } from '../../rulebook/squad';
import { describeStat, type StatId } from '../../rulebook/stats';
import { GLOBAL_UPGRADES, type Rarity } from '../../rulebook/upgrades';
import { describeGlobalUpgrade } from './format';
import { globalUpgradeIcon, HEAL_ICON, perkIcon } from './icons';
import { StatIcon } from './stat_icon';
import type { Card } from '../../sim/progression';

interface CardPickerProps {
    cards: Card[];
    currentBonus: (card: Card) => number;
    onChoose: (index: number) => void;
}

interface CardFace {
    category: string;
    title: string;
    effect: string;
    current: string | undefined;
    rarity: Rarity['id'];
    icon: string;
    statGlyph: StatId | undefined;
}

export function CardPicker(props: CardPickerProps) {
    return (
        <div class="overlay card-picker">
            <div class="card-picker-heading">Choose one</div>
            <div class="card-row">
                <For each={props.cards}>
                    {(card, index) => {
                        const bonus = props.currentBonus(card);
                        const face = cardFace(card, bonus);

                        function choose() {
                            const position = index();
                            props.onChoose(position);
                        }

                        return (
                            <button
                                class="card"
                                type="button"
                                data-rarity={face.rarity}
                                style={{ '--card-order': index() }}
                                onClick={choose}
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
                                <Show when={face.current}>
                                    {(current) => <span class="card-current">Current: {current()}</span>}
                                </Show>
                                <span class="card-rarity">{face.rarity}</span>
                            </button>
                        );
                    }}
                </For>
            </div>
        </div>
    );
}

function cardFace(card: Card, bonus: number): CardFace {
    switch (card.kind) {
        case 'train':
            return {
                category: SQUAD_UNITS[card.unit].name,
                title: SQUAD_UNITS[card.unit].perkItemNames[card.perk]!,
                effect: describeStat(card.perk, card.amount),
                current: describeStat(card.perk, bonus),
                rarity: card.rarity.id,
                icon: perkIcon(card.unit, card.perk),
                statGlyph: card.perk,
            };
        case 'globalUpgrade':
            return {
                category: 'Global',
                title: GLOBAL_UPGRADES[card.upgrade].name,
                effect: describeGlobalUpgrade(card.upgrade, card.amount),
                current: describeGlobalUpgrade(card.upgrade, bonus),
                rarity: card.rarity.id,
                icon: globalUpgradeIcon(card.upgrade),
                statGlyph: GLOBAL_UPGRADES[card.upgrade].stat,
            };
        case 'heal':
            return {
                category: 'Rest',
                title: 'Heal',
                effect: 'Restores the squad',
                current: undefined,
                rarity: 'common',
                icon: HEAL_ICON,
                statGlyph: undefined,
            };
    }
}
