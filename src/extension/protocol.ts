export interface VideoDescriptor {
  id: string;
  title: string;
  index: number;
  priority?: number;
  state: 'playing' | 'paused' | 'loading' | 'live';
  duration: number | null;
}

export type ViewerRequest = { kind: 'lens.open'; id: string } | { kind: 'lens.toggle' };
export type Request = { kind: 'lens.scan' } | { kind: 'lens.close' } | ViewerRequest;
export type ScanReply = { status: 'ok'; videos: VideoDescriptor[] };
export type OpenReply = { status: 'ok'; open: boolean; fontSession?: number }
  | { status: 'stale' | 'error' | 'needs-viewer' };
export type BackgroundRequest = { kind: 'lens.youtube.toggle' };

export function parseRequest(value: unknown): Request | undefined {
  if (typeof value !== 'object' || !value) return;
  const request = value as Record<string, unknown>;
  if (request.kind === 'lens.scan') return { kind: 'lens.scan' };
  if (request.kind === 'lens.toggle' || request.kind === 'lens.close') return { kind: request.kind };
  if (request.kind === 'lens.open' && typeof request.id === 'string' && /^[0-9a-z-]{1,80}$/.test(request.id)) {
    return { kind: 'lens.open', id: request.id };
  }
}

export function parseBackgroundRequest(value: unknown): BackgroundRequest | undefined {
  if (typeof value !== 'object' || !value) return;
  const request = value as Record<string, unknown>;
  if (request.kind === 'lens.youtube.toggle') return { kind: 'lens.youtube.toggle' };
}
