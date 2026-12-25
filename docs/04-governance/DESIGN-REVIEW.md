# Design review

**Purpose and scope** · Required visual and interaction evidence for significant UI changes.  
**Version and status** · 1.0 · Active.  
**Applicable standards** · WCAG 2.2 AA target, Chromium screenshot comparison.  
**Related** · [Components](../02-design-system/COMPONENTS.md), [screenshots](../assets/screenshots/README.md), [done](DEFINITION-OF-DONE.md).

Capture the existing and changed surfaces using the same content, theme, viewport, zoom, and browser version. For the viewer include a visually busy and a light frame. Review aperture use, glyph weight, English and Arabic metrics, RTL order, spacing and geometry, color and type hierarchy, glass opacity, motion, focus, and state changes. Include compact widths, reduced motion and opacity fallback. Check clipping, focus restoration, native range access, and Performance budgets.

Use reproducible captures of the implemented popup, theater, settings, and important error states. Store reviewed baselines with their fixture, locale and browser version under `assets/screenshots`. Resolve unexplained changes before updating a baseline. Capture entry and exit behavior as a trace or recording when static frames cannot explain the change. Document color or capability limitations in the relevant specs.
