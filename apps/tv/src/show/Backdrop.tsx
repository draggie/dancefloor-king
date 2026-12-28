import type { ColorId } from '@krol/protocol';
import { useEffect, useRef } from 'react';
import { beat } from '../sound/player.ts';

/** How the club looks right now. Changes flow smoothly from one to the next. */
export interface Lights {
  /** Colours of the beams and the floor. */
  colors: [ColorId, ColorId];
  /** How lively it is, 0 to 1. */
  energy: number;
  /** 1 leaves only a spotlight. */
  dark?: number;
  /** 1 fills the edges with a red glow. */
  danger?: number;
}

const VERTEX = `#version 300 es
in vec2 p; out vec2 uv;
void main() { uv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec2 uv; out vec4 color;
uniform float time, beat, energy, dark, danger, flash;
uniform vec3 a, b;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

void main() {
  vec2 p = vec2((uv.x - 0.5) * 1.7778, uv.y);
  float pulse = exp(-fract(beat) * 3.5);
  float bar = floor(beat / 4.0);
  vec3 night = mix(vec3(0.028, 0.05, 0.085), vec3(0.055, 0.04, 0.11), uv.y);
  vec3 c = night;
  float horizon = 0.36;

  if (uv.y > horizon) {
    // The back wall catches light from the floor.
    float up = (uv.y - horizon) / (1.0 - horizon);
    c += mix(a, b, 0.5 + 0.5 * sin(p.x * 1.4 + time * 0.3)) * 0.34 * exp(-up * 2.4) * (0.55 + 0.7 * pulse * energy);
    // Reflections of the disco ball drift over it.
    vec2 g = vec2(p.x * 9.0 / (0.6 + up) + time * (0.35 + energy * 0.5), uv.y * 11.0);
    vec2 cell = floor(g);
    float spark = hash(cell);
    vec2 d = fract(g) - 0.5;
    float dot_ = smoothstep(0.3, 0.02, length(d * vec2(0.8, 1.3)));
    c += mix(a, vec3(1.0), 0.5) * dot_ * step(0.72, spark) * (0.1 + 0.3 * energy) * (0.5 + 0.5 * sin(time * 2.0 + spark * 40.0));
  } else {
    // The dance floor, in perspective.
    float depth = 0.16 / (horizon - uv.y + 0.012);
    vec2 g = vec2(p.x * depth * 3.4, depth * 3.4);
    vec2 cell = floor(g);
    vec2 f = abs(fract(g) - 0.5);
    float tile = smoothstep(0.5, 0.44, max(f.x, f.y));
    float step_ = floor(beat);
    float lit = hash(cell + step_ * 7.0);
    float wave = 0.5 + 0.5 * sin(cell.x * 0.9 + cell.y * 1.3 - beat * 1.57);
    float on = smoothstep(0.55, 1.0, lit) * pulse + 0.35 * wave;
    vec3 tint = mix(a, b, step(0.5, hash(cell + 3.0)));
    // Far tiles are too small to draw, so they melt into an even glow.
    float near = clamp(1.6 - depth * 0.42, 0.0, 1.0);
    float glow = mix(0.32, tile * on, near);
    c += tint * glow * (0.16 + 0.62 * energy) * (0.45 + 0.55 * near);
    c += tint * tile * 0.05 * near;
    c += mix(a, b, 0.5 + 0.5 * sin(p.x * 1.4 + time * 0.3)) * 0.3 * exp(-(horizon - uv.y) * 14.0) * (0.55 + 0.7 * pulse * energy);
  }

  // Beams from the ceiling. They sweep, and swap sides every bar.
  for (int i = 0; i < 6; i++) {
    float n = float(i);
    vec2 from = vec2((n - 2.5) * 0.42, 1.08);
    float swing = sin(time * (0.35 + 0.5 * energy) + n * 1.9 + bar * 0.8) * 0.75;
    vec2 to = p - from;
    float along = -to.y;
    float off = abs(to.x - swing * along) / (0.03 + along * 0.13);
    float beam = exp(-off * off * 2.2) * smoothstep(0.0, 0.12, along) * exp(-along * 0.9);
    float on = 0.35 + 0.65 * step(0.45, hash(vec2(n, floor(beat * 0.5)))) * (0.5 + 0.5 * pulse);
    c += (mod(n, 2.0) < 0.5 ? a : b) * beam * on * (0.16 + 0.5 * energy);
  }

  // One spotlight in the dark.
  float spot = exp(-pow(length((p - vec2(0.0, 0.52)) * vec2(0.75, 1.0)) * 1.75, 2.0));
  c = mix(c, night * 0.35 + vec3(0.8, 0.75, 0.6) * spot * 0.2, dark);

  float edge = smoothstep(0.35, 1.05, length((uv - 0.5) * vec2(1.5, 1.35)));
  c = mix(c, vec3(0.75, 0.06, 0.08), edge * danger * (0.25 + 0.55 * pulse));
  c *= 1.0 - edge * 0.45 * (1.0 - danger);
  c += flash * mix(a, vec3(1.0), 0.6);
  // Fine grain hides colour steps on the dark walls of an OLED.
  c += (hash(uv * 900.0 + fract(time)) - 0.5) * 0.014;
  color = vec4(c, 1.0);
}`;

