# Design tokens

**Purpose and scope** · Define the canonical machine-readable token model and generated cascade.  
**Version and status** · 1.0 · Active.  
**Applicable standards** · TypeScript strict, CSS custom properties.  
**Related** · [Colors](COLORS.md), [geometry](SHAPES-AND-SPACING.md), [motion](MOTION-SYSTEM.md).

Own the canonical CSS values in typed source under `src/design-system/tokens/`. Keep primitive colors, spacing, radii, durations, opacity, and lengths separate from semantic themes and component roles. Semantic names describe intent such as page, muted, accent, surface, focus and scrim. Component roles bind to aliases for button size, dock padding, menu radius, slider track and settings navigation width. The build emits scoped CSS from the token source for both extension documents and the isolated viewer. Consumers reference those variables directly.

All static appearance values belong to the tokens or a documented material recipe. Technical exceptions include offscreen screen-reader clipping, native layout resets, z-order registration, percentage position from media or layout geometry, and legacy platform sprite coordinates. Theme and variant values may change through the contribution workflow. Validate every `var(--…)` reference against generated declarations and an explicit runtime-property allowlist. Keep documentation values and both themes synchronized.

The viewer uses a fixed 16 CSS pixel type unit to isolate typography from the host page root font size. Browser zoom still applies. The runtime variables express media progress, viewer geometry, and local appearance settings. The optional `--playback-color` carries a validated six-digit sRGB hex color.
