export const seekStep = 10;
export const rateOptions = [.5, .75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3] as const;

export function clamp(value: number, start: number, end: number) {
  return Math.min(end, Math.max(start, value));
}

export function readRanges(ranges: TimeRanges) {
  const usable: { start: number; end: number }[] = [];
  for (let i = 0; i < ranges.length; i++) {
    const start = ranges.start(i);
    const end = ranges.end(i);
    if (Number.isFinite(start) && Number.isFinite(end) && end > start) usable.push({ start, end });
  }
  return usable;
}

export function nearestTime(time: number, ranges: ReturnType<typeof readRanges>) {
  if (!Number.isFinite(time)) return;
  let best: number | undefined;
  for (const { start, end } of ranges) {
    const possible = clamp(time, start, end);
    if (best === undefined || Math.abs(possible - time) < Math.abs(best - time)) best = possible;
    if (possible === time) break;
  }
  return best;
}

export function seek(video: HTMLVideoElement, time: number) {
  const safe = nearestTime(time, readRanges(video.seekable));
  if (safe === undefined) return false;
  if (video.currentTime !== safe) video.currentTime = safe;
  return true;
}

export function pictureInPictureAvailable(video: HTMLVideoElement) {
  return document.pictureInPictureElement === video || (
    document.pictureInPictureEnabled &&
    typeof video.requestPictureInPicture === 'function' &&
    !video.disablePictureInPicture && video.readyState > 0 && video.videoWidth > 0
  );
}

export function fullscreenAvailable(video: HTMLVideoElement) {
  return document.fullscreenEnabled && typeof video.requestFullscreen === 'function';
}
