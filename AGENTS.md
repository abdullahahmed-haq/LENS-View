# Working on LENS

LENS is a bilingual (English/Arabic), local-first Chrome Manifest V3 extension (v0.1.5, Chrome 120+) for controlling the video already open on the page. It keeps the original `<video>` and site context, makes common playback actions immediately available, and reveals additional controls on demand. Stack: strict TypeScript, plain DOM and native controls, esbuild, Motion Mini, Lucide icons, bundled IBM Plex fonts; no runtime framework.

Deeper guides: [Setup and commands](docs/05-development/SETUP-AND-COMMANDS.md) · [Project map](docs/05-development/PROJECT-MAP.md) · [Conventions](docs/05-development/CONVENTIONS.md) · [Testing and verification](docs/05-development/TESTING-AND-VERIFICATION.md) · [GitHub workflow](docs/05-development/GITHUB-WORKFLOW.md) · [Documentation index](docs/README.md).

Before any commit, push, merge, tag, or Release, follow the [GitHub workflow](docs/05-development/GITHUB-WORKFLOW.md): push code changes on a topic branch without merging, include a change note, wait for explicit owner approval, merge clean code into `main`, and only then publish a ZIP in Releases.

## Setup and commands

Requires Node.js 22 or newer (`npm ci` once). `npm test` needs Playwright Chromium; `npm run package` needs the `zip` utility.

| Command | Purpose |
| --- | --- |
| `npm run build` | Rebuild `dist/` (unpacked extension) and `playground/`. Bundles only; does not type-check. |
| `npm run check` | `tsc --noEmit` + `scripts/check.mjs`: doc structure/links, token references, manifest, locale parity, dependency documentation. |
| `npx playwright install chromium` | One-time browser install for integration tests. |
| `npm test` | `npm run build` then `node --test tests/*.test.mjs` (domain + Chromium, axe, playground, YouTube). |
| `npm run playground` | Build and serve the design-system playground at `http://127.0.0.1:4173`. |
| `npm run package` | Build and zip `dist/` to `release/lens-<version>.zip`. |

Load `dist/` through `chrome://extensions` → Developer mode → **Load unpacked**, and reload the extension after rebuilding. Edit `src/`, `public/`, `scripts/`, `tests/`, and `docs/`; `dist/`, `playground/`, `release/`, and `test-results/` are generated and git-ignored.

## Project structure

- `src/extension/` — MV3 wiring: `background.ts` (stateless worker), `content.ts` (discovery + one viewer session per document), `viewer.ts` (mounts viewer on demand), `youtube.ts` (in-player trigger), `protocol.ts`, `document-viewer.ts`, `tab-discovery.ts`, `fonts.ts`, `storage.ts`.
- `src/media/` — `discovery.ts` (bounded video scan) and `playback.ts` (seekable ranges, seek, fullscreen/PiP availability).
- `src/viewer/` — `mount.ts` (lifecycle, layout, auto-hide, placement, focus), `theater.ts` (manual-popover theater on the original video), `controls.ts` (dock controls, timeline, volume, speed, More menu), `viewer.css`.
- `src/design-system/` — `dom.ts`, `styles.ts`, `appearance-fields.ts`, `base.css`, `glass.svg`, and `tokens/` (primitives, themes, glass ranges, component roles, generated CSS).
- `src/pages/` — `popup.ts`, `settings.ts`, `video-sites.ts` (33-link bilingual directory), `playground.ts`, `motion.ts`, `pages.css`.
- `src/i18n.ts` (pages/popup/settings copy), `src/i18n-viewer.ts` (viewer + trigger copy, clock/locale helpers), `src/preferences.ts` (types, defaults, normalization).
- `public/` — `manifest.json`, HTML shells, `fonts.css`, `_locales/{en,ar}/messages.json`. `scripts/` — build, check, package, serve. `tests/` — two Node test suites and fixtures. `docs/` — authoritative specs and development guides.

Read the [project map](docs/05-development/PROJECT-MAP.md) for entry points, bundle outputs, message flow, and manifest details.

## Read before changing code

1. Read this file, then [the documentation index](docs/README.md), [Product Vision](docs/01-foundation/PRODUCT-VISION.md), and [Design Constitution](docs/01-foundation/DESIGN-CONSTITUTION.md).
2. Read the relevant design and engineering specifications from the index. For interface work, read [Components](docs/02-design-system/COMPONENTS.md), [Accessibility](docs/02-design-system/ACCESSIBILITY.md), and [Localization and RTL](docs/02-design-system/LOCALIZATION-RTL.md). For extension privileges or media behavior, read [Architecture](docs/03-engineering/ARCHITECTURE.md), [Security and Privacy](docs/03-engineering/SECURITY-PRIVACY.md), and [Browser Compatibility](docs/03-engineering/BROWSER-COMPATIBILITY.md).
3. Read [Feature Development](docs/04-governance/FEATURE-DEVELOPMENT.md) and [Definition of Done](docs/04-governance/DEFINITION-OF-DONE.md). Check the [Decision Log](docs/04-governance/DECISION-LOG.md) before proposing a change to a recorded decision.

## Conventions

