# Testing and verification

**Purpose and scope** · Explain the automated checks, browser suites, evidence flags, and manual verification expected before shipping LENS.  
**Version and status** · 1.0 · Active. `npm run check` verified on 2026-12-25 (Node.js 26.5.0). Browser suites are pending in this environment because Playwright Chromium is not installed.  
**Applicable standards** · [Testing standards](../03-engineering/TESTING-STANDARDS.md), [browser compatibility](../03-engineering/BROWSER-COMPATIBILITY.md), [performance](../03-engineering/PERFORMANCE.md), WCAG 2.2 AA target.  
**Related** · [Code standards](../03-engineering/CODE-STANDARDS.md), [definition of done](../04-governance/DEFINITION-OF-DONE.md), [setup and commands](SETUP-AND-COMMANDS.md).

## 1. Static checks: `npm run check`

Runs `tsc --noEmit` (strict, unused checks) and `node scripts/check.mjs`. The script enforces:

- Exact specification inventory: 4 foundation pages, 12 design-system pages, 6 engineering pages, 6 governance pages, each containing the metadata markers `Purpose and scope`, `Version and status`, `Applicable standards`, and `Related`. The guides in `docs/05-development/` are intentionally outside these counts but still participate in link checking.
- Every relative Markdown link in `AGENTS.md`, `README.md`, and all `docs/**/*.md` resolves to an existing file.
- Every `var(--token)` in `src/**/*.css` and generated token CSS is defined, aside from the documented runtime allowlist (`--progress`, `--dock-left`, `--dock-bottom`, `--dock-inline`, `--menu-room`, `--playback-color`).
- `public/manifest.json` keeps the exact permissions (`activeTab`, `scripting`, `storage`), YouTube-only host permissions, background worker, content script scope, locale setup, and no `externally_connectable` or `web_accessible_resources`.
- `public/_locales/en/messages.json` and `ar/messages.json` have identical key sets, and every `__MSG_*__` key used in the manifest exists in English.
- Every package name in `dependencies` and `devDependencies` appears in backticks in `docs/03-engineering/CODE-STANDARDS.md`.

## 2. Domain suite: `tests/domain.test.mjs`

Run via `npm test` (after a build) or `node --test tests/domain.test.mjs`. The suite bundles TypeScript sources on the fly with esbuild and asserts:

- Preference and message validation: unknown fields and values fall back safely, numeric glass ranges clamp, colors are normalized or rejected, and request parsers accept only known kinds and opaque IDs.
- Seek calculation across finite/gapped `seekable` ranges, clamping, and invalid-range handling.
- Clock and time formatting for hours, unknown durations, and Arabic system language.
- Payload budget against `dist/`: no `playground`, `fixture`, or `.map` files; total size ≤ 300 KiB excluding `*-NOTICES.txt`; `content.js` ≤ 8 KiB; `content.js` + `viewer.js` ≤ 70 KiB. It prints the measured sizes. Run `npm run build` first if invoking this file directly.

## 3. Browser suite: `tests/browser.test.mjs`

Requires Playwright Chromium (`npx playwright install chromium`). `npm test` builds and then runs both suites. The browser suite serves `tests/` on loopback, maps `lens.test` to `127.0.0.1`, launches Chromium with the unpacked `dist/` extension (`channel: 'chromium'`, headless), and intercepts YouTube/TED fixture routes locally—no external network is required.

