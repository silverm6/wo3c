import './battle_hud.css';
import { createEffect, For, Index, on } from 'solid-js';
import { GLOBAL_UPGRADE_SLOTS, GLOBAL_UPGRADES } from '../../rulebook/upgrades';
import type { BattleStatus } from './battle_status';
import { formatScore, formatTime } from './format';
import { globalUpgradeIcon } from './icons';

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
    let hudElement: HTMLDivElement | undefined;
    let levelLabel: HTMLDivElement | undefined;

    createEffect(
        on(
            () => props.status.units.reduce((bodies, owned) => bodies + owned.bodies, 0),
            (bodies, previousBodies) => {
                if (previousBodies === undefined || bodies >= previousBodies) {
                    return;
                }

                const damageFlash = document.createElement('div');
                damageFlash.className = 'battle-damage-flash';
                hudElement?.append(damageFlash);
                damageFlash.animate([{ opacity: 0.5 }, { opacity: 0 }], {
                    duration: 500,
                    easing: 'ease-out',
                }).onfinish = () => damageFlash.remove();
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
                hudElement = element;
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
                    <For each={props.status.globalUpgrades}>
                        {(owned) => (
                            <div class="battle-slot" aria-label={GLOBAL_UPGRADES[owned.id].name}>
                                <img src={globalUpgradeIcon(owned.id)} alt="" draggable={false} />
                                <span>{owned.level}</span>
                            </div>
                        )}
                    </For>
                    <EmptySlots count={GLOBAL_UPGRADE_SLOTS - props.status.globalUpgrades.length} />
                </div>
            </div>
        </div>
    );
}
