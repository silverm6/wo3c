import { For } from 'solid-js';
import letterW from '../../../../assets/ui/title/letters/W.webp';
import letterA from '../../../../assets/ui/title/letters/A.webp';
import letterR from '../../../../assets/ui/title/letters/R.webp';

export function WarLettering() {
    const letteringWidth = 403;
    const letteringHeight = 232;
    const letters = [
        { src: letterW, x: 0, y: 0, width: 226, height: 232 },
        { src: letterA, x: 171, y: 29, width: 126, height: 202 },
        { src: letterR, x: 269, y: 26, width: 134, height: 205 },
    ];

    return (
        <span class="menu-war" style={{ 'aspect-ratio': `${letteringWidth} / ${letteringHeight}` }} aria-hidden="true">
            <For each={letters}>
                {(letter) => (
                    <img
                        src={letter.src}
                        draggable={false}
                        style={{
                            left: asPercent(letter.x, letteringWidth),
                            top: asPercent(letter.y, letteringHeight),
                            width: asPercent(letter.width, letteringWidth),
                            height: asPercent(letter.height, letteringHeight),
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
