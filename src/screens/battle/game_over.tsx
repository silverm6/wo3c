import './battle_button.css';
import './game_over.css';
import { createSignal, Show } from 'solid-js';
import { formatScore, formatTime } from '@/screens/battle/format';

export interface BattleResult {
    score: number;
    highScore: number;
    isNewHighScore: boolean;
    seconds: number;
    kills: number;
    level: number;
}

interface GameOverProps {
    result: BattleResult;
    onRestart: () => void;
    onExit: () => void;
}

export function GameOver(props: GameOverProps) {
    const [leaving, setLeaving] = createSignal(false);

    function leave(action: () => void) {
        setLeaving(true);
        action();
    }

    return (
        <div class="game-over">
            <div class="game-over-heading">Defeat</div>
            <div class="game-over-score">{formatScore(props.result.score)}</div>
            <Show
                when={props.result.isNewHighScore}
                fallback={<div class="game-over-best">Best {formatScore(props.result.highScore)}</div>}
            >
                <div class="game-over-best game-over-best-new">New high score</div>
            </Show>
            <div class="game-over-stats">
                <div class="game-over-stat">
                    <span class="game-over-stat-value">{formatTime(props.result.seconds)}</span>
                    <span class="game-over-stat-label">Survived</span>
                </div>
                <div class="game-over-stat">
                    <span class="game-over-stat-value">{formatScore(props.result.kills)}</span>
                    <span class="game-over-stat-label">Kills</span>
                </div>
                <div class="game-over-stat">
                    <span class="game-over-stat-value">{props.result.level}</span>
                    <span class="game-over-stat-label">Level</span>
                </div>
            </div>
            <div class="game-over-actions">
                <button class="battle-button" type="button" disabled={leaving()} onClick={() => leave(props.onRestart)}>
                    Play again
                </button>
                <button class="battle-button" type="button" disabled={leaving()} onClick={() => leave(props.onExit)}>
                    Menu
                </button>
            </div>
        </div>
    );
}
