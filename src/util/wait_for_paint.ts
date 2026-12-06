export function waitForPaint() {
    const hiddenWaitMs = 50;

    return new Promise<void>((resolve) => {
        requestAnimationFrame(() => setTimeout(resolve));
        setTimeout(resolve, hiddenWaitMs);
    });
}
