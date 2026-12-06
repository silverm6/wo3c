import { describeStat } from '../../../rulebook/stats';
import { GLOBAL_UPGRADES, type GlobalUpgradeId } from '../../../rulebook/upgrades';

export function formatScore(score: number) {
    return score.toLocaleString('en-US');
}

export function formatTime(totalSeconds: number) {
    const minutes = Math.floor(totalSeconds / 60);
    const remainingSeconds = totalSeconds % 60;
    const seconds = remainingSeconds.toString().padStart(2, '0');

    return `${minutes}:${seconds}`;
}

export function describeGlobalUpgrade(id: GlobalUpgradeId, amount: number) {
    const { stat, only } = GLOBAL_UPGRADES[id];
    const effect = describeStat(stat, amount);

    return only === 'ranged' ? `${effect} for ranged units` : effect;
}
