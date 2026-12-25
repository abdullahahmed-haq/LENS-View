# Research references

**Purpose and scope** · Primary research for the LENS foundation and browser boundaries.  
**Version and status** · 1.0 · Active.  
**Applicable standards** · Sources below.  
**Related** · [Compatibility](../../03-engineering/BROWSER-COMPATIBILITY.md), [decisions](../../04-governance/DECISION-LOG.md).

- Chrome documents temporary access to the invoked tab and isolated content scripts. Access to arbitrary origins requires separate permissions. [activeTab](https://developer.chrome.com/docs/extensions/develop/concepts/activeTab) · [Content scripts](https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts) · [Scripting API](https://developer.chrome.com/docs/extensions/reference/api/scripting)
- The browser APIs govern media state, transient activation, and fullscreen and Picture-in-Picture failure. [WHATWG media](https://html.spec.whatwg.org/multipage/media.html) · [Fullscreen](https://fullscreen.spec.whatwg.org/) · [Picture-in-Picture](https://w3c.github.io/picture-in-picture/)
- A backdrop filter renders against its backdrop root and must be treated as an optional effect. [Filter Effects Level 2](https://drafts.fxtf.org/filter-effects-2/)
- AA contrast, keyboard operation, target size, focus visibility, and alternatives to dragging are review criteria. [WCAG 2.2](https://www.w3.org/TR/WCAG22/) · [WAI-ARIA APG](https://www.w3.org/WAI/ARIA/apg/)
- Plex Sans and Plex Sans Arabic share a family, with open font licensing. Noto Sans Arabic is a candidate for broad script coverage. [IBM Plex](https://github.com/IBM/plex) · [Noto Arabic](https://github.com/notofonts/arabic)
- Lucide has consistent transport and interface stroke geometry with ISC and inherited MIT notices. Tabler provides an alternative MIT catalog. [Lucide license](https://github.com/lucide-icons/lucide/blob/main/LICENSE) · [Tabler](https://github.com/tabler/tabler-icons)
- Isolated embed spans and explicit control direction follow bidirectional text semantics. [Unicode UAX #9](https://www.unicode.org/reports/tr9/) · [ECMA-402](https://tc39.es/ecma402/)
- The two supplied screenshots guide composition. Enlarge the original video over a dimmed host page and center a translucent dock near its lower edge. Group audio at inline-start, transport at center, and presentation actions at inline-end. Use a continuous lower timeline with endpoints. Translate the composition into LENS geometry, iconography and contrast.
