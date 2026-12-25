import { animate } from 'motion/mini';
import { button, node } from '../design-system/dom';
import { installStyles } from '../design-system/styles';
import { viewerLayout } from '../design-system/tokens/components';
import { enterEase, primitives } from '../design-system/tokens/primitives';
import { viewerTranslation } from '../i18n-viewer';
import { applyPreferences, type Preferences } from '../preferences';
import { createControls } from './controls';
import { promote } from './theater';
import viewerCss from './viewer.css';

const idleDelay = 2400;
const dragThreshold = 4;
const arrowStep = 24;

interface Point {
  x: number;
  y: number;
}

export function mountViewer(video: HTMLVideoElement, preferences: Preferences, systemLanguage: string, onDispose: () => void) {
  const lifecycle = new AbortController();
  const { signal } = lifecycle;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const priorFocus = document.activeElement;
  const fullscreenTarget = document.documentElement;
  const host = node('lens-layer' as 'div');
  const shadow = host.attachShadow({ mode: 'closed' });
  const root = node('div', 'lens-ui viewer-ui');
  root.tabIndex = -1;
  const locale = applyPreferences(root, preferences, systemLanguage);
  const reveal = button(viewerTranslation(locale)('reveal'), 'primary reveal-controls', 'play');
  reveal.hidden = true;
  const moveAction = button(viewerTranslation(locale)('moveDock'), 'move-dock-action');
  const moveHelp = node('span', 'tip dock-placement-help', viewerTranslation(locale)('placeDockHelp'));
  moveHelp.id = 'lens-move-help';
  moveHelp.hidden = true;
  moveAction.setAttribute('aria-describedby', moveHelp.id);
  let prefs = preferences;
  let frame = 0;
  let timer = 0;
  let idleAt = 0;
  let fullscreenSession = false;
  let theater: ReturnType<typeof promote>;
  let stopped = false;
  let pressedPointer: number | undefined;
  let drag: { id: number; start: Point; origin: Point; moving: boolean } | undefined;
  let placingDock = false;
  let position: Point | undefined;
  let dockHeight = 0;
  let dockMotion: ReturnType<typeof animate> | undefined;
  const media = createControls({
    video, locale, signal, initialRefraction: preferences.glassRefraction, moveAction,
    onClose: dismiss, onFullscreen: toggleFullscreen, onActivity: activity,
  });
  media.dock.append(moveHelp);
  root.append(media.root, reveal);

  function dismiss() {
    close(true);
  }

  function close(animate = false) {
    if (stopped) return;
    stopped = true;
    const hadFocus = document.activeElement === host || document.activeElement === document.body || document.activeElement === video;
    lifecycle.abort();
    dockMotion?.cancel();
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    observer.disconnect();
    if (fullscreenSession && document.fullscreenElement === fullscreenTarget) void document.exitFullscreen().catch(() => {});
    theater?.restore(animate && !fullscreenSession);
    host.remove();
    if (hadFocus && priorFocus instanceof HTMLElement && priorFocus.isConnected) priorFocus.focus({ preventScroll: true });
    onDispose();
  }

  function promoteDock() {
    if (typeof host.showPopover !== 'function') return false;
    try {
      host.setAttribute('popover', 'manual');
      if (host.matches(':popover-open')) host.hidePopover();
      host.showPopover();
      return host.matches(':popover-open');
    } catch {
      host.removeAttribute('popover');
      return false;
    }
  }

  function layout() {
    frame = 0;
    if (!video.isConnected || !host.isConnected) {
      close();
      return;
    }
    const width = document.documentElement.clientWidth;
    const height = document.documentElement.clientHeight;
    const rect = video.getBoundingClientRect();
    const { anchorMinimumWidth, compactThreshold, dockInset, dockMax, minimumStageGutter,
      shortStageHeight, viewportDockInset, visibleStageHeight } = viewerLayout;
    const gutter = minimumStageGutter;
    const fits = rect.height >= visibleStageHeight && rect.bottom > dockInset && rect.top < height;
    const usable = fits && rect.width >= anchorMinimumWidth ? rect.width - 2 * gutter : dockMax;
    const dockWidth = Math.max(0, Math.min(dockMax, width - 2 * gutter, usable));
    const x = position?.x ?? (fits ? (rect.left + rect.right) / 2 : width / 2);
    const center = Math.max(dockWidth / 2 + gutter, Math.min(x, width - dockWidth / 2 - gutter));
    host.style.setProperty('--dock-inline', `${dockWidth}px`);
    host.style.setProperty('--dock-left', `${center}px`);
    if (!media.root.hidden) dockHeight = media.root.offsetHeight;
    const spaceBelow = height - rect.bottom;
    const fitsBelow = theater && (rect.height < shortStageHeight || width < compactThreshold) && spaceBelow >= dockHeight + 2 * gutter;
    let bottom: number = viewportDockInset;
    if (position) {
      const top = Math.max(gutter, Math.min(position.y, height - dockHeight - gutter));
      bottom = Math.max(0, height - top - dockHeight);
      position = { x: center, y: top };
    } else if (fitsBelow) bottom = spaceBelow - dockHeight - gutter;
    else if (fits) bottom = Math.max(viewportDockInset, height - Math.min(height, rect.bottom) + dockInset);
    host.style.setProperty('--dock-bottom', `${bottom}px`);
    const above = height - bottom - dockHeight;
    const menuBelow = above < shortStageHeight && bottom > above;
    root.dataset.menuBelow = String(menuBelow);
    host.style.setProperty('--menu-room', `${Math.max(0, (menuBelow ? bottom : above) - 2 * gutter)}px`);
  }

  function schedule() {
    if (!frame && !stopped) frame = requestAnimationFrame(layout);
  }

  function revealControls(focus = false) {
    if (media.root.hidden) {
      focus ||= shadow.activeElement === reveal;
      media.root.dataset.instant = String(focus);
      media.setVisible(true);
      media.root.inert = false;
      reveal.hidden = true;
      schedule();
    }
    if (focus) media.play.focus({ preventScroll: true });
  }

  function canHide() {
    return prefs.autoHide && !media.root.hidden && media.menu.hidden && !media.status.textContent && !placingDock
      && pressedPointer === undefined && !shadow.activeElement?.matches('button:focus-visible, input:focus-visible');
  }

  function armIdle() {
    if (stopped || !canHide()) {
      clearTimeout(timer);
      timer = 0;
      return;
    }
    idleAt = performance.now() + idleDelay;
    if (!timer) timer = window.setTimeout(hideWhenIdle, idleDelay);
  }

  function hideWhenIdle() {
    timer = 0;
    if (!canHide()) return;
    const remaining = idleAt - performance.now();
    if (remaining > 0) {
      timer = window.setTimeout(hideWhenIdle, remaining);
      return;
    }
    media.root.dataset.instant = 'false';
    reveal.hidden = false;
    media.root.inert = true;
    media.setVisible(false);
  }

  function activity() {
    if (stopped) return;
    revealControls();
    armIdle();
  }

  function setPlacement(active: boolean) {
    if (placingDock === active) return;
    placingDock = active;
    moveHelp.hidden = !active;
    if (active) media.more.setAttribute('aria-describedby', moveHelp.id);
    else media.more.removeAttribute('aria-describedby');
    armIdle();
  }

  function dockOrigin(): Point {
    const { left, top, width } = host.getBoundingClientRect();
    return { x: left + width / 2, y: top };
  }

  function startDrag(event: PointerEvent) {
    if (!event.isPrimary || event.button !== 0 || drag) return;
    if (event.target instanceof Element && event.target.closest('button, input')) return;
    const { left, top, width } = media.root.getBoundingClientRect();
    drag = {
      id: event.pointerId, start: { x: event.clientX, y: event.clientY },
      origin: { x: left + width / 2, y: top }, moving: false,
    };
    media.dock.setPointerCapture(event.pointerId);
  }

  function settlePresentation(before: DOMRect | undefined, fullscreen: boolean) {
    dockMotion?.cancel();
    cancelAnimationFrame(frame);
    layout();
    if (!before || reducedMotion.matches || stopped) return;
    const after = media.root.getBoundingClientRect();
    const x = before.left + (before.width - after.width) / 2 - after.left;
    const delta = before.bottom - after.bottom;
    const y = Math.hypot(x, delta) < 1 ? (fullscreen ? primitives['s-1'] : `-${primitives['s-1']}`) : `${delta}px`;
    dockMotion = animate(media.root,
      { translate: [`${x}px ${y}`, 'none'] },
      { duration: parseFloat(primitives['motion-settle']) / 1000, ease: enterEase,
        onComplete: () => media.root.style.removeProperty('translate') },
    );
  }

  function dragDock(event: PointerEvent) {
    if (!drag || event.pointerId !== drag.id) return;
    const x = event.clientX - drag.start.x;
    const y = event.clientY - drag.start.y;
    if (!drag.moving && Math.hypot(x, y) < dragThreshold) return;
    if (!drag.moving) {
      dockMotion?.cancel();
      drag.moving = true;
      media.dock.dataset.dragging = 'true';
      setPlacement(false);
    }
    position = { x: drag.origin.x + x, y: drag.origin.y + y };
    schedule();
  }

  function endPress(event?: PointerEvent) {
    if (drag && (!event || event.pointerId === drag.id)) {
      delete media.dock.dataset.dragging;
      drag = undefined;
    }
    if (!event || event.pointerId === pressedPointer) {
      pressedPointer = undefined;
      armIdle();
    }
  }

  function restoreAfterFullscreen() {
    const before = media.root.hidden ? undefined : media.root.getBoundingClientRect();
    fullscreenSession = false;
    media.setFullscreen(false);
    if (theater) {
      try {
        if (!theater.setFullscreen(false) || !promoteDock()) throw new Error();
      } catch {
        theater.restore();
        theater = undefined;
      }
    }
    activity();
    settlePresentation(before, false);
    media.play.focus({ preventScroll: true });
  }

  async function toggleFullscreen() {
    if (fullscreenSession) {
      if (document.fullscreenElement === fullscreenTarget) await document.exitFullscreen();
      return;
    }
    if (!theater || document.fullscreenElement) throw new Error();
    setPlacement(false);
    const before = media.root.hidden ? undefined : media.root.getBoundingClientRect();
    fullscreenSession = true;
    try {
      // Both the video and the dock must be descendants of the fullscreen element to keep keyboard access.
      await fullscreenTarget.requestFullscreen();
      if (document.fullscreenElement !== fullscreenTarget) return;
      if (stopped) {
        await document.exitFullscreen();
        return;
      }
      if (!theater?.setFullscreen(true) || !promoteDock()) throw new Error();
      media.setFullscreen(true);
      activity();
      settlePresentation(before, true);
      media.play.focus({ preventScroll: true });
    } catch (error) {
      if (!stopped && fullscreenSession) {
        if (document.fullscreenElement === fullscreenTarget) await document.exitFullscreen();
        if (fullscreenSession) restoreAfterFullscreen();
      }
      throw error;
    }
  }

  function loseTheater() {
    theater?.restore();
    theater = undefined;
    if (fullscreenSession) {
      media.report('fullError');
      void toggleFullscreen().catch(() => {});
    }
    schedule();
  }

  const ancestry = new Set<Node>();

  function observeAncestry() {
    observer.disconnect();
    ancestry.clear();
    // A removal or move can happen at any level, including outside nested shadow roots.
    for (let node: Node | null = video; node; node = node instanceof ShadowRoot ? node.host : node.parentNode) {
      ancestry.add(node);
      if (node !== video) observer.observe(node, { childList: true });
    }
    observer.observe(document.documentElement, { childList: true });
  }

  const observer = new MutationObserver(changes => {
    if (!video.isConnected || !host.isConnected) {
      close();
      return;
    }
    let relocated = false;
    for (const { removedNodes } of changes) {
      for (const removed of removedNodes) if (ancestry.has(removed)) relocated = true;
      if (relocated) break;
    }
    if (!relocated) return;
    observeAncestry();
    if (!theater || video.matches(':popover-open')) {
      schedule();
      return;
    }
    // Reconnecting a player can close its popover without a close event.
    try {
      const focused = shadow.activeElement;
      if (theater.showVideo() && promoteDock()) {
        if (focused instanceof HTMLElement) focused.focus({ preventScroll: true });
        schedule();
      } else loseTheater();
    } catch {
      loseTheater();
    }
  });

  try {
    installStyles(shadow, viewerCss);
    shadow.append(root);
    theater = promote(video, dismiss, signal);
    document.documentElement.append(host);
    if (!promoteDock() && theater) {
      theater.restore();
      theater = undefined;
    }
    layout();

    const resize = new ResizeObserver(schedule);
    resize.observe(video);
    resize.observe(document.documentElement);
    resize.observe(media.root);
    resize.observe(reveal);
    signal.addEventListener('abort', () => resize.disconnect(), { once: true });
    observeAncestry();

    window.addEventListener('resize', () => { if (!fullscreenSession) theater?.fit(); schedule(); }, { signal, passive: true });
    window.addEventListener('scroll', schedule, { signal, capture: true, passive: true });
    window.addEventListener('pagehide', () => close(), { signal });
    reducedMotion.addEventListener('change', () => {
      if (reducedMotion.matches) dockMotion?.cancel();
    }, { signal });
    video.addEventListener('loadedmetadata', () => { if (!fullscreenSession) theater?.fit(); schedule(); }, { signal });
    video.addEventListener('resize', () => { if (!fullscreenSession) theater?.fit(); schedule(); }, { signal });
    video.addEventListener('toggle', () => {
      if (theater && !video.matches(':popover-open')) loseTheater();
    }, { signal });
    video.addEventListener('dblclick', () => {
      if (theater && !fullscreenSession) void toggleFullscreen().catch(() => media.report('fullError'));
    }, { signal });
    for (const event of ['play', 'pause', 'ended']) {
      video.addEventListener(event, activity, { signal, passive: true });
    }
    window.addEventListener('pointermove', activity, { signal, capture: true, passive: true });
    window.addEventListener('pointerup', endPress, { signal, capture: true });
    window.addEventListener('pointercancel', endPress, { signal, capture: true });
    window.addEventListener('blur', () => endPress(), { signal });
    root.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      pressedPointer = event.pointerId;
      armIdle();
    }, { signal, capture: true });
    root.addEventListener('focusin', armIdle, { signal });
    root.addEventListener('focusout', () => queueMicrotask(armIdle), { signal });
    reveal.addEventListener('click', () => revealControls(true), { signal });
    media.dock.addEventListener('pointerdown', startDrag, { signal });
    media.dock.addEventListener('pointermove', dragDock, { signal });
    media.dock.addEventListener('lostpointercapture', endPress, { signal });
    moveAction.addEventListener('click', () => {
      setPlacement(true);
      media.closeMenu(true);
    }, { signal });
    root.addEventListener('click', event => {
      if (event.target instanceof Node && !moveAction.contains(event.target)) setPlacement(false);
    }, { signal });
    media.more.addEventListener('keydown', event => {
      if (!placingDock) return;
      if (event.key === 'Enter') {
        event.preventDefault();
        setPlacement(false);
        return;
      }
      if (event.key === 'Tab') setPlacement(false);
      const point = position ?? dockOrigin();
      switch (event.key) {
        case 'ArrowLeft': position = { ...point, x: point.x - arrowStep }; break;
        case 'ArrowRight': position = { ...point, x: point.x + arrowStep }; break;
        case 'ArrowUp': position = { ...point, y: point.y - arrowStep }; break;
        case 'ArrowDown': position = { ...point, y: point.y + arrowStep }; break;
        default: return;
      }
      event.preventDefault();
      event.stopPropagation();
      schedule();
    }, { signal });
    window.addEventListener('click', event => {
      if (!placingDock || event.detail === 0 || event.composedPath().includes(host)) return;
      event.preventDefault();
      event.stopPropagation();
      position = { x: event.clientX, y: event.clientY - dockHeight / 2 };
      setPlacement(false);
      schedule();
    }, { signal, capture: true });
    document.addEventListener('pointerdown', event => {
      if (event.composedPath().includes(host)) return;
      if (event.pointerType === 'touch') activity();
      media.closeMenu();
    }, { signal, capture: true });
    document.addEventListener('fullscreenchange', () => {
      if (fullscreenSession && document.fullscreenElement !== fullscreenTarget) restoreAfterFullscreen();
    }, { signal });
    document.addEventListener('keydown', event => {
      if (document.fullscreenElement && !fullscreenSession) return;
      if (event.key === 'Escape' && !fullscreenSession && (theater || event.composedPath().includes(host))) {
        event.preventDefault();
        event.stopPropagation();
        if (placingDock) setPlacement(false);
        else if (!media.closeMenu(true) && !media.dismissTooltip()) dismiss();
      }
      if (event.key === 'Tab' && (theater || fullscreenSession)) {
        const items = [...root.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled)')]
          .filter(element => !element.closest('[hidden]') && element.getClientRects().length);
        const focused = shadow.activeElement;
        if (!focused || focused === root || (event.shiftKey && focused === items[0]) || (!event.shiftKey && focused === items.at(-1))) {
          event.preventDefault();
          (event.shiftKey ? items.at(-1) : items[0])?.focus();
        }
      }
    }, { signal, capture: true });
    root.focus({ preventScroll: true });
    activity();
  } catch (error) {
    close();
    throw error;
  }

  return {
    video,
    signal,
    close: () => close(),
    dismiss,
    focus: () => revealControls(true),
    update(next: Preferences) {
      prefs = next;
      const updated = applyPreferences(root, next, systemLanguage);
      media.setLocale(updated);
      media.setRefraction(next.glassRefraction);
      const moveLabel = moveAction.lastElementChild;
      if (moveLabel) moveLabel.textContent = viewerTranslation(updated)('moveDock');
      moveHelp.textContent = viewerTranslation(updated)('placeDockHelp');
      reveal.setAttribute('aria-label', viewerTranslation(updated)('reveal'));
      const label = reveal.lastElementChild;
      if (label) label.textContent = viewerTranslation(updated)('reveal');
      activity();
    },
  };
}
