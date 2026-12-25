import { sendToDocument, type TabDocument } from './document-viewer';
import type { ScanReply, VideoDescriptor } from './protocol';

export interface VideoChoice extends VideoDescriptor {
  target: TabDocument;
  embedded: boolean;
}

type TabScan = {
  status: 'ok';
  documents: TabDocument[];
  videos: VideoChoice[];
} | { status: 'restricted' | 'failed' };

const maxDocuments = 24;
const maxVideos = 16;

// Chrome executes this probe only in frames for which LENS has access.
function probeDocument() {
  if (window === window.top) return 2;
  if (window.innerWidth < 16 || window.innerHeight < 16) return -1;
  const frame = window.frameElement;
  if (frame) {
    const rect = frame.getBoundingClientRect();
    const style = frame.ownerDocument.defaultView?.getComputedStyle(frame);
    if (rect.width < 16 || rect.height < 16 || style?.visibility === 'hidden' || style?.opacity === '0') return -1;
  }
  // Prefer frames with video before scanning other visible frames for open shadow roots.
  return document.querySelector('video') ? 1 : 0;
}

export async function scanTab(tabId: number): Promise<TabScan> {
  const frames = await chrome.scripting.executeScript({
    target: { tabId, allFrames: true },
    func: probeDocument,
  }).catch(() => chrome.scripting.executeScript({ target: { tabId }, func: probeDocument }).catch(() => []));
  if (!frames.some(frame => frame.frameId === 0)) return { status: 'restricted' };

  const candidates = frames.filter(frame => (frame.result ?? -1) >= 0)
    .sort((a, b) => (b.result ?? -1) - (a.result ?? -1) || a.frameId - b.frameId)
    .slice(0, maxDocuments);
  const scans = await Promise.allSettled(candidates.map(async ({ documentId, frameId }) => {
    const target = { tabId, documentId };
    const request = { kind: 'lens.scan' } as const;
    const reply = await sendToDocument<ScanReply>(target, request).catch(async () => {
      await chrome.scripting.executeScript({ target: { tabId, documentIds: [documentId] }, files: ['content.js'] });
      return sendToDocument<ScanReply>(target, request);
    });
    if (reply?.status !== 'ok' || !Array.isArray(reply.videos)) throw new Error('Scan unavailable');
    return { target, embedded: frameId !== 0, videos: reply.videos };
  }));

  const documents: TabDocument[] = [];
  const videos: VideoChoice[] = [];
  for (const scan of scans) {
    if (scan.status !== 'fulfilled') continue;
    const { target, embedded, videos: found } = scan.value;
    documents.push(target);
    for (const video of found) videos.push({ ...video, target, embedded });
  }
  if (!documents.length) return { status: 'failed' };
  videos.sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));
  return {
    status: 'ok',
    documents,
    videos: videos.slice(0, maxVideos).map((video, index) => ({ ...video, index: index + 1 })),
  };
}
