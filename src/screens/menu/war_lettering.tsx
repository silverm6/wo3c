import { For } from 'solid-js';
import letterW from '../../../assets/ui/title/letters/W.png';
import letterA from '../../../assets/ui/title/letters/A.png';
import letterR from '../../../assets/ui/title/letters/R.png';

const LETTERS = [
    { src: letterW, x: 67, y: 124, width: 226, height: 232 },
    { src: letterA, x: 238, y: 153, width: 126, height: 202 },
    { src: letterR, x: 336, y: 150, width: 134, height: 205 },
];

const letterLefts = LETTERS.map((letter) => letter.x);
const letterTops = LETTERS.map((letter) => letter.y);
const letterRights = LETTERS.map((letter) => letter.x + letter.width);
const letterBottoms = LETTERS.map((letter) => letter.y + letter.height);
const boundsLeft = Math.min(...letterLefts);
const boundsTop = Math.min(...letterTops);
const boundsRight = Math.max(...letterRights);
const boundsBottom = Math.max(...letterBottoms);

export function WarLettering() {
    const width = boundsRight - boundsLeft;
    const height = boundsBottom - boundsTop;

    return (
        <span class="menu-war" style={{ 'aspect-ratio': `${width} / ${height}` }} aria-hidden="true">
            <For each={LETTERS}>
                {(letter) => (
                    <img
                        src={letter.src}
                        alt=""
                        draggable={false}
                        style={{
                            left: asPercent(letter.x - boundsLeft, width),
                            top: asPercent(letter.y - boundsTop, height),
                            width: asPercent(letter.width, width),
                            height: asPercent(letter.height, height),
                        }}
                    />
                )}
            </For>
        </span>
    );
}

function asPercent(value: number, total: number) {
    return `${(value / total) * 100}%`;
}
