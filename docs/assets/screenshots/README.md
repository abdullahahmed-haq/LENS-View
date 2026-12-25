# Screenshot baselines

**Purpose and scope** · Store reviewed captures of implemented LENS surfaces.  
**Version and status** · 1.0 · Active.  
**Applicable standards** · WCAG 2.2 AA target, Chromium visual review.  
**Related** · [Design review](../../04-governance/DESIGN-REVIEW.md).

Capture actual browser output using local fixtures and neutral sample titles. Name files by surface, locale, theme, and viewport where relevant. Record browser version and the fixture for reproducibility. A captured baseline still needs functional and accessibility evidence.

## Popup, settings, and unreleased viewer baselines

Captured on Chromium 159.0.8154.6 with the local Coastal Light fixture. The updated dark viewer shows the circular Play/Pause treatment, balanced presentation actions, and slimmer timeline over the refracting bevel at the default 10px blur. The narrow viewer shows the same timeline and primary button with opaque controls below the short video. The capture procedure uses the unpacked extension and its native toolbar action. The popup and settings captures are from 0.1.5. The Arabic narrow viewer capture predates the fixed LTR playback controls and should be refreshed with `LENS_CAPTURE=1` when Chromium is available.

| Surface | Capture |
| --- | --- |
| Popup, English dark | [Popup](popup-en-dark.png) |
| Popup, Arabic light | [Popup RTL](popup-ar-light.png) |
| Viewer over video, English dark | [Viewer at 1120 × 740](viewer-en-dark.png) |
| Viewer below short video, Arabic light | [Viewer at 390 × 680](viewer-ar-light-390.png) |
| Settings, Arabic light | [Settings RTL](settings-ar-light.png) |

Run `LENS_CAPTURE=1 npm test` to refresh the files for review. Ordinary tests leave these captures in place and check popup width, compact dock position, keyboard focus and material behavior.
