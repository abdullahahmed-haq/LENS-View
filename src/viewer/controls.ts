import glassFilter from '../design-system/glass.svg';
import { button, icon, iconButton, labelIcon, node, paintRange, range, type IconName } from '../design-system/dom';
import { glassRefraction } from '../design-system/tokens/glass';
import { clock, numberLabel, spokenTime, viewerTranslation, type Locale } from '../i18n-viewer';
import { fullscreenAvailable, pictureInPictureAvailable, rateOptions, readRanges, seek, seekStep } from '../media/playback';

const events = [
  'loadedmetadata', 'loadeddata', 'durationchange', 'canplay',
  'play', 'pause', 'ended', 'volumechange',
  'enterpictureinpicture', 'leavepictureinpicture',
];

interface ControlOptions {
  video: HTMLVideoElement;
  signal: AbortSignal;
  locale: Locale;
  initialRefraction: number;
  moveAction?: HTMLButtonElement;
  onClose: () => void;
  onFullscreen: () => Promise<void>;
  onActivity: () => void;
}

export function createControls({ video, signal, locale, initialRefraction, moveAction, onClose, onFullscreen, onActivity }: ControlOptions) {
  let language = locale;
  let t = viewerTranslation(locale);
  let statusKey: Parameters<typeof t>[0] | undefined;
  let inFullscreen = false;
  let lastRate = -1;
  let lastLanguage: Locale | undefined;
  let speedRates: readonly number[] = rateOptions;
  let frame = 0;
  let waiting = false;
  let pendingTime: number | undefined;
  let pendingRate: number | undefined;
  let scrubPointer: number | undefined;
  let scrubPreview: number | undefined;
  let timeStart = 0;
  let timeSpan = 0;
  let live = false;
  let clockSecond = -1;
  let clockLocale: Locale | undefined;
  let clockValue = '';
  const root = node('div', 'dock-wrap');
  const dock = node('section', 'dock');
  dock.setAttribute('aria-label', t('viewerTitle'));
  const bar = node('div', 'transport');
  const start = node('div', 'transport-start');
  const audio = node('div', 'audio-group');
  const center = node('div', 'transport-center');
  center.dir = 'ltr';
  const end = node('div', 'presentation');
  const transportButton = (label: string, glyph: IconName, extra = '') => iconButton(label, glyph, `transport-icon ${extra}`);
  const mute = transportButton(t('mute'), 'volume');
  const volume = range(t('volume'), 100, 1);
  const back = transportButton(t('rewind'), 'rewind', 'wide-action');
  const play = transportButton(t('play'), 'play', 'play-main');
  const next = transportButton(t('forward'), 'forward', 'wide-action');
  const fullscreen = transportButton(t('full'), 'maximize', 'wide-action');
  const pip = transportButton(t('pip'), 'pip', 'wide-action selected pip-control');
  const more = transportButton(t('more'), 'more');
  const exit = transportButton(t('close'), 'close', 'dock-close');
  more.setAttribute('aria-expanded', 'false');

  audio.append(mute, volume);
  start.append(audio, fullscreen);
  center.append(back, play, next);
  end.append(pip, more, exit);
  bar.append(start, center, end);

  const timeline = node('div', 'timeline');
  timeline.dir = 'ltr';
  const elapsed = node('span', 'clock', '00:00');
  const remaining = node('span', 'clock', '—');
  const slider = range(t('timeline'), 1, .1);
  timeline.append(elapsed, slider, remaining);
  const status = node('p', 'status detail error dock-status');
  status.setAttribute('role', 'status');

  const menu = node('div', 'dock-menu');
  menu.id = 'lens-media-options';
  menu.hidden = true;
  menu.inert = true;
  more.setAttribute('aria-controls', menu.id);
  const speedField = node('label', 'speed-field');
  const speedHeader = node('span', 'speed-heading');
  const speedCaption = node('span', 'label', t('speed'));
  const speedValue = node('bdi', 'label speed-value');
  speedValue.dir = 'ltr';
  speedValue.setAttribute('aria-hidden', 'true');
  const speed = range(t('speed'), rateOptions.length - 1, 1);
  speedHeader.append(speedCaption, speedValue);
  speedField.append(speedHeader, speed);
  const compactVolume = range(t('volume'), 100, 1);
  const volumeField = node('label', 'field-row compact-action');
  const volumeLabel = node('span', 'label', t('volume'));
  volumeField.append(volumeLabel, compactVolume);
  const menuBack = button(t('rewind'), '', 'rewind');
  const menuNext = button(t('forward'), '', 'forward');
  const menuFullscreen = button(t('full'), '', 'maximize');
  const menuPip = button(t('pip'), 'pip-control', 'pip');
  const menuActions = node('div', 'dock-menu-actions compact-action');
  menuActions.append(menuBack, menuNext, menuFullscreen, menuPip);
  menu.append(speedField, volumeField, menuActions);
  if (moveAction) menu.append(moveAction);
  dock.append(bar, timeline, status);
  const optics = new DOMParser().parseFromString(glassFilter, 'image/svg+xml').documentElement;
  const filter = document.importNode(optics, true);
  const displacement = filter.querySelector('feDisplacementMap');
  let refraction: number | undefined;
  function setRefraction(strength: number) {
    if (refraction === strength) return;
    refraction = strength;
    const scale = strength * glassRefraction.maxScale / glassRefraction.max;
    displacement?.setAttribute('scale', String(scale));
    root.dataset.refracting = String(Boolean(displacement) && scale > 0);
  }
  setRefraction(initialRefraction);
  root.append(filter, dock, menu);

  function report(key?: Parameters<typeof t>[0]) {
    statusKey = key;
    const message = key ? t(key) : '';
    if (status.textContent !== message) status.textContent = message;
    if (key) onActivity();
  }

  function run(action: () => unknown, failure: Parameters<typeof t>[0]) {
    report();
    try {
      Promise.resolve(action()).catch(() => {
        if (!signal.aborted) report(failure);
      });
    } catch {
      report(failure);
    }
    onActivity();
  }

  function closeMenu(returnFocus = false, animate = !returnFocus) {
    if (menu.hidden) return false;
    menu.dataset.instant = String(!animate);
    menu.hidden = true;
    cancelRate();
    menu.inert = true;
    more.setAttribute('aria-expanded', 'false');
    if (returnFocus) more.focus({ preventScroll: true });
    onActivity();
    return true;
  }

  function changeVolume(input: HTMLInputElement) {
    video.volume = Number(input.value) / 100;
    if (video.muted && video.volume > 0) video.muted = false;
  }

  async function togglePip() {
    if (document.pictureInPictureElement === video) {
      await document.exitPictureInPicture();
    } else {
      await video.requestPictureInPicture();
    }
  }

  play.addEventListener('click', () => run(() => video.paused || video.ended ? video.play() : video.pause(), 'playbackError'), { signal });
  mute.addEventListener('click', () => run(() => {
    if (video.volume === 0 && !video.muted) video.volume = .5;
    else video.muted = !video.muted;
  }, 'playbackError'), { signal });
  for (const input of [volume, compactVolume]) {
    input.addEventListener('input', () => run(() => changeVolume(input), 'playbackError'), { signal });
  }
  back.addEventListener('click', () => skip(-seekStep), { signal });
  next.addEventListener('click', () => skip(seekStep), { signal });
  fullscreen.addEventListener('click', () => run(onFullscreen, 'fullError'), { signal });
  pip.addEventListener('click', () => run(togglePip, 'pipError'), { signal });
  menuBack.addEventListener('click', () => { closeMenu(true); back.click(); }, { signal });
  menuNext.addEventListener('click', () => { closeMenu(true); next.click(); }, { signal });
  menuFullscreen.addEventListener('click', () => { closeMenu(true); fullscreen.click(); }, { signal });
  menuPip.addEventListener('click', () => { closeMenu(true); pip.click(); }, { signal });
  exit.addEventListener('click', onClose, { signal });
  more.addEventListener('click', event => {
    const animate = event.detail > 0;
    if (closeMenu(true, animate)) return;
    refreshSpeed();
    menu.dataset.instant = String(!animate);
    menu.hidden = false;
    menu.inert = false;
    more.setAttribute('aria-expanded', 'true');
    menu.scrollTop = 0;
    speed.focus({ preventScroll: true });
    onActivity();
  }, { signal });
  root.addEventListener('pointerdown', event => {
    if (!menu.hidden && event.target instanceof Node && !menu.contains(event.target) && !more.contains(event.target)) closeMenu();
  }, { signal });
  root.addEventListener('focusout', event => {
    const target = event.relatedTarget;
    if (target instanceof Node && !root.contains(target)) closeMenu();
  }, { signal });
  root.addEventListener('pointerout', event => {
    if (event.target instanceof Element) event.target.closest('.icon-button')?.removeAttribute('data-tip-dismissed');
  }, { signal });
  root.addEventListener('focusin', event => {
    if (event.target instanceof Element) event.target.removeAttribute('data-tip-dismissed');
  }, { signal });

  function visible() {
    return !root.hidden && !document.hidden && video.isConnected && !signal.aborted;
  }

  function advancing() {
    return !waiting && !video.paused && !video.ended && !video.seeking &&
      video.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA && video.playbackRate !== 0;
  }

  function syncFrame() {
    const canSeek = pendingTime !== undefined && !video.seeking;
    if (visible() && (canSeek || pendingRate !== undefined || advancing())) {
      if (!frame) frame = requestAnimationFrame(updateFrame);
    } else if (frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  }

  function updateFrame() {
    frame = 0;
    if (!visible()) return;
    // Let the browser finish decoding before applying another intermediate drag position.
    if (!video.seeking) commitTime();
    commitRate();
    if (advancing()) paintTime();
    syncFrame();
  }

  function changeTime(target: number) {
    run(() => {
      if (!seek(video, target)) report('seekError');
    }, 'seekError');
    refreshTime();
  }

  function skip(offset: number) {
    const base = pendingTime ?? video.currentTime;
    clearScrub();
    changeTime(base + offset);
  }

  function commitTime() {
    const target = pendingTime;
    pendingTime = undefined;
    if (target !== undefined) changeTime(target);
  }

  function clearScrub() {
    pendingTime = scrubPointer = scrubPreview = undefined;
  }

  function endScrub(cancel: boolean) {
    scrubPointer = scrubPreview = undefined;
    if (cancel) pendingTime = undefined;
    commitTime();
    paintTime();
    syncFrame();
  }

  slider.addEventListener('pointerdown', event => {
    if (event.isPrimary && event.button === 0) scrubPointer = event.pointerId;
  }, { signal });
  slider.addEventListener('input', () => {
    if (!timeSpan) return;
    const target = timeStart + slider.valueAsNumber;
    if (!Number.isFinite(target)) return;
    pendingTime = target;
    if (scrubPointer !== undefined) scrubPreview = target;
    paintTime(target);
    syncFrame();
  }, { signal });
  slider.addEventListener('change', () => endScrub(false), { signal });
  slider.addEventListener('pointerup', event => {
    if (event.pointerId === scrubPointer) endScrub(false);
  }, { signal });
  for (const event of ['pointercancel', 'lostpointercapture'] as const) {
    slider.addEventListener(event, pointer => {
      if (pointer.pointerId === scrubPointer) endScrub(true);
    }, { signal });
  }

  function commitRate() {
    const rate = pendingRate;
    pendingRate = undefined;
    if (rate === undefined) return;
    run(() => {
      try {
        if (video.playbackRate !== rate) video.playbackRate = rate;
      } finally {
        refreshSpeed();
      }
    }, 'speedError');
  }

  function cancelRate() {
    if (pendingRate === undefined) return;
    pendingRate = undefined;
    refreshSpeed();
    syncFrame();
  }

  speed.addEventListener('input', () => {
    pendingRate = speedRates[speed.valueAsNumber];
    refreshSpeed();
    syncFrame();
  }, { signal });
  speed.addEventListener('change', () => {
    commitRate();
    syncFrame();
  }, { signal });
  speed.addEventListener('pointercancel', cancelRate, { signal });

  function paintTime(time = scrubPreview ?? pendingTime ?? video.currentTime) {
    const current = time - timeStart;
    const displayTime = live ? Math.max(0, current) : time;
    const second = Math.floor(displayTime);
    if (!Object.is(second, clockSecond) || language !== clockLocale) {
      clockSecond = second;
      clockLocale = language;
      elapsed.textContent = clock(displayTime);
      clockValue = spokenTime(language, displayTime);
    }
    paintRange(slider, Math.round(current * 10) / 10, timeSpan || 1, clockValue);
  }

  function refreshTime() {
    if (root.hidden || document.hidden) return;
    const ranges = readRanges(video.seekable);
    timeStart = ranges[0]?.start ?? 0;
    timeSpan = (ranges.at(-1)?.end ?? 0) - timeStart;
    live = video.duration === Infinity;
    const endpoint = live ? t('live') : clock(video.duration);
    if (remaining.textContent !== endpoint) remaining.textContent = endpoint;
    remaining.classList.toggle('localized-clock', live);
    const disabled = timeSpan <= 0;
    if (slider.disabled !== disabled) {
      slider.disabled = back.disabled = next.disabled = menuBack.disabled = menuNext.disabled = disabled;
    }
    paintTime();
    syncFrame();
  }

  function refreshSpeed() {
    const rate = pendingRate ?? video.playbackRate;
    if (rate === lastRate && language === lastLanguage) return;
    // Keep a site-supplied rate available when the slider moves to a preset.
    if (!speedRates.includes(rate)) speedRates = [...rateOptions, rate].sort((a, b) => a - b);
    const value = `${numberLabel(language, rate)}×`;
    speedValue.textContent = value;
    paintRange(speed, speedRates.indexOf(rate), speedRates.length - 1, rate === 1 ? t('rateReset') : value);
    lastRate = rate;
    lastLanguage = language;
  }

  function refresh() {
    const isPaused = video.paused || video.ended;
    const muteLabel = video.muted || video.volume === 0 ? t('unmute') : t('mute');
    labelIcon(play, isPaused ? t('play') : t('pause'), isPaused ? 'play' : 'pause');
    labelIcon(mute, muteLabel, video.muted || video.volume === 0 ? 'muted' : 'volume');
    const inPip = document.pictureInPictureElement === video;
    const pipLabel = inPip ? t('exitPip') : t('pip');
    labelIcon(pip, pipLabel, 'pip');
    pip.setAttribute('aria-pressed', String(inPip));
    menuPip.setAttribute('aria-pressed', String(inPip));
    pip.disabled = menuPip.disabled = !pictureInPictureAvailable(video);
    fullscreen.disabled = menuFullscreen.disabled = !fullscreenAvailable(video);
    const pipText = menuPip.lastElementChild;
    if (pipText) pipText.textContent = pipLabel;
    const sound = video.muted ? 0 : Math.round(video.volume * 100);
    const percent = new Intl.NumberFormat(language, { style: 'percent' }).format(sound / 100);
    for (const input of [volume, compactVolume]) paintRange(input, sound, 100, percent);
    refreshSpeed();
    refreshTime();
  }

  function setFullscreen(active: boolean) {
    const symbol = active ? 'minimize' : 'maximize';
    if (inFullscreen !== active) menuFullscreen.firstElementChild?.replaceWith(icon(symbol));
    inFullscreen = active;
    const label = t(active ? 'exitFull' : 'full');
    labelIcon(fullscreen, label, symbol);
    const menuLabel = menuFullscreen.lastElementChild;
    if (menuLabel) menuLabel.textContent = label;
  }

  function setLocale(nextLocale: Locale) {
    if (language === nextLocale) return;
    language = nextLocale;
    t = viewerTranslation(language);
    dock.setAttribute('aria-label', t('viewerTitle'));
    labelIcon(back, t('rewind'), 'rewind');
    labelIcon(next, t('forward'), 'forward');
    labelIcon(exit, t('close'), 'close');
    labelIcon(more, t('more'), 'more');
    volume.setAttribute('aria-label', t('volume'));
    compactVolume.setAttribute('aria-label', t('volume'));
    slider.setAttribute('aria-label', t('timeline'));
    speedCaption.textContent = t('speed');
    speed.setAttribute('aria-label', t('speed'));
    volumeLabel.textContent = t('volume');
    const copy = [[menuBack, 'rewind'], [menuNext, 'forward']] as const;
    for (const [control, key] of copy) {
      const label = control.lastElementChild;
      if (label) label.textContent = t(key);
    }
    setFullscreen(inFullscreen);
    report(statusKey);
    refresh();
  }

  function dismissTooltip() {
    const visible = [...root.querySelectorAll<HTMLButtonElement>('.icon-button:hover, .icon-button:focus-visible')]
      .filter(control => !control.disabled && !control.hasAttribute('data-tip-dismissed') && control.getClientRects().length);
    if (!visible.length) return false;
    for (const control of visible) control.setAttribute('data-tip-dismissed', '');
    return true;
  }

  function visibilityChanged() {
    if (root.hidden || document.hidden) {
      clearScrub();
      cancelRate();
      syncFrame();
    } else {
      refreshTime();
    }
  }

  function setVisible(visible: boolean) {
    root.hidden = !visible;
    visibilityChanged();
  }

  for (const event of events) video.addEventListener(event, refresh, { signal });
  for (const event of ['progress', 'timeupdate', 'seeking', 'seeked']) {
    video.addEventListener(event, refreshTime, { signal });
  }
  for (const event of ['waiting', 'playing']) {
    video.addEventListener(event, () => {
      waiting = event === 'waiting';
      refreshTime();
    }, { signal });
  }
  for (const event of ['loadstart', 'emptied']) {
    video.addEventListener(event, () => {
      clearScrub();
      cancelRate();
      waiting = false;
      refresh();
    }, { signal });
  }
  video.addEventListener('ratechange', () => {
    refreshSpeed();
    syncFrame();
  }, { signal });
  document.addEventListener('visibilitychange', visibilityChanged, { signal });
  const pipPolicy = new MutationObserver(refresh);
  pipPolicy.observe(video, { attributes: true, attributeFilter: ['disablepictureinpicture'] });
  signal.addEventListener('abort', () => {
    pipPolicy.disconnect();
    cancelAnimationFrame(frame);
  }, { once: true });
  refresh();
  return { root, dock, more, play, exit, menu, status, report, closeMenu, dismissTooltip, setFullscreen, setLocale, setRefraction, setVisible };
}
