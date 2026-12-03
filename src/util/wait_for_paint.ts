const HIDDEN_WAIT_MS = 50;

export function waitForPaint() {
    return new Promise<void>((resolve) => {
        requestAnimationFrame(() => setTimeout(resolve));
        setTimeout(resolve, HIDDEN_WAIT_MS);
    });
}
