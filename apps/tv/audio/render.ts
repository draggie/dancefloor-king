/**
 * Renders all music and effects of the TV into src/sound/files. Needs ffmpeg. Run it only after changing something
 * in this folder: node apps/tv/audio/render.ts
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { RATE, type Mix } from './dsp.ts';
import { effects } from './effects.ts';
import { final, impreza, klub, napiecie, pogon, pojedynek } from './songs.ts';

const folder = join(import.meta.dirname, '../src/sound/files');

function save(name: string, mix: Mix, kbps: number) {
  const pcm = new Float32Array(mix.left.length * 2);
  mix.left.forEach((v, i) => {
    pcm[i * 2] = v;
    pcm[i * 2 + 1] = mix.right[i]!;
  });
  const input = ['-f', 'f32le', '-ar', `${RATE}`, '-ac', '2', '-i', '-'];
  const output = ['-c:a', 'libopus', '-b:a', `${kbps}k`, '-map_metadata', '-1', '-fflags', '+bitexact', join(folder, `${name}.ogg`)];
  const { status, stderr } = spawnSync('ffmpeg', ['-v', 'error', '-y', ...input, ...output], { input: Buffer.from(pcm.buffer), maxBuffer: 1e9 });
  if (status !== 0) throw new Error(`ffmpeg: ${stderr}`);
}

rmSync(folder, { recursive: true, force: true });
mkdirSync(folder, { recursive: true });
for (const [name, song] of Object.entries({ klub, napiecie, pogon, pojedynek, final, impreza })) {
  const { layers } = song();
  for (const [layer, mix] of Object.entries(layers)) save(`song-${name}-${layer}`, mix, 112);
}
for (const [name, mix] of Object.entries(effects())) save(name, mix, 80);
