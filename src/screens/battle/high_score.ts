import { localStorageSignal } from '../../util/local_storage_signal';

export const [highScore, setHighScore] = localStorageSignal('three-crowns.high-score', 0);
