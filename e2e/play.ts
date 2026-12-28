import { readFileSync } from 'node:fs';
import type { Page } from 'playwright-core';
import { expect } from 'vitest';
import { enter, type setUp } from './setup.ts';

const questions: { text: string; answers: string[] }[] = Object.values(
  JSON.parse(readFileSync(new URL('../libs/questions/src/quiz.json', import.meta.url), 'utf8')),
).flat() as never;
/** Bots know these, or a finale full of guesses takes minutes. */
const KNOWN = questions.filter((q) => q.answers).map((q) => [q.text, q.answers[0]!]);

/** What a bot does to the phone's screen, once. Runs in the page. */
function move({ skill, known }: { skill: number; known: string[][] }) {
  const all = <T extends Element = HTMLElement>(selector: string) => [...document.querySelectorAll<T>(selector)];
  const random = <T,>(items: T[]) => items[Math.floor(Math.random() * items.length)];
  const click = (el?: Element) => el?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  const press = (el: Element) => {
    el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
  };
  if (document.querySelector('.ice')) return;
  const title = document.querySelector('.options h2')?.textContent ?? '';
  const buttons = all<HTMLButtonElement>('.options button:enabled');

  // "Powtórz riff": remember what lights up, then play it back.
  const w = window as unknown as { melody?: string[]; watched?: Element };
  const pads = document.querySelector('.riff-pads');
  if (pads && w.watched !== pads) {
    w.watched = pads;
    w.melody = [];
    new MutationObserver((changes) => {
      for (const { target } of changes) {
        const pad = target as HTMLElement;
        if (pad.hasAttribute('data-lit') && !pads.hasAttribute('data-open')) w.melody!.push(pad.dataset.pad!);
      }
    }).observe(pads, { subtree: true, attributes: true, attributeFilter: ['data-lit'] });
  }
  if (pads?.hasAttribute('data-open')) {
    const next = w.melody!.shift();
    if (next !== undefined) press(pads.querySelector(`[data-pad="${Math.random() < 0.9 + skill / 10 ? next : 0}"]`)!);
    return;
  }

  if (title === 'W co gramy?') {
    if (!document.querySelector('[aria-pressed=true]')) {
      click(random(buttons));
    }
  } else if (title.startsWith('Rzucasz wyzwanie')) {
    // Long enough for the TV to show who is choosing.
    if (Math.random() < 0.7) return;
    const go = document.querySelector('.options .primary:enabled');
    if (go) click(go);
    else {
      click(random(all('.player-button')));
      click(random(all('.option')));
    }
  } else if (title.startsWith('Kto wygra')) {
    if (!document.querySelector('[aria-pressed=true]')) click(random(all('.player-button')));
  } else if (document.querySelector('.options .primary')) {
    click(random(buttons.filter((b) => b.matches('[aria-pressed=false]'))) ?? document.querySelector('.options .primary:enabled')!);
  } else if (buttons.length > 0 && Math.random() < 0.6) {
    const right = known.find(([text]) => text === title)?.[1];
    click((Math.random() < skill && buttons.find((b) => b.querySelector('strong')?.textContent === right)) || random(buttons));
  }

  if (Math.random() < 0.3) click(random([...all('.powers .primary'), ...all('.targets button:enabled')]));
  for (const pad of all('button.pad:not([data-hit])')) {
    if (Math.random() < (pad.getAttribute('aria-label') === 'Twoje światło' ? skill : 0.05)) press(pad);
  }
}

/** The screen on the TV, such as "challenge-suspense" or "tiles". */
const screenOf = (tv: Page) =>
  tv.locator('.match').evaluate((el: HTMLElement) => [el.dataset.stage, el.dataset.step].filter(Boolean).join('-'), undefined, { timeout: 5_000 });

/** Time for a screen to become interesting before its picture is taken. */
const settleMs = (screen: string): number => {
  if (screen.endsWith('suspense')) return 500;
  if (screen === 'challenge-play') return 14_000;
  if (screen === 'final') return 8_000;
  return 1_800;
};

/** Bots play a match. Returns the screens that appeared on the TV. */
export async function playMatch(game: ReturnType<typeof setUp>, slug: string, names: string[]): Promise<Set<string>> {
  const { tv, code } = await game.openTv();
  const players = await Promise.all(names.map((n) => game.phone(`${game.base}/?k=${code}`, n)));
  for (const { page } of players) {
    await enter(page);
    await page.getByRole('button', { name: 'Gotowe' }).click();
  }
  await players[0]!.page.getByRole('button', { name: 'Zaczynamy' }).click();

  let over = false;
  const bot = async (page: Page, skill: number) => {
    while (!over) {
      await page.evaluate(move, { skill, known: KNOWN }).catch(() => {}); // The page may be reloading.
      await new Promise((r) => setTimeout(r, 250));
    }
  };
  const bots = players.map(({ page }, i) => bot(page, 0.9 - i * 0.09));

  const seen = new Set<string>();
  while (!seen.has('final')) {
    const screen = await screenOf(tv);
    if (!seen.has(screen)) {
      seen.add(screen);
      await tv.waitForTimeout(settleMs(screen));
      await Promise.all([game.shot(tv, `${slug}-tv-${screen}`, 0), game.shot(players[1]!.page, `${slug}-telefon-${screen}`, 0)]);
      if (screen === 'duel-answer') {
        // Both the TV and a phone may reload in the middle of a challenge.
        await Promise.all([tv.reload(), players[2]?.page.reload()]);
        await tv.locator('.match').waitFor();
      }
    }
    await tv.waitForTimeout(100);
  }
  over = true;
  await Promise.all(bots);

  await tv.keyboard.press('Enter');
  await tv.locator('.lobby').waitFor();
  expect(await tv.locator('.tile-lit').count()).toBe(names.length);
  expect(game.errors).toEqual([]);
  return seen;
}
