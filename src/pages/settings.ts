import { blurField, refractionField, tintField } from '../design-system/appearance-fields';
import { brand, button, node, selectField, toggleField } from '../design-system/dom';
import { installStyles } from '../design-system/styles';
import { translation } from '../i18n';
import { readPreferences, savePreferences, watchPreferences } from '../extension/storage';
import { applyPreferences, defaults, normalizePlaybackColor, type Preferences } from '../preferences';
import { revealContent } from './motion';
import { videoSites } from './video-sites';
import pagesCss from './pages.css';

const root = node('div', 'lens-ui page-ui');
const language = chrome.i18n.getUILanguage();
const lifecycle = new AbortController();
let preferences = { ...defaults };
let queue = Promise.resolve();
let pending = 0;
let status: 'saved' | 'saveError' | undefined;
let disposedRender: AbortController | undefined;

function save<K extends keyof Preferences>(key: K, value: Preferences[K]) {
  preferences = { ...preferences, [key]: value };
  const snapshot = preferences;
  pending++;
  if (key === 'language') draw(key);
  else applyPreferences(root, preferences, language);
  queue = queue.then(async () => {
    try {
      await savePreferences(snapshot);
      status = 'saved';
    } catch {
      status = 'saveError';
    } finally {
      pending--;
      if (pending === 0) {
        const message = root.querySelector('.settings-status');
        if (message) {
          const locale = applyPreferences(root, preferences, language);
          message.className = `detail status settings-status ${status === 'saved' ? 'success' : 'error'}`;
          message.textContent = translation(locale)(status ?? 'saveError');
        }
      }
    }
  });
}

