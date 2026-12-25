# Changelog

**Purpose and scope** · Record LENS behavior changes and migration notes by release.  
**Version and status** · 1.0 · Active.  
**Applicable standards** · Semantic Versioning for build and manifest.  
**Related** · [Decisions](DECISION-LOG.md), [contributing](CONTRIBUTING.md).

## Unreleased

- Removed the move icon beside the Move playback controls action in More while keeping the command and its placement behavior unchanged.
- أُزيلت أيقونة التحريك بجانب أمر «حرّك أدوات التشغيل» في قائمة «المزيد»، مع بقاء الأمر وسلوك النقل كما هما.

- Kept the playback controls in the same physical order in Arabic and English while localized labels, tooltips, and menu copy still follow the selected language.
- أصبحت أدوات التشغيل في الموضع نفسه في العربية والإنجليزية، مع بقاء النصوص والتلميحات وقائمة الخيارات بالاتجاه اللغوي المختار.

- Slimmed the playback volume slider to match the timeline and speed controls: a 12px thumb on a 4px track.
- أُصبح منزلق الصوت في شريط التشغيل أنحف ليتناسق مع الخط الزمني ومنزلق السرعة: مقبض ١٢ بكسل على مسار ٤ بكسل.

- Removed the browser focus outline that appeared around the playback dock edges when the viewer opened, while keeping visible keyboard focus on individual controls.
- أُزيل إطار التركيز الذي كان يظهر بلون أزرق حول حواف شريط التشغيل عند فتح المشغّل، مع إبقاء مؤشّر تركيز لوحة المفاتيح واضحًا على كل أداة.

- Reduced resource use by loading the playback controls only when a video is selected, removing viewer fonts on close, and limiting work during unrelated YouTube page updates.
- خُفّض استهلاك الموارد بتحميل أدوات التشغيل عند اختيار فيديو، وتحرير خطوط المشغّل عند إغلاقه، وتقليل العمل عند تغيّر أجزاء صفحة يوتيوب خارج المشغّل.

- Fixed clicks on the LENS button that could be lost when YouTube hid its controls during a press.
- أُصلح انقطاع النقر على زر LENS إذا أخفى يوتيوب أدوات التحكّم أثناء الضغط.

- Centered the click target around the LENS icon so the whole icon can be clicked over YouTube player overlays.
- أصبحت منطقة النقر متمركزة حول أيقونة LENS، ويمكن الضغط على الأيقونة كاملةً فوق العناصر العائمة في مشغّل يوتيوب.

- Moved the LENS quick-launch button to the upper-left corner of the YouTube player and made its visible circle smaller. It follows YouTube’s control visibility and remains reachable with Tab.
- انتقل زر فتح LENS إلى الزاوية العلوية اليسرى من مشغّل يوتيوب وأصبحت دائرته أصغر. يتبع ظهور أدوات يوتيوب، ويمكن الوصول إليه بزر Tab.

- The toolbar also finds videos in accessible embedded players. The video site directory offers 33 searchable links in English and Arabic.
- يعثر LENS أيضًا على الفيديوهات داخل المشغّلات المضمّنة التي يستطيع الوصول إليها. ويضمّ دليل مواقع الفيديو 33 رابطًا يمكن البحث فيها بالعربية والإنجليزية.

- The timeline follows playback more closely and shows the selected time as you drag. Speed changes and updates from the site’s player appear promptly.
- أصبح شريط الوقت يتابع الفيديو بسلاسة أكبر ويعرض الموضع المحدّد أثناء السحب. تظهر تغييرات السرعة وتحديثات مشغّل الموقع بسرعة.

- Added a playback color picker in Appearance and matched the speed value to the playback accent.
- أُضيف اختيار لون التشغيل في «المظهر»، وأصبحت قيمة السرعة تتبع اللون المختار.

- Replaced blue playback accents with warm ivory or charcoal and a neutral gray track.
- استُبدل الأزرق في أدوات التشغيل بعاجي دافئ أو فحمي، مع مسار رمادي محايد.

- Matched playback tooltips and the placement hint to the neutral More panel. The placement hint wraps within the dock width.
- نُسّقت تلميحات شريط التشغيل مع ألوان قائمة «المزيد» المحايدة، ويظل نصّ تلميح النقل ضمن عرض الشريط.

- Refined the More panel with neutral glass, a slimmer speed slider, and a move icon beside the placement action.
- حُسّن مظهر قائمة «المزيد» بزجاج محايد ومنزلق سرعة أنحف وأيقونة بجانب أمر نقل شريط التشغيل.

- Removed circular fills from the playback buttons and refined icon contrast over clear glass.
- أُزيلت التعبئة الدائرية من أزرار التشغيل وتحسّن تباين الأيقونات فوق الزجاج الشفاف.

- Removed the rounded backgrounds behind the playback times in clear glass.
- أُزيلت الخلفيات المستديرة وراء أرقام وقت التشغيل في وضع الزجاج الشفاف.

- Made the circles behind the clear-glass playback buttons more transparent.
- زادت شفافية الدوائر خلف أزرار التشغيل في وضع الزجاج الشفاف.

- Glass blur is visible while the playback dock fades in.
- يظهر تمويه الزجاج تدريجيًا مع ظهور شريط التشغيل.

- Glass tint now reaches clear at 0%. The playback dock uses neutral glass and keeps controls legible at low tint strength.
- يصبح زجاج شريط التشغيل شفافًا عند ضبط قوة الصبغة على ٠٪، وتظلّ أدوات التحكّم واضحة عند خفض الصبغة.

