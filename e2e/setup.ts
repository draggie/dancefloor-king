import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright-core';
import { afterAll, beforeAll } from 'vitest';

const root = join(import.meta.dirname, '..');
const shots = join(import.meta.dirname, 'zrzuty');

/** A real server and Chrome for one test file. Each file needs its own port, because files run side by side. */
export function setUp(port: number, env: Record<string, string> = {}) {
  const base = `http://127.0.0.1:${port}`;
  const errors: string[] = [];
  let server: ChildProcess;
  let browser: Browser;

  async function startServer() {
    server = spawn(process.execPath, [join(root, 'apps/server/dist/main.js')], {
      env: { ...process.env, PORT: `${port}`, ...env },
      stdio: 'ignore',
    });
    for (let i = 0; i < 50; i++) {
      if (await fetch(`${base}/tv`).then((r) => r.ok, () => false)) return;
      await new Promise((r) => setTimeout(r, 100));
    }
    throw new Error('The server did not start. Run yarn build first.');
  }

  beforeAll(async () => {
    mkdirSync(shots, { recursive: true });
    await startServer();
    browser = await chromium.launch({ channel: 'chrome' });
  }, 30_000);
  afterAll(async () => {
    await browser?.close();
    server?.kill();
  });

  const watch = (page: Page) => page.on('pageerror', (e) => errors.push(e.message));

  return {
    base,
    /** Uncaught errors from every page. */
    errors,
    startServer,
    stopServer: () => server.kill(),
    async openTv() {
      const page = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
      watch(page);
      await page.goto(`${base}/tv`);
      const letters = page.locator('.code-letters');
      await letters.waitFor();
      return { tv: page, letters, code: (await letters.innerText()).replace(/\s/g, '') };
    },
    async phone(link: string, nickname: string): Promise<{ page: Page; context: BrowserContext }> {
      const context = await browser.newContext({
        viewport: { width: 390, height: 760 },
        deviceScaleFactor: 2,
        hasTouch: true,
      });
      const page = await context.newPage();
      watch(page);
      await page.goto(link);
      await page.getByLabel('Twój pseudonim').fill(nickname);
      return { page, context };
    },
    async shot(page: Page, name: string, settleMs = 600) {
      await page.waitForTimeout(settleMs);
      await page.screenshot({ path: join(shots, `${name}.png`) });
    },
  };
}

export const enter = (page: Page) => page.getByRole('button', { name: 'Wchodzę' }).click();
