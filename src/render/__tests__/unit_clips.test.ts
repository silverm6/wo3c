import { describe, expect, it } from 'vitest';
import { MODEL_IDS, type ModelId } from '../../rulebook/models';
import { UNIT_MODELS } from '../../rulebook/roster';
import { findClips } from '../unit_views';
import { loadModelFile } from './model_file';

describe('unit models', () => {
    it.each(MODEL_IDS)('%s has a clip to loop', async (model) => {
        const clips = await clipsOf(model);

        expect(clips.stand).toBeDefined();
        expect(clips.walk).toBeDefined();
    });

    it.each(UNIT_MODELS)('%s fights with death and attack clips', async (model) => {
        const clips = await clipsOf(model);

        expect(clips.death).toBeDefined();
        expect(clips.attacks.length).toBeGreaterThan(0);
    });
});

async function clipsOf(model: ModelId) {
    const { engine, entry } = await loadModelFile(model);
    const clips = findClips(entry);
    engine.dispose();

    return clips;
}
