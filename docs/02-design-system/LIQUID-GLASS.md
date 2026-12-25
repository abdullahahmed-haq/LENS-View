# Liquid Glass

**Purpose and scope** · Define the optical recipe for page, dock and overlay materials.  
**Version and status** · 1.5 · Active specification. See compatibility evidence for browser verification.  
**Applicable standards** · CSS Filter Effects Level 2, WCAG 2.2 AA, forced-colors and reduced-motion media features.  
**Related** · [Colors](COLORS.md), [tokens](DESIGN-TOKENS.md), [geometry](SHAPES-AND-SPACING.md), [performance](../03-engineering/PERFORMANCE.md).

## Composition

Paint back to front. First use the real backdrop, bounded by one host surface. Apply the variant radius and a stationary backdrop blur. Composite the neutral `--glass-rgb` fill at the selected tint strength. Add a single perimeter border, a diffuse lower reflection, and a short external shadow when needed for separation. Keep content, focus and hit targets above the material. Depth follows overlap and the two shadow tiers. Keep independent live-blur surfaces outside the same visual stack.

The glass capsule uses the browser's native backdrop blur on the material layer. The material and foreground fade as separate layers so the material can sample the video throughout the transition. An independent SVG foreground filter displaces the material near the edges. The filter constructs a neutral vector field in the center and biases its red and green channels near each edge to bend the image through the bevel. CSS backdrop blur can run independently of the SVG filter. A neutral shaded perimeter and a diffuse white reflection near the lower edge define thickness. The bevel lets more footage show at the perimeter and uses a stronger tint under the control targets.

The blur slider sets 0–24 CSS pixels, with 10px for new installations and older settings. At 0px the bevel still refracts. Tint strength ramps from clear at 0% to the default center and rim opacities at 20%, then to full tint at 100%. Blur and refraction are independent of tint. The refraction slider sets edge displacement strength from 0% to 100%, corresponding to an SVG scale of 0–.4. The 60% default keeps the original .24 scale. At zero, the viewer skips the foreground filter. Solid controls disable all three sliders and retain their saved values. When the SVG effect is unavailable, the native backdrop filter still defines the blur. The effect uses browser compositing without capture, canvas access, stored frames, or remote requests. Reserve chromatic split and animated optics for research.

Use the center tint for button and time contrast at or above the default strength. Below it, use white glyphs and digits with a fine charcoal edge. Give the light seek and volume tracks a dark edge. Show transport buttons directly on the glass and indicate active disclosures and toggled states with a short underline. At zero, a fine neutral perimeter defines the clear pane. Error messages retain a solid backing. The light scheme blends a neutral white tint over footage and the dark scheme blends charcoal.

| Variant | Intended use | Base alpha / blur | Edge / elevation / geometry |
| --- | --- | --- | --- |
| Glass Control | Individual toolbar control nested in a dock | 0 / 0 | Transparent at rest, 10px rounding, no extra shadow. |
| Glass Capsule | Two-row playback dock | .74 dark / .82 light center, .48 dark / .66 light rim, 10px default blur | Refracting bevel, shaded perimeter and diffuse lower reflection, 22px corner. |
| Glass Panel | Settings group, specimen or list section | .96, 0 | Quiet 1px border, 16px corner, flat elevation. |
| Glass Menu | Speed and secondary actions adjacent to the dock | .90, 12px | Subtle 1px edge, 12px corner, neutral tint and menu shadow. Solid fallback. |
| Glass Tooltip | Supplemental action hint | 1, 0 | Subtle 1px edge, 8px corner, menu shadow. Playback tooltips use the menu’s neutral tones. |
| Glass Overlay | Theater backdrop | .76, 0 | Screen edges, flat, black violet tint. |
| Glass Floating Window | Native PiP, plus LENS source affordance | 1, 0 for the LENS affordance | Browser owns the window. The matching action uses Glass Control. |
| Glass Interactive Surface | Video rows or click targets within a panel | 0, 0 | Rest uses its parent, 12px radius, no elevation. |

The panel and popup can use the solid surface if the context has no meaningful backdrop. Overlay and capsule may coexist because they occupy different paint layers. The dock menu is a sibling surface that sits clear of the capsule and samples its own bounded area. Tooltips and buttons add no filter. The menu uses a solid fill with opaque controls, higher contrast, reduced transparency, forced colors or unavailable backdrop filters. Overlay keeps its own tint in both themes. An active native PiP action uses selected wash.

For interactive material variants, hover uses the wash and pressed uses the pressed fill. Focus uses the shared outline, with a single border and bottom inset for form fields. Disabled uses the disabled foreground and native disabled semantics. The capsule, panel, and scrim material itself is non-interactive. Any dismiss affordance or child button owns its action and focus state. Tooltip can appear on hover or focus and has a solid backing in both themes.

Keep blur stationary, bounded, and optional. Disable it in forced colors, user-selected opaque mode, unsupported CSS, or when measurements exceed the local budget. With no filter, capsule and panel use solid theme surfaces. Keep foreground, geometry, and focus consistent in the fallback. Test alternating high-contrast backgrounds, scale and scrollbar states, forced colors, and the light and dark themes.
