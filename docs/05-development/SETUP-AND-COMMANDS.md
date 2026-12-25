# Setup and commands

**Purpose and scope** · Give the practical local workflow for installing, building, checking, testing, packaging, and running the playground.  
**Version and status** · 1.0 · Active. `npm run check` passed on Node.js 26.5.0 on 2026-12-25; browser tests are pending (see [testing](TESTING-AND-VERIFICATION.md)).  
**Applicable standards** · Node.js 22+, npm lockfile, esbuild, Chrome Manifest V3.  
**Related** · [Project map](PROJECT-MAP.md), [conventions](CONVENTIONS.md), [testing](TESTING-AND-VERIFICATION.md), [contributing](../04-governance/CONTRIBUTING.md).

## Requirements

- Node.js 22 or newer (`engines.node` in `package.json`); dependencies are pinned in `package-lock.json`.
- Playwright Chromium (`npx playwright install chromium`), needed only for `npm test`.
- The `zip` command-line utility, needed only for `npm run package`.

## Install and iterate

```sh
npm ci
npm run check
npm run build
```

Load `dist/` in desktop Chrome through `chrome://extensions` → enable **Developer mode** → **Load unpacked**. After changing source, rerun `npm run build` and reload the extension (and refresh the test page) before retrying. For design-system work, run `npm run playground` and open `http://127.0.0.1:4173` instead of reloading the extension.

## Commands

| Command | What it runs and produces |
| --- | --- |
| `npm run build` | `node scripts/build.mjs`. Deletes and regenerates `dist/` and `playground/`. Copies `public/` to `dist/`, copies the four Plex font subsets, writes `THIRD-PARTY-NOTICES.txt`, rasterizes the 16/32/48/128 app icons from `docs/assets/brand/aperture-app.svg`, compiles imported CSS to text, and bundles all entries with esbuild. It does not type-check. |
| `npm run check` | `tsc --noEmit` followed by `scripts/check.mjs`. The script checks documentation section counts and metadata markers, internal links in `AGENTS.md`, `README.md`, and every doc, CSS `var(--…)` references against generated tokens plus a runtime allowlist, manifest permissions/background/content script/external access, English/Arabic locale key parity, manifest `__MSG_*__` keys, and that every dependency is documented in `docs/03-engineering/CODE-STANDARDS.md`. |
| `npm test` | `npm run build` then `node --test tests/*.test.mjs` (domain and Playwright Chromium suites). Requires Playwright Chromium. |
| `npm run playground` | `npm run build` then `node scripts/serve.mjs`, serving `playground/` on `http://127.0.0.1:4173` (loopback only, with Range support for the fixture video). |
| `npm run package` | `npm run build` then `node scripts/package.mjs`, zipping `dist/` to `release/lens-<manifest version>.zip` with `zip -X`. |

`npx playwright install chromium` installs the browser separately; no npm script wraps it.

## Outputs and generated files

| Path | Contents |
| --- | --- |
| `dist/` | Unpacked extension. IIFE bundles `content.js`, `viewer.js`, `youtube.js`, `background.js`; ESM `popup.js` and `settings.js` plus a shared chunk; HTML shells, manifest, `_locales/`, `fonts/`, `icons/`, `THIRD-PARTY-NOTICES.txt`. |
| `playground/` | Development-only page: `playground.js`, `index.html` (copied from `tests/playground.html`), `fixture.webm`, `fonts/`, `fonts.css`. Never referenced by the manifest. |
| `release/` | Packaged ZIP archives. |
| `test-results/`, `.playwright-cli/` | Local test artifacts. |

`node_modules/`, `dist/`, `playground/`, `release/`, `.playwright-cli/`, and `test-results/` are listed in `.gitignore`. Edit source files only.

## Configuration files

- `package.json` — scripts, exact dependency versions, `engines.node >= 22`, `"type": "module"`.
- `tsconfig.json` — `strict`, `noUnusedLocals`, `noUnusedParameters`, ES2022 + DOM libraries, bundler module resolution, `noEmit`, `types: ["chrome"]`, `include: ["src"]`.
- `public/manifest.json` — Manifest V3 source of truth; `scripts/build.mjs` copies it into `dist/` unchanged.