- Strict TypeScript with `noUnusedLocals` and `noUnusedParameters`; lower-case kebab-case filenames, camelCase functions, PascalCase types. No `any`, suppression directives, or `console.*` in `src/`.
- Keep Chrome permissions, page discovery, media commands, preferences, and UI in their documented modules (see [Architecture](docs/03-engineering/ARCHITECTURE.md)). Validate values crossing runtime and DOM boundaries: `parseRequest`/`parseBackgroundRequest`, `normalizePreferences`, `readPreferences`, and `sender.id` checks. Re-check connection, ownership, and attempt IDs after every `await`.
- Build DOM with `node()`/`textContent` or `document.createElement`; no `innerHTML`, `eval`, or remote scripts. Use `AbortController`/`AbortSignal` for listeners, timers, observers, and animation, and dispose everything on close, detach, or `pagehide`. Never let stale async callbacks affect a newer scan or viewer.
- Reuse shared components and centralized tokens (`var(--…)` from `src/design-system/tokens/`); use no literal colors, spacing, radii, or durations outside tokens and documented runtime exceptions. Maintain keyboard, responsive, theme, forced-colors, reduced-motion, and opaque-fallback behavior when modifying a shared component, and review all existing consumers. Inputs, selects, and textareas use one border and a clearly visible inset bottom-edge focus indicator without an offset ring, secondary border, or halo.
- Ship English and Arabic together. Mirror interface direction, preserve chronological timelines, isolate mixed-direction titles and times (`<bdi dir="auto">`, LTR clocks/timeline), and use `Intl` for numbers and units. Keep `public/_locales/en|ar/messages.json` keys aligned and every manifest `__MSG_*__` key defined in English.
- Pin dependencies exactly; document each one in [Code Standards](docs/03-engineering/CODE-STANDARDS.md) and add its license notice in `scripts/build.mjs`. Full pattern reference: [Conventions](docs/05-development/CONVENTIONS.md).

## Do / Don't

Do:
- Preserve the original video element, its parent, and host context. Restore owned styles, popover state, and focus on close; keep media playing or paused as the user left it.
- Activate page access only from the explicit toolbar action or the YouTube player trigger. Keep preferences local in `chrome.storage.local`; keep the manifest at `activeTab`, `scripting`, `storage` plus YouTube-origin host access.
- Keep playback code out of scans: `content.js` handles discovery; `viewer.js` is injected only for the selected document. Respect payload budgets: ≤ 300 KiB total excluding `THIRD-PARTY-NOTICES.txt`, `content.js` ≤ 8 KiB, `content.js` + `viewer.js` ≤ 70 KiB.
- Measure against [Performance](docs/03-engineering/PERFORMANCE.md), clean up on close or detach, and use [Testing Standards](docs/03-engineering/TESTING-STANDARDS.md) for automated and browser coverage.
- Routine changes (reusing tokens/components, fixing defects, adding localized labels) can proceed autonomously. Design-system evolution needs rationale, specification updates, and regression evidence. Foundational brand, font, icon, material, color, motion, and interaction changes require explicit owner approval.
- Follow the [GitHub workflow](docs/05-development/GITHUB-WORKFLOW.md): push each code change on a topic branch with a change note and wait for owner approval before merging into `main` or creating a Release.
- A change is done after verification, bilingual review, documentation synchronization, and decision logging where applicable. State any browser or accessibility checks still pending.

Don't:
- Don't collect browsing history, media URLs, video frames, or telemetry; don't log page data or add remote services.
- Don't clone or reparent the original video for theater; let the manual-popover path fail over to the contextual dock. Don't bypass DRM, CORS, sandboxing, permissions policy, or a disabled native fullscreen/PiP capability.
- Don't add `web_accessible_resources` or `externally_connectable`; fonts are read by the popup/worker and passed as bytes into the selected document's isolated world, then removed on close.
- Don't edit generated `dist/`, `playground/`, `release/`, or `test-results/`; don't add dependencies without pinning, documenting, and licensing them.
- Don't hardcode translated copy, LTR-only spacing, or visual values outside tokens.

## Testing and verification

1. `npm run check` — types, docs, tokens, manifest, locale parity, dependency docs. Verified on Node.js 26.5.0 (2026-12-25).
2. `npx playwright install chromium` — once per machine.
3. `npm test` — builds, then runs `tests/domain.test.mjs` (validation, seek ranges, clocks, payload budgets) and `tests/browser.test.mjs` (toolbar/embedded discovery, theater/fullscreen/PiP, auto-hide, drag/placement, playback sync, bilingual settings/viewer, axe, playground, YouTube trigger). **Pending here:** Chromium is not installed, so browser tests have not been run in this environment.
4. Optional evidence runs: `LENS_CAPTURE=1 npm test` refreshes reviewed captures in `docs/assets/screenshots/`; `LENS_MEASURE_PLAYBACK=1 npm test` logs the 10-second steady-playback long-task trace.
5. Manual checks before release: load `dist/` in desktop Chrome, exercise English and Arabic, keyboard-only tab/seek/Escape order, a screen reader where available, forced colors, reduced motion, solid controls, real YouTube watch/embed pages, and physical touch. Record results in [Browser Compatibility](docs/03-engineering/BROWSER-COMPATIBILITY.md), [Performance](docs/03-engineering/PERFORMANCE.md), and the [Changelog](docs/04-governance/CHANGELOG.md).

See [Testing and verification](docs/05-development/TESTING-AND-VERIFICATION.md) for test coverage, environment flags, and evidence locations.
