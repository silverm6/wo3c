import './battle_hud.css';
import { createEffect, For, Index, on } from 'solid-js';
import { GLOBAL_SLOTS, GLOBALS } from '@/rulebook/upgrades';
import type { BattleStatus } from '@/screens/battle/battle_status';
import { formatScore, formatTime } from '@/screens/battle/format';
import { globalIcon } from '@/screens/battle/icons';

interface BattleHudProps {
    status: BattleStatus;
}

interface EmptySlotsProps {
    count: number;
}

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
            () => props.status.units.reduce((bodies, owned) => bodies + owned.bodies, 0),
            (bodies, previous) => {
                if (previous === undefined || bodies >= previous) {
                    return;
                }

                const flash = document.createElement('div');
                flash.className = 'battle-damage-flash';
                hud?.append(flash);
                flash.animate([{ opacity: 0.5 }, { opacity: 0 }], { duration: 500, easing: 'ease-out' }).onfinish =
                    () => flash.remove();
            },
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
                <div class="bar-fill" style={{ '--progress': Math.min(1, props.status.xp / props.status.xpNeeded) }} />
                <div
                    class="battle-xp-label"
                    ref={(element) => {
                        levelLabel = element;
                    }}
                >
                    Level {props.status.level}
                </div>
            </div>
            <div class="battle-panel">
                <div class="battle-score">{formatScore(props.status.score)}</div>
                <div class="battle-time">{formatTime(props.status.seconds)}</div>
                <div class="battle-slots">
                    <For each={props.status.globals}>
                        {(owned) => (
                            <div class="battle-slot" aria-label={GLOBALS[owned.id].name}>
                                <img src={globalIcon(owned.id)} alt="" draggable={false} />
                                <span>{owned.level}</span>
                            </div>
                        )}
                    </For>
                    <EmptySlots count={GLOBAL_SLOTS - props.status.globals.length} />
                </div>
            </div>
        </div>
    );
}
