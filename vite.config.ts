import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import solid from 'vite-plugin-solid';

const CLAUDE_MODE = 'claude';

export default defineConfig(({ mode }) => ({
    base: './',
    plugins: [solid(), buildVersion()],
    cacheDir: mode === CLAUDE_MODE ? 'node_modules/.vite-claude' : 'node_modules/.vite',
    build: {
        target: 'es2022',
        assetsInlineLimit: 0,
    },
    test: {
        environment: 'node',
    },
}));

function buildVersion(): Plugin {
    const buildDate = new Date();
    const buildId = buildDate.toISOString();

    return {
        name: 'build-version',
        apply: 'build',
        config: () => ({ define: { 'import.meta.env.BUILD_ID': JSON.stringify(buildId) } }),
        generateBundle() {
            this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ buildId }) });
        },
    };
}
