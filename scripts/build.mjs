import { Resvg } from '@resvg/resvg-js';
import { build, transform } from 'esbuild';
import { copyFile, cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
process.chdir(root);
const fonts = [
  ['ibm-plex-sans', 'latin'],
  ['ibm-plex-sans-arabic', 'arabic'],
];

const notices = [
  ['@fontsource/ibm-plex-sans', 'IBM Plex Sans'],
  ['@fontsource/ibm-plex-sans-arabic', 'IBM Plex Sans Arabic'],
  ['lucide-static', 'Lucide Icons'],
  ['motion', 'Motion', 'LICENSE.md'],
  ['framer-motion', 'Framer Motion', 'LICENSE.md'],
  ['motion-dom', 'Motion DOM', 'LICENSE.md'],
  ['motion-utils', 'Motion Utils', 'LICENSE.md'],
  ['tslib', 'Microsoft TypeScript Runtime', 'LICENSE.txt'],
];

await Promise.all(['dist', 'playground'].map(path => rm(path, { recursive: true, force: true })));
await cp('public', 'dist', { recursive: true });
await Promise.all(['dist/fonts', 'dist/icons', 'playground/fonts'].map(path => mkdir(path, { recursive: true })));

for (const [family, subset] of fonts) {
  for (const weight of [400, 600]) {
    const source = `node_modules/@fontsource/${family}/files/${family}-${subset}-${weight}-normal.woff2`;
    await copyFile(source, `dist/fonts/${subset}-${weight}.woff2`);
    await copyFile(source, `playground/fonts/${subset}-${weight}.woff2`);
  }
}

const licenses = await Promise.all(notices.map(async ([name, title, license = 'LICENSE']) => {
  const contents = await readFile(`node_modules/${name}/${license}`, 'utf8');
  return `${title}\n${contents.trim()}\n`;
}));
await writeFile('dist/THIRD-PARTY-NOTICES.txt', licenses.join('\n'));

const aperture = await readFile('docs/assets/brand/aperture-app.svg');
await Promise.all([16, 32, 48, 128].map(size => {
  const raster = new Resvg(aperture, { fitTo: { mode: 'width', value: size } });
  return writeFile(`dist/icons/lens-${size}.png`, raster.render().asPng());
}));

const bundledStyles = {
  name: 'bundled-styles',
  setup(build) {
    build.onLoad({ filter: /\.css$/ }, async ({ path }) => {
      const source = await readFile(path, 'utf8');
      const { code } = await transform(source, { loader: 'css', minifyWhitespace: true });
      return { contents: code.trim(), loader: 'text' };
    });
  },
};

// Share the identical wrapper of the bundled Lucide icons. Other SVGs keep their markup.
const lucideHeader = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" >';
const svgEnd = '</svg>';
const bundledSvg = {
  name: 'bundled-svg',
  setup(build) {
    build.onResolve({ filter: /^lens-lucide-svg$/ }, args => ({ path: args.path, namespace: 'lens-svg' }));
    build.onLoad({ filter: /.*/, namespace: 'lens-svg' }, () => ({
      contents: `export const wrap = markup => ${JSON.stringify(lucideHeader)} + markup + ${JSON.stringify(svgEnd)};`,
      loader: 'js',
    }));
    build.onLoad({ filter: /(?:[/\\]lucide-static[/\\]icons[/\\][^/\\]+|[/\\]glass)\.svg$/ }, async ({ path }) => {
      const source = await readFile(path, 'utf8');
      const contents = source
        .replace(/^<!-- @license lucide-static[^\r\n]*-->\s*/, '')
        .replace(/<svg\s+class="lucide [^"]+"/, '<svg')
        .replace(/\swidth="24"\s+height="24"/, '')
        .replace(/>\s+</g, '><')
        .replace(/\n\s*/g, ' ')
        .replace(/ \/>/g, '/>')
        .trim();
      if (contents.startsWith(lucideHeader) && contents.endsWith(svgEnd)) {
        const markup = contents.slice(lucideHeader.length, -svgEnd.length);
        return {
          contents: `import { wrap } from 'lens-lucide-svg'; export default wrap(${JSON.stringify(markup)});`,
          loader: 'js',
        };
      }
      return { contents, loader: 'text' };
    });
  },
};

const common = {
  bundle: true, minify: true, charset: 'utf8', target: 'chrome120', loader: { '.svg': 'text' }, plugins: [bundledStyles, bundledSvg],
};

await Promise.all([
  build({
    ...common,
    entryPoints: {
      content: 'src/extension/content.ts',
      viewer: 'src/extension/viewer.ts',
      youtube: 'src/extension/youtube.ts',
      background: 'src/extension/background.ts',
    },
    format: 'iife',
    outdir: 'dist',
  }),
  build({
    ...common,
    entryPoints: { popup: 'src/pages/popup.ts', settings: 'src/pages/settings.ts' },
    format: 'esm',
    splitting: true,
    outdir: 'dist',
  }),
  build({ ...common, format: 'iife', entryPoints: ['src/pages/playground.ts'], outdir: 'playground' }),
  copyFile('public/fonts.css', 'playground/fonts.css'),
  copyFile('tests/playground.html', 'playground/index.html'),
  copyFile('tests/fixture.webm', 'playground/fixture.webm'),
]);
