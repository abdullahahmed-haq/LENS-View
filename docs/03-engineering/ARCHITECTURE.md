# Architecture

**Purpose and scope** · Define ownership, state and integration for the extension and playground.  
**Version and status** · 1.0 · Accepted baseline. Browser verification is recorded separately.  
**Applicable standards** · Chrome Manifest V3, HTMLMediaElement, strict TypeScript.  
**Related** · [Privacy](SECURITY-PRIVACY.md), [compatibility](BROWSER-COMPATIBILITY.md), [decision log](../04-governance/DECISION-LOG.md).

| Boundary | Ownership |
| --- | --- |
| Toolbar popup | Query the active tab, probe authorized documents, display bounded descriptors, and route selection and font installation to the matching document ID. Options and the local video site directory open independently. |
| YouTube trigger & background worker | `youtube.ts` mounts the accessible button at the upper-left of `.html5-video-player`. It processes changes to players independently of scrolling and unrelated page updates. On click, the disposable worker routes the toggle and installs the fonts for a new viewer session. |
| Isolated content entry | `content.js` handles discovery and owns a single viewer session per document. A bounded set of opaque IDs refers weakly to discovered videos. `viewer.js` supplies the mount function on demand in the selected document. |
| Media domain | Discover visible/relevant HTML video in each scanned document and its reachable open shadow roots, read state and apply bounded transport actions to the original element. |
| Theater and viewer | Own reversible presentation, rendering, focus, and all listeners. Prefer native manual popover promotion of the original element with narrow style overrides. Fall back to a contextual dock if promotion fails. |
| Preferences | Store validated language, theme, playback color, blur, glass tint, refraction, appearance fallback and control visibility in `chrome.storage.local`. UI consumes initial state and watches updates. |
| Design and localization | Render shared controls without Chrome or site dependencies. Build a local playground with real UI and synthetic media. |

Popup requests are `scan`, `open`, and `close`, routed to the document where the content entry was injected. A lightweight probe runs only in Chrome-authorized frames after toolbar activation. Scan up to 24 eligible documents and display up to 16 ranked videos across the tab. A navigated frame can fail independently without hiding the other results. The popup and YouTube worker load the playback bundle only when the destination needs a new viewer. An existing viewer can be focused or dismissed through the content entry. After a successful selection, the popup closes any LENS viewers in the other scanned documents. YouTube’s quick button sends `toggle` to its own document. Return ephemeral display descriptors and typed results. Ignore foreign sender IDs and malformed messages. The service worker registers its message listener synchronously on evaluation and holds no persistent state. Observe the selected video's ancestor chain for removal or moves and rebind if it changes. Stop the viewer's observers and timers and remove its registered font faces when a session ends. Restore owned properties and remove only LENS nodes. Chrome running APIs, compositor behavior and client policies must be tested against fixture pages. Record unresolved host compatibility separately from Chrome feature support.

The playback controls share one animation-frame scheduler for the visible timeline and queued seek and speed commands. During a seek drag the range and clock show the latest input. Intermediate seeks follow as the browser finishes each seek, and release applies the final target through the media domain’s seekable-range bounds. The video supplies the confirmed time and rate. Media events refresh seekable ranges, reconcile external changes, and resume the clock after buffering. Hidden and paused playback needs no continuous clock frames. Closing or changing the source clears pending work.

Use plain DOM and native form controls with esbuild and TypeScript. Use package scripts for checks and deterministic builds. The local popup and settings pages share bundled modules. The playback bundle contains the viewer's bilingual dictionary. The playground is a development output.
