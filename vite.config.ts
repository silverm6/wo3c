import { defineConfig } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';
import solid from 'vite-plugin-solid';

const CLAUDE_MODE = 'claude';

export default defineConfig(({ mode }) => ({
    base: './',
    plugins: [solid(), alwaysFreshPage()],
    cacheDir: mode === CLAUDE_MODE ? 'node_modules/.vite-claude' : 'node_modules/.vite',
    build: {
        target: 'es2022',
        assetsInlineLimit: 0,
    },
    test: {
        environment: 'node',
    },
}));

function alwaysFreshPage() {
    return VitePWA({
        injectRegister: 'script-defer',
        manifest: false,
        workbox: {
            globPatterns: [],
            navigateFallback: null,
            runtimeCaching: [
                {
                    urlPattern: ({ request }) => request.mode === 'navigate',
                    handler: 'NetworkOnly',
                    options: {
                        plugins: [
                            { requestWillFetch: async ({ request }) => new Request(request, { cache: 'no-cache' }) },
                        ],
                    },
                },
            ],
        },
    });
}
