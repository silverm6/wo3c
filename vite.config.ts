import { defineConfig } from 'vitest/config';
import solid from 'vite-plugin-solid';

const CLAUDE_MODE = 'claude';

export default defineConfig(({ mode }) => ({
    base: './',
    plugins: [solid()],
    cacheDir: mode === CLAUDE_MODE ? 'node_modules/.vite-claude' : 'node_modules/.vite',
    build: {
        target: 'es2022',
        assetsInlineLimit: 0,
    },
    test: {
        environment: 'node',
    },
}));