const UNIFORMS = ['time', 'beat', 'energy', 'dark', 'danger', 'flash', 'a', 'b'] as const;

function createRenderer(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  const at = Object.fromEntries(UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)]));
  return (values: Record<(typeof UNIFORMS)[number], number | number[]>) => {
    for (const name of UNIFORMS) {
      const value = values[name];
      if (typeof value === 'number') gl.uniform1f(at[name]!, value);
      else gl.uniform3fv(at[name]!, value);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}

let flashLevel = 0;
/** One flash of all lights. */
export const flashLights = (level = 0.35): void => void (flashLevel = Math.max(flashLevel, level));

const known = new Map<ColorId, number[]>();
const rgb = (color: ColorId): number[] => {
  if (!known.has(color)) known.set(color, readColor(color));
  return known.get(color)!;
};
const readColor = (color: ColorId): number[] => {
  const hex = getComputedStyle(document.documentElement).getPropertyValue(`--${color}`).trim();
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
};

/** The club behind every screen, drawn at half size and stretched, as nothing in it is sharp. */
export function Backdrop({ lights }: { lights: Lights }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const target = useRef(lights);
  target.current = lights;

  useEffect(() => {
    const node = canvas.current!;
    let render = createRenderer(node);
    const restore = () => (render = createRenderer(node));
    // Without this the browser would not give a lost picture back, e.g. after the TV app was suspended.
    const lost = (e: Event) => e.preventDefault();
    node.addEventListener('webglcontextlost', lost);
    node.addEventListener('webglcontextrestored', restore);

    const now = { a: rgb(target.current.colors[0]), b: rgb(target.current.colors[1]), energy: 0, dark: 0, danger: 0 };
    let last = performance.now();
    let time = 0;
    let frame = requestAnimationFrame(function draw(at) {
      const dt = Math.min(0.1, (at - last) / 1000);
      last = at;
      const { colors, energy, dark = 0, danger = 0 } = target.current;
      const near = (from: number, to: number, speed: number) => from + (to - from) * (1 - Math.exp(-dt * speed));
      const [a, b] = colors.map(rgb) as [number[], number[]];
      now.a = now.a.map((v, i) => near(v, a[i]!, 3));
      now.b = now.b.map((v, i) => near(v, b[i]!, 3));
      now.energy = near(now.energy, energy, 2);
      now.dark = near(now.dark, dark, 7);
      now.danger = near(now.danger, danger, 4);
      flashLevel = near(flashLevel, 0, 7);
      time += dt;
      render?.({ ...now, time, beat: beat(), flash: flashLevel });
      frame = requestAnimationFrame(draw);
    });
    return () => {
      cancelAnimationFrame(frame);
      node.removeEventListener('webglcontextlost', lost);
      node.removeEventListener('webglcontextrestored', restore);
    };
  }, []);

  return <canvas ref={canvas} className="backdrop" width={960} height={540} aria-hidden="true" />;
}
