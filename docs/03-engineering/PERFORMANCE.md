# Performance

**Purpose and scope** · Define first-release targets and measurement method.  
**Version and status** · 1.0 · Budgets. Measured values belong in compatibility or release evidence.  
**Applicable standards** · Chrome DevTools performance instrumentation, Performance Timeline.  
**Related** · [Glass](../02-design-system/LIQUID-GLASS.md), [testing](TESTING-STANDARDS.md).

| Budget | Measure |
| --- | --- |
| ≤ 300 KiB packaged assets before ZIP, excluding license text | Build output byte sum. |
| ≤ 8 KiB scan entry and ≤ 70 KiB total with the playback bundle before compression | Build file sizes. The playback bundle runs only in the selected document. |
| ≤ 120ms p95 scan on a local 5,000-node fixture | After initial injection, 25 explicit scans. Record browser and hardware. |
| No LENS task >50ms in a 10-second steady playback trace on the baseline | Check DevTools or Chromium trace. Report observations with fixture and version. |
| ≤ 1 animation frame pending for viewer layout, ≤ 1 for playback synchronization, and ≤ 1 filtered surface per dock | Inspect scheduling and paint behavior. |
| ≤ 150ms difference between timeline and video at 1× | Compare the native range value and media clock over 50 animation frames of steady local fixture playback. |
| No open-viewer observer, timer or media event handler following teardown | Exercise repeated open and close and check disposers. |

Scan only on request, bound visited nodes and result count, and avoid per-node layout. Read geometry for candidate videos only. Throttle position updates to animation frames on position-changing signals. Use media events for state and visible timeline bounds. Sample the visible playback clock per animation frame while the video advances. Preserve the slider’s native step and update localized clock text only when the displayed second or language changes. Keep one idle timeout and extend its deadline as the pointer moves. Avoid canvas, duplicate decoding, backdrop animation and synchronous storage in render. If a budget fails, use solid material or simplify the work before changing the budget.

## LENS 0.1.0 measurements

Chromium 159.0.8154.6 on an Apple Silicon MacBook Air produced a 1.9 ms p95 including the extension message round trip across 25 scans of the 5,000-node fixture. A main-thread observer recorded zero tasks longer than 50 ms during ten seconds of steady local fixture playback. The uncompressed production payload was 292,308 bytes excluding notices, with a 59,422-byte content script. These results describe the fixture and hardware used for release verification.

## LENS 0.1.1 measurements

On the same fixture and Chromium build, the 25-scan p95 was 1.3 ms and the steady ten-second playback observation recorded zero main-thread tasks longer than 50 ms. The payload was 300,564 bytes excluding notices, including a 63,389-byte content script. The measurement covers main-thread work. Compositor cost across different GPU and driver combinations remains unmeasured.

## LENS 0.1.2 measurements

The same Chromium fixture recorded a 3.1 ms scan p95 and zero main-thread tasks longer than 50 ms during ten seconds of playback. The uncompressed payload was 304,271 bytes excluding notices, with a 64,413-byte content script.

## Unreleased playback dock measurements

With popup and settings modules shared, the payload is 268,393 bytes excluding notices, including a 71,151-byte content script. Chromium 159.0.8154.6 recorded a 6.3 ms scan p95. The edge-drag build recorded zero main-thread tasks longer than 50 ms in a ten-second fixture playback check.

After the playback dock layout refinement, the payload is 268,756 bytes excluding notices, including a 71,514-byte content script. The same Chromium version recorded an 8.4 ms scan p95 and zero main-thread tasks longer than 50 ms in ten seconds of local fixture playback.

With fullscreen dock support, the payload is 268,477 bytes excluding notices, including a 71,624-byte content script. Chromium 159.0.8154.6 recorded a 1.9 ms scan p95 on the same fixture.

With extension-origin font loading, the payload is 269,014 bytes excluding notices, including a 71,209-byte content script. Chromium 159.0.8154.6 recorded a 1.7 ms scan p95 on the local fixture.

With recovery after fullscreen player relocation, the payload is 269,358 bytes excluding notices, including a 71,553-byte content script. Chromium 159.0.8154.6 recorded a 4.8 ms scan p95 on the local fixture.

With the fullscreen backdrop restored, the payload is 269,437 bytes excluding notices, including a 71,632-byte content script. Chromium 159.0.8154.6 recorded a 1.7 ms scan p95 on the local fixture.

With theater centering recovery, the payload is 269,438 bytes excluding notices, including a 71,633-byte content script. Chromium 159.0.8154.6 recorded a 2.9 ms scan p95 on the local fixture.

With Motion Mini and the YouTube player trigger, the payload is 290,316 bytes excluding notices and the content script is 70,111 bytes. Chromium 159.0.8154.6 recorded a 1.4 ms scan p95 and zero main-thread tasks longer than 50 ms in ten seconds of local fixture playback.

With the neutral glass refinement, the payload is 291,962 bytes excluding notices and the content script is 71,273 bytes. Chromium 159.0.8154.6 recorded an 8.7 ms scan p95. At zero tint and refraction, the playing fixture's black-to-white contrast measured 255 with zero blur and 11 with 24px of blur.

## Playback synchronization measurements

Chromium 159.0.8154.6 on the local WebM fixture recorded a maximum 313ms clock difference before the change and 49ms after it across 50 frames at 1×. Four successive synthetic slider inputs in one task now produce one seek to the latest target. The packaged payload is 291,442 bytes excluding notices, with a 71,011-byte content script. With the dock kept visible by keyboard focus, the unpacked extension recorded zero main-thread tasks longer than 50ms during ten seconds of playback. The same run recorded a 5.5ms scan p95. Use `LENS_MEASURE_PLAYBACK=1 npm test` to repeat the trace.

## Embedded video discovery and directory measurements

The packaged payload is 300,337 bytes excluding notices, with a 71,114-byte content script. On Chromium 159.0.8154.6, 25 explicit content scans of the 5,000-node fixture recorded a 3.5ms p95. The playback regression test recorded a maximum 49.9ms clock difference over 50 frames at 1×.

## On-demand playback and idle work

Chromium 159.0.8154.6 ran three before-and-after pairs in fresh headless contexts on an Apple M1 MacBook Air. The local toolbar fixture used one top-level document and 23 same-origin player frames. Each run sampled renderer JavaScript heap after forced garbage collection before the toolbar action, after its scan, and after opening and closing one viewer. On the local YouTube fixture, DevTools counted isolated-world frame requests and document-wide selector calls during 60 changes to the feed beside the player.

| Measure | Before | After |
| --- | ---: | ---: |
| Scan entry loaded per eligible document | 71,114 B | 4,283 B |
| Total packaged assets excluding notices | 304,478 B | 291,598 B |
| Added renderer JavaScript heap after toolbar scan, median | 5.57 MiB | 4.88 MiB |
| Added renderer JavaScript heap after opening and closing, median | 8.02 MiB | 7.14 MiB |
| Viewer font faces still registered after closing | 4 | 0 |
| YouTube trigger frame requests and document-wide selector calls during feed changes | 30 each | 0 each |

Heap values are measured relative to the pre-activation state in each run. Whole-browser memory, GPU memory, and live YouTube workload were outside these measurements. The browser regression checks that the playback bundle executes only in a selected document, that selection survives garbage collection, and that closing a viewer clears its registered font faces. The same Chromium build recorded a 2.2ms p95 across 25 scans of the local 5,000-node fixture. During ten seconds of playback it recorded zero main-thread tasks above 50ms. The maximum timeline drift was 44.9ms across 50 playback frames.
