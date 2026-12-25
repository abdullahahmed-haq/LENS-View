import { spawnSync } from 'node:child_process';
import { mkdir, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { readFile } from 'node:fs/promises';

const { version } = JSON.parse(await readFile('dist/manifest.json', 'utf8'));
const archive = resolve(`release/lens-${version}.zip`);
await mkdir('release', { recursive: true });
await rm(archive, { force: true });
const result = spawnSync('zip', ['-X', '-q', '-r', archive, '.'], { cwd: 'dist', stdio: 'inherit' });
if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status ?? 1);
console.log(archive);
