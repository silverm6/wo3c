const STORAGE_KEY = 'three-crowns.high-score';

export function loadHighScore() {
    try {
        return Number(localStorage.getItem(STORAGE_KEY)) || 0;
    } catch {
        return 0;
    }
}

export function saveHighScore(score: number) {
    try {
        localStorage.setItem(STORAGE_KEY, String(score));
    } catch {
        return;
    }
}
