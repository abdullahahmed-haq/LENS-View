# Responsive design

**Purpose and scope** · Adapt the popup, settings and viewer to different viewports and zoom.  
**Version and status** · 1.0 · Active.  
**Applicable standards** · WCAG 2.2 Reflow, Resize Text, Target Size.  
**Related** · [Geometry](SHAPES-AND-SPACING.md), [accessibility](ACCESSIBILITY.md).

Plan for 320px width, 200% zoom, and short extension popups. Request a 380px intrinsic width from the Chrome toolbar popup. Cap the results list at 306px with vertical scrolling so the action area stays available. Avoid viewport-relative popup dimensions that let Chrome's initial measuring window collapse the content. Settings uses a readable centered layout and primary navigation drops above content on small windows. Allow multiline labels and separate text and fields if their combined min-content width no longer fits. Use logical gaps and padding.

Center the selected video in theater with aspect ratio intact and a viewport inset proportional to screen size with a 12px minimum. Use the same dock under the video where overlapping would obscure a short frame. In inline mode anchor to a visible video edge or fall back to the viewport lower edge. Below 440px, move secondary actions into the options menu and keep mute, playback, options, and seek. Keep the duration and elapsed time on one line around a flexible timeline. Use media time ratios as unitless values from the active range. Validate Arabic, narrow and short viewports with the same priority as wide English.

After repositioning, keep the dock within the viewport when it resizes. Keep the placement action in More available in the compact layout and open options below a dock placed near the top edge when there is more room below.
