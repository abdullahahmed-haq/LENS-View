# Typography

**Purpose and scope** · Establish type roles, local assets and Arabic optical adjustments.  
**Version and status** · 1.0 · Active.  
**Applicable standards** · SIL OFL 1.1, WCAG 2.2 text resizing and spacing.  
**Related** · [Localization](LOCALIZATION-RTL.md), [tokens](DESIGN-TOKENS.md), [research](../assets/references/README.md).

IBM Plex Sans and IBM Plex Sans Arabic share a technical, readable voice. Platform stacks load without assets but vary in word width and Arabic density. Inter and Noto Sans Arabic offer a plausible alternative with a wider visual difference across scripts. Plex gives compact, recognizable headings and an Arabic companion with a matching stroke texture. Bundle regular 400 and semibold 600 WOFF2 subsets locally with OFL notices. Allow network-free platform fallbacks.

English stack is `Lens Plex, system-ui, sans-serif`. Arabic stack is `Lens Arabic, Lens Plex, Tahoma, Arial, sans-serif`. Use script-specific stacks via language scope and allow the cross-script fallback within titles. Use semibold for headings, explicit buttons and status emphasis, regular for body and metadata. Keep Arabic letter spacing normal, reserve tight tracking for English display and expanded tracking for the Latin mark.

| Role | English size / leading | Arabic size / leading | Weight and use |
| --- | --- | --- | --- |
| Display | 32 / 1.12 | 32 / 1.37 | 600 settings and playground title. |
| Heading | 22 / 1.2 | 23 / 1.45 | 600 popup and setting groups. |
| Body | 15 / 1.5 | 16 / 1.65 | 400 help and descriptive labels. |
| Label | 14 / 1.4 | 15 / 1.5 | 600 controls, selectable settings and names. |
| Detail | 12 / 1.4 | 13 / 1.55 | 400 tooltips, metadata and secondary technical text. |
| Time | 13 / 1.35 | 13 / 1.35 | 600 tabular LTR clock. |

Use rem equivalents at a 16px baseline and allow wrapping or vertical flow at high zoom. Localize quantities through Intl. Isolate colon-delimited clock values in a left-to-right span and keep glyph widths stable. Add a role only when an existing size, weight or language override cannot support a documented use. Keep text selectable where applicable.
