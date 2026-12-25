import { createDiscovery } from '../media/discovery';
import { defaults } from '../preferences';
import type { mountViewer } from '../viewer/mount';
import { parseRequest, type OpenReply, type ScanReply, type ViewerRequest } from './protocol';
import { readPreferences, watchPreferences } from './storage';

const scope = globalThis as typeof globalThis & {
  lensContentRegistered?: true;
  lensTargetVideo?: HTMLVideoElement;
  lensViewerVideo?: HTMLVideoElement;
  lensOnViewerChange?: (video?: HTMLVideoElement) => void;
  lensMountViewer?: typeof mountViewer;
  lensViewerFontSession?: { id: number; signal: AbortSignal };
};

if (!scope.lensContentRegistered) {
  scope.lensContentRegistered = true;
  const discovery = createDiscovery();
  let viewer: ReturnType<typeof mountViewer> | undefined;
  let latestOpen = 0;

  function notify(video?: HTMLVideoElement) {
    scope.lensViewerVideo = video;
    scope.lensOnViewerChange?.(video);
  }

  function resolveToggleVideo() {
    const target = scope.lensTargetVideo;
    if (target instanceof HTMLVideoElement && target.isConnected && target.ownerDocument === document) return target;
    const [first] = discovery.scan();
    return first ? discovery.get(first.id) : undefined;
  }

  async function open(request: ViewerRequest, attempt: number): Promise<OpenReply> {
    const mount = scope.lensMountViewer;
    delete scope.lensMountViewer;
    const toggle = request.kind === 'lens.toggle';
    const video = toggle ? resolveToggleVideo() : discovery.get(request.id);
    if (!video) return { status: 'stale' };
    if (viewer?.video === video) {
      if (toggle) {
        viewer.dismiss();
        return { status: 'ok', open: false };
      }
      viewer.focus();
      return { status: 'ok', open: true };
    }
    if (!mount) return { status: 'needs-viewer' };

    const preferences = await readPreferences().catch(() => defaults);
    if (attempt !== latestOpen || !video.isConnected || video.ownerDocument !== document) return { status: 'stale' };
    viewer?.close();
    if (toggle && document.fullscreenElement) {
      await document.exitFullscreen().catch(() => {});
      if (attempt !== latestOpen || !video.isConnected || video.ownerDocument !== document) return { status: 'stale' };
    }
    viewer = mount(video, preferences, chrome.i18n.getUILanguage(), () => {
      viewer = undefined;
      delete scope.lensViewerFontSession;
      notify(undefined);
    });
    scope.lensViewerFontSession = { id: attempt, signal: viewer.signal };
    notify(video);
    watchPreferences(viewer.update, viewer.signal);
    return { status: 'ok', open: true, fontSession: attempt };
  }

  chrome.runtime.onMessage.addListener((raw: unknown, sender, reply: (result: ScanReply | OpenReply) => void) => {
    if (sender.id !== chrome.runtime.id) return;
    const request = parseRequest(raw);
    if (!request) return;
    if (request.kind === 'lens.scan') {
      reply({ status: 'ok', videos: discovery.scan() });
      return;
    }
    const attempt = ++latestOpen;
    if (request.kind === 'lens.close') {
      viewer?.close();
      reply({ status: 'ok', open: false });
      return;
    }
    void open(request, attempt).then(reply, () => reply({ status: 'error' }));
    return true;
  });
}
