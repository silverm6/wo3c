import { persisted } from '@/util/persisted';

export const [highScore, setHighScore] = persisted('three-crowns.high-score', 0);
