import './battle_button.css';
import './card_picker.css';
import { For, Show } from 'solid-js';
import { SQUAD_UNITS } from '@/rulebook/squad';
import { describeStat } from '@/rulebook/stats';
import { GLOBALS, type Rarity } from '@/rulebook/upgrades';
import type { BattleStatus } from '@/screens/battle/battle_status';
import type { Card } from '@/sim/progression';

interface CardPickerProps {
    cards: Card[];
    charges: BattleStatus['charges'];
    onChoose: (index: number) => void;
    onReroll: () => void;
    onSkip: () => void;
    onBanish: (index: number) => void;
}

interface CardFace {
    kind: string;
    title: string;
    effect: string;
    rarity: Rarity['id'];
}

function describe(card: Card): CardFace {
    switch (card.kind) {
        case 'recruit':
            return {
                kind: 'New unit',
                title: SQUAD_UNITS[card.unit].name,
                effect: 'Joins the squad',
                rarity: 'common',
            };
        case 'reinforce':
            return {
                kind: 'Reinforce',
                title: SQUAD_UNITS[card.unit].name,
                effect: `+${card.amount} in squad`,
                rarity: 'common',
            };
        case 'train':
            return {
                kind: 'Train',
                title: SQUAD_UNITS[card.unit].name,
                effect: describeStat(card.perk, card.amount),
                rarity: card.rarity.id,
            };
        case 'global':
            return {
                kind: 'Squad upgrade',
                title: GLOBALS[card.global].name,
                effect: describeStat(GLOBALS[card.global].stat, card.amount),
                rarity: card.rarity.id,
            };
        case 'heal':
            return { kind: 'Rest', title: 'Heal', effect: 'Restores the squad', rarity: 'common' };
    }
}

export function CardPicker(props: CardPickerProps) {
    return (
        <div class="card-picker">
            <div class="card-picker-heading">Choose one</div>
            <div class="card-row">
                <For each={props.cards}>
                    {(card, index) => {
                        const face = describe(card);

                        return (
                            <div class="card-slot" style={{ '--card-order': index() }}>
                                <button
                                    class="card"
                                    type="button"
                                    data-rarity={face.rarity}
                                    onClick={() => props.onChoose(index())}
                                >
                                    <span class="card-kind">{face.kind}</span>
                                    <span class="card-icon">
                                        <span>{face.title[0]}</span>
                                    </span>
                                    <span class="card-title">{face.title}</span>
                                    <span class="card-effect">{face.effect}</span>
                                    <span class="card-rarity">{face.rarity}</span>
                                </button>
                                <Show when={card.kind !== 'heal'}>
                                    <button
                                        class="battle-button card-banish"
                                        type="button"
                                        disabled={props.charges.banish <= 0}
                                        onClick={() => props.onBanish(index())}
                                    >
                                        Banish
                                    </button>
                                </Show>
                            </div>
                        );
                    }}
                </For>
            </div>
            <div class="card-picker-actions">
                <button
                    class="battle-button"
                    type="button"
                    disabled={props.charges.reroll <= 0}
                    onClick={() => props.onReroll()}
                >
                    Reroll<span class="battle-button-count">{props.charges.reroll}</span>
                </button>
                <button
                    class="battle-button"
                    type="button"
                    disabled={props.charges.skip <= 0}
                    onClick={() => props.onSkip()}
                >
                    Skip<span class="battle-button-count">{props.charges.skip}</span>
                </button>
                <div class="card-picker-banishes">
                    Banishes left<span class="battle-button-count">{props.charges.banish}</span>
                </div>
            </div>
        </div>
    );
}
