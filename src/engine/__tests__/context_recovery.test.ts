import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import { Observable } from '@babylonjs/core/Misc/observable';
import type { Scene } from '@babylonjs/core/scene';
import { describe, expect, it, vi } from 'vitest';
import { createContextRecovery } from '../context_recovery';

describe('createContextRecovery', () => {
    it('recovers once every shader is compiled again', () => {
        const game = createFakeGame();
        game.lose();
        game.gpu.shadersReady = false;
        game.restore();
        game.drawFrame();
        expect(game.recovery.recovering).toBe(true);
        expect(game.events).toEqual(['lost']);

        game.gpu.shadersReady = true;
        game.drawFrame();
        expect(game.recovery.recovering).toBe(false);
        expect(game.events).toEqual(['lost', 'recovered']);
    });

    it('does not touch the materials before the lighting texture is decoded', () => {
        const game = createFakeGame();
        game.lose();
        game.lightingTexture.isRGBD = true;
        game.restore();
        game.drawFrame();
        expect(game.isSceneReady).not.toHaveBeenCalled();
        expect(game.recovery.recovering).toBe(true);

        game.lightingTexture.isRGBD = false;
        game.drawFrame();
        expect(game.recovery.recovering).toBe(false);
    });

    it('keeps recovering when the context is lost again', () => {
        const game = createFakeGame();
        game.lose();
        game.gpu.shadersReady = false;
        game.restore();
        game.drawFrame();
        game.lose();
        game.gpu.shadersReady = true;
        game.drawFrame();
        expect(game.events).toEqual(['lost']);

        game.restore();
        game.drawFrame();
        expect(game.events).toEqual(['lost', 'recovered']);
    });

    it('recovers from every separate loss', () => {
        const game = createFakeGame();
        for (let loss = 0; loss < 2; loss++) {
            game.lose();
            game.restore();
            game.drawFrame();
        }

        expect(game.events).toEqual(['lost', 'recovered', 'lost', 'recovered']);
    });
});

function createFakeGame() {
    const events: string[] = [];
    const gpu = { shadersReady: true };
    const lightingTexture = { isRGBD: false, isReady: () => true };
    const isSceneReady = vi.fn(() => true);
    const engine = {
        onContextLostObservable: new Observable<AbstractEngine>(),
        onContextRestoredObservable: new Observable<AbstractEngine>(),
        areAllEffectsReady: () => gpu.shadersReady,
    } as unknown as AbstractEngine;
    const scene = {
        getEngine: () => engine,
        environmentBRDFTexture: lightingTexture,
        isReady: isSceneReady,
        onAfterRenderObservable: new Observable<Scene>(),
    } as unknown as Scene;

    const recovery = createContextRecovery(scene, {
        onLost: () => events.push('lost'),
        onRecovered: () => events.push('recovered'),
    });

    return {
        events,
        gpu,
        lightingTexture,
        isSceneReady,
        recovery,
        lose: () => engine.onContextLostObservable.notifyObservers(engine),
        restore: () => engine.onContextRestoredObservable.notifyObservers(engine),
        drawFrame: () => scene.onAfterRenderObservable.notifyObservers(scene),
    };
}
