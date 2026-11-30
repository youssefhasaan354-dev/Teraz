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
```
The CLI produces the 90 desktop frames, 60 mobile frames, `poster.webp`, and `manifest.json` under `/public/sequences/<id>/`.

### 5. Performance & Mobile Architecture
- **Nearest-Frame Fallback**: The canvas never blanks or flashes; if a frame is still decoding, it instantly draws the nearest available frame while fetching the exact frame on demand.
- **Hero LCP & Deferred Streaming**: The hero poster (`poster.webp`, ~25 KB) is preloaded and served directly as unoptimized static WebP. Video frame batch streaming is deferred until first user interaction or idle timeout, ensuring instantaneous LCP and 0 network contention.
- **Size & Performance Budget**: Each sequence strictly adheres to ≤ 3.0 MB for desktop (90 frames) and ≤ 1.5 MB for mobile (60 frames), maintaining mobile Lighthouse Performance ≥ 90.
- **Memory Bounding**: An in-memory LRU cache accommodates all 6 active chapters seamlessly without frame thrashing.
- **Reduced Motion & Low Power**: Automatically falls back to a high-resolution still image when `prefers-reduced-motion` or `Save-Data` is enabled.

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