- The playback dock fades in and out at its current position when it reappears or hides at idle.
- يظهر شريط التشغيل ويختفي بتلاشٍ تدريجي في موضعه عند استئناف التفاعل أو الخمول.
- Added a quick-launch LENS button inside YouTube’s player control bar (with scoped YouTube host access) to open or close the viewer directly on the current video.
- أُضيف زر تشغيل سريع لـ LENS داخل شريط أدوات مشغّل يوتيوب (بصلاحية مخصّصة لنطاق يوتيوب) لفتح المشغّل أو إغلاقه مباشرة على الفيديو الحالي.
- Added smooth transitions for the viewer, fullscreen dock, idle controls and toolbar states. The Picture-in-Picture control reflects its current mode, and LENS respects reduced motion.
- أُضيفت انتقالات سلسة للمشغّل وشريط ملء الشاشة وأدوات التحكّم عند الخمول وحالات نافذة شريط الأدوات. يوضّح زر «صورة داخل صورة» حالته الحالية، ويحترم LENS إعداد تقليل الحركة.

- Fixed theater centering after leaving fullscreen on pages that apply their own video positions.
- أُصلح تمركز الفيديو بعد الخروج من ملء الشاشة في الصفحات التي تعيد ضبط موضع المشغّل.
- Covered site playback controls that showed beside letterboxed video in LENS fullscreen.
- أُخفيت أدوات تشغيل الموقع التي كانت تظهر في المساحات الجانبية حول الفيديو عند تفعيل ملء الشاشة من LENS.
- Fixed black video in LENS fullscreen when a site reinserts its player during the transition.
- أُصلح اختفاء صورة الفيديو في وضع ملء الشاشة عند إعادة الموقع إدراج مشغّله أثناء الانتقال.
- Fixed viewer font loading on pages that block requests to extension URLs.
- أُصلح تحميل خطوط المشغّل في الصفحات التي تمنع طلب الملفات من عناوين الإضافات.
- LENS playback controls remain available when you enter fullscreen from the viewer. Use **Exit fullscreen** on the dock or press Escape to return.
- تبقى أدوات تشغيل LENS متاحة عند تفعيل ملء الشاشة من المشغّل. للعودة، اختر **إنهاء ملء الشاشة** من الشريط أو اضغط على Escape.
- The playback dock hides after 2.4 seconds of inactivity by default, including when the video is paused. Move the pointer, tap the screen, or use Tab to recover it. Drag from any edge or empty area. Click placement and arrow-key movement are available in More.
- يختفي شريط التشغيل افتراضيًا بعد ٢٫٤ ثانية من الخمول، حتى عندما يكون الفيديو متوقفًا مؤقتًا. حرّك المؤشر أو المس الشاشة أو استخدم Tab لإظهاره. اسحب الشريط من أي حافة أو مساحة فارغة. يمكنك نقله بنقرة أو بمفاتيح الأسهم من قائمة المزيد.
- The wide dock reveals the volume slider with a short fade and slide when the pointer approaches Mute. Keyboard focus reveals it immediately.
- يُظهر الشريط العريض منزلق الصوت بتلاشي وحركة قصيرة عند اقتراب المؤشر من زر كتم الصوت، ويُظهره فورًا عند الوصول إليه بلوحة المفاتيح.
- Moved Fullscreen beside the audio controls to balance Picture-in-Picture, More, and Close on the other side of the wide dock.
- انتقل زر ملء الشاشة إلى جوار أدوات الصوت، وبقيت أزرار صورة داخل صورة والمزيد والإغلاق في الجهة المقابلة من الشريط العريض.
- Balanced Fullscreen and Picture-in-Picture around Play/Pause, gave Play/Pause a circular background, and made the seek track slimmer.
- توازن موضع زرّي ملء الشاشة وصورة داخل صورة حول زر التشغيل والإيقاف المؤقت. أصبح لزر التشغيل خلفية دائرية، وصار الخط الزمني أنحف.
- Made playback options more compact and added a short transition anchored to the More button.
- Replaced the playback speed list with a labeled slider and gave the dock menu a strong glass tint.
- Gave icon-button hover, press, and selection a soft, fading background while retaining a visible keyboard-focus indicator.

## 0.1.5 · 2026-11-29

- Added an English and Arabic control for the strength of refraction at the playback dock’s glass edges.

## 0.1.4 · 2026-11-29

- Separated native backdrop blur from SVG refraction so browsers can render the blur independently.

## 0.1.3 · 2026-11-29

- Replaced the bright upper rim on the playback dock with a shaded contour.

## 0.1.2 · 2026-11-29

- Added an English and Arabic control for the playback dock’s glass tint. The level persists locally and updates an open viewer independently of blur.

## 0.1.1 · 2026-11-29

- Added a refracting bevel, directional rim highlights, and an inner reflection to the playback dock.
- Added an English and Arabic backdrop-blur slider in Appearance. The viewer applies saved changes while open and remembers the blur value in solid mode.

## 0.1.0 · 2026-11-29

- Established the bilingual product, design, engineering, and governance baseline, including permissions, supported media boundaries, and a browser verification plan.
- Added the current-tab video picker, centered theater with a contextual fallback, and two-row control dock with transport, seek, volume, speed, fullscreen, and Picture-in-Picture.
- Added English and Arabic interfaces, stored appearance and playback preferences, a shared design-system playground, and reference captures.
- Verified the unpacked archive in Chromium and documented the performance measurements and browser boundaries.
