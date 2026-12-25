# Definition of Done

**Purpose and scope** · Set the minimum release evidence for every LENS change.  
**Version and status** · 1.0 · Active.  
**Applicable standards** · Design Constitution, WCAG 2.2 AA target, Manifest V3.  
**Related** · [Development](FEATURE-DEVELOPMENT.md), [review](DESIGN-REVIEW.md), [testing](../03-engineering/TESTING-STANDARDS.md).

- Verify the user task through the normal entry point and the relevant unavailable, cancellation and retry paths.
- Confirm design-system reuse, English and Arabic parity, theme, layout, focus, and reduced-motion or opacity fallback as applicable.
- Confirm only documented data and permissions are used. Closing or navigating away must restore presentation and dispose of idle work.
- Run type, documentation, token and localization checks and affected tests. Capture browser and performance evidence appropriate to the change.
- Update specifications, decision record and release-facing notes where behavior changes. Preserve notices and a clean extension build.
- Record remaining platform or manual checks explicitly. Never turn an assumption into verification.