| Test | Timeout | Coverage |
| --- | --- | --- |
| Unpacked Chrome extension through native action, original media, bilingual options | 75 s | Popup discovery via the real toolbar action and `Extensions.triggerAction`, selected-video identity and parent preservation, 5,000-node scan stress, theater/dock presentation, native fullscreen and Picture-in-Picture, auto-hide and reveal, drag and edge placement, timeline/volume/speed sync, close restoration, Arabic/RTL settings persistence, solid mode, settings and popup surfaces. |
| Toolbar finds authorized embedded videos and opens the bilingual video site directory | 35 s | Same-origin frame discovery, simulated authorized YouTube embed, omission of unauthorized cross-origin and hidden frames, switching documents, directory search in English and Arabic, new-tab opening, compact Arabic focus styling. |
| Playback follows the video clock and coalesces timeline and speed input | 30 s | Live `currentTime`/timeline tracking, coalesced seeking and rate changes, playback state sync. |
| Playground exercises shared controls, compact states and Arabic forced colors | 30 s | Shared dock controls and compact layouts against the local chart/backdrop fixtures, reduced motion, forced-colors Arabic presentation, stripe-contrast checks for glass tint/blur/refraction. |
| YouTube quick-launch stays in the player corner and opens the bilingual viewer | 30 s | `.lens-yt-trigger` placement/rebuild resilience, idle-state interaction and click delivery, English/Arabic/compact variants, keyboard and focus behavior in forced colors with reduced motion, opening and closing the viewer. |

Accessibility assertions run `axe-core` with tags `wcag2a`, `wcag2aa`, `wcag21aa`, and `wcag22aa` and require zero violations. Tests also assert zero `pageerror` events, named controls, focus restoration, absence of extension-font requests from the host page, and screenshot pixel evidence for fullscreen video visibility and glass effects.

## 4. Optional evidence runs

- `LENS_CAPTURE=1 npm test` refreshes reviewed baselines in `docs/assets/screenshots/`: `popup-en-dark.png`, `popup-ar-light.png`, `viewer-en-dark.png`, `viewer-ar-light-390.png`, and `settings-ar-light.png`. Compare changed images for geometry, typography, and glass before keeping them, and update the capture notes in [screenshots](../assets/screenshots/README.md) if the capture environment changes.
- `LENS_MEASURE_PLAYBACK=1 npm test` additionally holds steady playback for 10 seconds during the first browser test, records `longtask` entries via `PerformanceObserver`, asserts there are none, and logs the trace result. Compare against [Performance](../03-engineering/PERFORMANCE.md).
- `npm run playground` serves the design-system page at `http://127.0.0.1:4173` for manual inspection of shared controls outside the extension.

Neither flag changes shipped files except the captures written under `docs/assets/screenshots/`.

## 5. Manual verification before release

Automated checks do not replace real-browser review. Load `dist/` in desktop Chrome and cover:

- English and Arabic UI, including long Arabic copy and mixed-direction titles/times.
- Keyboard-only flow: popup → viewer → timeline/seek → More menu → Escape order; visible focus and logical tab order in both directions.
- Screen reader pass (labels, roles, states, hidden controls removed from navigation) where available; Chrome 120 minimum-version spot check.
- Forced colors, reduced motion, solid (opaque) controls, bright footage, and high zoom.
- Native fullscreen and Picture-in-Picture on real sites, theater fallback and restoration, close/reopen restoration, and detached or replaced media.
- Real YouTube watch and embed pages, plus physical touch input on a touch-capable device.

Record what was exercised, browser version, fixture, and remaining limits in [Browser Compatibility](../03-engineering/BROWSER-COMPATIBILITY.md) and [Performance](../03-engineering/PERFORMANCE.md), summarize user-visible changes in the [Changelog](../04-governance/CHANGELOG.md), and state any pending checks in the handoff. See [Definition of Done](../04-governance/DEFINITION-OF-DONE.md) for release criteria and [Design Review](../04-governance/DESIGN-REVIEW.md) for visual evidence rules.

## Current environment status

- `npm ci` dependencies installed; `npm run check` passed on Node.js 26.5.0.
- `npm run build` output exists in `dist/` and `playground/`.
- `npm test` has not been executed here: Playwright's Chromium binary is not installed in this environment. All five browser tests, axe checks, and the optional measurement flags remain to be run.
- `npm run package` was not run here; it requires the `zip` utility (`/usr/bin/zip` on macOS).
