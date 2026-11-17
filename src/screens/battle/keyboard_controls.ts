const LEFT_KEYS = new Set(['ArrowLeft', 'KeyA']);
const RIGHT_KEYS = new Set(['ArrowRight', 'KeyD']);
const PAUSE_KEYS = new Set(['Escape', 'KeyP']);

export function createKeyboardControls(onPause: () => void) {
    const held = new Set<string>();

    function press(event: KeyboardEvent) {
        if (PAUSE_KEYS.has(event.code) && !event.repeat) {
            event.preventDefault();
            onPause();
            return;
        }

        if (LEFT_KEYS.has(event.code) || RIGHT_KEYS.has(event.code)) {
            held.add(event.code);
            event.preventDefault();
        }
    }

    function release(event: KeyboardEvent) {
        held.delete(event.code);
    }

    function releaseAll() {
        held.clear();
    }

    function isHeld(keys: Set<string>) {
        for (const key of keys) {
            if (held.has(key)) {
                return true;
            }
        }

        return false;
    }

    window.addEventListener('keydown', press);
    window.addEventListener('keyup', release);
    window.addEventListener('blur', releaseAll);

    function dispose() {
        window.removeEventListener('keydown', press);
        window.removeEventListener('keyup', release);
        window.removeEventListener('blur', releaseAll);
    }

    return {
        get direction() {
            return Number(isHeld(RIGHT_KEYS)) - Number(isHeld(LEFT_KEYS));
        },
        dispose,
    };
}
