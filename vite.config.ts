import { defineConfig } from 'vitest/config';
import solid from 'vite-plugin-solid';
import { fileURLToPath, URL } from 'node:url';

const CLAUDE_MODE = 'claude';

export default defineConfig(({ mode }) => ({
    plugins: [solid()],
    cacheDir: mode === CLAUDE_MODE ? 'node_modules/.vite-claude' : 'node_modules/.vite',
    resolve: {
        alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    build: {
        target: 'es2022',
    },
    test: {
        environment: 'node',
    },
}));
