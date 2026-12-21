import './battle_hud.css';
import { createEffect, For, on } from 'solid-js';
import { GLOBAL_UPGRADES } from '../../../rulebook/upgrades';
import type { BattleStatus } from '../battle_status';
import { describeGlobalUpgrade, formatScore, formatTime } from './format';
import { globalUpgradeIcon } from '../icons';

interface BattleHudProps {
    status: BattleStatus;
}

export function BattleHud(props: BattleHudProps) {
    let hudElement: HTMLDivElement;
    let levelLabel: HTMLDivElement;

    const flashOnTroopLoss = on(
        () => props.status.troops,
        (troops, previousTroops) => {
            if (previousTroops === undefined || troops >= previousTroops) {
                return;
            }

            const damageFlash = document.createElement('div');
            damageFlash.className = 'battle-damage-flash';
            hudElement.append(damageFlash);
            damageFlash.animate([{ opacity: 0.5 }, { opacity: 0 }], {
                duration: 500,
                easing: 'ease-out',
            }).onfinish = () => damageFlash.remove();
        },
    );

    const pulseOnLevelUp = on(
        () => props.status.level,
        () => {
            levelLabel.animate([{ transform: 'scale(2)', color: '#ffffff' }, { transform: 'scale(1)' }], {
                duration: 500,
                easing: 'ease-out',
            });
        },
        { defer: true },
    );

    createEffect(flashOnTroopLoss);
    createEffect(pulseOnLevelUp);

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
                <div class="battle-troops">
                    {formatScore(props.status.troops)} {props.status.troops === 1 ? 'troop' : 'troops'}
                </div>
                <div class="battle-upgrades">
                    <For each={props.status.globalUpgrades}>
                        {(owned) => {
                            const { name } = GLOBAL_UPGRADES[owned.id];

                            return (
                                <div class="battle-upgrade" aria-label={name}>
                                    <img src={globalUpgradeIcon(owned.id)} draggable={false} />
                                    <span class="battle-upgrade-level">{owned.level}</span>
                                    <div class="battle-upgrade-tooltip" role="tooltip">
                                        <div class="battle-upgrade-name">{name}</div>
                                        <div class="battle-upgrade-total">
                                            {describeGlobalUpgrade(owned.id, owned.bonus)}
                                        </div>
                                    </div>
                                </div>
                            );
                        }}
                    </For>
                </div>
            </div>
        </div>
    );
}
