import assert from 'node:assert/strict';
import { readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import test from 'node:test';
import { build } from 'esbuild';

async function importSource(path) {
  const output = await build({ entryPoints: [path], bundle: true, write: false, format: 'esm' });
  return import(`data:text/javascript;base64,${Buffer.from(output.outputFiles[0].text).toString('base64')}`);
}

test('preferences and messages reject unsupported input and preserve valid choices', async () => {
  const { defaults, normalizePreferences } = await importSource('src/preferences.ts');
  const { parseBackgroundRequest, parseRequest } = await importSource('src/extension/protocol.ts');
  assert.deepEqual(normalizePreferences(null), defaults);
  assert.equal(normalizePreferences({}).autoHide, true);
  assert.equal(normalizePreferences({ autoHide: false }).autoHide, false);
  assert.deepEqual(normalizePreferences({ language: 'xy', theme: 'dark', opaque: 'yes', autoHide: true }), {
    language: 'system', theme: 'dark', playbackColor: '', opaque: false, backdropBlur: 10, glassTint: 20, glassRefraction: 60, autoHide: true,
  });
  assert.equal(normalizePreferences({ playbackColor: '#008A68' }).playbackColor, '#008a68');
  assert.equal(normalizePreferences({ playbackColor: '#abcdef; color: red' }).playbackColor, '');
  assert.equal(normalizePreferences({ backdropBlur: -6 }).backdropBlur, 0);
  assert.equal(normalizePreferences({ backdropBlur: 900 }).backdropBlur, 24);
  assert.equal(normalizePreferences({ backdropBlur: NaN }).backdropBlur, 10);
  assert.equal(normalizePreferences({ glassTint: -1 }).glassTint, 0);
  assert.equal(normalizePreferences({ glassTint: 200 }).glassTint, 100);
  assert.equal(normalizePreferences({ glassTint: '70' }).glassTint, 20);
  assert.equal(normalizePreferences({ glassTint: 47.8, backdropBlur: 12 }).glassTint, 48);
  assert.equal(normalizePreferences({ glassRefraction: -1 }).glassRefraction, 0);
  assert.equal(normalizePreferences({ glassRefraction: 250 }).glassRefraction, 100);
  assert.equal(normalizePreferences({ glassRefraction: '40' }).glassRefraction, 60);
  assert.equal(normalizePreferences({ glassRefraction: 42.8 }).glassRefraction, 43);
  assert.equal(parseRequest({ kind: 'lens.open', id: '<html>' }), undefined);
  assert.deepEqual(parseRequest({ kind: 'lens.open', id: 'a2-b3' }), { kind: 'lens.open', id: 'a2-b3' });
  assert.deepEqual(parseRequest({ kind: 'lens.toggle' }), { kind: 'lens.toggle' });
  assert.deepEqual(parseRequest({ kind: 'lens.close' }), { kind: 'lens.close' });
  assert.equal(parseRequest({ kind: 'other' }), undefined);
  assert.deepEqual(parseBackgroundRequest({ kind: 'lens.youtube.toggle' }), { kind: 'lens.youtube.toggle' });
  assert.equal(parseBackgroundRequest({ kind: 'other' }), undefined);
});

test('seeking clamps across gaps and skips invalid ranges', async () => {
  const { nearestTime, readRanges } = await importSource('src/media/playback.ts');
  const spans = [[0, 4], [9, 15], [17, Infinity], [18, 18]];
  const ranges = readRanges({ length: spans.length, start: i => spans[i][0], end: i => spans[i][1] });
  assert.deepEqual(ranges, [{ start: 0, end: 4 }, { start: 9, end: 15 }]);
  assert.equal(nearestTime(6, ranges), 4);
  assert.equal(nearestTime(7, ranges), 9);
  assert.equal(nearestTime(11, ranges), 11);
  assert.equal(nearestTime(60, ranges), 15);
  assert.equal(nearestTime(NaN, ranges), undefined);
});

test('clocks handle hours, unknown duration and Arabic system language', async () => {
  const { clock, preferredLocale, spokenTime } = await importSource('src/i18n.ts');
  assert.equal(clock(0), '00:00');
  assert.equal(clock(59.9), '00:59');
  assert.equal(clock(3673), '1:01:13');
  assert.equal(clock(Infinity), '—');
  assert.equal(spokenTime('en', 3673), '1 hour, 1 minute, 13 seconds');
  assert.equal(preferredLocale('ar-EG'), 'ar');
  assert.equal(preferredLocale('en-US'), 'en');
});

async function tree(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  return (await Promise.all(entries.map(entry => {
    const file = join(directory, entry.name);
    return entry.isDirectory() ? tree(file) : file;
  }))).flat();
}

test('extension payload stays within budget and omits dev assets', async () => {
  const files = await tree('dist');
  assert.ok(!files.some(file => /playground|fixture|\.map$/.test(file)));
  const sizes = await Promise.all(files.filter(file => !file.endsWith('-NOTICES.txt')).map(async file => (await stat(file)).size));
  const total = sizes.reduce((sum, size) => sum + size, 0);
  const content = (await stat('dist/content.js')).size;
  const viewer = (await stat('dist/viewer.js')).size;
  assert.ok(total <= 300 * 1024, `${total} byte extension exceeds budget`);
  assert.ok(content <= 8 * 1024, `${content} byte scan bundle exceeds budget`);
  assert.ok(content + viewer <= 70 * 1024, `${content + viewer} byte viewer and scan bundles exceed budget`);
  console.log(`Extension payload ${total} bytes, scan script ${content} bytes, playback bundle ${viewer} bytes.`);
});
