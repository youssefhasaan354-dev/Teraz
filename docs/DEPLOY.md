# TERAZ — دليل النشر والإعداد الإنتاجي / Production Deployment & Setup Guide

---

## 1. ملخص البنية التحتية (Architecture Overview)

- **الاستضافة والواجهة:** Vercel (`Next.js 14 App Router` + `Edge Middleware`).
- **قاعدة البيانات والمصادقة:** **Firebase Spark (الخطة المجانية)** — Firebase Authentication (Email/Password) + Cloud Firestore فقط.
  - **مهم:** تم تعطيل Firebase Storage وإزالته بالكامل لعدم الحاجة للخطة المدفوعة (Blaze).
- **تخزين الصور والفيديوهات (Frames/PDF):** **Cloudinary Free Plan** (تخزين كافة الصور، مرفقات العملاء، وإطارات WebP الخاصة بسكاشن التمرير التفاعلي `ScrollVideoSection`).
- **إشعارات البريد الإلكتروني للطلبات (Leads):** **Resend** (`noreply` إلى بريد الإدارة + تأكيد تلقائي للعميل).
- **الحماية من الرسائل المزعجة (Anti-Spam):** Firebase App Check (Google reCAPTCHA v3) + Rate Limiting + Honeypot.

---

## 2. متغيرات البيئة المطلوبة (Environment Variables)

أضف جميع المتغيرات التالية في `.env.local` (للتطوير المحلي) وفي **Vercel Project Settings -> Environment Variables** (لبيئة الإنتاج `Production`):

### أ) عام والموقع (Public Site & SEO)
| المتغير | القيمة / الوصف |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | الرابط الرسمي للموقع، مثل `https://teraz-eg.vercel.app` أو الدومين الخاص `https://teraz.eg` |
| `REVALIDATE_SECRET` | سلسلة سرية عشوائية طويلة (`openssl rand -hex 32`) لتحديث الكاش الفوري من لوحة التحكم |

### ب) Firebase Client SDK (`NEXT_PUBLIC_*`)
تجده في: **Firebase Console -> Project Settings -> General -> Your apps -> Web App**:
- `NEXT_PUBLIC_FIREBASE_API_KEY`
- `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
- `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
- `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
- `NEXT_PUBLIC_FIREBASE_APP_ID`

> لا تضف `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` — جميع الملفات مخزنة في Cloudinary.

### ج) Firebase Admin SDK (سرّي للخادم فقط)
تجده في: **Firebase Console -> Project Settings -> Service accounts -> Generate new private key**:
- `FIREBASE_PROJECT_ID` (مثل `teraz-xxxxx`)
- `FIREBASE_CLIENT_EMAIL` (من ملف JSON: `client_email`)
- `FIREBASE_PRIVATE_KEY` (من ملف JSON: `private_key` كاملاً بين علامتي تنصيص `"-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"`)

### د) Cloudinary (لرفع الصور ومرفقات العملاء وإطارات التمرير)
تجده في: **Cloudinary Dashboard -> Programmable Media -> API Keys**:
- `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`
- `CLOUDINARY_CLOUD_NAME`
- `CLOUDINARY_API_KEY`
- `CLOUDINARY_API_SECRET`

### هـ) Resend (إشعارات طلبات العملاء والمقايسات)
1. أنشئ حساباً مجانياً على [resend.com](https://resend.com).
2. انسخ API Key وأضفه إلى:
   - `RESEND_API_KEY`
   - `ADMIN_NOTIFICATION_EMAIL` (مثل `terazfurneture@gmail.com`)
   - `RESEND_FROM_EMAIL` (افتراضياً للاختبار `Teraz Atelier <onboarding@resend.dev>`؛ وبعد ربط الدومين الخاص فعّله إلى `Teraz <leads@teraz.eg>`).

### و) Firebase App Check / reCAPTCHA v3 (مستحسن للإنتاج)
1. أنشئ مفتاح **reCAPTCHA v3** من Google reCAPTCHA Admin على الدومين الإنتاجي.
2. فعّل **App Check** في Firebase Console -> Web App -> reCAPTCHA v3.
3. أضف:
   - `NEXT_PUBLIC_RECAPTCHA_SITE_KEY`
   - `RECAPTCHA_SECRET_KEY`

---

## 3. نشر قواعد الأمان والفهارس (Deploy Firestore Rules & Indexes)

تأكد من تسجيل الدخول بـ Firebase CLI ثم نفّذ من مجلد المشروع:

```bash
firebase login
firebase use <your-firebase-project-id>
firebase deploy --only firestore
```

يؤدي هذا الأمر لنشر:
- `firestore.rules` (حماية كاملة للبيانات بناءً على `request.auth.token.role`، حماية الأسعار الداخلية `products/*/private/*`، السماح بإنشاء طلبات العملاء فقط دون قراءتها من العامة).
- `firestore.indexes.json` (فهارس الاستعلامات المركبة).

---

## 4. إنشاء حساب المدير الأول وزراعة البيانات الأولية (Bootstrap Owner & Seed)

> يقوم كلٌ من `scripts/init-admin.ts` و `scripts/seed.ts` تلقائياً بتحميل ملف `.env.local` (ثم `.env`) قبل الاتصال بـ Firebase Admin، لذا يكفي حفظ المفاتيح في `.env.local` دون الحاجة لتصديرها يدوياً في الطرفية.

1. إنشاء أول مستخدم Superadmin:

```bash
npx tsx scripts/init-admin.ts
```

2. زراعة الإعدادات والأقسام الأساسية والمنتجات والخامات وفيديوهات التمرير الحقيقية في Firestore (آمن للتكرار ولا يمسح أي بيانات معدّلة، ولا يزرع آراء عملاء أو إحصائيات وهمية أو مشاريع تجريبية):

```bash
npx tsx scripts/seed.ts
```

*(لإعادة الكتابة فوق المستندات الأساسية عند الحاجة فقط: `npx tsx scripts/seed.ts --force`)*

---

## 5. إعداد الدومين المخصص وتوثيق البريد (Custom Domain & Resend DNS)

1. في Vercel: **Project Settings -> Domains -> Add `teraz.eg` و `www.teraz.eg`**.
2. حدّث `NEXT_PUBLIC_SITE_URL=https://teraz.eg` في Vercel وأعد النشر (Redeploy).
3. في Resend: **Domains -> Add Domain -> `teraz.eg`** وأضف سجلات SPF و DKIM في DNS الدومين، ثم عيّن `RESEND_FROM_EMAIL="Teraz <leads@teraz.eg>"`.

---

## 6. النسخ الاحتياطي والاختبار الآلي (Backups & Automated Checks)

- تصدير بيانات العملاء يومياً أو أسبوعياً متاح مباشرة من لوحة التحكم: **إدارة الوارد (Leads) -> تصدير ملف إكسل (CSV)**.
- لاختبار قواعد أمان Firestore محلياً على Firebase Emulator:
  ```bash
  npm run test:rules
  ```
- للتحقق من سلامة البناء الإنتاجي قبل النشر:
  ```bash
  npm run lint
  npx tsc --noEmit
  npm run build
  ```
