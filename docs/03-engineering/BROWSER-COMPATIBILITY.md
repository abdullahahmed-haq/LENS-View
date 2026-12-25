# Browser compatibility

**Purpose and scope** · Document platform guarantees, decisions, and cases to validate.  
**Version and status** · 1.0 · Active.  
**Applicable standards** · Manifest V3, HTML video and Popover, Fullscreen, Picture-in-Picture APIs.  
**Related** · [Research](../assets/references/README.md), [architecture](ARCHITECTURE.md), [testing](TESTING-STANDARDS.md).

Target Chrome 120+ on desktop through Manifest V3. Official Chrome documentation confirms temporary tab access and isolated script injection. Browser APIs require capability detection and may reject. Use HTML video controls on detected elements in the top document, accessible embedded documents, and their reachable open shadow roots. Toolbar discovery reaches same-origin frames and eligible embeds on the already authorized YouTube origins. The viewer stays in the document that owns the original video. An embedded player’s presentation capabilities depend on its iframe permissions and Chrome. Browser-internal pages, the Chrome Web Store, protected or inactive tabs, unauthorized cross-origin frames, closed page shadow roots, canvas rendering and site-specific custom playback may be inaccessible. Native PiP may be disabled by page or policy and fullscreen remains browser-managed.

Theater is an architectural choice using existing HTML manual popovers to present the original video without DOM reparenting. On unavailable or interrupted promotion, fall back to a contextual dock or restore the page. Fullscreen and PiP are attempted directly from user activation. LENS requests fullscreen on the document root so the original video and dock stay in the same keyboard and accessibility scope. In fullscreen, the opaque theater backdrop covers the host page. Open the backdrop, original video, and dock in that order. If the site reinserts the original player into the same document and Chrome drops its popover, reopen the original video and raise the dock above it. When returning to theater, restore the centered layout and maintain it through late inline style updates from the site. Restore the site's latest inline values when the viewer closes. If theater cannot be presented safely, keep the current viewer available and report the failure. Site CSS and native controls may differ by player. Validate with real media fixtures and report arbitrary sites and other browsers as unverified unless tested. Scope compatibility upgrades to evidence. Do not emulate inaccessible media using site scripts.

## LENS 0.1.0 verification

Chromium 159.0.8154.6 exercised the native toolbar action on an unpacked production build over a local non-secure HTTP origin. Tests covered selecting one of multiple videos, preserving its element and parent, transport and keyboard seeking, native fullscreen and Picture-in-Picture, style restoration, auto-hide recovery, the contextual fallback, detached media, and empty and protected pages. Arabic preferences persisted across reload. Axe checks ran in settings and the compact playground, and the Chromium accessibility tree exposed the viewer's named timeline. Manual assistive-technology checks and the minimum Chrome version remain unverified.

