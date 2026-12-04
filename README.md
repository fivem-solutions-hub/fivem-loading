# loading — شاشة تحميل سينمائية قابلة للتخصيص (FiveM)

شاشة تحميل **سينمائية** احترافية لسيرفرات FiveM، بواجهة **React NUI** عربية/إنجليزية، وخلفيات متحركة، وموسيقى، وزر كتم (M) — وكل شيء تقريبًا **قابل للتحكم من ملف `config.js`**: اللوجو (صورة **أو فيديو**)، الخلفية (صورة / شرائح / فيديو)، والموسيقى، وكل المسارات.

> بواسطة **FiveM Solutions** — أنظمة وسكربتات FiveM مفتوحة المصدر.

---

## الميزات

- 🎬 **شاشة تحميل سينمائية** (انتقالات ناعمة + دريفت للخلفية).
- 🖼️ **لوجو مرن**: صورة أو **فيديو**، مع مسار مخصص، عرض مخصص، وكتم/تكرار للفيديو.
- 🌄 **خلفية مرنة**: صورة واحدة، أو **شرائح متعددة** تتبدّل تلقائيًا، أو **فيديو** يعمل Loop.
- 🌑 **تحكم في التعتيم** فوق الخلفية بدرجة من 0 إلى 1.
- 🎵 **موسيقى مخصصة** اختيارية + مستوى صوت + زر **M** للكتم.
- 🌐 **عربي/إنجليزي** حسب `locale:language` أو `bridge`.
- ⚡ **بدون إعادة بناء React**: طبقة تخصيص خارجية (Overrides) تُطبّق إعداداتك بأمان.
- 🧹 إغلاق ذكي للشاشة (watchdog) وتوافق مع التدفّق: الهوية/الشاركتور/السباون.

---

## المتطلبات

| المتطلب | ملاحظة |
|---|---|
| FiveM (`gta5`) | — |
| **bridge** | مورد الجسر المعتمد في `fxmanifest` (يوفّر اللغة للاعب). |
| لا يحتاج قاعدة بيانات | — |

---

## التثبيت

1. ضع المجلد باسم **`loading`** داخل `resources`.
2. في `server.cfg`:
   ```cfg
   ensure loading
   ```
3. أعد تشغيل السيرفر (أو `refresh` + `ensure loading`).

---

## ⭐ التخصيص الكامل (من `config.js`)

> **قاعدة المسارات:** ضع أي ملف (صورة/فيديو/موسيقى) داخل:
> `ui_page/build/static/media/`
> ثم اكتب مساره هكذا: `'./static/media/اسم-الملف.ext'`
> أو استخدم رابطًا مباشرًا: `'https://example.com/file.mp4'`
> اترك المسار `''` = استخدام **الافتراضي المرفق بالسكربت**.

### 1) الصوت العام

| الخيار | الافتراضي | الشرح |
|---|---|---|
| `AudioVolume` | `30` | مستوى الموسيقى 0..100 (زر **M** يكتم/يشغّل). |
| `KeyHint` | `'اضغط M لإغلاق الصوت'` | النص تحت اللوجو. |

### 2) اللوجو — `Logo`

| الخيار | القيم | الشرح |
|---|---|---|
| `Enabled` | `true/false` | إظهار أو إخفاء اللوجو نهائيًا. |
| `Type` | `'image'` / `'video'` | **صورة** أو **فيديو**. |
| `Path` | مسار | ملف اللوجو. فارغ = اللوجو الأصلي. |
| `Alt` | نص | نص بديل عند فشل تحميل الصورة. |
| `Width` | بكسل / `0` | عرض ثابت؛ `0` = الحجم التلقائي المتجاوب. |
| `VideoMuted` | `true/false` | كتم صوت فيديو اللوجو (يُفضّل `true`). |
| `VideoLoop` | `true/false` | تكرار فيديو اللوجو. |

**مثال — لوجو صورة:**
```js
Logo: {
    Enabled: true,
    Type: 'image',
    Path: './static/media/logo-fivem-solutions.webp',
    Alt: 'FiveM Solutions',
    Width: 0,
},
```

**مثال — لوجو فيديو (MP4/WebM):**
```js
Logo: {
    Enabled: true,
    Type: 'video',
    Path: './static/media/logo-animation.mp4',
    Width: 420,
    VideoMuted: true,
    VideoLoop: true,
},
```

### 3) الخلفية — `Background`

| الخيار | القيم | الشرح |
|---|---|---|
| `Enabled` | `true/false` | `false` = الرجوع لخلفيات السكربت الأصلية. |
| `Type` | `'image'` / `'video'` | صورة/شرائح أو فيديو. |
| `Path` | مسار | صورة/فيديو واحد. |
| `Paths` | مصفوفة | **شرائح** متعددة (لها الأولوية على `Path`). |
| `IntervalMs` | `7800` | مدة كل شريحة بالمللي ثانية. |
| `VideoMuted` | `true` | كتم صوت فيديو الخلفية. |
| `VideoLoop` | `true` | تكرار فيديو الخلفية. |
| `Darken` | `0..1` | شدة التعتيم: `0` بلا تعتيم، `1` الافتراضي. |

