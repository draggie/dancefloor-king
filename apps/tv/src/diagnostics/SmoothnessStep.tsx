import { CHARACTERS, COLORS } from '@krol/protocol';
import { Character, colorVar } from '@krol/ui';
import { Application, Graphics, Sprite } from 'pixi.js';
import { useEffect, useRef, useState } from 'react';
import { measureFrames, type FrameStats } from './stats.ts';

export type SmoothnessResult = Record<string, FrameStats | { error: string }>;

const RUN_MS = 6_000;
const SPRITE_COUNTS = [300, 1500, 5000];
const PALETTE = [0xff5f52, 0xffe352, 0x35dccb, 0xff86cb];

async function measureSprites(host: HTMLElement, count: number): Promise<FrameStats> {
  const app = new Application();
  await app.init({ width: 1920, height: 1080, preference: 'webgl', background: 0x08191d, autoStart: false });
  try {
    host.replaceChildren(app.canvas);
    const texture = app.renderer.generateTexture(new Graphics().roundRect(0, 0, 48, 48, 10).fill(0xffffff));
    const sprites = Array.from({ length: count }, (_, i) => {
      const sprite = new Sprite({ texture, tint: PALETTE[i % PALETTE.length], alpha: 0.85, anchor: 0.5 });
      return app.stage.addChild(sprite);
    });
    return await measureFrames(RUN_MS, (ms) => {
      sprites.forEach((sprite, i) => {
        sprite.x = 960 + Math.sin(ms / 900 + i * 1.7) * (200 + ((i * 37) % 700));
        sprite.y = 540 + Math.cos(ms / 700 + i * 2.3) * (100 + ((i * 53) % 400));
        sprite.rotation = ms / 600 + i;
      });
      app.render();
    });
  } finally {
    app.destroy({ removeView: true }, { children: true, texture: true });
  }
}

export function SmoothnessStep({ onDone }: { onDone: (result: SmoothnessResult) => void }) {
  const canvasHost = useRef<HTMLDivElement>(null);
  const floor = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState('Parkiet i postacie');
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const result: SmoothnessResult = {};
      const attempt = async (name: string, run: () => Promise<FrameStats>) => {
        result[name] = await run().catch((error: unknown) => ({ error: String(error) }));
      };
      const items = [...floor.current!.children] as HTMLElement[];
      await attempt('html', () =>
        measureFrames(RUN_MS, (ms) =>
          items.forEach((item, i) => {
            item.style.transform = `translateY(${Math.sin(ms / 200 + i) * 20}px) scale(${1 + Math.sin(ms / 300 + i) * 0.06})`;
          }),
        ),
      );
      for (const count of SPRITE_COUNTS) {
        if (cancelled) return;
        setNow(`${count} elementów naraz`);
        await attempt(`webgl${count}`, () => measureSprites(canvasHost.current!, count));
      }
      if (!cancelled) done.current(result);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section className="smoothness">
      <div ref={floor} className="bouncing">
        {Array.from({ length: 40 }, (_, i) => (
          <div key={i} style={{ background: colorVar(COLORS[(i * 3) % 8]!) }}>
            {i % 5 === 0 && <Character id={CHARACTERS[i / 5]!} color={COLORS[(i * 3) % 8]!} />}
          </div>
        ))}
      </div>
      <div ref={canvasHost} className="canvas-host" />
      <p className="caption">Mierzę płynność: {now}. Nic nie naciskaj.</p>
    </section>
  );
}
