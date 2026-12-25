# Colors

**Purpose and scope** · Assign semantic colors in extension pages and above footage.  
**Version and status** · 1.0 · Active.  
**Applicable standards** · WCAG 2.2 §§ 1.4.3 and 1.4.11, CSS Color.  
**Related** · [Glass](LIQUID-GLASS.md), [tokens](DESIGN-TOKENS.md), [accessibility](ACCESSIBILITY.md).

| Semantic CSS token | Light | Dark | Assignment and restrictions |
| --- | --- | --- | --- |
| `--page` | #F3F5FB | #11131E | Page canvas. |
| `--surface` | #FFFFFF | #1B2031 | Solid panels, reduced-transparency material. |
| `--text` | #171C35 | #F5F6FF | Titles, controls, body, active transport. |
| `--muted` | #4F5878 | #B7BFD7 | Secondary labels and timestamps. Keep opaque. |
| `--accent` | #424F98 | #B7C4FF | Selected, active, primary button fill. |
| `--on-accent` | #FFFFFF | #172042 | Text/icons on accent only. |
| `--wash` | #E5E9FA | #303955 | Hover/selected surface. Current state also uses text or icon. |
| `--pressed` | #D5DCF5 | #3C486C | Active button backing. |
| `--border` | #C8CFE5 | #414B66 | Decorative divisions only. |
| `--control-border` | #6C779A | #818DAC | Interactive field, significant slider track and control boundary. |
| `--focus` | #3D4CB5 | #C5CFFF | Keyboard outline and inset field edge. Keep visible above tint. |
| `--success` | #21614B | #9DE7C5 | Success message with text. |
| `--warning` | #70480C | #F6D194 | Warning message with text. |
| `--error` | #A52E49 | #FFB4C2 | Error and recovery copy. |
| `--disabled` | #57617D | #A1ACC5 | Disabled foreground. Combine with native disabled semantics. |
| `--scrim` | #090B16 at 76% | same | Theater backdrop only. |
| `--glass-rgb` | 252 252 252 | 22 22 22 | Neutral tint blended against actual footage. |
| `--glass-alpha-bias` | .775 | .675 | Center tint curve. At the default 20% strength the opacity is .82 light or .74 dark. |
| `--glass-rim-bias` | .575 | .35 | Rim tint curve. At the default 20% strength the opacity is .66 light or .48 dark. |
| `--playback-accent` | #423C34 | #F2E4CC | Default for playback glyph feedback, progress, speed value, and focus. Forced colors uses Highlight. |
| `--playback-track` | #68645F | #A8A39A | Unfilled track on the playback dock. Forced colors uses CanvasText. |
| `--glass-reflection` | white up to 20% | same | Diffuse reflection near the lower edge, scaled with tint below the default. |
| `--glass-lowlight` | black up to 24% | black up to 45% | Shaded perimeter and lower inner edge, scaled with tint below the default. |
| `--shadow` | #13162C at 22% | black at 38% | Elevation only. |

Light and dark are explicit preferences. System listens to `prefers-color-scheme`. Forced colors uses system foreground, background, and highlighting. Glass composites over the backdrop without reading pixels. Below 20% tint, give the white transport glyphs and timestamps a narrow charcoal edge and use a neutral gray for icon feedback. Stronger contrast uses the solid surface. Require at least 4.5:1 for ordinary text, 3:1 for large text and essential non-text contrast. Measure against the worst visible composite for the element. Use accent with on-accent as a pair. Check unlisted pairings before use.

The Appearance page accepts a custom playback color and offers a return to the default. Blend the selected hue at 30% with white in dark mode and near-black in light mode. On clear glass, use the white blend for the outlined glyphs and sliders in both themes. Forced colors uses system highlighting.
