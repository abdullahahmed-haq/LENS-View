# LENS

LENS is a Chrome extension for controlling video on the current page. It uses the original player for playback, seeking, speed, volume, fullscreen, and Picture-in-Picture where available. The viewer, popup, and settings support English and Arabic.

**Download:** Get the latest installable ZIP from [GitHub Releases](https://github.com/abdullahahmed-haq/LENS-View/releases/latest), then load it in Chrome from `chrome://extensions` with **Load unpacked**.

**تحميل:** احصل على أحدث ملف ZIP قابل للتثبيت من [إصدارات GitHub](https://github.com/abdullahahmed-haq/LENS-View/releases/latest)، ثم حمّله في Chrome من `chrome://extensions` عبر **تحميل إضافة غير مضغوطة**.

## Install and use

1. Extract the release ZIP, or run `npm ci` and `npm run build` to create the `dist` folder.
2. In desktop Chrome, open `chrome://extensions`, enable **Developer mode**, and choose **Load unpacked**. Select the extracted folder containing `manifest.json`, or the built `dist` folder.
3. On a supported page, open **LENS** from the Chrome toolbar and choose a video. Use **Scan again** if the video is still loading. Use the close button or Escape to leave the viewer.
4. Drag any edge or empty area of the dock to reposition it. You can also choose **Move playback controls** from **More** and click a spot or use the arrow keys. The same dock is available in fullscreen opened from LENS. Move the pointer to bring it back after it hides.
5. Open **Settings** through the popup to change language, appearance, playback color, glass tint, backdrop blur, edge refraction, solid controls, or auto-hide.
6. Choose **Video sites** in the popup to search the built-in directory and open a site in a new tab.

LENS supports HTML video in the top page, accessible embedded players, and reachable open shadow roots. Picture-in-Picture and fullscreen depend on browser and site support. LENS stores preferences on this device.

<div lang="ar" dir="rtl">

## تثبيت LENS واستخدامه

يتحكّم LENS في الفيديو على علامة التبويب الحالية في Chrome. يمكنك تشغيل الفيديو والتنقّل فيه وتغيير السرعة ومستوى الصوت واستخدام ملء الشاشة أو صورة داخل صورة عند توفّرها.

1. فك ضغط ملف الإصدار، أو شغّل `npm ci` ثم `npm run build` لإنشاء مجلد `dist`.
2. افتح `chrome://extensions` في Chrome على الكمبيوتر وفعّل **وضع المطوّر**. اختر **تحميل إضافة غير مضغوطة**، ثم حدّد المجلد الذي يحتوي على `manifest.json` أو مجلد `dist`.
3. افتح **LENS** من شريط أدوات Chrome في صفحة بها فيديو واختر الفيديو. استخدم **أعد البحث** إذا كان الفيديو لا يزال قيد التحميل. استخدم زر الإغلاق أو مفتاح Escape للخروج من المشغّل.
4. اسحب أي حافة أو مساحة فارغة من الشريط لتغيير موضعه. يمكنك أيضًا اختيار **حرّك أدوات التشغيل** من قائمة **المزيد** ثم النقر على الموضع المطلوب أو استخدام مفاتيح الأسهم. يبقى الشريط متاحًا عند تفعيل ملء الشاشة من LENS. حرّك المؤشر لإظهاره بعد اختفائه.
5. افتح **الإعدادات** لتغيير اللغة أو المظهر أو لون التشغيل أو تعتيم زجاج الشريط أو تمويه خلفيته أو ضبط الانكسار عند الحواف أو تفعيل أدوات معتمة أو إخفاء الأدوات أثناء التشغيل.

6. اختر **مواقع الفيديو** من نافذة LENS للبحث في الدليل وفتح موقع في علامة تبويب جديدة.

يدعم LENS فيديوهات HTML في الصفحة الحالية وداخل المشغّلات المضمّنة التي يسمح Chrome بالوصول إليها. يعتمد ملء الشاشة وصورة داخل صورة على الموقع والمتصفّح. تُحفظ التفضيلات على جهازك.

</div>

## Development

Requires Node.js 22 or newer. Run `npm ci` once, then use the commands below.

| Command | Purpose |
| --- | --- |
| `npm run check` | TypeScript, documentation links, token references, manifest and dependency checks. |
| `npx playwright install chromium` | Install the Chromium version used by integration tests. |
| `npm test` | Build and run unit, Chromium and accessibility checks. |
| `npm run playground` | Build and serve the shared design system at `http://127.0.0.1:4173`. |
| `npm run package` | Build and package the unpacked Chrome extension into a ZIP in `release/`. Requires the `zip` utility. |

The popup injects the content entry after explicit activation. The isolated viewer and development playground share the design system. Start contribution work with [AGENTS.md](AGENTS.md) and the [documentation index](docs/README.md).
