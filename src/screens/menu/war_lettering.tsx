import { For } from 'solid-js';
import letterW from '../../../assets/ui/title/letters/W.png';
import letterA from '../../../assets/ui/title/letters/A.png';
import letterR from '../../../assets/ui/title/letters/R.png';

const LETTERS = [
    { src: letterW, x: 67, y: 124, width: 226, height: 232 },
    { src: letterA, x: 238, y: 153, width: 126, height: 202 },
    { src: letterR, x: 336, y: 150, width: 134, height: 205 },
];

const lefts = LETTERS.map((letter) => letter.x);
const tops = LETTERS.map((letter) => letter.y);
const rights = LETTERS.map((letter) => letter.x + letter.width);
const bottoms = LETTERS.map((letter) => letter.y + letter.height);
const left = Math.min(...lefts);
const top = Math.min(...tops);
const right = Math.max(...rights);
const bottom = Math.max(...bottoms);
const percent = (value: number, total: number) => `${(value / total) * 100}%`;

export function WarLettering() {
    const width = right - left;
    const height = bottom - top;
    return (
        <span class="menu-war" style={{ 'aspect-ratio': `${width} / ${height}` }} aria-hidden="true">
            <For each={LETTERS}>
                {(letter) => (
                    <img
                        src={letter.src}
                        alt=""
                        draggable={false}
                        style={{
                            left: percent(letter.x - left, width),
                            top: percent(letter.y - top, height),
                            width: percent(letter.width, width),
                            height: percent(letter.height, height),
                        }}
                    />
                )}
            </For>
        </span>
    );
}
