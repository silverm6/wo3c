import './playwright_env';
import { firefox } from 'playwright';
import { createServer } from 'vite';

const MIN_FPS = Number(process.env.MIN_FPS ?? 100);
const VIEWPORT = { width: 1920, height: 1080 };
const SETTLE_MS = 4000;
const MEASURE_MS = 5000;

const server = await createServer({ logLevel: 'error', server: { port: 5199 } });
await server.listen();
const url = server.resolvedUrls?.local[0];
if (!url) {
  throw new Error('Vite did not report a local URL');
}

const browser = await firefox.launch({ headless: false });
const page = await browser.newPage({ viewport: VIEWPORT });
await page.goto(url);
await page.waitForSelector('#menu.ready', { timeout: 120_000 });
await page.waitForTimeout(SETTLE_MS);

const frames = (await page.evaluate(`new Promise((resolve) => {
  const times = [];
  const end = performance.now() + ${MEASURE_MS};
  const frame = (now) => {
    times.push(now);
    if (now < end) {
      requestAnimationFrame(frame);
    } else {
      resolve(times);
    }
  };
  requestAnimationFrame(frame);
})`)) as number[];

await browser.close();
await server.close();

const gaps = frames.slice(1).map((t, n) => t - frames[n]!);
gaps.sort((a, b) => a - b);
const fps = Math.round((gaps.length / (frames.at(-1)! - frames[0]!)) * 1000);

console.table([
  {
    scene: 'main menu',
    fps,
    'p95 frame ms': Number(gaps[Math.floor(gaps.length * 0.95)]!.toFixed(1)),
    'worst frame ms': Number(gaps.at(-1)!.toFixed(1)),
  },
]);

if (fps < MIN_FPS) {
  console.error(`FAIL: ${fps} fps is below ${MIN_FPS}`);
  process.exit(1);
}

console.log(`PASS: ${fps} fps (minimum ${MIN_FPS})`);
