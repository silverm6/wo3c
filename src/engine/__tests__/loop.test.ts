import type { Engine } from '@babylonjs/core/Engines/engine';
import { describe, expect, it } from 'vitest';
import { SIM_DT, startLoop } from '@/engine/loop';

const STEP_MS = SIM_DT * 1000;

function createFakeLoop() {
    let frame: (() => void) | undefined;
    let deltaMs = 0;
    const ticks: number[] = [];
    const alphas: number[] = [];

    const engine = {
        runRenderLoop(callback: () => void) {
            frame = callback;
        },
        getDeltaTime() {
            return deltaMs;
        },
    } as unknown as Engine;

    startLoop(engine, {
        tick: (deltaTime) => ticks.push(deltaTime),
        render: (alpha) => alphas.push(alpha),
    });

    function step(ms: number) {
        deltaMs = ms;
        frame!();
        return { ticks: ticks.splice(0), alpha: alphas.at(-1)! };
    }

    return step;
}

describe('startLoop', () => {
    it('runs one tick for a frame of one and a half steps and carries the remainder into alpha', () => {
        const step = createFakeLoop();
        const frame = step(STEP_MS * 1.5);
        expect(frame.ticks).toEqual([SIM_DT]);
        expect(frame.alpha).toBeCloseTo(0.5, 5);
    });

    it('accumulates short frames until a full step has passed', () => {
        const step = createFakeLoop();
        expect(step(STEP_MS * 0.4).ticks).toHaveLength(0);
        expect(step(STEP_MS * 0.4).ticks).toHaveLength(0);
        const third = step(STEP_MS * 0.4);
        expect(third.ticks).toHaveLength(1);
        expect(third.alpha).toBeCloseTo(0.2, 5);
    });

    it('caps a long frame at five ticks and drops the backlog', () => {
        const step = createFakeLoop();
        const long = step(1000);
        expect(long.ticks).toHaveLength(5);
        expect(long.alpha).toBe(0);
        expect(step(STEP_MS * 0.5).ticks).toHaveLength(0);
    });

    it('keeps the leftover when the fifth tick catches up', () => {
        const step = createFakeLoop();
        const frame = step(STEP_MS * 5.5);
        expect(frame.ticks).toHaveLength(5);
        expect(frame.alpha).toBeCloseTo(0.5, 5);
    });

    it('keeps alpha between 0 and 1 for irregular frame times', () => {
        const step = createFakeLoop();
        for (const ms of [3, 50, 17, 120, 8, 33, 260, 1, 70, 16]) {
            const { alpha } = step(ms);
            expect(alpha).toBeGreaterThanOrEqual(0);
            expect(alpha).toBeLessThan(1);
        }
    });
});