**مثال — صورة واحدة:**
```js
Background: {
    Enabled: true,
    Type: 'image',
    Path: './static/media/backdrop.webp',
    Darken: 0.8,
},
```

**مثال — شرائح:**
```js
Background: {
    Enabled: true,
    Type: 'image',
    Paths: [
        './static/media/bg-01.webp',
        './static/media/bg-02.webp',
        './static/media/bg-03.webp',
    ],
    IntervalMs: 6000,
    Darken: 1,
},
```

**مثال — فيديو خلفية:**
```js
Background: {
    Enabled: true,
    Type: 'video',
    Path: './static/media/background.mp4',
    VideoMuted: true,
    VideoLoop: true,
    Darken: 0.65,
},
```

### 4) الموسيقى — `Audio`

| الخيار | القيم | الشرح |
|---|---|---|
| `Path` | مسار | ملف MP3 مخصص. فارغ = الموسيقى الأصلية. |
| `Volume` | `0..100` / `null` | مستوى مخصص لهذا الملف؛ `null` = استخدام `AudioVolume`. |

```js
Audio: {
    Path: './static/media/music.mp3',
    Volume: 25,
},
```

---

## كيف يعمل التخصيص (تقنيًا)

1. `client.js` يجمع إعدادات `config.js` ويرسلها للواجهة عبر `SendLoadingScreenMessage`.
2. `ui_page/build/index.html` يلتقط الرسالة ويخزّنها في `window.__coreLoadingConfig`.
3. `ui_page/build/overrides.js` يطبّق:
   - الخلفية في طبقة مستقلة خارج React (مع إخفاء شرائح الأصل عند وجود خلفية مخصصة).
   - اللوجو: يغيّر `src` للصورة، أو يضع فيديو فوقه بنفس المقاس تلقائيًا.
   - الصوت: يعيد توجيه عنصر الموسيقى قبل السماح بالتشغيل (بدون صوت خاطئ في البداية).

> هذا يعني أنك **لا تحتاج** لإعادة بناء واجهة React لتغيير أي شيء — كل شيء من الكونفينج.

---

## بنية المشروع

```
loading/
├─ fxmanifest.lua
├─ config.js                 # ⭐ كل خيارات التخصيص هنا
├─ client.js                 # يجمع الإعدادات ويرسلها للواجهة + إغلاق الشاشة
└─ ui_page/build/
   ├─ index.html             # يلتقط الإعدادات ويحمّل الواجهة + overrides.js
   ├─ overrides.js           # ⭐ يطبّق اللوجو/الخلفية/الصوت
   ├─ locale.js
   └─ static/
      ├─ css/  js/          # build واجهة React
      └─ media/             # 🖼️ ضع ملفاتك المخصصة هنا
```

---

## نصائح وأداء

- **الفيديوهات**: استخدم `MP4 (H.264)` أو `WebM`، ويفضّل ≤ 10–15 ميجا لدقة 1080p لتقليل وقت التحميل.
- **الصور**: `WebP` أو `JPG` (يفضّل أقل من 500 كيلوبايت للصورة).
- **الخلفية**: الفيديو يستهلك أكثر من الصور — إن أردت أخفّ أداءً استخدم شرائح صور.
- **الأسماء**: بالإنجليزي وبدون مسافات (`logo-main.webp`).

---

## حل المشاكل

| المشكلة | السبب المحتمل | الحل |
|---|---|---|
| اللوجو/الخلفية لا يتغيران | الملف غير موجود أو المسار غلط | ضع الملف داخل `static/media` واستخدم `./static/media/...` (حساس لحالة الأحرف). |
| الفيديو لا يعمل | صيغة غير مدعومة | استخدم MP4 (H.264) أو WebM. |
| اللوجو الفيديو بمقاس غريب | `Width` غير مضبوط | اضبط `Logo.Width` أو اتركه `0`. |
| الموسيقى لا تُسمع | كتم من زر M أو مستوى منخفض | اضغط M، أو ارفع `AudioVolume`/`Audio.Volume`. |
| الخلفية اختفت | `Enabled: true` بدون `Path/Paths` | املأ `Path` أو `Paths`، أو اجعل `Enabled: false`. |
| التعديل لا يظهر | كاش الواجهة | في الكونسول: `refresh` ثم `ensure loading`، وأعد الدخول. |

---

## English Summary

**loading** is a cinematic FiveM loading screen (React NUI, Arabic/English) that is **fully configurable from `config.js`**: a logo as **image or video**, a background as a single image, a **slideshow**, or a **video**, an optional **custom music track**, plus per-item paths, sizes, loop/mute flags and a background **darken** level. Customization is applied by **`ui_page/build/overrides.js`** outside the React tree — no rebuild required. Drop your media in `ui_page/build/static/media/` and reference it as `./static/media/file.ext`.

---

## الترخيص والحقوق

© **FiveM Solutions**. جميع الحقوق محفوظة لأصحاب المشروع. أضف ملف `LICENSE` حسب رغبتك قبل النشر العام.