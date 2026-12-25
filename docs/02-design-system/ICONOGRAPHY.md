# Iconography

**Purpose and scope** · Standardize action glyphs and custom vector usage.  
**Version and status** · 1.0 · Active.  
**Applicable standards** · Lucide ISC and inherited Feather MIT notices, SVG, WCAG 2.2.  
**Related** · [Components](COMPONENTS.md), [localization](LOCALIZATION-RTL.md), [research](../assets/references/README.md).

Use a bundled named subset of Lucide. Its transport, size, and outline geometry give stable optical weight in small buttons. Tabler was evaluated for breadth and Heroicons for solid variants; Lucide offered cohesive transport and presentation controls within one outline system. Keep upstream notices with the bundled extension. The aperture is separate brand artwork.

Use a 24-unit grid and round 2-unit strokes, with 18px default, 20px major and 24px primary transport icons. Center the visual mass, and use stable box sizes for state changes. A filled triangle can signal primary playback at 24px; preserve the state label when replacing play with pause. Avoid filled variants for hover-only effects. Swap state on confirmed media events. Any small animation uses the standard short duration and reduced-motion fallback.

Use `currentColor`, a viewBox, and decorative SVG semantics within named controls. A custom SVG needs a catalog rationale and must avoid remote or executable content. Mirror arrows expressing UI reading order. Keep playback, timeline, volume, fullscreen, window, and the aperture geometries stable in both locales.
