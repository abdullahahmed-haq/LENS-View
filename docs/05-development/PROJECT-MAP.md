# Project map

**Purpose and scope** · Locate LENS modules, entry points, message flow, and generated outputs.  
**Version and status** · 1.0 · Active.  
**Applicable standards** · Chrome Manifest V3, strict TypeScript, esbuild.  
**Related** · [Architecture](../03-engineering/ARCHITECTURE.md), [setup and commands](SETUP-AND-COMMANDS.md), [conventions](CONVENTIONS.md), [security and privacy](../03-engineering/SECURITY-PRIVACY.md).

## Top-level layout

| Path | Role |
| --- | --- |
| `src/` | TypeScript and CSS sources for the extension, viewer, design system, and playground. |
| `public/` | Static extension files copied into `dist/`: `manifest.json`, `popup.html`, `settings.html`, `fonts.css`, `_locales/{en,ar}/messages.json`. |
| `scripts/` | Node tooling: `build.mjs`, `check.mjs`, `package.mjs`, `serve.mjs`. |
| `tests/` | `domain.test.mjs`, `browser.test.mjs`, and local fixtures (`fixture.html`, `fixture.webm`, `playground.html`, `coastal-light.svg`); frame fixtures are fulfilled at runtime by `browser.test.mjs`. |
| `docs/` | Authoritative specifications ([index](../README.md)), brand assets, screenshots, and the development guides in `05-development/`. |
| `dist/`, `playground/`, `release/`, `test-results/` | Generated or local-only outputs; ignored by `.gitignore`. |

## Source modules

| Area | Modules | Responsibility |
| --- | --- | --- |
| Extension wiring | `src/extension/background.ts`, `content.ts`, `viewer.ts`, `youtube.ts`, `protocol.ts`, `document-viewer.ts`, `tab-discovery.ts`, `fonts.ts`, `storage.ts` | MV3 entry points and messaging. `content.ts` registers once per document, owns discovery and the single viewer session, and guards stale opens (`latestOpen`). `viewer.ts` only assigns `lensMountViewer`. `background.ts` is stateless and routes `lens.youtube.toggle` from the sender's document. `document-viewer.ts` sends with `documentId` and lazily injects `content.js` or `viewer.js`. `tab-discovery.ts` probes Chrome-authorized frames with `chrome.scripting.executeScript` and caps scans at 24 documents and 16 videos. `fonts.ts` reads bundled WOFF2 bytes and registers/deletes `FontFace` objects in the selected document's isolated world. `storage.ts` reads, writes, and watches `chrome.storage.local` key `preferences`. |
| Media | `src/media/discovery.ts`, `playback.ts` | `createDiscovery()` walks `document` and reachable open shadow roots (≤ 10,000 nodes, ≤ 80 candidates, ≤ 16 results), ranks visible/playing/area videos, keeps opaque IDs in a `WeakMap` and `WeakRef` map, and returns `VideoDescriptor[]`. `playback.ts` exports `seekStep` (10 s), `rateOptions` (0.5–3), range helpers (`readRanges`, `nearestTime`, `seek`), and fullscreen/PiP capability checks. |
| Viewer | `src/viewer/mount.ts`, `theater.ts`, `controls.ts`, `viewer.css` | `mountViewer()` owns the closed-shadow `lens-layer` host, layout, 2.4-second idle auto-hide, drag plus click/arrow-key placement, Escape order, focus containment/restoration, fullscreen on `document.documentElement`, and full teardown. `theater.ts` promotes the original video with manual popovers and a scrim/opaque fullscreen curtain without reparenting; when promotion fails the dock stays contextual. `controls.ts` builds the transport/timeline/volume/speed/More menu, coalesces seeks and speed changes on one animation-frame scheduler, and reports localized errors. |
| Design system | `src/design-system/dom.ts`, `styles.ts`, `appearance-fields.ts`, `tokens/*.ts`, `base.css`, `glass.svg` | Shared DOM factories, icons, and brand; constructable stylesheet installation; appearance slider fields; generated token CSS (`tokens/index.ts`); raw primitives; light/dark/forced themes; glass ranges/defaults (blur 0–24 default 10; tint 0–100 default 20; refraction 0–100 default 60); layout constants; SVG refraction filter. |
| Pages | `src/pages/popup.ts`, `settings.ts`, `video-sites.ts`, `playground.ts`, `motion.ts`, `pages.css` | Popup scan/results/open flow; settings sections (appearance, playback, video sites, help) with serialized saves; 33-link bilingual directory with normalized search; dev playground; Motion Mini content reveal; page styles. |
| Shared | `src/i18n.ts`, `src/i18n-viewer.ts`, `src/preferences.ts`, `src/assets.d.ts` | English/Arabic dictionaries, `preferredLocale`, `clock`, `numberLabel`, `spokenTime`, `launchLabels`; preference interface, defaults, normalization, and `applyPreferences`; CSS/SVG module declarations. |

