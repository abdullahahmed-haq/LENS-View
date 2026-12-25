import { animate } from 'motion/mini';
import { components, viewerLayout } from '../design-system/tokens/components';
import { enterEase, primitives, retreatEase } from '../design-system/tokens/primitives';

const overrides: Record<string, string> = {
  position: 'fixed',
  top: '50%',
  left: '50%',
  right: 'auto',
  bottom: 'auto',
  'margin-top': '0px',
  'margin-right': '0px',
  'margin-bottom': '0px',
  'margin-left': '0px',
  'padding-top': '0px',
  'padding-right': '0px',
  'padding-bottom': '0px',
  'padding-left': '0px',
  'border-top-width': '0px',
  'border-right-width': '0px',
  'border-bottom-width': '0px',
  'border-left-width': '0px',
  'min-width': '0px',
  'min-height': '0px',
  'max-width': 'none',
  'max-height': 'none',
  'box-sizing': 'border-box',
  'object-fit': 'contain',
  'object-position': 'center',
  'background-color': components['stage-black'],
  'border-top-left-radius': primitives['radius-stage'],
  'border-top-right-radius': primitives['radius-stage'],
  'border-bottom-left-radius': primitives['radius-stage'],
  'border-bottom-right-radius': primitives['radius-stage'],
  transform: 'translate(-50%, -50%)',
  translate: 'none',
  rotate: 'none',
  scale: 'none',
  transition: 'none',
  animation: 'none',
  'clip-path': 'none',
  opacity: '1',
  visibility: 'visible',
  'pointer-events': 'auto',
  'z-index': 'auto',
};

interface Value {
  value: string;
  priority: string;
}

let finishRetreat: (() => void) | undefined;

export function promote(video: HTMLVideoElement, close: () => void, signal: AbortSignal) {
  finishRetreat?.();
  if (typeof video.showPopover !== 'function' || video.hasAttribute('popover') || document.fullscreenElement) return;
  const old = new Map<string, Value>();
  const applied = new Map<string, string>();
  const startingStyle = video.getAttribute('style');
  let lastStyle = startingStyle;
  let changedByPage = false;
  let fullscreen = false;

  function write(name: string, value: string) {
    const previous = video.style.getPropertyValue(name);
    const priority = video.style.getPropertyPriority(name);
    if (previous !== applied.get(name) || priority !== 'important') old.set(name, { value: previous, priority });
    if (previous === value && priority === 'important') return;
    video.style.setProperty(name, value, 'important');
    applied.set(name, video.style.getPropertyValue(name));
  }

  const curtain = document.createElement('div');
  curtain.setAttribute('popover', 'manual');
  curtain.setAttribute('aria-hidden', 'true');
  const curtainStyle = {
    position: 'fixed', inset: '0', margin: '0', padding: '0', border: '0', width: 'auto', height: 'auto',
    'max-width': 'none', 'max-height': 'none', overflow: 'hidden', background: primitives.scrim,
  };
  for (const [name, value] of Object.entries(curtainStyle)) curtain.style.setProperty(name, value, 'important');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let entry: ReturnType<typeof animate> | undefined;

  function removeCurtain(withMotion: boolean) {
    const fade = withMotion && !reducedMotion.matches && curtain.matches(':popover-open');
    const opacity = fade ? getComputedStyle(curtain).opacity : '0';
    entry?.cancel();
    if (!fade) {
      curtain.remove();
      return;
    }
    curtain.style.setProperty('pointer-events', 'none', 'important');
    const finish = () => {
      if (finishRetreat === finish) finishRetreat = undefined;
      retreat.cancel();
      curtain.remove();
    };
    const retreat = animate(curtain, { opacity: [Number(opacity), 0] }, {
      duration: parseFloat(primitives['motion-retreat']) / 1000, ease: retreatEase, onComplete: finish,
    });
    finishRetreat = finish;
  }

  let restored = false;
  function restore(animate = false) {
    if (restored) return;
    restored = true;
    styles.disconnect();
    if (video.getAttribute('popover') === 'manual') {
      try { video.hidePopover(); } catch { /* The page may have detached the video. */ }
      video.removeAttribute('popover');
    }
    removeCurtain(animate);
    if (!changedByPage && video.getAttribute('style') === lastStyle) {
      if (startingStyle === null) video.removeAttribute('style');
      else video.setAttribute('style', startingStyle);
      return;
    }
    for (const [name, previous] of old) {
      if (video.style.getPropertyValue(name) !== applied.get(name) || video.style.getPropertyPriority(name) !== 'important') continue;
      if (previous.value) video.style.setProperty(name, previous.value, previous.priority);
      else video.style.removeProperty(name);
    }
    if (startingStyle === null && video.style.length === 0) video.removeAttribute('style');
  }

  function fit(reapply = false) {
    const pageChanged = video.getAttribute('style') !== lastStyle;
    changedByPage ||= pageChanged;
    if (reapply || (!fullscreen && pageChanged)) {
      for (const [name, value] of Object.entries(overrides)) {
        write(name, fullscreen && name.endsWith('-radius') ? '0px' : value);
      }
    }
    if (fullscreen) {
      write('width', '100vw');
      write('height', '100vh');
    } else {
      const viewport = document.documentElement;
      const { minimumStageGutter, maximumStageGutter } = viewerLayout;
      const gutter = Math.min(maximumStageGutter, Math.max(minimumStageGutter, Math.min(viewport.clientWidth, viewport.clientHeight) * .05));
      const ratio = video.videoWidth / video.videoHeight || 16 / 9;
      const maxWidth = Math.max(1, viewport.clientWidth - gutter * 2);
      const maxHeight = Math.max(1, viewport.clientHeight - gutter * 2);
      const width = Math.min(maxWidth, maxHeight * ratio);
      write('width', `${width}px`);
      write('height', `${width / ratio}px`);
    }
    lastStyle = video.getAttribute('style');
  }

  const styles = new MutationObserver(() => {
    if (!fullscreen && video.getAttribute('style') !== lastStyle) fit();
  });

  function showVideo() {
    if (video.getAttribute('popover') !== 'manual') return false;
    video.showPopover();
    return video.matches(':popover-open');
  }

  try {
    document.documentElement.append(curtain);
    curtain.showPopover();
    video.setAttribute('popover', 'manual');
    fit(true);
    if (!showVideo() || !curtain.matches(':popover-open')) throw new Error('Popover did not open');
    if (!reducedMotion.matches) {
      entry = animate(curtain, { opacity: [0, 1] }, {
        duration: parseFloat(primitives['motion-standard']) / 1000, ease: enterEase,
      });
    }
    styles.observe(video, { attributeFilter: ['style'] });
  } catch {
    restore();
    return;
  }

  curtain.addEventListener('click', () => { if (!fullscreen) close(); }, { signal });
  curtain.addEventListener('wheel', event => event.preventDefault(), { signal, passive: false });
  curtain.addEventListener('touchmove', event => event.preventDefault(), { signal, passive: false });
  return {
    fit, restore, showVideo,
    setFullscreen(active: boolean) {
      if (video.getAttribute('popover') !== 'manual') return false;
      fullscreen = active;
      entry?.cancel();
      curtain.style.setProperty('background', active ? components['stage-black'] : primitives.scrim, 'important');
      fit(true);
      // Reopen in paint order so the backdrop covers the site without covering the video.
      video.hidePopover();
      curtain.hidePopover();
      curtain.showPopover();
      return showVideo() && curtain.matches(':popover-open');
    },
  };
}
