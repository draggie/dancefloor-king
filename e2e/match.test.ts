import type { Page } from 'playwright-core';
import { expect, it } from 'vitest';
import { enter, setUp } from './setup.ts';

const { base, errors, openTv, phone, shot } = setUp(3198);

/** Plays whatever is on the phone's screen until the match ends. `skill` is how often it tries to do well. */
async function play(page: Page, skill: number, done: () => boolean) {
  while (!done()) {
    await page
      .evaluate((skill) => {
        const click = (el?: Element | null) => el?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        const enabled = [...document.querySelectorAll('.options button:enabled')];
        const isVote = document.querySelector('.options h2')?.textContent === 'W co gramy?';
        if (isVote) {
          if (!document.querySelector('[aria-pressed=true]')) click(enabled[Math.floor(Math.random() * 3)]);
        } else if (document.querySelector('.options .primary')) {
          const free = enabled.filter((b) => b.matches('[aria-pressed=false]'));
          click(free.length > 0 ? free[Math.floor(Math.random() * free.length)] : document.querySelector('.options .primary:enabled'));
        } else if (enabled.length > 0) {
          if (Math.random() < skill) click(enabled[Math.floor(Math.random() * enabled.length)]);
        }
        for (const pad of document.querySelectorAll('button.pad:not([data-hit])')) {
          const mine = pad.getAttribute('aria-label') === 'Twoje światło';
          if (Math.random() < (mine ? skill : 0.05)) pad.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        }
      }, skill)
      .catch(() => {}); // The page is reloading.
    await page.waitForTimeout(250);
  }
}

it('plays a whole match, from the vote to the winner', { timeout: 300_000 }, async () => {
  const { tv, code } = await openTv();
  const names = ['Ola', 'Świętosława', 'Kuba', 'Zosia', 'Tata'];
  const players = await Promise.all(names.map((n) => phone(`${base}/?k=${code}`, n)));
  for (const { page } of players) {
    await enter(page);
    await page.getByRole('button', { name: 'Gotowe' }).click();
  }
  await players[0]!.page.getByRole('button', { name: 'Zaczynamy' }).click();
  await tv.getByText('W co gramy?').waitFor();

  let over = false;
  const bots = players.map(({ page }, i) => play(page, 0.7 - i * 0.12, () => over));
  const seen = new Set<string>();
  const screens = { vote: '.vote', intro: '.intro', answers: '.answers li:not([data-result])', answersReveal: '.answers [data-result]', items: '.items li:not([data-solved])', itemsReveal: '.items [data-solved]', race: '.race', tiles: '.tiles-won', final: '.final' };
  const tilesSeen: number[] = [];
  let reloaded = false;
  while (!seen.has('final')) {
    for (const [name, selector] of Object.entries(screens)) {
      if (!(await tv.locator(selector).count())) continue;
      if (name === 'tiles' && !seen.has(`tiles${await tv.locator('.match header h1').innerText()}`)) {
        seen.add(`tiles${await tv.locator('.match header h1').innerText()}`);
        tilesSeen.push(await tv.locator('.dance-floor svg').count());
      }
      if (seen.has(name)) continue;
      seen.add(name);
      const settle = { race: 14_000, tiles: 3_500, itemsReveal: 1_800 }[name] ?? 700;
      await tv.waitForTimeout(settle);
      await Promise.all([shot(tv, `mecz-tv-${name}`, 0), shot(players[1]!.page, `mecz-telefon-${name}`, 0)]);
      // Both the TV and a phone may reload in the middle of a challenge.
      if (!reloaded && ['answers', 'items', 'race'].includes(name)) {
        reloaded = true;
        await Promise.all([tv.reload(), players[2]!.page.reload()]);
        await tv.locator('.match').waitFor();
      }
    }
    await tv.waitForTimeout(150);
  }
  over = true;
  await Promise.all(bots);

  expect(tilesSeen).toHaveLength(3);
  expect(tilesSeen[2]).toBeGreaterThan(names.length);
  await tv.keyboard.press('Enter');
  await tv.locator('.lobby').waitFor();
  expect(await tv.locator('.tile-lit').count()).toBe(names.length);
  expect(errors).toEqual([]);
});
