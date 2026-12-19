# TERAZ (طراز) — دليل فيديوهات التمرير التفاعلية (Scrollytelling Engine Guide)

---

## English Guide

### 1. Overview
The TERAZ Scrollytelling Engine transforms ordinary video clips into silky-smooth, 60fps canvas image sequences scrubbed directly by the user's vertical scroll. This technique avoids the severe stuttering, buffer lags, and power drain of scrubbing native HTML5 `<video>.currentTime`.

### 2. Video Recording & Preparation Guidelines
To achieve an award-winning cinematic feel matching TERAZ's "Quiet Luxury" aesthetic:
- **Camera Movement**: Slow orbital, tracking, or dolly shots (e.g. circling around an island, moving past a wardrobe, or gliding across wall cladding). Avoid shaky handheld footage or rapid panning.
- **Duration**: **5 to 8 seconds** is optimal.
- **Frame Rate**: **30fps or 60fps**.
- **Resolution**: 1080p (1920x1080) or 4K.
- **Lighting**: Warm cove illumination, natural daylight, or architectural spotlighting emphasizing textures (wood grain, marble veining, brass reflections).
- **Format**: MP4, WebM, or QuickTime (.mov), file size ≤ 100 MB.

### 3. Uploading & Converting via Admin Dashboard
1. Navigate to **Admin Dashboard -> Scroll Videos (`/admin/scroll-videos`)**.
2. Click **"رفع وتحويل فيديو جديد" (Upload & Convert New Video)**.
3. Select your MP4/WebM video file.
4. Fill in the sequence details:
   - **ID**: Short unique identifier (e.g. `kitchen-penthouse`, `dressing-alrehab`).
   - **Title (Arabic & English)**: Section display name.
   - **Chapter Number**: Badge number (e.g. `01`, `02`).
   - **Scroll Depth (vh)**: Default is `280vh` (determines how much scrolling is required to complete the sequence).
   - **Assignment**: Choose where this sequence appears (Home Hero, Home Chapter, or Category Hero).
5. Click **"بدء التحويل والحفظ" (Start Conversion & Save)**.
   - The browser automatically extracts 90 desktop frames (1280x720) and 60 mobile frames (720x960) directly in memory, compresses them into lightweight WebP, and saves the manifest. No server costs or external cloud encoders needed!
6. Use the **Scrubber Preview ("معاينة التمرير السريع")** to scrub and review the sequence at 60fps before publishing.

