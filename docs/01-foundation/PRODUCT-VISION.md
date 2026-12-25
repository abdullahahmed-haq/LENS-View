# Product vision

**Purpose and scope** · Define LENS and evaluate proposed changes across the Chrome extension.  
**Version and status** · 1.0 · Active.  
**Applicable standards** · Chrome permissions model, WCAG 2.2 AA target.  
**Related** · [Constitution](DESIGN-CONSTITUTION.md), [development](../04-governance/FEATURE-DEVELOPMENT.md).

LENS gives viewers one familiar, keyboard-accessible way to control video across the web. It serves people who watch lessons, demonstrations, talks, and entertainment, especially those who switch between players or prefer Arabic interfaces. Its position is a user-invoked playback layer for media already open in Chrome.

- Open LENS on the current page, recognize videos in the page and accessible embedded players, and select one without starting playback.
- Seek through a recording, replay a short passage, change speed or volume, and return to viewing with minimal screen coverage.
- Use fullscreen and browser-managed Picture-in-Picture where the selected video allows them.
- Open video sites from a built-in bilingual directory with direct links.
- Keep a local language, appearance, contrast, and control-visibility preference across sessions.

The personality is precise, quiet, and direct. Prioritize reliable discovery and safe teardown, then transport controls and bilingual parity, then browser presentation modes and optical refinement. Expand support only when site compatibility and user control can be demonstrated. Long-term candidates include improved handling of authorized frames and additional accessible media controls.

Non-goals include video downloads, media extraction, DRM or permission circumvention, user accounts, recommendations, watch history, and replacing site players. A feature qualifies when it advances an existing viewing task, fits explicit activation and local processing, works in both languages, and can ship with a reliable capability fallback.
