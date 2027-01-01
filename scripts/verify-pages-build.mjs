// Verify the GitHub Pages build: base-prefixed assets, 404.html fallback, manifest, deep links.
// Run after: VITE_BASE_PATH=/somnia/ npm run build
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const base = '/somnia/';

if (!existsSync(dist)) {
  console.error('dist/ not found. Build first.');
  process.exit(1);
}
const index = readFileSync(join(dist, 'index.html'), 'utf8');
const checks = [];
const check = (name, cond, detail = '') => {
  checks.push({ name, ok: Boolean(cond), detail });
};

check('dist/404.html exists', existsSync(join(dist, '404.html')));
check('404.html matches index.html', existsSync(join(dist, '404.html')) && readFileSync(join(dist, '404.html'), 'utf8') === index);
check('index.html scripts are base-prefixed', index.includes(`${base}assets/`), 'expected /somnia/assets/ in index.html');
check('index.html has no root-absolute asset leaks', !/(href|src)="\/(?!somnia\/)/.test(index));
const manifestPath = join(dist, 'manifest.webmanifest');
check('manifest.webmanifest exists', existsSync(manifestPath));
if (existsSync(manifestPath)) {
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  check('manifest start_url is base-prefixed', String(manifest.start_url).startsWith(`${base}`), String(manifest.start_url));
  check('manifest scope is base', manifest.scope === base, String(manifest.scope));
  check('manifest icons are base-prefixed', (manifest.icons || []).every((i) => String(i.src).startsWith(base)));
  check('manifest theme is dark', manifest.theme_color === '#08080d', String(manifest.theme_color));
}
check('favicon and icons exist', ['favicon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'apple-touch-icon.png'].every((f) => existsSync(join(dist, f))));

const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.json': 'application/json' };

const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (!url.pathname.startsWith(base)) {
    res.writeHead(404).end('not under base');
    return;
  }
  let rel = url.pathname.slice(base.length);
  if (rel === '') rel = 'index.html';
  let file = join(dist, rel);
  if (existsSync(file) && statSync(file).isFile()) {
    res.writeHead(200, { 'content-type': mime[extname(file)] || 'application/octet-stream' });
    res.end(readFileSync(file));
    return;
  }
  // GitHub Pages serves 404.html for unknown paths.
  res.writeHead(200, { 'content-type': 'text/html' });
  res.end(readFileSync(join(dist, '404.html')));
});

await new Promise((resolve) => server.listen(0, resolve));
const port = server.address().port;
for (const path of [`${base}today`, `${base}rhythm/progress`, `${base}rhythm/consistency`, `${base}you/evidence`, `${base}`]) {
  const res = await fetch(`http://localhost:${port}${path}`);
  const body = await res.text();
  check(`deep link ${path} serves the app shell`, res.status === 200 && body.includes('<div id="root">'));
}
server.close();

let failed = 0;
for (const c of checks) {
  console.log(`${c.ok ? 'ok  ' : 'FAIL'} ${c.name}${c.detail && !c.ok ? ` (${c.detail})` : ''}`);
  if (!c.ok) failed++;
}
if (failed > 0) {
  console.error(`\n${failed} check(s) failed.`);
  process.exit(1);
}
console.log('\nGitHub Pages build verified.');
