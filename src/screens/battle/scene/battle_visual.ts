import type { Daylight } from '../../../render/lighting';
import type { Game } from '../../../sim/game';

export interface BattleFrame {
    game: Game;
    interpolation: number;
    secondsSinceLastUpdate: number;
    renderTime: number;
    daylight: Daylight;
}

export interface WarmUpSpot {
    y: number;
    z: number;
}

export interface BattleVisual {
    draw(frame: BattleFrame): void;
    warmUp(spot: WarmUpSpot): void;
    clear(): void;
}
