import { brand, button, icon, iconButton, labelIcon, node } from '../design-system/dom';
import { installStyles } from '../design-system/styles';
import { revealContent } from './motion';
import { clock, numberLabel, translation, type Translator } from '../i18n';
import { installViewerFonts } from '../extension/fonts';
import { openInDocument, sendToDocument, type TabDocument } from '../extension/document-viewer';
import { type OpenReply } from '../extension/protocol';
import { scanTab, type VideoChoice } from '../extension/tab-discovery';
import { readPreferences } from '../extension/storage';
import { applyPreferences, defaults } from '../preferences';
import pagesCss from './pages.css';

type View = 'scanning' | 'results' | 'empty' | 'restricted' | 'failed';
const shell = node('div', 'lens-ui page-ui popup-ui');
const header = node('header', 'page-header popup-header');
const main = node('main', 'popup-main');
const heading = node('h1');
const content = node('div');
const footer = node('footer', 'popup-bottom');
const actions = node('div', 'popup-actions');
const directory = node('a', 'button directory-link');
directory.href = chrome.runtime.getURL('settings.html#videoSites');
directory.target = '_blank';
directory.rel = 'noopener noreferrer';
const settings = iconButton('', 'settings');
const context = node('span', 'detail');
const status = node('p', 'detail status error');
status.setAttribute('role', 'status');
const language = chrome.i18n.getUILanguage();
let locale = applyPreferences(shell, defaults, language);
let t = translation(locale);
let view: View = 'scanning';
let renderedView: View | undefined;
let documents: TabDocument[] = [];
let videos: VideoChoice[] = [];
let opening = false;
let scanNumber = 0;
let failure: Parameters<Translator>[0] | undefined;
let scanButton = button(t('scan'), '', 'refresh');

function setCopy() {
  heading.textContent = t('findVideo');
  context.textContent = t('currentTab');
  document.documentElement.classList.add('lens-ui', 'popup-document');
  document.documentElement.dataset.theme = shell.dataset.theme;
  document.documentElement.lang = locale;
  document.documentElement.dir = shell.dir;
  document.title = `LENS · ${t('findVideo')}`;
  labelIcon(settings, t('settings'), 'settings');
  directory.textContent = t('videoSites');
  scanButton = button(t('scan'), '', 'refresh');
  scanButton.addEventListener('click', () => { void scan(true); });
  footer.replaceChildren(context, scanButton);
}

function render(focusFirst = false) {
  const changed = renderedView !== view;
  renderedView = view;
  shell.setAttribute('aria-busy', String(view === 'scanning' || opening));
  scanButton.disabled = view === 'scanning' || opening;
  content.replaceChildren();
  status.textContent = failure ? t(failure) : '';
  if (view === 'scanning') {
    const progress = node('p', 'muted', t('scanning'));
    progress.setAttribute('role', 'status');
    content.append(progress);
  } else if (view === 'results') {
    const list = node('ul', 'video-list');
    for (const item of videos) {
      const row = node('li');
      const choice = node('button', 'video-result');
      choice.type = 'button';
      choice.disabled = opening;
      const marker = node('span', 'result-glyph');
      marker.append(icon('video'));
      const title = node('bdi', 'label', item.title || `${t('video')} ${numberLabel(locale, item.index)}`);
      title.dir = 'auto';
      const meta = node('span', 'detail result-meta');
      meta.append(node('span', '', t(item.state)));
      if (item.embedded) meta.append(node('span', '', t('embeddedVideo')));
      if (item.duration !== null) {
        const time = node('bdi', 'clock', clock(item.duration));
        time.dir = 'ltr';
        meta.append(time);
      }
      const copy = node('span', 'video-copy');
      copy.append(title, meta);
      const arrow = icon('chevron');
      arrow.classList.add('result-arrow');
      choice.append(marker, copy, arrow);
      choice.addEventListener('click', () => { void open(item); });
      row.append(choice);
      list.append(row);
    }
    content.append(list);
  } else {
    const empty = node('div', 'empty-view');
    const glyph = node('span', 'result-glyph');
    glyph.append(icon('video'));
    const key = view === 'restricted' ? 'restricted' : view === 'failed' ? 'scanError' : 'noVideos';
    empty.append(glyph, node('p', 'label', t(key)));
    if (view !== 'failed') empty.append(node('p', 'detail', t(view === 'restricted' ? 'restrictedHelp' : 'noVideosHelp')));
    content.append(empty);
  }
  if (focusFirst) (content.querySelector('button') ?? scanButton).focus();
  if (changed) revealContent(content.firstElementChild);
}

async function scan(moveFocus = false) {
  const attempt = ++scanNumber;
  documents = [];
  videos = [];
  view = 'scanning';
  failure = undefined;
  render();
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const result = tab?.id === undefined ? { status: 'restricted' } as const : await scanTab(tab.id);
    if (attempt !== scanNumber) return;
    if (result.status === 'ok') {
      documents = result.documents;
      videos = result.videos;
      view = videos.length ? 'results' : 'empty';
    } else {
      view = result.status;
    }
  } catch {
    if (attempt !== scanNumber) return;
    view = 'failed';
  }
  render(moveFocus);
}

async function open({ id, target }: VideoChoice) {
  if (opening) return;
  opening = true;
  failure = undefined;
  render();
  status.textContent = t('opening');
  const response = await openInDocument(target, { kind: 'lens.open', id }).catch(() => undefined);
  if (response?.status === 'ok') {
    const otherDocuments = documents.filter(document => document.documentId !== target.documentId);
    await Promise.allSettled([
      response.fontSession === undefined ? undefined : installViewerFonts(target, response.fontSession),
      ...otherDocuments.map(document => sendToDocument<OpenReply>(document, { kind: 'lens.close' })),
    ]);
    window.close();
    return;
  }
  failure = !response || response.status === 'stale' ? 'stale' : 'unableToOpen';
  opening = false;
  render(true);
}

settings.addEventListener('click', () => {
  void chrome.runtime.openOptionsPage().catch(() => {
    failure = 'unableToOpen';
    render();
  });
});
actions.append(directory, settings);
header.append(brand(), actions);
installStyles(document, pagesCss);
main.append(heading, content, status);
shell.append(header, main, footer);
document.body.append(shell);
setCopy();
void scan();
void readPreferences().then(preferences => {
  locale = applyPreferences(shell, preferences, language);
  t = translation(locale);
  setCopy();
  render();
}).catch(() => {});
