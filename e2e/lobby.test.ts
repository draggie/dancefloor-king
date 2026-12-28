import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright-core';
import { afterAll, beforeAll, expect, it } from 'vitest';

const PORT = 3199;
const BASE = `http://127.0.0.1:${PORT}`;
const root = join(import.meta.dirname, '..');
const shots = join(import.meta.dirname, 'zrzuty');
let server: ChildProcess;
let browser: Browser;
const errors: string[] = [];

async function startServer() {
  server = spawn(process.execPath, [join(root, 'apps/server/dist/main.js')], {
    env: { ...process.env, PORT: `${PORT}` },
    stdio: 'ignore',
  });
  for (let i = 0; i < 50; i++) {
    if (await fetch(`${BASE}/tv`).then((r) => r.ok, () => false)) return;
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
const shot = async (page: Page, name: string) => {
  await page.waitForTimeout(600); // Entrance animations.
  await page.screenshot({ path: join(shots, `${name}.png`) });
};
async function phone(link: string, nickname: string): Promise<{ page: Page; context: BrowserContext }> {
  const context = await browser.newContext({ viewport: { width: 390, height: 760 }, deviceScaleFactor: 2, hasTouch: true });
  const page = await context.newPage();
  watch(page);
  await page.goto(link);
  await page.getByLabel('Twój pseudonim').fill(nickname);
  return { page, context };
}
const enter = (page: Page) => page.getByRole('button', { name: 'Wchodzę' }).click();
const pick = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();

it('takes a group from the QR code to a running match, through reloads and lost connections', { timeout: 90_000 }, async () => {
  const tvContext = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const tv = await tvContext.newPage();
  watch(tv);
  await tv.goto(`${BASE}/tv`);
  const letters = tv.locator('.code-letters');
  await letters.waitFor();
  const code = (await letters.innerText()).replace(/\s/g, '');
  await shot(tv, '1-tv-puste');
  const link = `${BASE}/?k=${code}`;

  // Joining and choosing a look.
  const ola = await phone(link, 'Ola');
  await shot(ola.page, '2-telefon-dolaczanie');
  await enter(ola.page);
  await pick(ola.page, 'Gęś');
  await pick(ola.page, 'różowy');
  await tv.getByText('Do tańca trzeba dwojga').waitFor();

  // By typing the code instead of scanning it, with a nickname that is already used.
  const jan = await phone(BASE, 'OLA');
  await jan.page.getByLabel('Kod z telewizora').fill(code.toLowerCase());
  await enter(jan.page);
  await jan.page.getByText('Ktoś już ma taki pseudonim').waitFor();
  await jan.page.getByLabel('Twój pseudonim').fill('Świętosława');
  await enter(jan.page);
  await jan.page.getByRole('button', { name: 'Gotowe' }).waitFor();
  expect(await jan.page.getByRole('button', { name: 'Ola' }).isDisabled()).toBe(true);
  await shot(jan.page, '3-telefon-wybor');

  // A reload brings the player back with the same look.
  await ola.page.reload();
  await ola.page.getByRole('button', { name: 'Gęś', exact: true, pressed: true }).waitFor();

  // A lost connection shows on the TV, and the player returns without doing anything.
  await jan.context.setOffline(true);
  await jan.page.evaluate(() => dispatchEvent(new Event('offline')));
  await tv.getByText('Wraca…').waitFor({ timeout: 20_000 });
  await jan.page.getByText('Brak połączenia').waitFor();
  await shot(tv, '4-tv-rozlaczony');
  await jan.context.setOffline(false);
  await tv.getByText('Wraca…').waitFor({ state: 'detached', timeout: 20_000 });

  // The TV reloads into the same room.
  await tv.reload();
  await letters.waitFor();
  expect((await letters.innerText()).replace(/\s/g, '')).toBe(code);

  // A full house.
  const more = await Promise.all(['Kuba', 'Zosia', 'Bartek', 'Hania', 'Tata', 'Babcia'].map((n) => phone(link, n)));
  for (const { page } of more) {
    await enter(page);
    await page.getByRole('button', { name: 'Gotowe' }).waitFor();
  }
  const ninth = await phone(link, 'Spóźniony');
  await enter(ninth.page);
  await ninth.page.getByText('Parkiet jest pełny').waitFor();

  for (const { page } of [jan, ...more]) await page.getByRole('button', { name: 'Gotowe' }).click();
  await tv.getByText('Czekamy jeszcze na: Ola.').waitFor();
  await ola.page.getByRole('button', { name: 'Gotowe' }).click();
  await tv.getByRole('button', { name: 'Zaczynamy' }).waitFor();
  await shot(tv, '5-tv-komplet');
  await shot(ola.page, '6-telefon-kapitan');

  // The captain starts; a phone that reloads mid-match returns to it.
  await ola.page.getByRole('button', { name: 'Zaczynamy' }).click();
  await tv.getByText('Wszyscy na parkiecie').waitFor();
  await jan.page.reload();
  await jan.page.getByText('Patrz na telewizor').waitFor();
  await shot(tv, '7-tv-mecz');

  // The remote's OK button returns everyone to the lobby.
  await tv.keyboard.press('Enter');
  await jan.page.getByRole('button', { name: 'Gotowe' }).waitFor();

  // Leaving frees the place.
  await jan.page.getByRole('button', { name: 'Wyjdź z pokoju' }).click();
  await jan.page.getByRole('button', { name: 'Wchodzę' }).waitFor();
  await tv.getByText('Świętosława').waitFor({ state: 'detached' });

  // After a server restart the TV opens a new room by itself and phones ask for its code.
  server.kill();
  await tv.getByText('Zgubiliśmy połączenie').waitFor();
  await startServer();
  await expect.poll(async () => (await letters.innerText()).replace(/\s/g, ''), { timeout: 15_000 }).not.toBe(code);
  await ola.page.getByLabel('Kod z telewizora').waitFor();
  expect(errors).toEqual([]);
});
