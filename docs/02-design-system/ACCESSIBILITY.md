# Accessibility

**Purpose and scope** · Define interaction and visual acceptance in extension and in-page surfaces.  
**Version and status** · 1.0 · Active acceptance target.  
**Applicable standards** · [WCAG 2.2](https://www.w3.org/TR/WCAG22/) AA and [ARIA APG](https://www.w3.org/WAI/ARIA/apg/).  
**Related** · [Interaction](INTERACTION-PATTERNS.md), [localization](LOCALIZATION-RTL.md), [testing](../03-engineering/TESTING-STANDARDS.md).

Use visible labels and native controls. Name icon controls, update action labels as state changes, and expose toggle or expanded state with the appropriate ARIA attribute. Use a range with a value text for seek and volume. Provide alternative clicks and keys for drag tasks. Preserve host captions and text tracks by targeting the original video.

Typical buttons use a visible 2px keyboard outline. Inputs, selects, and textareas use a single border and a 2px inset bottom-edge focus treatment with a visible border color change. In forced colors use the system highlight and preserve the inset with a logical bottom border thickness when shadows are unavailable. Keep focus visible and unblocked by sticky chrome, and do not fade a focused dock. The programmatic viewer container used for keyboard entry does not paint a container outline; focus remains visible on each native control. Use visible focus for every locale, theme and fallback.

Use live regions for meaningful errors and status, without announcing every time update. Keep at least 24px interaction targets and prefer 44px. At 320 CSS pixels and 200% zoom retain readable labels and keyboard access. Test pointer, keyboard, reduced motion, forced colors, solid materials, and a desktop screen reader when validating an affected flow. Automated checks are one source of evidence and manual labels, focus, order, and target checks remain part of review.
