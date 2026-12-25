# Motion system

**Purpose and scope** · Keep entry, feedback and interruption consistent.  
**Version and status** · 1.0 · Active.  
**Applicable standards** · WCAG motion guidance, prefers-reduced-motion.  
**Related** · [Interaction](INTERACTION-PATTERNS.md), [tokens](DESIGN-TOKENS.md).

| Token | Value | Application |
| --- | --- | --- |
| Instant | 0ms | Reduced motion, direct manipulation, viewport placement. |
| Quick | 100ms | Press and hover feedback, focus-adjacent color. |
| Standard | 180ms | Dock, menu and theater entry, popup status changes and settings section cue. |
| Retreat | 140ms | Hover exit and visual withdrawal when focus is safe. |
| Settle | 240ms | Dock position during fullscreen entry and return. |
| Exit ease | cubic-bezier(.22,.75,.22,1) | Decelerate entering a stable position. |
| Retreat ease | cubic-bezier(.4,0,1,1) | Accelerate out where it helps continuity. |

The theater scrim fades in as the original video enters its centered position. Explicit dismissal restores the video and focus immediately and lets the noninteractive scrim fade out. Session replacement and video removal restore the page immediately. In fullscreen, the dock glides from its last rendered position into the new layout while the backdrop reaches its opaque state immediately. On return to theater, the dock glides back. Chrome animates its own Picture-in-Picture window. LENS eases the Picture-in-Picture indicator color when the video reports that state.

The dock fades in over 180ms on entry and on pointer or touch recovery. When idle, it becomes inert immediately and fades out over 140ms. Both fades use the dock's current position and size. Fade the glass material and its controls separately and keep their shared parent at full opacity so the glass samples the video from the start. Keyboard recovery shows the controls immediately and focuses Play. The dock menu fades and expands slightly from the More button on pointer entry and retreats toward it on pointer dismissal. Opening and closing it by keyboard are immediate. Tooltips anchor to the visible control. Press feedback can use fill without moving the target. Icons swap promptly when media reports state. Sliders track input directly and never spring past the valid range.

The wide volume range fades in and slides 4px away from Mute using Standard timing. It fades and slides back with Retreat timing in both locales. Keep transport layout fixed and use Instant timing for keyboard focus and reduced motion.

Bundle Motion Mini locally for the scrim, dock presentation changes, popup state changes and the settings section cue. Use CSS transitions for declarative controls, including the active indicator on the YouTube player trigger. Keep stagger absent for controls and states. Honor reduced motion with instant state changes and preserve the video, blur, hit targets and inset field focus.
