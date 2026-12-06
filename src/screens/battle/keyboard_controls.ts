import { swapRemove } from '../../util/swap_remove';

export function createKeyboardControls(onTogglePause: () => void) {
    const leftKeys = ['ArrowLeft', 'KeyA'];
    const rightKeys = ['ArrowRight', 'KeyD'];
    const pauseKey = 'Escape';

    const heldKeys: string[] = [];

    function onKeyDown(event: KeyboardEvent) {
        if (event.code === pauseKey && !event.repeat) {
            event.preventDefault();
            onTogglePause();
            return;
        }

        if (!leftKeys.includes(event.code) && !rightKeys.includes(event.code)) {
            return;
        }

        event.preventDefault();
        if (!heldKeys.includes(event.code)) {
            heldKeys.push(event.code);
        }
    }

    function onKeyUp(event: KeyboardEvent) {
        const index = heldKeys.indexOf(event.code);
        if (index !== -1) {
            swapRemove(heldKeys, index);
        }
    }

    function releaseAll() {
        heldKeys.length = 0;
    }

    function isAnyHeld(keys: string[]) {
        return keys.some((key) => heldKeys.includes(key));
    }

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', releaseAll);

    function dispose() {
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        window.removeEventListener('blur', releaseAll);
    }

    return {
        get direction() {
            const right = isAnyHeld(rightKeys) ? 1 : 0;
            const left = isAnyHeld(leftKeys) ? 1 : 0;

            return right - left;
        },
        dispose,
    };
}