A public YouTube smoke test in the same Chromium build verified that the native toolbar action listed the source video, the original element entered the centered theater with its media loaded, and Escape restored the page presentation. This result covers one public watch page. [YouTube fixture](https://www.youtube.com/watch?v=jNQXAC9IVRw)

## LENS 0.1.1 glass verification

Chromium 159.0.8154.6 rendered the SVG displacement on a static synthetic stripe backdrop. A separate screenshot comparison in the real viewer detected changed pixels between 0px and 24px blur over the original video promoted into theater. The Arabic settings flow verified keyboard adjustment, persistence after reload, the disabled slider in solid mode, and live blur updates to an open viewer. The enhanced material has desktop Chromium evidence. Chrome 120 and manual screen-reader checks remain unverified.

## LENS 0.1.2 tint verification

Chromium 159.0.8154.6 rendered different glass pixels at the two tint endpoints without changing the dock's element opacity. The Arabic settings flow verifies keyboard adjustment, local persistence across reload, and live updates in an open viewer with its blur unchanged. Solid mode disables both appearance ranges while retaining their values.

## LENS 0.1.4 blur verification

On Chromium 159.0.8154.6, the unpacked extension used the Settings slider to change blur from 0px to 24px with tint at its minimum and the original test video playing in theater. The red-channel span of the rendered stripe chart under the dock fell from 57 to 3 on the 8-bit scale. The controlled playground chart also confirmed a response at minimum tint. The SVG foreground filter stays clipped to the rounded dock.

## LENS 0.1.5 refraction verification

Chromium 159.0.8154.6 verified that the Arabic Settings slider changes the open viewer, that 0% removes the foreground filter while native blur stays active, and that 100% changes the rendered synthetic backdrop. The selected level persists across reload and is disabled in solid mode.

## Unreleased playback dock verification

The unpacked extension on Chromium 159.0.8154.6 verified dragging from all four edges and seeking with the timeline while the dock stays in place. The options menu exposed a named placement action in English, and the compact Arabic flow verified arrow-key movement, click placement at the top of the viewport, and the options menu opening below the moved dock. Tests covered idle hiding when opening a paused video and after clicking Play or Pause, recovery through pointer movement and Tab, and retention of the dock position. The dock also hid when the video ended, reappeared when Chromium emulated a tap on the video, and stayed visible with auto-hide disabled or while Play retained keyboard focus after recovery. The Chromium accessibility tree exposed the named recovery button in English and Arabic while hidden controls were removed from navigation. Physical touch, manual screen-reader use, and Chrome 120 remain unverified.

The same build verified volume reveal on hover and keyboard focus, native range adjustment, and retreat after the pointer leaves. The playground covered volume reveal in Arabic, immediate changes with reduced motion, volume in compact options, and visible volume with touch emulation. Wide dock captures confirmed that the Play button stays in place during reveal.

The playback dock now uses the same physical control order, volume reveal, placement hint, and More anchor in both locales while Arabic copy stays RTL. The Move playback controls action is text-only. Automated assertions were updated; Chromium re-verification and refreshed Arabic captures remain pending in this environment.

Chromium verified the one-and-three split in both locales, with centered Play and no overlap at 440px or 560px dock widths. In the compact layout, Fullscreen is available in More.

Chromium 159.0.8154.6 verified fullscreen from the wide English dock and the compact Arabic More menu. The original video filled the viewport and kept its identity and parent. The accessibility tree exposed the fullscreen exit button and timeline, and keyboard seeking and mouse playback worked. Tests also covered idle hiding and recovery, dock placement after exit, closing from fullscreen, and a localized error when a site-owned popover prevents theater. Manual screen-reader, Chrome 120, and physical touch checks in fullscreen remain pending.

Chromium 159.0.8154.6 loaded all four bundled viewer font faces on a local fixture that blocks page connections and font requests. The host tab made zero requests for extension fonts. The same build loaded all four faces on the reported YouTube watch page without an unsafe URL error.

The fullscreen regression fixture removes and reinserts the player's ancestor during entry. Chromium 159.0.8154.6 kept the original video and its parent, restored the video above the page, and kept the dock accessible. A screenshot of the playing fixture confirms that the video image is visible. On the reported YouTube watch page, the original video continued presenting frames after the player relocated and remained visible on exit to theater.

With a narrower fullscreen video and a simulated site control in the exposed margin, Chromium 159.0.8154.6 verified that the opaque backdrop covers the site control and blocks clicks to it. A screenshot of the same session verifies that the original video stays visible after player relocation.

Chromium 159.0.8154.6 verified that the theater stays centered when a fixture reapplies its inline position and size after leaving fullscreen. The viewer also returns to the center after native exit and restores the site's inline layout on close. On the reported YouTube watch page, the original video stayed centered and continued presenting frames after fullscreen exit.

## YouTube quick-launch verification

In addition to the toolbar popup entry, `youtube.js` mounts `.lens-yt-trigger` at the upper-left of `.html5-video-player` on `https://www.youtube.com/*` and `https://www.youtube-nocookie.com/*`. The trigger follows the player’s idle visibility with a mouse and remains reachable using Tab. `background.js` loads the isolated content entry when needed, routes the toggle to the player's document, and loads the playback bundle and binary fonts for a new viewer. The fonts stay private to the extension origin.

Chromium 159.0.8154.6 verified the 44px target at an 8px inset on a public YouTube watch page with Arabic labels. Clicking the button opened LENS and Escape returned to the original player. The unpacked fixture also verified English and Arabic labels, the compact embed layout, keyboard recovery in forced colors with reduced motion, focus restoration, and a single trigger after the native control bar was rebuilt. Live embedded layout variants and manual screen-reader checks remain pending. [YouTube fixture](https://www.youtube.com/watch?v=jNQXAC9IVRw)

After the size refinement, the same public watch page verified the 28px circle, 18px glyph, and opening LENS by clicking within the 44px target beyond the visible circle. The unpacked fixture also verified the 24px circle in compact mode and the focus outline on the circle in forced colors.

The browser regression test reproduced a lost click by starting YouTube’s idle state between mouse press and release. Keeping the trigger interactive while hovered restored the click. A public watch-page check opened and closed LENS five times, including three presses with the idle state applied before release.

The overlay fixture reproduced a clickable left edge alongside a blocked center and right edge. The centered target receives hits across the entire circle while the host action stays clickable beyond it. On a public Arabic watch page, the left, center, and right of the circle each opened LENS in standard and theater layouts. The scrolled theater check verified that the circle moves below the fixed page header.

After introducing on-demand playback, Chromium 159.0.8154.6 opened the original player video from the trigger on the same public watch page and closed the viewer with Escape. The local fixture also added a second player without a navigation event and verified that LENS restored a trigger removed from that player.

## Embedded video and directory verification

Chromium 159.0.8154.6 found the original HTML video inside a nested same-origin frame and listed a simulated embed on the authorized YouTube origin. The toolbar switched the viewer between documents, restored the previously selected player, and omitted an unauthorized cross-origin player and a hidden frame. The video site directory opened from the toolbar, matched English and Arabic queries, and opened the selected destination in a new tab. The compact Arabic directory retained readable links and an inset search-field focus indicator.

The toolbar found one video on each of two public player pages after their Play action. These smoke checks verified discovery. Full playback on the directory’s individual sites remains unverified. [NASA+ sample](https://plus.nasa.gov/video/the-flight-of-apollo-11/) · [Vimeo player sample](https://player.vimeo.com/video/76979871)
