# Design Constitution

**Purpose and scope** · Resolve decisions across product, design and engineering.  
**Version and status** · 1.0 · Active.  
**Applicable standards** · Chrome permission and policy boundaries, WCAG 2.2 AA target.  
**Related** · [Vision](PRODUCT-VISION.md), [feature governance](../04-governance/FEATURE-DEVELOPMENT.md), [decisions](../04-governance/DECISION-LOG.md).

Resolve conflicts in this order.

1. Security, privacy, and user control
2. Functional reliability
3. Accessibility
4. Performance and responsiveness
5. Visual consistency
6. Motion quality
7. Decorative sophistication

A glass surface becomes opaque when contrast is uncertain. The original player remains intact even when that limits viewer presentation. Chrome decides whether an element can enter fullscreen or Picture-in-Picture. Explicitly requested playback actions may affect the original media and must remain reversible where the platform allows.

Foundational rules include local activation, preservation of host media, bilingual parity, the aperture identity, approved font and icon families, indigo-neutral colors, material layering, and the motion and interaction language. Changing any of these as a baseline requires explicit owner approval. Component variants, translation wording, optical tuning within existing tokens, and capability improvements may evolve after the appropriate review. Keep decisions and source aligned with the current specification.