function draw(focus?: string) {
  const siteQuery = root.querySelector<HTMLInputElement>('[data-preference="videoSiteSearch"]')?.value ?? '';
  disposedRender?.abort();
  disposedRender = new AbortController();
  const { signal } = disposedRender;
  const locale = applyPreferences(root, preferences, language);
  const t = translation(locale);
  document.documentElement.lang = locale;
  document.documentElement.dir = root.dir;
  document.title = `LENS · ${t('settings')}`;
  const heading = node('header', 'settings-header');
  const headerInner = node('div', 'header-inner');
  headerInner.append(brand());
  heading.append(headerInner);
  const layout = node('div', 'settings-layout');
  const nav = node('nav', 'settings-navigation');
  nav.setAttribute('aria-label', t('settings'));
  const list = ['appearance', 'playback', 'videoSites', 'help'] as const;
  const links = list.map(key => {
    const link = node('a', '', t(key));
    link.href = `#${key}`;
    return link;
  });
  nav.append(...links);
  function updateNav() {
    const hash = location.hash || '#appearance';
    for (const link of links) {
      if (link.hash === hash) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }
  window.addEventListener('hashchange', () => {
    updateNav();
    const section = [appearance, playback, directory, help].find(section => `#${section.id}` === location.hash);
    revealContent(section?.firstElementChild ?? null);
  }, { signal });
  updateNav();

  const body = node('main', 'settings-content');
  const appearance = node('section', 'panel setting-section');
  appearance.id = 'appearance';
  const lang = selectField(t('language'), t('languageHelp'), [
    ['system', t('system')], ['en', t('languageEnglish')], ['ar', t('languageArabic')],
  ], preferences.language);
  lang.select.dataset.preference = 'language';
  lang.select.addEventListener('change', () => save('language', lang.select.value as Preferences['language']), { signal });
  const theme = selectField(t('theme'), t('themeHelp'), [
    ['system', t('system')], ['light', t('light')], ['dark', t('dark')],
  ], preferences.theme);
  theme.select.dataset.preference = 'theme';
  theme.select.addEventListener('change', () => save('theme', theme.select.value as Preferences['theme']), { signal });
  const colorField = node('div', 'field-row');
  const colorCopy = node('div', 'field-copy');
  const colorLabel = node('label', 'label', t('playbackColor'));
  const colorHelp = node('span', 'field-help', t('playbackColorHelp'));
  const color = node('input', 'field playback-color');
  const defaultSwatch = '#d4a555';
  color.type = 'color';
  color.id = 'playback-color';
  color.dataset.preference = 'playbackColor';
  color.value = preferences.playbackColor || defaultSwatch;
  colorLabel.htmlFor = color.id;
  colorHelp.id = 'playback-color-help';
  color.setAttribute('aria-describedby', colorHelp.id);
  const resetColor = button(t('resetPlaybackColor'), 'secondary');
  resetColor.disabled = !preferences.playbackColor;
  color.addEventListener('change', () => {
    const value = normalizePlaybackColor(color.value);
    resetColor.disabled = !value;
    save('playbackColor', value);
  }, { signal });
  resetColor.addEventListener('click', () => {
    color.value = defaultSwatch;
    resetColor.disabled = true;
    color.focus({ preventScroll: true });
    save('playbackColor', '');
  }, { signal });
  const colorActions = node('div', 'playback-color-actions');
  colorActions.append(color, resetColor);
  colorCopy.append(colorLabel, colorHelp);
  colorField.append(colorCopy, colorActions);
  const opaque = toggleField(t('opaque'), t('opaqueHelp'), preferences.opaque);
  opaque.input.dataset.preference = 'opaque';
  const blur = blurField(t, locale, preferences.backdropBlur, preferences.opaque);
  const tint = tintField(t, locale, preferences.glassTint, preferences.opaque);
  const refraction = refractionField(t, locale, preferences.glassRefraction, preferences.opaque);
  const ranges = [
    ['backdropBlur', blur], ['glassTint', tint], ['glassRefraction', refraction],
  ] as const;
  for (const [key, { slider, update }] of ranges) {
    slider.dataset.preference = key;
    slider.addEventListener('input', () => update(slider.valueAsNumber), { signal });
    slider.addEventListener('change', () => save(key, slider.valueAsNumber), { signal });
  }
  opaque.input.addEventListener('change', () => {
    for (const [, { slider }] of ranges) slider.disabled = opaque.input.checked;
    save('opaque', opaque.input.checked);
  }, { signal });
  appearance.append(node('h2', '', t('appearance')), node('p', 'muted', t('appearanceHelp')), lang.field, theme.field, colorField, opaque.field,
    ...ranges.map(([, { field }]) => field));

  const playback = node('section', 'panel setting-section');
  playback.id = 'playback';
  const visibility = toggleField(t('autoHide'), t('autoHideHelp'), preferences.autoHide);
  visibility.input.dataset.preference = 'autoHide';
  visibility.input.addEventListener('change', () => save('autoHide', visibility.input.checked), { signal });
  playback.append(node('h2', '', t('playback')), node('p', 'muted', t('playbackHelp')), visibility.field);

  const help = node('section', 'panel setting-section');
  help.id = 'help';
  help.append(node('h2', '', t('helpTitle')));
  for (const part of ['helpActivate', 'helpKeyboard', 'helpMoveDock', 'helpUnavailable', 'helpPrivacy'] as const) {
    help.append(node('p', 'muted', t(part)));
  }

  const live = node('p', `detail status settings-status ${status === 'saveError' ? 'error' : 'success'}`, status ? t(status) : '');
  live.setAttribute('role', 'status');
  const directory = videoSites(locale, signal, siteQuery);
  body.append(node('h1', '', t('settings')), appearance, playback, directory, help, live);
  layout.append(nav, body);
  root.replaceChildren(heading, layout);
  if (focus) root.querySelector<HTMLElement>(`[data-preference="${focus}"]`)?.focus({ preventScroll: true });
}

installStyles(document, pagesCss);
document.body.append(root);
draw();
void readPreferences().then(stored => {
  if (pending) return;
  preferences = stored;
  draw(document.activeElement instanceof HTMLElement ? document.activeElement.dataset.preference : undefined);
}).catch(() => {});
watchPreferences(next => {
  if (pending || JSON.stringify(preferences) === JSON.stringify(next)) return;
  preferences = next;
  draw(document.activeElement instanceof HTMLElement ? document.activeElement.dataset.preference : undefined);
}, lifecycle.signal);
window.addEventListener('pagehide', () => {
  lifecycle.abort();
  disposedRender?.abort();
}, { once: true });
