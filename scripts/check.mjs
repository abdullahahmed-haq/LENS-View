import assert from 'node:assert/strict';
import { access, readFile, readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { build } from 'esbuild';

async function files(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(entries.map(entry => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? files(path) : path;
  }));
  return nested.flat();
}

const docs = (await files('docs')).filter(path => path.endsWith('.md'));
const sections = { '01-foundation': 4, '02-design-system': 12, '03-engineering': 6, '04-governance': 6 };
for (const [directory, count] of Object.entries(sections)) {
  const pages = docs.filter(path => path.startsWith(`docs/${directory}/`));
  assert.equal(pages.length, count, directory);
  for (const page of pages) {
    const text = await readFile(page, 'utf8');
    for (const marker of ['Purpose and scope', 'Version and status', 'Applicable standards', 'Related']) {
      assert.ok(text.includes(marker), `${page} is missing ${marker}`);
    }
  }
}
for (const path of ['AGENTS.md', 'README.md', ...docs]) {
  const markup = await readFile(path, 'utf8');
  for (const [, link] of markup.matchAll(/\]\(([^)]+)\)/g)) {
    const target = link.split('#')[0];
    if (target && !/^(https?:|mailto:)/.test(target)) await access(join(dirname(path), target));
  }
}

const built = await build({ entryPoints: ['src/design-system/tokens/index.ts'], bundle: true, write: false, format: 'esm' });
const encoded = Buffer.from(built.outputFiles[0].text).toString('base64');
const { tokenCss } = await import(`data:text/javascript;base64,${encoded}`);
const cssFiles = (await files('src')).filter(path => path.endsWith('.css'));
const css = [tokenCss, ...await Promise.all(cssFiles.map(path => readFile(path, 'utf8')))].join('\n');
const defined = new Set([...css.matchAll(/(--[\w-]+)\s*:/g)].map(([, key]) => key));
for (const key of ['--progress', '--dock-left', '--dock-bottom', '--dock-inline', '--menu-room', '--playback-color']) defined.add(key);
for (const [, key] of css.matchAll(/var\((--[\w-]+)/g)) {
  assert.ok(defined.has(key), `Unknown token ${key}`);
}

const youtubeOrigins = ['https://www.youtube.com/*', 'https://www.youtube-nocookie.com/*'];
const manifest = JSON.parse(await readFile('public/manifest.json', 'utf8'));
assert.deepEqual(manifest.permissions, ['activeTab', 'scripting', 'storage']);
assert.deepEqual(manifest.host_permissions, youtubeOrigins);
assert.deepEqual(manifest.background, { service_worker: 'background.js', type: 'module' });
assert.deepEqual(manifest.content_scripts, [
  { matches: youtubeOrigins, js: ['youtube.js'], run_at: 'document_idle', all_frames: true },
]);
assert.ok(!manifest.externally_connectable);
assert.equal(manifest.web_accessible_resources, undefined);
const english = JSON.parse(await readFile('public/_locales/en/messages.json', 'utf8'));
const arabic = JSON.parse(await readFile('public/_locales/ar/messages.json', 'utf8'));
assert.deepEqual(Object.keys(english).sort(), Object.keys(arabic).sort());
for (const placeholder of JSON.stringify(manifest).matchAll(/__MSG_(\w+)__/g)) assert.ok(english[placeholder[1]]);
const packageJson = JSON.parse(await readFile('package.json', 'utf8'));
const dependencies = await readFile('docs/03-engineering/CODE-STANDARDS.md', 'utf8');
for (const name of Object.keys({ ...packageJson.dependencies, ...packageJson.devDependencies })) {
  assert.ok(dependencies.includes('\`' + name + '\`'), `Undocumented dependency ${name}`);
}
console.log('Documentation, tokens, manifest, locale keys, and dependency checks passed.');
