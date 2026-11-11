import './playwright_env';
import { firefox, type Page } from 'playwright';
import { createServer } from 'vite';

const MIN_FPS = Number(process.env.MIN_FPS ?? 100);
const VIEWPORT = { width: 1920, height: 1080 };
const SETTLE_MS = 4000;
const IDLE_MS = 5000;
const FADE_MS = 900;

const server = await createServer({ logLevel: 'error', server: { port: 5199 } });
await server.listen();
const url = server.resolvedUrls?.local[0];
if (!url) {
    throw new Error('Vite did not report a local URL');
}

const browser = await firefox.launch({ headless: false });
const page = await browser.newPage({ viewport: VIEWPORT });
await page.goto(url);
await page.waitForSelector('#menu', { timeout: 120_000 });
await page.waitForTimeout(SETTLE_MS);

const idle = summarize(await measureFrames(page, IDLE_MS));
const fadeFrames = measureFrames(page, FADE_MS);
await page.click('#play');
const fade = summarize(await fadeFrames);

await browser.close();
await server.close();

console.table([
    { scene: 'main menu', ...idle },
    { scene: 'play fade', ...fade },
]);

const failed = [idle, fade].filter((result) => result.fps < MIN_FPS);
if (failed.length > 0) {
    console.error(`FAIL: below ${MIN_FPS} fps`);
    process.exit(1);
}

console.log(`PASS: all scenes at or above ${MIN_FPS} fps`);

function measureFrames(target: Page, ms: number) {
    return target.evaluate(`new Promise((resolve) => {
    const times = [];
    const end = performance.now() + ${ms};
    const frame = (now) => {
      times.push(now);
      if (now < end) {
        requestAnimationFrame(frame);
      } else {
        resolve(times);
      }
    };
    requestAnimationFrame(frame);
  })`) as Promise<number[]>;
}

function summarize(frames: number[]) {
    const gaps = frames.slice(1).map((t, n) => t - frames[n]!);
    gaps.sort((a, b) => a - b);
    return {
        fps: Math.round((gaps.length / (frames.at(-1)! - frames[0]!)) * 1000),
        'p95 frame ms': Number(gaps[Math.floor(gaps.length * 0.95)]!.toFixed(1)),
        'worst frame ms': Number(gaps.at(-1)!.toFixed(1)),
    };
}
