import './battle_hud.css';
import { createEffect, For, Index, on } from 'solid-js';
import { START_LIVES } from '@/rulebook/rules';
import { SQUAD_UNITS } from '@/rulebook/squad';
import { GLOBAL_SLOTS, GLOBALS, UNIT_SLOTS } from '@/rulebook/upgrades';
import type { BattleStatus } from '@/screens/battle/battle_status';
import { formatScore, formatTime } from '@/screens/battle/format';
import { StatIcon } from '@/screens/battle/stat_icon';

interface BattleHudProps {
    status: BattleStatus;
}

interface EmptySlotsProps {
    count: number;
}

const LIVES = Array.from({ length: START_LIVES });

function EmptySlots(props: EmptySlotsProps) {
    return (
        <Index each={Array.from({ length: Math.max(0, props.count) })}>
            {() => <div class="battle-slot battle-slot-empty" />}
        </Index>
    );
}

export function BattleHud(props: BattleHudProps) {
    let hud: HTMLDivElement | undefined;
    let levelLabel: HTMLDivElement | undefined;

    createEffect(
        on(
            () => props.status.lives,
            () => {
                const flash = document.createElement('div');
                flash.className = 'battle-damage-flash';
                hud?.append(flash);
                flash.animate([{ opacity: 0.7 }, { opacity: 0 }], { duration: 700, easing: 'ease-out' }).onfinish =
                    () => flash.remove();
            },
            { defer: true },
        ),
    );

    createEffect(
        on(
            () => props.status.level,
            () => {
                levelLabel?.animate([{ transform: 'scale(2)', color: '#ffffff' }, { transform: 'scale(1)' }], {
                    duration: 500,
                    easing: 'ease-out',
                });
            },
            { defer: true },
        ),
    );

    return (
        <div
            class="battle-hud"
            ref={(element) => {
                hud = element;
            }}
        >
            <div class="battle-xp">
                <div
                    class="battle-xp-fill"
                    style={{ '--progress': Math.min(1, props.status.xp / props.status.xpNeeded) }}
                />
                <div
                    class="battle-xp-label"
                    ref={(element) => {
                        levelLabel = element;
                    }}
                >
                    Level {props.status.level}
                </div>
            </div>
            <div class="battle-panel battle-panel-left">
                <div class="battle-lives">
                    <Index each={LIVES}>
                        {(_, index) => <span class="battle-life" classList={{ lost: index >= props.status.lives }} />}
                    </Index>
                </div>
                <div class="battle-slots">
                    <For each={props.status.units}>
                        {(owned) => (
                            <div class="battle-slot" aria-label={SQUAD_UNITS[owned.id].name}>
                                <span class="battle-slot-initial">{SQUAD_UNITS[owned.id].name[0]}</span>
                                <span class="battle-slot-count">×{owned.bodies}</span>
                                <span class="battle-slot-level">{owned.level}</span>
                            </div>
                        )}
                    </For>
                    <EmptySlots count={UNIT_SLOTS - props.status.units.length} />
                </div>
            </div>
            <div class="battle-panel battle-panel-right">
                <div class="battle-score">{formatScore(props.status.score)}</div>
                <div class="battle-time">{formatTime(props.status.seconds)}</div>
                <div class="battle-slots">
                    <For each={props.status.globals}>
                        {(owned) => (
                            <div class="battle-slot" aria-label={GLOBALS[owned.id].name}>
                                <span class="battle-slot-glyph">
                                    <StatIcon glyph={GLOBALS[owned.id].stat} />
                                </span>
                                <span class="battle-slot-level">{owned.level}</span>
                            </div>
                        )}
                    </For>
                    <EmptySlots count={GLOBAL_SLOTS - props.status.globals.length} />
                </div>
            </div>
        </div>
    );
}
