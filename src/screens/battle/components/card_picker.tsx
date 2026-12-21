import './card_picker.css';
import { For, Show } from 'solid-js';
import { SQUAD_UNITS } from '../../../rulebook/squad';
import { describeStat, type StatId } from '../../../rulebook/stats';
import { GLOBAL_UPGRADES, type Rarity } from '../../../rulebook/upgrades';
import { describeGlobalUpgrade } from './format';
import { globalUpgradeIcon, HEAL_ICON, perkIcon, unitIcon } from '../icons';
import { StatIcon } from './stat_icon';
import type { Card } from '../../../sim/progression';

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
    unitPortrait: string | undefined;
    statGlyph: StatId | undefined;
}

export function CardPicker(props: CardPickerProps) {
    return (
        <div class="overlay card-picker">
            <div class="card-picker-heading">Choose one</div>
            <div class="card-row">
                <For each={props.cards}>
                    {(card, index) => {
                        const face = cardFace(card);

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
                                    <img class="card-icon" src={face.icon} draggable={false} />
                                    <Show when={face.unitPortrait}>
                                        {(portrait) => (
                                            <img class="card-badge card-unit" src={portrait()} draggable={false} />
                                        )}
                                    </Show>
                                    <Show when={face.statGlyph}>
                                        {(glyph) => (
                                            <span class="card-badge card-stat">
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

function cardFace(card: Card): CardFace {
    switch (card.kind) {
        case 'train': {
            const { name, perkItemNames } = SQUAD_UNITS[card.unit];

            return {
                category: name,
                title: perkItemNames[card.perk]!,
                effect: describeStat(card.perk, card.amount),
                rarity: card.rarity.id,
                icon: perkIcon(card.unit, card.perk),
                unitPortrait: unitIcon(card.unit),
                statGlyph: undefined,
            };
        }
        case 'globalUpgrade': {
            const { name, stat } = GLOBAL_UPGRADES[card.upgrade];

            return {
                category: 'Global',
                title: name,
                effect: describeGlobalUpgrade(card.upgrade, card.amount),
                rarity: card.rarity.id,
                icon: globalUpgradeIcon(card.upgrade),
                unitPortrait: undefined,
                statGlyph: stat,
            };
        }
        case 'heal':
            return {
                category: 'Rest',
                title: 'Heal',
                effect: 'Restores the squad',
                rarity: 'common',
                icon: HEAL_ICON,
                unitPortrait: undefined,
                statGlyph: undefined,
            };
    }
}
