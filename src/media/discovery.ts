import type { VideoDescriptor } from '../extension/protocol';

const maxNodes = 10_000;
const maxCandidates = 80;
const maxResults = 16;

function rank(video: HTMLVideoElement) {
  const rect = video.getBoundingClientRect();
  const style = getComputedStyle(video);
  if (rect.width < 16 || rect.height < 16 || style.visibility !== 'visible' || style.opacity === '0') return -1;
  const width = Math.max(0, Math.min(rect.right, innerWidth) - Math.max(rect.left, 0));
  const height = Math.max(0, Math.min(rect.bottom, innerHeight) - Math.max(rect.top, 0));
  return (width && height ? 1e9 : 0) + (!video.paused && !video.ended ? 1e8 : 0) + Math.min(width * height, 1e7);
}

export function createDiscovery() {
  const ids = new WeakMap<HTMLVideoElement, string>();
  const prefix = [...crypto.getRandomValues(new Uint32Array(4))].map(value => value.toString(36)).join('-');
  const available = new Map<string, WeakRef<HTMLVideoElement>>();
  let sequence = 0;

  function scan(): VideoDescriptor[] {
    const roots: (Document | ShadowRoot)[] = [document];
    const candidates: HTMLVideoElement[] = [];
    let visited = 0;

    for (const root of roots) {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
      while (visited < maxNodes && candidates.length < maxCandidates) {
        const element = walker.nextNode() as Element | null;
        if (!element) break;
        visited++;
        if (element.shadowRoot) roots.push(element.shadowRoot);
        if (element instanceof HTMLVideoElement) candidates.push(element);
      }
      if (visited >= maxNodes || candidates.length >= maxCandidates) break;
    }

    available.clear();
    return candidates
      .map(video => ({ video, rank: rank(video) }))
      .filter(item => item.rank >= 0)
      .sort((a, b) => b.rank - a.rank)
      .slice(0, maxResults)
      .map(({ video, rank }, index) => {
        const id = ids.get(video) ?? `${prefix}-${++sequence}`;
        ids.set(video, id);
        available.set(id, new WeakRef(video));
        const title = video.getAttribute('aria-label') || video.title || (index === 0 ? document.title : '');
        return {
          id,
          title: title.trim().slice(0, 160),
          index: index + 1,
          priority: rank,
          duration: Number.isFinite(video.duration) && video.duration >= 0 ? video.duration : null,
          state: video.duration === Infinity ? 'live' : video.readyState === 0 ? 'loading' : video.paused || video.ended ? 'paused' : 'playing',
        };
      });
  }

  function get(id: string) {
    const video = available.get(id)?.deref();
    return video?.isConnected && video.ownerDocument === document ? video : undefined;
  }

  return { scan, get };
}
