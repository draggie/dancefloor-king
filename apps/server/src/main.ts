import { mkdir, writeFile } from 'node:fs/promises';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sirv from 'sirv';
import { createGameServer } from './game-server.ts';
import { lanAddress, phoneOrigin } from './network.ts';

const PORT = Number(process.env.PORT ?? 3000);
/** Set when hosted, e.g. https://example.com. Unset means a game on the home network. */
const PUBLIC_URL = process.env.PUBLIC_URL;
/** For tests: a shorter match, or one challenge all the time. */
const { SETS, ONLY } = process.env;
// Works from both apps/server/src and apps/server/dist.
const root = fileURLToPath(new URL('../../../', import.meta.url));
const MAX_REPORT_BYTES = 100_000;

const files = (app: string) => sirv(join(root, 'apps', app, 'dist'), { dev: true, etag: true });
const tv = files('tv');
const controller = files('controller');

async function saveReport(req: IncomingMessage, res: ServerResponse) {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > MAX_REPORT_BYTES) return res.writeHead(413).end();
    chunks.push(chunk);
  }
  let report: { id?: unknown };
  try {
    report = Object(JSON.parse(Buffer.concat(chunks).toString('utf8')));
  } catch {
    return res.writeHead(400).end();
  }
  // One test sends its report several times as it grows; the id makes them share a file.
  if (typeof report.id !== 'string' || !/^\d{1,20}$/.test(report.id)) return res.writeHead(400).end();
  const name = `test-tv-${report.id}.json`;
  await mkdir(join(root, 'wyniki'), { recursive: true });
  await writeFile(join(root, 'wyniki', name), JSON.stringify(report, null, 2));
  console.log(`Zapisano wyniki testu telewizora: wyniki/${name}`);
  res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ file: `wyniki/${name}` }));
}

const http = createServer((req, res) => {
  const notFound = () => {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('Nie ma takiej strony');
  };
  const url = new URL(req.url ?? '/', 'http://local');

  if (url.pathname === '/api/report') {
    // Writes to disk, so it exists only at home.
    if (PUBLIC_URL || req.method !== 'POST') return notFound();
    saveReport(req, res).catch((error: unknown) => {
      console.error(error);
      if (!res.headersSent) res.writeHead(500).end();
    });
    return;
  }
  if (url.pathname === '/tv' || url.pathname === '/test') {
    req.url = url.pathname === '/tv' ? '/' : '/test.html';
    return tv(req, res, notFound);
  }
  if (url.pathname.startsWith('/tv/')) {
    req.url = req.url!.slice('/tv'.length);
    return tv(req, res, notFound);
  }
  controller(req, res, notFound);
});

createGameServer(http, {
  joinUrl: (code, host) => `${phoneOrigin(host, PORT, PUBLIC_URL)}/?k=${code}`,
  rules: { ...(SETS && { sets: Number(SETS) }), ...(ONLY && { only: ONLY }) },
});

http.on('error', (error: NodeJS.ErrnoException) => {
  if (error.code !== 'EADDRINUSE') throw error;
  console.error(`Port ${PORT} jest zajęty. Zamknij poprzednią grę albo uruchom z innym portem, np. PORT=3100.`);
  process.exit(1);
});

http.listen(PORT, () => {
  const lan = lanAddress();
  const base = PUBLIC_URL ?? `http://${lan ?? 'localhost'}:${PORT}`;
  console.log(`
  KRÓL PARKIETU działa

  Telewizor:          ${base}/tv
  Telefony:           kod QR z telewizora albo ${base}
  Test telewizora:    ${base}/test
${lan || PUBLIC_URL ? '' : '\n  Nie widzę sieci domowej. Połącz komputer z tym samym Wi-Fi co telewizor.\n'}
  Zatrzymanie: Ctrl+C
`);
});
