# Code standards

**Purpose and scope** · Set implementation and review rules for TypeScript, DOM, CSS and dependencies.  
**Version and status** · 1.0 · Active.  
**Applicable standards** · Strict TypeScript, native DOM semantics, npm lockfiles.  
**Related** · [Architecture](ARCHITECTURE.md), [tokens](../02-design-system/DESIGN-TOKENS.md), [testing](TESTING-STANDARDS.md).

Use `strict` TypeScript and named, narrow domain types. Use lower-case kebab file names, camelCase functions and PascalCase interfaces and component functions. Unknown values are parsed at storage and message boundaries. Prefer immutable state snapshots and keep `HTMLVideoElement` authority in the media adapter. Properties computed from a video cannot become trusted commands without checking their bounds at time of use. Catch browser failures close to their boundary and translate once in UI.

Use native DOM creation and `textContent` for external strings. Keep generated CSS scoped to extension pages or shadow DOM. Model permissions in the manifest and avoid remote script imports or eval. Keep dependencies pinned with a lockfile. Document each dependency and license when shipped. Prefer platform APIs over packages when behavior remains readable. Use AbortSignal or a disposer for event listeners, timers, observers and native mode listeners. Never let a stale async callback affect a newer viewer.

### Dependencies

| Package | Role |
| --- | --- |
| `@fontsource/ibm-plex-sans`, `@fontsource/ibm-plex-sans-arabic` | Ship four local font subsets and their OFL notices. |
| `lucide-static` | Ship only imported SVG glyphs and the ISC and MIT notices. |
| `motion` | Bundle Motion Mini for viewer and extension-page transitions with local MIT license notices. |
| `typescript`, `@types/chrome` | Strict compiler and Chrome declarations, development only. |
| `esbuild`, `@resvg/resvg-js` | Bundle JavaScript, CSS and icon sources and rasterize the brand master, development only. |
| `playwright`, `axe-core` | Chromium integration and automated accessibility checks, development only. |
