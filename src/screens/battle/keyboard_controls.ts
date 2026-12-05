const LEFT_KEYS = new Set(['ArrowLeft', 'KeyA']);
const RIGHT_KEYS = new Set(['ArrowRight', 'KeyD']);
const PAUSE_KEY = 'Escape';

export function createKeyboardControls(onTogglePause: () => void) {
    const heldKeys = new Set<string>();

    function onKeyDown(event: KeyboardEvent) {
        if (event.code === PAUSE_KEY && !event.repeat) {
            event.preventDefault();
            onTogglePause();
            return;
        }

        if (LEFT_KEYS.has(event.code) || RIGHT_KEYS.has(event.code)) {
            heldKeys.add(event.code);
            event.preventDefault();
        }
    }

    function onKeyUp(event: KeyboardEvent) {
        heldKeys.delete(event.code);
    }

    function releaseAll() {
        heldKeys.clear();
    }

    function isAnyHeld(keys: Set<string>) {
        for (const key of keys) {
            if (heldKeys.has(key)) {
                return true;
            }
        }

        return false;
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
            const right = isAnyHeld(RIGHT_KEYS);
            const left = isAnyHeld(LEFT_KEYS);

            return Number(right) - Number(left);
        },
        dispose,
    };
}
