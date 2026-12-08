import type { Engine } from '@babylonjs/core/Engines/engine';
import { describe, expect, it } from 'vitest';
import { SIM_STEP_SECONDS, startFixedStepLoop } from '../loop';

const STEP_MS = SIM_STEP_SECONDS * 1000;
const PAUSE_BEFORE_START_MS = 5000;

describe('startLoop', () => {
    it('ignores the time that passed before its first frame', () => {
        const step = createFakeLoop();
        const first = step(1000 / 60);

        expect(first.renders).toBe(1);
        expect(first.ticks).toHaveLength(0);
        expect(first.alpha).toBeCloseTo(0.5, 5);
    });

    it('renders at most 60 frames a second on a faster display', () => {
        const step = createFakeLoop();
        let renders = 0;
        for (let frame = 0; frame < 144; frame++) {
            renders = step(1000 / 144).renders;
        }

        expect(renders).toBeGreaterThanOrEqual(59);
        expect(renders).toBeLessThanOrEqual(61);
    });

    it('renders every frame on a 60 Hz display with jitter', () => {
        const step = createFakeLoop();
        let renders = 0;
        for (let frame = 0; frame < 60; frame++) {
            renders = step(1000 / 60 + (frame % 2 === 0 ? -0.4 : 0.4)).renders;
        }

        expect(renders).toBe(60);
    });

    it('runs one tick for a frame of one and a half steps and carries the remainder into alpha', () => {
        const step = createFakeLoop();
        const frame = step(STEP_MS * 1.5);

        expect(frame.ticks).toEqual([SIM_STEP_SECONDS]);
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
        let rendered = 0;
        for (const ms of [3, 50, 17, 120, 8, 33, 260, 1, 70, 16]) {
            const { alpha, renders } = step(ms);
            if (renders === rendered) {
                continue;
            }

            rendered = renders;

            expect(alpha).toBeGreaterThanOrEqual(0);
            expect(alpha).toBeLessThan(1);
        }

        expect(rendered).toBeGreaterThan(5);
    });
});

function createFakeLoop() {
    let frame: () => void;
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
    } as Engine;

    startFixedStepLoop(engine, {
        tick: (secondsSinceLastUpdate) => ticks.push(secondsSinceLastUpdate),
        render: (alpha) => alphas.push(alpha),
    });

    function step(ms: number) {
        deltaMs = ms;
        frame();

        return { ticks: ticks.splice(0), alpha: alphas.at(-1), renders: alphas.length };
    }

    step(PAUSE_BEFORE_START_MS);

    return step;
}
