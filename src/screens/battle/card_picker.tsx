import './battle_button.css';
import './card_picker.css';
import { For, Show } from 'solid-js';
import { SQUAD_UNITS, type UnitPerk } from '@/rulebook/squad';
import { GLOBALS, type GlobalStat, type Rarity } from '@/rulebook/upgrades';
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

const FLAT_STATS = new Set<string>(['armor', 'armorPierce', 'bounces'] satisfies (UnitPerk | GlobalStat)[]);

const STAT_LABELS: Record<Exclude<UnitPerk, 'reinforce'> | GlobalStat, string> = {
    damage: 'damage',
    attackSpeed: 'attack speed',
    hp: 'health',
    armor: 'armor',
    range: 'range',
    splash: 'splash radius',
    bounces: 'bounces',
    critChance: 'crit chance',
    armorPierce: 'armor penetration',
    pickup: 'pickup radius',
    xp: 'XP gain',
    squadSpeed: 'squad speed',
    respawn: 'respawn speed',
};

function describeStat(stat: keyof typeof STAT_LABELS, amount: number) {
    const value = FLAT_STATS.has(stat) ? String(Math.round(amount * 10) / 10) : `${Math.round(amount * 100)}%`;

    return `+${value} ${STAT_LABELS[stat]}`;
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
        case 'train':
            return {
                kind: 'Train',
                title: SQUAD_UNITS[card.unit].name,
                effect: card.perk === 'reinforce' ? `+${card.amount} in squad` : describeStat(card.perk, card.amount),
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
