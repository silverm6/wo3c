import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createUpdateCheck } from '../update_check';

const reload = vi.fn();
const fetchVersion = vi.fn();

describe('update check', () => {
    beforeEach(() => {
        const stored = new Map<string, string>();
        vi.stubEnv('BUILD_ID', 'old');
        vi.stubGlobal('fetch', fetchVersion);
        vi.stubGlobal('location', { reload });
        vi.stubGlobal('sessionStorage', {
            getItem: (key: string) => stored.get(key) ?? null,
            setItem: (key: string, value: string) => stored.set(key, value),
        });
    });

    afterEach(() => {
        vi.unstubAllEnvs();
        vi.unstubAllGlobals();
        vi.resetAllMocks();
    });

    it('reloads when a newer build is published', async () => {
        publish('new');
        const updateCheck = createUpdateCheck();
        await updateCheck.start();

        expect(reload).toHaveBeenCalledTimes(1);
        expect(fetchVersion.mock.calls[0]![1]).toMatchObject({ cache: 'no-store' });
    });

    it('keeps running when the build is current', async () => {
        publish('old');
        const updateCheck = createUpdateCheck();
        await updateCheck.start();

        expect(reload).not.toHaveBeenCalled();
    });

    it('reloads only once for the same published build', async () => {
        publish('new');
        const updateCheck = createUpdateCheck();
        await updateCheck.start();
        await updateCheck.start();
        expect(reload).toHaveBeenCalledTimes(1);

        publish('newer');
        await updateCheck.start();
        expect(reload).toHaveBeenCalledTimes(2);
    });

    it('does not reload once cancelled', async () => {
        publish('new');
        const updateCheck = createUpdateCheck();
        const checking = updateCheck.start();
        updateCheck.cancel();
        await checking;

        expect(reload).not.toHaveBeenCalled();
    });

    it('keeps running when the version cannot be read', async () => {
        const updateCheck = createUpdateCheck();
        fetchVersion.mockRejectedValue(new TypeError('offline'));
        await updateCheck.start();
        fetchVersion.mockResolvedValue({ ok: false });
        await updateCheck.start();

        expect(reload).not.toHaveBeenCalled();
    });
});

function publish(buildId: string) {
    fetchVersion.mockResolvedValue({ ok: true, json: async () => ({ buildId }) });
}
