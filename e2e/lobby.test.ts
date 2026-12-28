import type { Page } from 'playwright-core';
import { expect, it } from 'vitest';
import { enter, setUp } from './setup.ts';

const { base, errors, startServer, stopServer, openTv, phone, shot } = setUp(3199);
const pick = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();

it('takes a group from the QR code to a running match, through reloads and lost connections', { timeout: 90_000 }, async () => {
  const { tv, letters, code } = await openTv();
  await shot(tv, '1-tv-puste');
  const link = `${base}/?k=${code}`;

  // Joining and choosing a look.
  const ola = await phone(link, 'Ola');
  await shot(ola.page, '2-telefon-dolaczanie');
  await enter(ola.page);
  await pick(ola.page, 'Gęś');
  await pick(ola.page, 'różowy');
  await tv.getByText('Do tańca trzeba dwojga').waitFor();

  // By typing the code instead of scanning it, with a nickname that is already used.
  const jan = await phone(base, 'OLA');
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
  await tv.getByText('W co gramy?').waitFor();
  await jan.page.reload();
  await jan.page.getByText('W co gramy?').waitFor();
  await shot(tv, '7-tv-glosowanie');
  await jan.page.locator('.option').first().click();
  await jan.page.locator('.option[aria-pressed=true]').waitFor();
  await tv.locator('.vote [data-leading]').waitFor();
  await shot(jan.page, '8-telefon-glosowanie');

  // Ending the match returns everyone to the lobby.
  ola.page.on('dialog', (dialog) => void dialog.accept());
  await ola.page.getByRole('button', { name: 'Zakończ mecz' }).click();
  await jan.page.getByRole('button', { name: 'Gotowe' }).waitFor();

  // Leaving frees the place.
  await jan.page.getByRole('button', { name: 'Wyjdź z pokoju' }).click();
  await jan.page.getByRole('button', { name: 'Wchodzę' }).waitFor();
  await tv.getByText('Świętosława').waitFor({ state: 'detached' });

  // After a server restart the TV opens a new room by itself and phones ask for its code.
  stopServer();
  await tv.getByText('Zgubiliśmy połączenie').waitFor();
  await startServer();
  await expect.poll(async () => (await letters.innerText()).replace(/\s/g, ''), { timeout: 15_000 }).not.toBe(code);
  await ola.page.getByLabel('Kod z telewizora').waitFor();
  expect(errors).toEqual([]);
});
