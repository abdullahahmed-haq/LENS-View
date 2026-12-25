# Contributing

**Purpose and scope** · Prepare changes for review without introducing inconsistent conventions.  
**Version and status** · 1.0 · Active.  
**Applicable standards** · Strict TypeScript, locked npm builds and Chrome MV3.  
**Related** · [Development](FEATURE-DEVELOPMENT.md), [testing](../03-engineering/TESTING-STANDARDS.md), [changelog](CHANGELOG.md).

Start with AGENTS.md and the docs for the surfaces you will change. Use the root README for package and browser commands. Keep changes focused and include the reason, user-visible behavior, and verification evidence in a review. Attach before/after captures for significant UI work. Follow the owner approval boundary for foundational changes. Log architectural rationale and release-facing behavior where applicable.

Keep production dependencies intentional, pinned, and documented. Use the shared playground to exercise reusable controls with English, Arabic and solid skins before touching detection. Preserve additive upgrades for old settings. If local behavior differs from the specification, establish which rule should change and update the evidence and source in the same change.
