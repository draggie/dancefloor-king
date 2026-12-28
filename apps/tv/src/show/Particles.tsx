import { COLORS, type ColorId } from '@krol/protocol';
import { useEffect, useRef } from 'react';

type Kind = 'confetti' | 'spark' | 'ice' | 'note';
interface Particle {
  kind: Kind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  spin: number;
  angle: number;
  color: string;
  /** Seconds left and at the start. */
  life: number;
  whole: number;
}
interface Burst {
  /** In the 192 x 108 grid of the screen. */
  x: number;
  y: number;
  kind?: Kind;
  colors?: readonly ColorId[];
  count?: number;
  /** Speed of the fastest ones. */
  power?: number;
}

const GRAVITY: Record<Kind, number> = { confetti: 60, spark: 40, ice: 90, note: -14 };
const MAX = 700;
const particles: Particle[] = [];
let wake = () => {};

const css = (color: ColorId) => getComputedStyle(document.documentElement).getPropertyValue(`--${color}`);
const between = (from: number, to: number) => from + Math.random() * (to - from);

export function burst({ x, y, kind = 'confetti', colors = COLORS, count = 60, power = 70 }: Burst): void {
  const palette = colors.map(css);
  for (let i = 0; i < count && particles.length < MAX; i++) {
    const angle = kind === 'confetti' ? between(-2.5, -0.64) : between(0, Math.PI * 2);
    const speed = power * between(0.25, 1);
    const life = kind === 'confetti' ? between(1.6, 3) : between(0.5, 1.1);
    particles.push({
      kind,
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: between(0.7, 1.7) * (kind === 'note' ? 2.6 : 1),
      spin: between(-9, 9),
      angle: between(0, 6),
      color: kind === 'ice' ? '#dff5ff' : palette[i % palette.length]!,
      life,
      whole: life,
    });
  }
  wake();
}

/** Bursts from the middle of an element. */
export function burstFrom(element: Element | null, options: Omit<Burst, 'x' | 'y'> = {}): void {
  if (!element) return;
  const screen = document.querySelector('.screen')!.getBoundingClientRect();
  const box = element.getBoundingClientRect();
  const scale = 192 / screen.width;
  burst({ ...options, x: (box.left + box.width / 2 - screen.left) * scale, y: (box.top + box.height / 2 - screen.top) * scale });
}

/** Paper from both sides of the stage. */
export function confettiCannons(colors?: readonly ColorId[]): void {
  for (const x of [6, 186]) burst({ x, y: 100, count: 90, power: 120, ...(colors && { colors }) });
}

function draw(g: CanvasRenderingContext2D, p: Particle): void {
  g.globalAlpha = Math.min(1, (p.life / p.whole) * 2.5);
  g.fillStyle = p.color;
  const s = p.size * 10;
  g.setTransform(Math.cos(p.angle), Math.sin(p.angle), -Math.sin(p.angle), Math.cos(p.angle), p.x * 10, p.y * 10);
  if (p.kind === 'confetti') g.fillRect(-s / 2, (-s / 4) * Math.cos(p.angle * 3), s, (s / 2) * Math.cos(p.angle * 3) + 1);
  else if (p.kind === 'ice') {
    g.beginPath();
    g.moveTo(0, -s);
    g.lineTo(s * 0.45, 0);
    g.lineTo(0, s);
    g.lineTo(-s * 0.45, 0);
    g.fill();
  } else if (p.kind === 'note') {
    g.setTransform(1, 0, 0, 1, p.x * 10, p.y * 10);
    g.font = `${s * 1.6}px sans-serif`;
    g.fillText('♪', 0, 0);
  } else g.fillRect(-s / 3, -s / 3, s / 1.5, s / 1.5);
}

/** The layer above everything where bursts are drawn. It works only while something flies. */
export function Particles() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const g = canvas.current!.getContext('2d')!;
    let frame = 0;
    let last = 0;
    const tick = (at: number) => {
      const dt = Math.min(0.05, (at - last) / 1000);
      last = at;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, 1920, 1080);
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i]!;
        p.life -= dt;
        if (p.life <= 0 || p.y > 112) {
          particles.splice(i, 1);
          continue;
        }
        const drag = p.kind === 'confetti' ? 1.6 : 2.4;
        p.vx -= p.vx * drag * dt;
        p.vy += (GRAVITY[p.kind] - p.vy * drag) * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.angle += p.spin * dt;
        draw(g, p);
      }
      g.globalAlpha = 1;
      frame = particles.length > 0 ? requestAnimationFrame(tick) : 0;
    };
    wake = () => {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };
    return () => {
      cancelAnimationFrame(frame);
      wake = () => {};
    };
  }, []);
  return <canvas ref={canvas} className="particles" width={1920} height={1080} aria-hidden="true" />;
}
