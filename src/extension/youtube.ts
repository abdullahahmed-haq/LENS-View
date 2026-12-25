import apertureMono from '../../docs/assets/brand/aperture-mono.svg';
import { palette, primitives } from '../design-system/tokens/primitives';
import { dark } from '../design-system/tokens/themes';
import { launchLabels, preferredLocale } from '../i18n-viewer';
import { defaults, type Preferences } from '../preferences';
import type { OpenReply } from './protocol';
import { readPreferences, watchPreferences } from './storage';

const triggerClass = 'lens-yt-trigger';
const playerSelector = '.html5-video-player';
const playerParts = 'video, .ytp-right-controls';
const discoverySelector = `${playerSelector}, #masthead-container`;
const triggerSelector = `${playerSelector} > .${triggerClass}`;
const markSelector = `${triggerSelector} > span`;
const youtubeCss = `
${triggerSelector} {
  --lens-yt-top: ${primitives['s-2']};
  --lens-yt-target-size: ${primitives.target};
  --lens-yt-mark-size: calc(${primitives['s-6']} + ${primitives['s-1']});
  --lens-yt-target-outset: calc((var(--lens-yt-target-size) - var(--lens-yt-mark-size)) / 2);
  appearance: none;
  position: absolute;
  top: calc(max(var(--lens-yt-top), ${primitives['s-2']} + var(--lens-yt-masthead-clearance, 0px)) - var(--lens-yt-target-outset));
  left: calc(${primitives['s-2']} - var(--lens-yt-target-outset));
  /* Above .ytp-overlays-container (59), below native player menus. */
  z-index: 60;
  display: grid;
  place-items: center;
  box-sizing: border-box;
  width: var(--lens-yt-target-size);
  height: var(--lens-yt-target-size);
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
  transition: opacity ${primitives['motion-quick']} ${primitives['ease-enter']};
}
${markSelector} {
  display: grid;
  place-items: center;
  box-sizing: border-box;
  width: var(--lens-yt-mark-size);
  height: var(--lens-yt-mark-size);
  border: ${primitives.line} solid rgb(255 255 255 / .24);
  border-radius: ${primitives['radius-full']};
  background-color: rgb(${dark['glass-rgb']} / .78);
  color: ${palette.white};
  pointer-events: none;
  transition: background-color ${primitives['motion-quick']} ${primitives['ease-enter']},
    color ${primitives['motion-quick']} ${primitives['ease-enter']};
}
${markSelector} svg {
  width: ${primitives['icon-small']};
  height: ${primitives['icon-small']};
  display: block;
}
${playerSelector}.ytp-small-mode > .${triggerClass} {
  --lens-yt-target-size: ${primitives['target-menu']};
  --lens-yt-mark-size: ${primitives['s-6']};
}
${playerSelector}:is(.ytp-embed, .ytp-fullscreen:not(.ytp-hide-fullscreen-title)) > .${triggerClass} {
  --lens-yt-top: ${primitives['s-16']};
}
${triggerSelector}:is(:hover, :active, [data-opaque="true"]) > span {
  background-color: rgb(${dark['glass-rgb']});
}
${triggerSelector}[aria-pressed="true"] > span {
  color: rgb(${dark['glass-rgb']});
  background-color: ${palette.white};
}
${triggerSelector}:focus-visible {
  outline: none;
  transition: none;
}
${triggerSelector}:focus-visible > span {
  outline: ${primitives['focus-width']} solid currentColor;
  outline-offset: -${primitives['focus-width']};
}
@media (hover: hover) {
  ${playerSelector}.ytp-autohide:not(.ytp-touch-mode) > .${triggerClass}:not(:is(:hover, :focus-visible)) {
    opacity: 0;
    pointer-events: none;
  }
}
@media (prefers-contrast: more), (prefers-reduced-transparency: reduce) {
  ${triggerSelector}[aria-pressed="false"] > span { background-color: rgb(${dark['glass-rgb']}); }
}
@media (forced-colors: active) {
  ${triggerSelector}[aria-pressed="false"] > span {
    forced-color-adjust: none;
    color: ButtonText;
    background-color: ButtonFace;
    border-color: ButtonText;
  }
  ${triggerSelector}[aria-pressed="true"] > span {
    forced-color-adjust: none;
    color: HighlightText;
    background-color: Highlight;
    border-color: HighlightText;
  }
}
@media (prefers-reduced-motion: reduce) {
  ${triggerSelector}, ${markSelector} { transition: none; }
}
`;

