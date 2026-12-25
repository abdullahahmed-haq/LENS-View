# Testing standards

**Purpose and scope** · Define evidence for shipping and regression review.  
**Version and status** · 1.0 · Active.  
**Applicable standards** · Chrome extension integration, WCAG 2.2 AA review.  
**Related** · [Performance](PERFORMANCE.md), [design review](../04-governance/DESIGN-REVIEW.md), [done](../04-governance/DEFINITION-OF-DONE.md).

Run type checks, token resolution and doc links, dictionary parity, and verify the packaged manifest, dependency allowlist and absence of playground assets. Add targeted coverage for finite/live media ranges, storage parsing, stale identifiers, and all state changes that could damage the original video. Exercise actual unpacked extension messaging under Chromium with local fixtures. Check no-video, multiple video, video removal, retry, close restoration, RTL, solid controls and keyboard seek. Verify native fullscreen and PiP where desktop automation supports them, and explicitly record anything requiring manual Chrome testing.

Use deterministic local media and neutral fixture content. Capture significant surfaces at fixed zoom and viewport with locale and theme reported. Compare baseline images for geometry and typography changes, and use browser accessibility assertions for accessible names and focus. Pair automated checks with a manual review of tab order, long Arabic copy, bright footage, focus, forced colors and relevant device input. Keep testing artifacts out of the shipped extension. Use trace and size targets from Performance.
