// One command to play: installs and builds what is missing, then starts the server.
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 22 || (major === 22 && minor < 12)) {
  console.error(`Potrzebny jest Node.js 22.12 lub nowszy (masz ${process.versions.node}). Pobierz go z https://nodejs.org`);
  process.exit(1);
}

const root = import.meta.dirname;
const yarn = join(root, '.yarn/releases/yarn-4.19.0.cjs');
const run = (label, args) => {
  console.log(label);
  const { status } = spawnSync(process.execPath, args, { cwd: root, stdio: 'inherit' });
  if (status) process.exit(status);
};

run('Sprawdzam biblioteki…', [yarn, 'install', '--immutable']);
run('Buduję grę…', [yarn, 'build']);
process.on('SIGINT', () => {}); // Ctrl+C belongs to the server; this script leaves right after it.
run('', [join(root, 'apps/server/dist/main.js')]);