### 4. CLI Tool Alternative (for Large Batch Files)
For video editors processing massive batches locally:
```bash
npm run sequence -- --input path/to/video.mp4 --id kitchen-penthouse --title "Penthouse Kitchen"
# Regenerate only 240-frame AVIF + 120-frame WebP fallback desktop frames (1920x1080 or 1600x900 if > 7 MB):
node scripts/build-sequence.mjs --input D:\TerazVideos\kitchen-hero-new.mp4 --id kitchen-hero --desktop-only --desktop-frames 240 --desktop-budget 7.0
# Or regenerate only 120-frame AVIF mobile frames while keeping desktop frames intact:
node scripts/build-sequence.mjs --input D:\TerazVideos\kitchen-hero-new.mp4 --id kitchen-hero --mobile-only --mobile-frames 120 --mobile-format avif
# Or regenerate only the 90-frame WebP mobile fallback set (720x960 q=75):
node scripts/build-sequence.mjs --input D:\TerazVideos\kitchen-hero-new.mp4 --id kitchen-hero --fallback-only --fallback-frames 90 --fallback-quality 75
```
Required source filenames in `D:\TerazVideos\` if re-running locally: `kitchen-hero-new.mp4`, `bedrooms-luxury.mp4`, `living-furniture.mp4`, `aluminum-kitchens.mp4`, `cladding-woodwork.mp4`, `office-executive.mp4`.
The CLI produces 240 desktop AVIF frames (`1920x1080` or `1600x900` if > 7.0 MB, `frame-%03d.avif`), 120 desktop WebP fallback frames (`frame-w-%03d.webp` matching resolution), 120 mobile AVIF frames (`720x960` `frame-mob-%03d.avif`), 90 mobile WebP fallback frames (`720x960` `frame-mobw-%03d.webp`), `poster.webp`, and `manifest.json` under `/public/sequences/<id>/`.

### 5. Performance, Desktop Smoothness & Mobile Architecture
- **Runtime AVIF Detection & WebP Fallback**: On first client use, `ScrollVideoSection` decodes a tiny AVIF data URI once and caches the result. Browsers that do not decode AVIF automatically switch to `fallbackPattern` (`frame-w-%03d.webp` on desktop, `frame-mobw-%03d.webp` on mobile) or fall back cleanly to `poster.webp`.
- **Single-Engine Motion & Zero Ghosting**: Configured centrally in `lib/motion-config.ts`. Desktop uses a single smoother (`lenis.lerp = 0.1` + `scrub: true` + `enableDesktopFrameSpring: false`, no stacked lag), draws crisp nearest frames (`Math.round`, no two-frame alpha ghosting when `frameCount >= 180`), and executes inside the same `gsap.ticker` tick immediately after `lenis.raf()` with zero layout reads. Mobile uses native touch momentum with a single critically-damped spring.
- **Sliding-Window Memory Budget**: Canvas backing store uses `{ alpha: false, desynchronized: true }` scaled cleanly up to `min(dpr, 2)` desktop (`1.5` mobile). High-resolution desktop sequences (`>= 180` frames / `>= 1600px`) cap `maxActiveSequencesHighRes = 1` and prune decoded `ImageBitmap` objects outside `windowRadiusDesktop` (`6`) to keep decoded bitmap memory bounded.
- **Nearest-Frame & Hold Fallback**: The canvas never blanks or flashes; once painted, missing frames hold the last crisp frame while fetching ahead in scroll direction (`createImageBitmap` off-main-thread decoding).
- **Hero LCP & Deferred Streaming**: The hero poster (`poster.webp`, <= 120 KB) is preloaded with `fetchpriority="high"` and remains visible until scroll begins so LCP stays locked on the poster. Sequence decoding and GSAP/Lenis startup defer until after the first painted frame + `requestIdleCallback` + viewport proximity.
- **Reduced Motion & Save-Data / Slow Connections**: Automatically falls back to the high-resolution `poster.webp` when `prefers-reduced-motion`, `Save-Data`, or `slow-2g`/`2g` network is active.

---

## الدليل باللغة العربية (Arabic Guide)

### 1. نظرة عامة
محرك التمرير السينمائي (Scrollytelling Engine) في موقع "طراز" يقوم بتحويل لقطات الفيديو العادية إلى تسلسل إطارات فوتوغرافية متتابعة بصيغة WebP خفيفة، تُعرض عبر عنصر `<canvas>` وتتحرك بسلاسة تامة مع حركة تمرير الماوس للأمام وللخلف (بدقة 60 إطاراً في الثانية).
هذه التقنية تتفوق بمراحل على تمرير الفيديو التقليدي الذي يسبب تقطيعاً وثقلاً في الأجهزة المحمولة.

### 2. إرشادات تصوير وإعداد الفيديو
لضمان الوصول إلى أعلى درجات الفخامة والأناقة الهادئة:
- **حركة الكاميرا**: حركة دائرية ناعمة (Orbit) أو حركة انزلاقية مستقيمة (Dolly / Tracking) حول المطبخ أو غرفة النوم أو الأثاث. تجنب الحركات السريعة أو الاهتزازات اليدوية.
- **مدة المقطع**: بين **5 إلى 8 ثوانٍ** كحد أقصى.
- **معدل الإطارات**: 30 أو 60 إطاراً في الثانية (fps).
- **الإضاءة**: إضاءة دافئة وناعمة تُبرز تفاصيل الخامات الطبيعية (عروق الرخام، ملمس الخشب الأرو، ولمعان النحاس الذهبي).
- **الصيغة والحجم**: ملف MP4 أو WebM بحجم حتى 100 ميجابايت.

### 3. الرفع والتحويل عبر لوحة الإدارة
1. افتح **لوحة الإدارة -> فيديوهات التمرير (`/admin/scroll-videos`)**.
2. اضغط على زر **"رفع وتحويل فيديو جديد"**.
3. اختر ملف الفيديو المطلوب من جهازك.
4. املأ بيانات التسلسل:
   - **المعرف الفريد (ID)**: كود فريد باللغة الإنجليزية (مثل: `villa-kitchen`).
   - **العنوان بالعربية والإنجليزية**.
   - **رقم الفصل**: مثل `01` أو `02`.
   - **عمق التمرير (vh)**: القيمة الافتراضية `280vh`.
   - **الموضع**: اختر ما إذا كان هذا التسلسل سيظهر في هيرو الرئيسية أو كأحد فصول الصفحة الرئيسية أو في هيرو أحد الأقسام.
5. اضغط **"بدء التحويل والحفظ"**.
   - يقوم المتصفح تلقائياً بتقطيع الفيديو إلى 90 إطاراً لسطح المكتب و 60 إطاراً للموبايل وضغطها بصيغة WebP فائقة الخفة وحفظ البيانات دون أي تكلفة على الخادم.
6. يمكنك الضغط على **"معاينة التمرير السريع"** لتجربة تحريك مؤشر التمرير والتأكد من سلاسة العرض والنصوص التفاعلية.

### 4. التحويل عبر سطر الأوامر (CLI)
للمصممين والمحررين الراغبين في معالجة فيديوهات كبيرة محلياً:
```bash
npm run sequence -- --input path/to/video.mp4 --id kitchen-penthouse --title "Penthouse Kitchen"
```

### 5. حل المشكلات الشائعة (Troubleshooting)
- **هل يمكن استبدال الفيديو التجريبي لاحقاً؟** نعم، يمكنك استبداله أو تعديله في أي وقت من لوحة الإدارة وسيتحدث الموقع فوراً دون الحاجة لتعديل الكود البرمجي.
- **لماذا لا يعمل التمرير على بعض الهواتف؟** إذا كان المستخدم قد فعّل وضع "تقليل الحركة" (Reduced Motion) في إعدادات جهازه، فإن الموقع يُظهر تلقائياً صورة بوستر ثابتة وفخمة مع النصوص التفاعلية للحفاظ على بطارية الهاتف وسرعة التصفح.
