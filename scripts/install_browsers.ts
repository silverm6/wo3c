import './playwright_env';
import { spawnSync } from 'node:child_process';

const result = spawnSync('pnpm', ['exec', 'playwright', 'install', '--no-shell', 'chromium', 'firefox'], {
    stdio: 'inherit',
    shell: true,
});

process.exit(result.status ?? 1);
