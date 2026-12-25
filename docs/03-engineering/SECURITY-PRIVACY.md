# Security and privacy

**Purpose and scope** · Specify data, permissions and trust limits.  
**Version and status** · 1.0 · Active.  
**Applicable standards** · Chrome Manifest V3 CSP and least privilege.  
**Related** · [Architecture](ARCHITECTURE.md), [compatibility](BROWSER-COMPATIBILITY.md).

Use `activeTab`, `scripting`, `storage`, and owner-approved host access scoped strictly to `https://www.youtube.com/*` and `https://www.youtube-nocookie.com/*` for the in-player quick-launch button and toolbar discovery of permitted embeds. Access on all other sites comes from the user opening the toolbar action. Chrome decides which documents the temporary grant can reach. LENS uses no broad host grants, browsing history, remote APIs, telemetry, source extraction, media proxy, video-frame capture, or pixel readback. The bilingual video site directory is bundled and links directly to each destination after a click. Keep manifest code and assets local. Persist only the validated settings fields. Media state, tab ID, title and opaque selection IDs live in memory for the request or tab session. Avoid logging them. Treat DOM text and media events as untrusted. Render titles as text, trim and cap them, and validate sender identity, operation and selection.

Keep the content script isolated. A closed shadow root scopes chrome and prevents casual page style interference. It does not establish a trust boundary against a host page that can remove the host or change its own video. Preserve the original source without bypassing DRM, CORS, sandboxing, permission policy, or a disabled native feature. Local packaged fonts must not require a remote fetch. Report broadening permissions in the decision log and release copy, with explicit owner approval when it changes the privacy baseline.

Keep packaged files private to the extension origin. The popup or YouTube worker reads the four bundled WOFF2 files for a newly opened viewer and passes their bytes to the same document through the existing scripting permission. The isolated world accepts them for the matching active viewer session. Closing the viewer unregisters its faces. Failed faces use the platform fallback.
