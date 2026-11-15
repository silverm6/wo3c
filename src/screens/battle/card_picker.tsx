import './card_picker.css';
import { For, Show } from 'solid-js';
import { SQUAD_UNITS } from '@/rulebook/squad';
import { describeStat } from '@/rulebook/stats';
import { GLOBALS, type Rarity } from '@/rulebook/upgrades';
import { StatIcon, type GlyphId } from '@/screens/battle/stat_icon';
import type { Card } from '@/sim/progression';

interface CardPickerProps {
    cards: Card[];
    onChoose: (index: number) => void;
}

interface CardFace {
    kind: string;
    title: string;
    effect: string;
    rarity: Rarity['id'];
    initial: string | undefined;
    glyph: GlyphId | undefined;
}

function describe(card: Card): CardFace {
    switch (card.kind) {
        case 'recruit':
            return {
                kind: 'New unit',
                title: SQUAD_UNITS[card.unit].name,
                effect: 'Joins the squad',
                rarity: 'common',
                initial: SQUAD_UNITS[card.unit].name[0],
                glyph: undefined,
            };
        case 'reinforce':
            return {
                kind: 'Reinforce',
                title: SQUAD_UNITS[card.unit].name,
                effect: `+${card.amount} in squad`,
                rarity: 'common',
                initial: SQUAD_UNITS[card.unit].name[0],
                glyph: undefined,
            };
        case 'train':
            return {
                kind: 'Train',
                title: SQUAD_UNITS[card.unit].name,
                effect: describeStat(card.perk, card.amount),
                rarity: card.rarity.id,
                initial: SQUAD_UNITS[card.unit].name[0],
                glyph: card.perk,
            };
        case 'global':
            return {
                kind: 'Squad upgrade',
                title: GLOBALS[card.global].name,
                effect: describeStat(GLOBALS[card.global].stat, card.amount),
                rarity: card.rarity.id,
                initial: undefined,
                glyph: GLOBALS[card.global].stat,
            };
        case 'heal':
            return {
                kind: 'Rest',
                title: 'Heal',
                effect: 'Restores the squad',
                rarity: 'common',
                initial: undefined,
                glyph: 'heal',
            };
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
                            <button
                                class="card"
                                type="button"
                                data-rarity={face.rarity}
                                style={{ '--card-order': index() }}
                                onClick={() => props.onChoose(index())}
                            >
                                <span class="card-kind">{face.kind}</span>
                                <span class="card-art">
                                    <span class="card-icon">
                                        <Show
                                            when={face.initial}
                                            fallback={
                                                <span class="card-glyph">
                                                    <StatIcon glyph={face.glyph ?? 'heal'} />
                                                </span>
                                            }
                                        >
                                            <span class="card-initial">{face.initial}</span>
                                        </Show>
                                    </span>
                                    <Show when={face.initial ? face.glyph : undefined}>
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
