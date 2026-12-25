import { blurField, refractionField, tintField } from '../design-system/appearance-fields';
import { brand, button, iconButton, node, selectField, toggleField } from '../design-system/dom';
import { installStyles } from '../design-system/styles';
import { translation } from '../i18n';
import { applyPreferences, defaults, type Preferences } from '../preferences';
import { createControls } from '../viewer/controls';
import viewerCss from '../viewer/viewer.css';
import pagesCss from './pages.css';

const root = node('div', 'lens-ui page-ui');
let prefs: Preferences = { ...defaults, language: 'en', theme: 'dark' };
let narrow = false;
let reduced = false;
let life = new AbortController();
const video = node('video');
video.src = 'fixture.webm';
video.preload = 'auto';
video.playsInline = true;
video.loop = true;
const main = node('main', 'playground-layout');
const surface = node('section', 'playground-surface');
const stage = node('div', 'playground-stage');
stage.append(video);
surface.append(stage);
main.append(surface);
root.append(main);

function draw(focus?: string) {
  life.abort();
  life = new AbortController();
  const { signal } = life;
  const locale = applyPreferences(root, prefs, navigator.language);
  const t = translation(locale);
  document.documentElement.lang = locale;
  document.documentElement.dir = root.dir;
  document.title = `LENS · ${t('playground')}`;
  main.dataset.reduce = String(reduced);
  const head = node('header');
  head.append(brand(), node('h1', '', t('playground')), node('p', 'muted', t('playgroundHelp')));
  const config = node('section', 'panel setting-section playground-controls');
  const lang = selectField(t('language'), '', [['en', 'English'], ['ar', 'العربية']], prefs.language);
  lang.select.addEventListener('change', () => {
    prefs.language = lang.select.value === 'ar' ? 'ar' : 'en';
    draw('language');
  }, { signal });
  const theme = selectField(t('theme'), '', [['dark', t('dark')], ['light', t('light')], ['system', t('system')]], prefs.theme);
  theme.select.addEventListener('change', () => {
    prefs.theme = theme.select.value as Preferences['theme'];
    draw('theme');
  }, { signal });
  const adaptations = node('div', 'specimens');
  for (const [key, label, value, change] of [
    ['solid', t('opaque'), prefs.opaque, (checked: boolean) => { prefs.opaque = checked; }],
    ['narrow', t('narrow'), narrow, (checked: boolean) => { narrow = checked; }],
    ['motion', t('reducedMotion'), reduced, (checked: boolean) => { reduced = checked; }],
  ] as const) {
    const control = toggleField(label, '', value);
    control.input.dataset.specimen = key;
    control.input.addEventListener('change', () => { change(control.input.checked); draw(key); }, { signal });
    adaptations.append(control.field);
  }
  lang.select.dataset.specimen = 'language';
  theme.select.dataset.specimen = 'theme';
  const blur = blurField(t, locale, prefs.backdropBlur, prefs.opaque);
  blur.slider.dataset.specimen = 'backdropBlur';
  blur.slider.addEventListener('input', () => {
    prefs.backdropBlur = blur.slider.valueAsNumber;
    blur.update(prefs.backdropBlur);
    applyPreferences(root, prefs, navigator.language);
  }, { signal });
  const tint = tintField(t, locale, prefs.glassTint, prefs.opaque);
  tint.slider.dataset.specimen = 'glassTint';
  tint.slider.addEventListener('input', () => {
    prefs.glassTint = tint.slider.valueAsNumber;
    tint.update(prefs.glassTint);
    applyPreferences(root, prefs, navigator.language);
  }, { signal });
  const refraction = refractionField(t, locale, prefs.glassRefraction, prefs.opaque);
  refraction.slider.dataset.specimen = 'glassRefraction';
  config.append(lang.field, theme.field, blur.field, tint.field, refraction.field, adaptations);
  surface.querySelector('.material-head')?.remove();
  const materialHead = node('header', 'material-head');
  const replay = button(t('replayMotion'), 'secondary');
  replay.disabled = reduced;
  replay.addEventListener('click', () => {
    const example = stage.querySelector<HTMLElement>('.dock-wrap');
    if (!example || reduced || example.hidden) return;
    example.dataset.instant = 'true';
    example.hidden = true;
    example.getBoundingClientRect();
    delete example.dataset.instant;
    example.hidden = false;
  }, { signal });
  materialHead.append(node('h2', '', t('material')), replay);
  surface.prepend(materialHead);
  stage.dataset.narrow = String(narrow);
  const dock = createControls({
    video, locale, signal, initialRefraction: prefs.glassRefraction, onFullscreen: () => video.requestFullscreen(),
    onClose: () => { dock.setVisible(false); reopen.hidden = false; reopen.focus(); },
    onActivity: () => {},
  });
  refraction.slider.addEventListener('input', () => {
    prefs.glassRefraction = refraction.slider.valueAsNumber;
    refraction.update(prefs.glassRefraction);
    dock.setRefraction(prefs.glassRefraction);
  }, { signal });
  const reopen = button(t('reveal'), 'primary reveal-controls', 'play');
  reopen.hidden = true;
  reopen.addEventListener('click', () => { dock.setVisible(true); reopen.hidden = true; dock.play.focus(); }, { signal });
  stage.querySelector('.dock-wrap')?.remove();
  stage.querySelector('.reveal-controls')?.remove();
  stage.append(dock.root, reopen);
  stage.addEventListener('keydown', event => {
    if (event.key === 'Escape' && (dock.closeMenu(true) || dock.dismissTooltip())) event.stopPropagation();
  }, { signal });

  const colors = node('section', 'panel setting-section');
  const swatches = node('div', 'swatches');
  for (const [token, foreground] of [['surface', 'text'], ['page', 'text'], ['accent', 'on-accent'], ['wash', 'text'], ['text', 'surface']]) {
    const swatch = node('span', 'swatch detail', `--${token}`);
    swatch.dir = 'ltr';
    swatch.style.backgroundColor = `var(--${token})`;
    swatch.style.color = `var(--${foreground})`;
    swatches.append(swatch);
  }
  colors.append(node('h2', '', t('tokenColors')), swatches);

  const type = node('section', 'panel setting-section');
  type.append(node('h2', '', t('typography')));
  for (const language of ['en', 'ar'] as const) {
    const specimen = node('div', 'lens-ui');
    specimen.lang = language;
    specimen.dir = language === 'ar' ? 'rtl' : 'ltr';
    specimen.dataset.theme = prefs.theme;
    const copy = translation(language);
    specimen.append(node('h2', '', copy('sampleTitle')), node('p', '', copy('sampleText')), node('p', 'detail', '09:57 / 48:15'));
    type.append(specimen);
  }

  const states = node('section', 'panel setting-section');
  const specimens = node('div', 'specimens');
  const enabled = button(t('openViewer'), 'primary', 'play');
  enabled.addEventListener('click', () => { if (dock.root.hidden) reopen.click(); else dock.play.focus(); }, { signal });
  const disabled = button(t('full'), 'secondary', 'maximize');
  disabled.disabled = true;
  specimens.append(enabled, disabled, iconButton(t('settings'), 'settings'));
  states.append(node('h2', '', t('componentStates')), specimens);
  for (const child of [...main.children]) {
    if (child !== surface) child.remove();
  }
  main.prepend(head, config);
  main.append(colors, type, states);
  if (focus) root.querySelector<HTMLElement>(`[data-specimen="${focus}"]`)?.focus({ preventScroll: true });
}

installStyles(document, viewerCss, pagesCss);
document.body.append(root);
draw();
