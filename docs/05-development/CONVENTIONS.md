# Conventions

**Purpose and scope** · Summarize the implementation patterns and guardrails reviewers expect in LENS source.  
**Version and status** · 1.0 · Active; the linked specifications remain authoritative.  
**Applicable standards** · Strict TypeScript, native DOM, Chrome Manifest V3, WCAG 2.2 AA target, Unicode bidi.  
**Related** · [Code standards](../03-engineering/CODE-STANDARDS.md), [architecture](../03-engineering/ARCHITECTURE.md), [localization](../02-design-system/LOCALIZATION-RTL.md), [design tokens](../02-design-system/DESIGN-TOKENS.md), [project map](PROJECT-MAP.md).

## TypeScript and modules

- `strict` plus `noUnusedLocals` and `noUnusedParameters`. Use lowercase kebab-case filenames (`tab-discovery.ts`, `appearance-fields.ts`), camelCase functions, and PascalCase types.
- Keep `any`, `@ts-ignore`/`@ts-expect-error`, and `console.*` out of `src/`; the current source has none. esbuild strips types without checking, so run `npm run check` for `tsc --noEmit`.
- Use plain DOM and native form controls. Create elements with `node()` from `src/design-system/dom.ts` (or `document.createElement`), insert text with `textContent` or `bdi`, and never use `innerHTML`, `eval`, or remote scripts.
- Import only the Lucide glyphs you use (`lucide-static/icons/*.svg`); the build plugin normalizes them. CSS is imported as text, minified by esbuild, and installed with `installStyles()` as a constructable stylesheet; import SVG assets through the `*.svg` text loader (`src/assets.d.ts`).

## Data boundaries and async safety

- Parse everything crossing a runtime boundary. `protocol.ts` accepts only the known `kind` values and validates opaque IDs with `^[0-9a-z-]{1,80}$`; `readPreferences()` runs `normalizePreferences()` on every read; message handlers ignore senders whose `sender.id !== chrome.runtime.id`.
- Treat media state and page text as untrusted. `get()` returns a video only when it is still connected to the current document; `playback.ts` clamps requests to `seekable` ranges and skips invalid ranges; `discovery.ts` bounds the walk (10,000 nodes, 80 candidates, 16 results) and keeps opaque IDs in `WeakMap`/`WeakRef` maps.
- Re-check identity after every `await`: cancellation and ownership signals in `mount.ts`, stale-open protection (`latestOpen`) in `content.ts`, attempt/session IDs in `fonts.ts`, and current-document checks in `document-viewer.ts` and `tab-discovery.ts`.
- Keep privileged access narrow. Only `storage.ts` touches `chrome.storage.local`; the service worker is stateless and owns only `lens.youtube.toggle`; scanning never injects `viewer.js` — `ensureViewer()` injects it only when opening the selected document with `needs-viewer`.

## Lifecycle and cleanup

- Tie every listener, timer, observer, rAF, and animation to an `AbortController`/`AbortSignal`; abort on close, detach, or `pagehide`. Disconnect observers and cancel animation frames in `abort` handlers or teardown code. Built-in controls (for example `video.play()`, `requestFullscreen()`, `showPopover()`) can reject; handle failure with a localized status instead of throwing.
- Preserve the page's original video: no cloning or reparenting. Only mutate attributes/styles you own, record prior values, and restore them on teardown (player popover state, inline styles, focus). Keep playback paused/playing as the user left it.
- Register bundled fonts into the target document's isolated world as bytes, scoped to a session, and delete the `FontFace` objects when that session ends.

## Tokens and shared UI

- Define values once in `src/design-system/tokens/` (primitives, themes, glass ranges, component roles) and consume them as `var(--token)` in shared CSS. `scripts/check.mjs` fails on undefined tokens; literal fallbacks and color literals are limited to the documented allowlist (`--progress`, `--dock-*`, `--menu-room`, `--playback-color`) and runtime theme/motion setup.
- Reuse `button`, `iconButton`, `selectField`, `toggleField`, `range`, `node`, and other factories from `dom.ts` rather than hand-building controls. Changes to shared components require updating [Components](../02-design-system/COMPONENTS.md) and reviewing all consumers (viewer, popup, settings, playground, YouTube trigger).
- Keep the input focus treatment singular: one border plus a visible inset bottom-edge focus indicator, no offset ring, secondary border, or halo. Maintain visual, keyboard, forced-colors, reduced-motion, and opaque fallbacks.
- Motion lives in tokens (`enterEase`, `retreatEase`, `primitives['motion-*']`) using `motion/mini`; skip or collapse motion under `prefers-reduced-motion: reduce` and leave no inline styles behind.

## Bilingual and RTL

- Add every user-facing string to both dictionaries (`src/i18n.ts` for pages/settings/popup, `src/i18n-viewer.ts` for viewer and trigger) and to `public/_locales/en|ar/messages.json` when it belongs to the manifest. `npm run check` enforces key parity and manifest key presence.
- Set `lang` and `dir` from preferences/localization (`applyPreferences`, `viewerTranslation`). Mirror interface spacing with logical properties outside the fixed playback controls; preserve the same physical playback dock order, LTR timelines, and More anchor in Arabic and English while localized copy follows locale direction; preserve the player's native direction; wrap mixed-direction titles and times with `<bdi dir="auto">` and LTR clocks (`clock()`, `spokenTime()`, `numberLabel()`).
- Format numbers and times with `Intl` and the active locale; do not concatenate translated fragments or hardcode English order.

## Dependencies and documentation

- Pin exact versions in `package.json` (no ranges), document each dependency in [Code Standards](../03-engineering/CODE-STANDARDS.md) inside backticks, and add its license text to `THIRD-PARTY-NOTICES.txt` generation in `scripts/build.mjs`.
- When behavior, tokens, components, permissions, budgets, or verification change, update the relevant specification and [Decision Log](../04-governance/DECISION-LOG.md), then run `npm run check`.