const scope = globalThis as typeof globalThis & {
  lensYouTubeRegistered?: true;
  lensTargetVideo?: HTMLVideoElement;
  lensViewerVideo?: HTMLVideoElement;
  lensOnViewerChange?: () => void;
};

if (!scope.lensYouTubeRegistered) {
  scope.lensYouTubeRegistered = true;
  const lifecycle = new AbortController();
  const { signal } = lifecycle;
  const language = chrome.i18n.getUILanguage();
  const buttons = new Map<Element, HTMLButtonElement>();
  const pendingPlayers = new Set<Element>();
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(youtubeCss);
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];

  let preferences = defaults;
  let markTemplate: Element | undefined;
  let frame = 0;
  let busy = false;
  let watchPlayer: HTMLElement | null = null;
  let masthead: HTMLElement | null = null;
  let positionPending = false;
  const resizeObserver = new ResizeObserver(schedulePosition);

  function createMark() {
    if (!markTemplate) {
      markTemplate = new DOMParser().parseFromString(apertureMono, 'image/svg+xml').documentElement;
      markTemplate.setAttribute('aria-hidden', 'true');
      markTemplate.setAttribute('focusable', 'false');
    }
    return document.importNode(markTemplate, true);
  }

  function playerVideo(player: Element | null) {
    const video = player?.querySelector('video.html5-main-video') ?? player?.querySelector('video');
    return video instanceof HTMLVideoElement ? video : undefined;
  }

  function updateButton(button: HTMLButtonElement) {
    const locale = preferences.language === 'system' ? preferredLocale(language) : preferences.language;
    const active = Boolean(scope.lensViewerVideo && playerVideo(button.parentElement) === scope.lensViewerVideo);
    const label = launchLabels[locale][active ? 'close' : 'openLens'];
    button.lang = locale;
    button.dataset.opaque = String(preferences.opaque);
    button.setAttribute('aria-pressed', String(active));
    button.setAttribute('aria-label', label);
    button.title = label;
  }

  function updateAll() {
    for (const button of buttons.values()) updateButton(button);
  }

  async function toggleFromButton(button: HTMLButtonElement) {
    if (busy) return;
    const video = playerVideo(button.parentElement);
    if (!video) return;
    busy = true;
    button.setAttribute('aria-disabled', 'true');
    scope.lensTargetVideo = video;
    try {
      await chrome.runtime.sendMessage({ kind: 'lens.youtube.toggle' }) as OpenReply;
    } catch {
      // A navigation or extension reload can invalidate the request.
    } finally {
      delete scope.lensTargetVideo;
      busy = false;
      if (button.isConnected) {
        button.removeAttribute('aria-disabled');
        updateButton(button);
      }
    }
  }

  function createButton() {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = triggerClass;
    const mark = document.createElement('span');
    mark.append(createMark());
    button.append(mark);
    for (const type of ['keydown', 'keyup'] as const) {
      button.addEventListener(type, event => {
        if (event.key === ' ' || event.key === 'Enter') event.stopPropagation();
      });
    }
    button.addEventListener('dblclick', event => event.stopPropagation());
    button.addEventListener('click', event => {
      event.stopPropagation();
      void toggleFromButton(button);
    });
    return button;
  }

  function updateMastheadClearance() {
    if (!watchPlayer) return;
    const button = buttons.get(watchPlayer);
    if (!button) return;
    let clearance = 0;
    if (masthead && !document.fullscreenElement) {
      const header = masthead.getBoundingClientRect();
      const player = watchPlayer.getBoundingClientRect();
      if (header.height && header.bottom > player.top && header.bottom + button.offsetHeight <= player.bottom
        && getComputedStyle(masthead).visibility === 'visible') {
        clearance = header.bottom - player.top;
      }
    }
    const value = `${clearance}px`;
    if (button.style.getPropertyValue('--lens-yt-masthead-clearance') !== value) {
      button.style.setProperty('--lens-yt-masthead-clearance', value);
    }
  }

  function sync() {
    frame = 0;
    if (signal.aborted) return;
    for (const player of pendingPlayers) {
      if (!player.isConnected || !player.matches(playerSelector)) continue;
      let button = buttons.get(player);
      if (!button && player.querySelector('.ytp-right-controls') && playerVideo(player)) {
        player.querySelector(`:scope > .${triggerClass}`)?.remove();
        button = createButton();
        player.prepend(button);
        buttons.set(player, button);
        positionPending = true;
      }
      if (button) updateButton(button);
    }
    pendingPlayers.clear();
    const nextMasthead = document.getElementById('masthead-container');
    const nextPlayer = document.getElementById('movie_player');
    if (nextPlayer !== watchPlayer || nextMasthead !== masthead) {
      resizeObserver.disconnect();
      watchPlayer = nextPlayer;
      masthead = nextMasthead;
      if (watchPlayer && masthead) {
        resizeObserver.observe(watchPlayer);
        resizeObserver.observe(masthead);
      }
      positionPending = true;
    }
    if (positionPending) {
      positionPending = false;
      updateMastheadClearance();
    }
  }

  function scheduleSync() {
    if (!frame && !signal.aborted) frame = requestAnimationFrame(sync);
  }

  function schedulePosition() {
    positionPending = true;
    scheduleSync();
  }

  function discover() {
    for (const player of document.querySelectorAll(playerSelector)) pendingPlayers.add(player);
    schedulePosition();
  }

  function trackMutations(changes: MutationRecord[]) {
    for (const [player, button] of buttons) {
      if (button.parentElement !== player || !player.isConnected) {
        buttons.delete(player);
        if (player.isConnected) pendingPlayers.add(player);
      }
    }
    if ((masthead && !masthead.isConnected) || (watchPlayer && !watchPlayer.isConnected)) positionPending = true;

    for (const { target, addedNodes, removedNodes } of changes) {
      const player = target instanceof Element ? target.closest(playerSelector) : null;
      for (const node of addedNodes) {
        if (!(node instanceof Element) || !node.isConnected || node.classList.contains(triggerClass)) continue;
        if (node.matches(discoverySelector)) collect(node);
        for (const found of node.querySelectorAll(discoverySelector)) collect(found);
        if (player && (node.matches(playerParts) || node.querySelector(playerParts))) pendingPlayers.add(player);
      }
      if (!player || !scope.lensViewerVideo) continue;
      for (const node of removedNodes) {
        if (node.contains(scope.lensViewerVideo)) pendingPlayers.add(player);
      }
    }
    if (pendingPlayers.size || positionPending) scheduleSync();
  }

  function collect(element: Element) {
    if (element.matches(playerSelector)) pendingPlayers.add(element);
    if (element.id === 'masthead-container') positionPending = true;
  }

  function applySettings(updated: Preferences) {
    preferences = updated;
    updateAll();
  }

  scope.lensOnViewerChange = updateAll;
  discover();
  const observer = new MutationObserver(trackMutations);
  observer.observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener('yt-navigate-finish', discover, { signal, passive: true });
  window.addEventListener('scroll', () => {
    if (masthead && watchPlayer) schedulePosition();
  }, { signal, passive: true });
  window.addEventListener('resize', schedulePosition, { signal, passive: true });
  document.addEventListener('fullscreenchange', schedulePosition, { signal });
  void readPreferences().then(preferences => {
    if (!signal.aborted) applySettings(preferences);
  }).catch(() => {});
  watchPreferences(applySettings, signal);
  window.addEventListener('pagehide', event => {
    if (event.persisted) return;
    lifecycle.abort();
    cancelAnimationFrame(frame);
    observer.disconnect();
    resizeObserver.disconnect();
    delete scope.lensOnViewerChange;
    delete scope.lensTargetVideo;
    for (const button of buttons.values()) button.remove();
    buttons.clear();
    pendingPlayers.clear();
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter(item => item !== sheet);
  }, { signal });
}
