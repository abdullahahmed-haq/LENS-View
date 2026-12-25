# Localization and RTL

**Purpose and scope** · Govern English and Arabic copy and direction.  
**Version and status** · 1.0 · Active.  
**Applicable standards** · Unicode UAX #9, ECMA-402, WCAG Language of Page and Parts.  
**Related** · [Typography](TYPOGRAPHY.md), [iconography](ICONOGRAPHY.md), [architecture](../03-engineering/ARCHITECTURE.md).

Use English and Arabic dictionaries with identical keys, checked by TypeScript. Name keys by area and role such as `viewerTitle` and `settingsAppearance`. A stored choice of English or العربية overrides system language. System resolves Arabic for a Chrome UI locale beginning with `ar` and English otherwise. Apply lang and dir directly to the extension root or isolated viewer scope. Persist the choice with the other local preferences and redraw user-visible labels on change.

Use logical CSS properties, `bdi dir="auto"` for a site title, and explicit LTR isolation for brand and clock displays. Wrap interactive rows in the locale direction. Mirror navigation chevrons and logical alignment in pages, popup, settings, and menus. Keep the playback controls in the same physical arrangement in both locales: audio and fullscreen on the left, transport centered, Picture-in-Picture, More, and Close on the right, with the timeline increasing from left to right and the More menu anchored beside the right-side More control. Keep localized labels, tooltips, status, and menu copy in the locale direction. Use Intl for duration-independent quantities and dates. Timestamps use stable Latin HH:MM:SS or MM:SS by product convention. Expose equivalent spoken values to assistive technology. Let browser Arabic shaping and font fallback operate normally, and give Arabic a wider line-height window.

Write clear Modern Standard Arabic. Prefer brief action verbs and familiar media terminology. Avoid transliteration where an established phrase exists. Test longer translations, mixed-case English titles and numerals, and screen reader pronunciation. Translate product help, empty and error states, shortcuts, and recovery actions.

| English | العربية |
| --- | --- |
| Video | فيديو |
| Open viewer | افتح المشغّل |
| Play / Pause | تشغيل / إيقاف مؤقت |
| Playback speed | سرعة التشغيل |
| Timeline | الخط الزمني |
| Volume | مستوى الصوت |
| Fullscreen | ملء الشاشة |
| Picture-in-Picture | صورة داخل صورة |
| Appearance | المظهر |
| Glass refraction | درجة انكسار الزجاج |
| Solid controls | عناصر تحكّم معتمة |
| Close viewer | أغلق المشغّل |
