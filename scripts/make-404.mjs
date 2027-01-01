// GitHub Pages SPA fallback: copy dist/index.html to dist/404.html after the build.
import { copyFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const index = join(dist, 'index.html');
if (!existsSync(index)) {
  console.error('dist/index.html not found. Run vite build first.');
  process.exit(1);
}
copyFileSync(index, join(dist, '404.html'));
console.log('Copied dist/index.html to dist/404.html');
