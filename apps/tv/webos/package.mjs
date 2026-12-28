// Builds the .ipk: a thin app that opens the game served by the server, so game updates need no reinstall.
// Usage: yarn tv:package http://192.168.1.20:3000 [--test]
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const here = import.meta.dirname;
const args = process.argv.slice(2);
const server = args.find((a) => !a.startsWith('--'));
if (!server || !/^https?:\/\//.test(server)) {
  console.error('Podaj adres serwera gry, np.: yarn tv:package http://192.168.1.20:3000');
  process.exit(1);
}
const target = new URL(args.includes('--test') ? '/test' : '/tv', server).href;

const app = mkdtempSync(join(tmpdir(), 'krol-tv-'));
cpSync(join(here, 'app'), app, { recursive: true });
writeFileSync(
  join(app, 'index.html'),
  `<!doctype html>
<html lang="pl">
  <head><meta charset="utf-8" /><title>Król Parkietu</title></head>
  <body style="background: #08191d">
    <script>location.replace(${JSON.stringify(target).replaceAll('<', '\\u003c')});</script>
  </body>
</html>
`,
);
try {
  execFileSync(
    'npx',
    ['--yes', '-p', '@webos-tools/cli@3.2.6', 'ares-package', app, '--no-minify', '--outdir', join(here, '../dist-webos')],
    { stdio: 'inherit' },
  );
} finally {
  rmSync(app, { recursive: true });
}
console.log(`Aplikacja otwiera ${target}. Plik .ipk jest w apps/tv/dist-webos.`);
