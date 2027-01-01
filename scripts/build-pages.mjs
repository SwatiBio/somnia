// Cross-platform GitHub Pages build. Node sets the env var directly (no shell path conversion).
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const env = { ...process.env, VITE_BASE_PATH: '/somnia/' };
const run = (cmd, args) => {
  const res = spawnSync(cmd, args, { cwd: root, env, stdio: 'inherit', shell: process.platform === 'win32' });
  if (res.status !== 0) process.exit(res.status ?? 1);
};
run('npx', ['tsc', '--noEmit']);
run('npx', ['vite', 'build']);
run('node', ['scripts/make-404.mjs']);
console.log('GitHub Pages build ready in dist/ (base /somnia/, 404.html included).');
