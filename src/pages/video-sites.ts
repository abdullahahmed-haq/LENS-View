import { icon, node } from '../design-system/dom';
import { translation, type Locale } from '../i18n';

type Site = readonly [english: string, arabic: string, url: `https://${string}`];

const groups = {
  videoPlatforms: [
    ['YouTube', 'يوتيوب', 'https://www.youtube.com/'],
    ['Vimeo', 'فيميو', 'https://vimeo.com/channels/staffpicks'],
    ['Dailymotion', 'ديلي موشن', 'https://www.dailymotion.com/'],
    ['TikTok', 'تيك توك', 'https://www.tiktok.com/explore'],
    ['Instagram Reels', 'ريلز إنستغرام', 'https://www.instagram.com/reels/'],
    ['Facebook Watch', 'فيديوهات فيسبوك', 'https://www.facebook.com/watch/'],
    ['Internet Archive', 'أرشيف الإنترنت', 'https://archive.org/details/movies'],
  ],
  learningSites: [
    ['TED Talks', 'محاضرات تيد', 'https://www.ted.com/talks'],
    ['Khan Academy', 'أكاديمية خان', 'https://www.khanacademy.org/'],
    ['MIT OpenCourseWare', 'دورات معهد ماساتشوستس المفتوحة', 'https://ocw.mit.edu/'],
    ['Coursera', 'كورسيرا', 'https://www.coursera.org/'],
    ['edX', 'إدكس', 'https://www.edx.org/'],
    ['Udemy', 'يوديمي', 'https://www.udemy.com/'],
    ['Edraak', 'إدراك', 'https://www.edraak.org/'],
    ['Hsoub Academy', 'أكاديمية حسوب', 'https://academy.hsoub.com/'],
  ],
  liveSites: [
    ['Twitch', 'تويتش', 'https://www.twitch.tv/'],
    ['Kick', 'كيك', 'https://kick.com/'],
    ['NASA+', 'ناسا بلس', 'https://plus.nasa.gov/'],
    ['EarthCam', 'إيرث كام', 'https://www.earthcam.com/'],
  ],
  newsSites: [
    ['Al Jazeera', 'الجزيرة', 'https://www.aljazeera.net/'],
    ['BBC News Arabic', 'بي بي سي عربي', 'https://www.bbc.com/arabic'],
    ['France 24 Arabic', 'فرانس ٢٤ عربي', 'https://www.france24.com/ar/'],
    ['DW Arabic', 'دويتشه فيله بالعربية', 'https://www.dw.com/ar/'],
    ['C-SPAN', 'سي سبان', 'https://www.c-span.org/'],
  ],
  streamingSites: [
    ['Netflix', 'نتفليكس', 'https://www.netflix.com/'],
    ['Prime Video', 'برايم فيديو', 'https://www.primevideo.com/'],
    ['Disney+', 'ديزني بلس', 'https://www.disneyplus.com/'],
    ['Apple TV', 'آبل تي في', 'https://tv.apple.com/'],
    ['Shahid', 'شاهد', 'https://shahid.mbc.net/'],
    ['WATCH IT', 'واتش إت', 'https://www.watchit.com/'],
    ['Crunchyroll', 'كرانشي رول', 'https://www.crunchyroll.com/'],
    ['Plex', 'بلكس', 'https://watch.plex.tv/'],
    ['ARTE', 'آرتي', 'https://www.arte.tv/en/'],
  ],
} satisfies Record<string, readonly Site[]>;

function normalize(value: string) {
  return value.normalize('NFKD').replace(/\p{Mark}/gu, '').toLowerCase();
}

export function videoSites(locale: Locale, signal: AbortSignal, query: string) {
  const t = translation(locale);
  const directory = node('section', 'panel setting-section');
  directory.id = 'videoSites';
  directory.tabIndex = -1;
  const title = node('h2', '', t('videoSites'));
  title.id = 'video-sites-heading';
  directory.setAttribute('aria-labelledby', title.id);
  const field = node('label', 'directory-field');
  const search = node('input', 'field');
  search.type = 'search';
  search.dir = 'auto';
  search.dataset.preference = 'videoSiteSearch';
  search.value = query;
  field.append(node('span', 'label', t('searchVideoSites')), search);
  const status = node('p', 'status detail');
  status.setAttribute('role', 'status');
  directory.append(title, node('p', 'muted', t('videoSitesHelp')), field, status);

  const categories = (Object.keys(groups) as (keyof typeof groups)[]).map(key => {
    const category = node('section', 'directory-category');
    const title = node('h3', 'label', t(key));
    const list = node('ul', 'directory-list');
    const groupNames = [translation('en')(key), translation('ar')(key)];
    const items = groups[key].map(([english, arabic, url]) => {
      const item = node('li');
      const link = node('a', 'video-result directory-item');
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      const copy = node('span', 'video-copy');
      const name = node('bdi', 'label', locale === 'ar' ? arabic : english);
      const domain = node('bdi', 'detail', new URL(url).hostname.replace(/^www\./, ''));
      domain.dir = 'ltr';
      copy.append(name, domain);
      const arrow = icon('chevron');
      arrow.classList.add('result-arrow');
      link.append(copy, arrow);
      item.append(link);
      list.append(item);
      return { item, terms: normalize([english, arabic, domain.textContent, ...groupNames].join(' ')) };
    });
    category.append(title, list);
    directory.append(category);
    return { category, items };
  });

  function filter() {
    const terms = normalize(search.value).trim().split(/\s+/);
    let matches = false;
    for (const { category, items } of categories) {
      let visible = false;
      for (const { item, terms: keywords } of items) {
        item.hidden = !terms.every(term => keywords.includes(term));
        visible ||= !item.hidden;
      }
      category.hidden = !visible;
      matches ||= visible;
    }
    status.textContent = matches ? '' : t('noVideoSites');
  }

  search.addEventListener('input', filter, { signal });
  filter();
  return directory;
}