## Entry points and build outputs

| esbuild entry | Output | Loaded by |
| --- | --- | --- |
| `src/extension/content.ts` | `dist/content.js` (IIFE) | Injected on demand by the popup or service worker via `chrome.scripting.executeScript`; owns discovery and the viewer session. |
| `src/extension/viewer.ts` | `dist/viewer.js` (IIFE) | Injected only into the selected document when `openInDocument()` gets `needs-viewer`. |
| `src/extension/youtube.ts` | `dist/youtube.js` (IIFE) | Manifest content script on `https://www.youtube.com/*` and `https://www.youtube-nocookie.com/*`, `document_idle`, all frames. |
| `src/extension/background.ts` | `dist/background.js` | Manifest service worker (`type: "module"`). |
| `src/pages/popup.ts` | `dist/popup.js` + shared chunk (ESM) | `dist/popup.html` (browser action popup). |
| `src/pages/settings.ts` | `dist/settings.js` + shared chunk (ESM) | `dist/settings.html` (options page, opens in a tab). |
| `src/pages/playground.ts` | `playground/playground.js` (IIFE) | Development playground only. |

## Runtime flow

- **Toolbar:** `popup.ts` queries the active tab and calls `scanTab()`, which probes Chrome-authorized frames (`probeDocument`), lazily injects `content.js`, and sends `lens.scan`. Results are capped at 16 videos with embedded/hidden/unapproved frames omitted. Selecting a row calls `openInDocument()` with `lens.open`; the popup installs bundled fonts for the returned `fontSession`, closes any other LENS viewers in the scanned documents, and closes itself.
- **YouTube trigger:** `youtube.ts` mounts `.lens-yt-trigger` as the first child of `.html5-video-player` with scoped adopted styles, tracks player/masthead changes via `MutationObserver` and `ResizeObserver`, and sends `lens.youtube.toggle` to `background.ts`, which toggles the viewer in the sender's document and installs fonts for a new viewer.
- **Viewer:** `mountViewer()` creates the closed shadow root, calls `promote()` to improve the original video to a manual popover with a curtain, builds the dock with `createControls()`, and ties every listener, timer, observer, and animation to one `AbortController`. Closing aborts that controller, restores player styles and popover state, removes `lens-layer`, restores focus, and deletes the session's registered fonts.
- **Preferences:** `preferences.ts` normalizes every field; `storage.ts` is the only module that touches `chrome.storage.local`. UIs read once and watch for changes; `applyPreferences()` sets `lang`, `dir`, `data-theme`, `data-opaque`, `data-clear-glass`, and runtime CSS properties on the root.

## Manifest and permissions

- `manifest_version` 3, name LENS, version 0.1.5, `minimum_chrome_version` 120, `default_locale` en.
- `permissions`: `activeTab`, `scripting`, `storage`. `host_permissions`: `https://www.youtube.com/*`, `https://www.youtube-nocookie.com/*` only.
- `background`: service worker `background.js` with `type: "module"`. `content_scripts`: `youtube.js` on both YouTube origins, `run_at: "document_idle"`, `all_frames: true`.
- `action`: default popup `popup.html`, title and icon from `_locales` and `icons/`. `options_ui`: `settings.html`, `open_in_tab: true`.
- No `externally_connectable` and no `web_accessible_resources`; `scripts/check.mjs` asserts the permission, background, content script, and absence checks.
