/**
 * Phase 0 End-to-End Admin -> Firestore -> Revalidate -> Public SSR Propagation Suite
 *
 * Verifies every single CMS content type (all 12 types) creates, edits, deletes
 * (or updates/restores), invalidates cache via /api/revalidate, and immediately
 * propagates to public Next.js SSR routes with NO fallback to initial-data.
 * Also verifies revalidation failure surfacing when /api/revalidate returns 401.
 */
import assert from "node:assert/strict";
import { chromium } from "playwright";

const BASE_URL = process.env.E2E_BASE_URL || "http://127.0.0.1:3000";
const AUTH_EMULATOR = process.env.FIREBASE_AUTH_EMULATOR_HOST || "127.0.0.1:9099";
const FIRESTORE_EMULATOR = process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080";
const PROJECT_ID = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "demo-teraz-project";

async function ensureEditorUser(email, password, displayName) {
  const loginRes = await fetch(
    `http://${AUTH_EMULATOR}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-teraz-emulator-key`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    }
  );
  if (loginRes.ok) {
    const json = await loginRes.json();
    return json.localId;
  }

  const signupRes = await fetch(
    `http://${AUTH_EMULATOR}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-teraz-emulator-key`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, displayName, returnSecureToken: true }),
    }
  );
  const signupJson = await signupRes.json();
  assert.ok(signupJson.localId, `Failed creating ${email}: ${JSON.stringify(signupJson)}`);
  const uid = signupJson.localId;

  await fetch(
    `http://${AUTH_EMULATOR}/identitytoolkit.googleapis.com/v1/accounts:update?key=demo-teraz-emulator-key`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer owner" },
      body: JSON.stringify({ localId: uid, customAttributes: JSON.stringify({ role: "editor" }) }),
    }
  );

  await fetch(
    `http://${FIRESTORE_EMULATOR}/v1/projects/${PROJECT_ID}/databases/(default)/documents/users?documentId=${uid}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer owner" },
      body: JSON.stringify({
        fields: {
          uid: { stringValue: uid },
          email: { stringValue: email },
          name: { stringValue: displayName },
          role: { stringValue: "editor" },
          disabled: { booleanValue: false },
          createdAt: { stringValue: new Date().toISOString() },
        },
      }),
    }
  );

  return uid;
}

async function seedKitchenHeroSequence() {
  const res = await fetch(
    `http://${FIRESTORE_EMULATOR}/v1/projects/${PROJECT_ID}/databases/(default)/documents/scrollSequences/kitchen-hero`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: "Bearer owner" },
      body: JSON.stringify({
        fields: {
          id: { stringValue: "kitchen-hero" },
          chapterNumber: { stringValue: "01" },
          title: {
            mapValue: {
              fields: {
                ar: { stringValue: "مطابخ خشبية مفصلة حسب الطلب" },
                en: { stringValue: "Bespoke Architectural Kitchens" },
              },
            },
          },
          subtitle: {
            mapValue: {
              fields: {
                ar: { stringValue: "تصميم وتصنيع وتنفيذ هندسي متكامل" },
                en: { stringValue: "Engineered Architecture & Craftsmanship" },
              },
            },
          },
          frameCount: { integerValue: "140" },
          width: { integerValue: "1280" },
          height: { integerValue: "720" },
          format: { stringValue: "webp" },
          pattern: { stringValue: "/sequences/kitchen-hero/frame-%03d.webp" },
          poster: { stringValue: "/sequences/kitchen-hero/poster.webp" },
          mobile: {
            mapValue: {
              fields: {
                frameCount: { integerValue: "80" },
                width: { integerValue: "720" },
                height: { integerValue: "960" },
                pattern: { stringValue: "/sequences/kitchen-hero/frame-mob-%03d.webp" },
              },
            },
          },
          scrollLengthVh: { integerValue: "420" },
          mobileMode: { stringValue: "scrub" },
          assignedTo: { stringValue: "home_hero" },
          order: { integerValue: "1" },
          enabled: { booleanValue: true },
          isDemo: { booleanValue: false },
          overlays: { arrayValue: { values: [] } },
        },
      }),
    }
  );
  assert.ok(res.ok, `Failed seeding scrollSequences/kitchen-hero: ${res.status}`);
}

async function fetchSsrHtml(route) {
  const res = await fetch(`${BASE_URL}${route}`, { cache: "no-store" });
  return { status: res.status, html: await res.text() };
}

async function assertSsrContains(route, text, shouldContain = true) {
  const { status, html } = await fetchSsrHtml(route);
  assert.equal(status, 200, `Expected HTTP 200 for ${route}, got ${status}`);
  if (shouldContain) {
    assert.ok(html.includes(text), `Expected ${route} SSR HTML to contain "${text}"`);
  } else {
    assert.ok(!html.includes(text), `Expected ${route} SSR HTML NOT to contain "${text}"`);
  }
}

async function run() {
  console.log("0. Preparing Editor user in Firebase Emulator...");
  const pass = "TerazLuxury#2026!";
  await ensureEditorUser("editor@teraz.test", pass, "Content Editor");
  await seedKitchenHeroSequence();

  // Verify empty Firestore does NOT fall back to fake testimonials or fake stats on Home SSR
  console.log("0b. Verifying empty collections do NOT fall back to demo testimonials/stats...");
  await assertSsrContains("/", "شهادات نعتز بها", false);
  await assertSsrContains("/", "أرقام وإنجازات طراز", false);

  const browser = await chromium.launch({ headless: true });
  const pageErrors = [];
  const results = [];
  const record = (name) => {
    results.push({ name, status: "PASS" });
    console.log(`  PASS: ${name}`);
  };

  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    page.on("pageerror", (err) => pageErrors.push(err.message));
    page.on("dialog", (d) => d.accept());

    // Sign in as editor
    await page.goto(`${BASE_URL}/admin/login`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.fill('input[type="email"]', "editor@teraz.test");
    await page.fill('input[type="password"]', pass);
    await page.click('button[type="submit"]');
    await page.waitForURL((u) => !u.pathname.includes("/admin/login"), { timeout: 20000 });

    const submitModalAndWaitClose = async () => {
      const modalForm = page.locator("div.fixed.inset-0 form").first();
      await modalForm.locator('button[type="submit"]').click();
      await modalForm.waitFor({ state: "hidden", timeout: 20000 });
    };

    // ---------------------------------------------------------
    // 1. CATEGORIES (Create -> Edit -> Delete -> 404)
    // ---------------------------------------------------------
    await page.goto(`${BASE_URL}/admin/categories`, { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "إضافة قسم جديد" }).click();
    const catModal = page.locator("div.fixed.inset-0 form");
    await catModal.locator('input[dir="rtl"]').first().fill("مطابخ اختبار فورية");
    await catModal.locator('input[dir="ltr"]').nth(0).fill("E2E Instant Kitchens");
    await catModal.locator('input[dir="ltr"]').nth(1).fill("e2e-cat-slug");
    await catModal.locator('textarea[dir="rtl"]').first().fill("وصف قسم الاختبار الفوري");
    await catModal.locator('textarea[dir="ltr"]').first().fill("E2E category description");
    await submitModalAndWaitClose();
    await page.locator("h3", { hasText: "مطابخ اختبار فورية" }).waitFor({ timeout: 15000 });

    await assertSsrContains("/categories", "مطابخ اختبار فورية", true);
    await assertSsrContains("/categories/e2e-cat-slug", "مطابخ اختبار فورية", true);

    // Edit category
    const catCard = page.locator("div.rounded-3xl", { hasText: "مطابخ اختبار فورية" }).first();
    await catCard.getByRole("button", { name: "تعديل" }).click();
    await page.locator('div.fixed.inset-0 form input[dir="rtl"]').first().fill("مطابخ اختبار معدّلة");
    await submitModalAndWaitClose();
    await page.locator("h3", { hasText: "مطابخ اختبار معدّلة" }).waitFor({ timeout: 15000 });

    await assertSsrContains("/categories", "مطابخ اختبار معدّلة", true);
    await assertSsrContains("/categories/e2e-cat-slug", "مطابخ اختبار معدّلة", true);

    // Delete category
    const catCardEdited = page.locator("div.rounded-3xl", { hasText: "مطابخ اختبار معدّلة" }).first();
    await catCardEdited.locator("button.text-red-400").click();
    await page.locator("h3", { hasText: "مطابخ اختبار معدّلة" }).waitFor({ state: "hidden", timeout: 15000 });

    await assertSsrContains("/categories", "مطابخ اختبار معدّلة", false);
    const deletedCatRes = await fetchSsrHtml("/categories/e2e-cat-slug");
    assert.equal(deletedCatRes.status, 404, "Deleted category slug must return HTTP 404");
    record("1. Categories Create -> Edit -> Delete -> 404");

    // ---------------------------------------------------------
    // 2. PRODUCTS (Create -> No InternalNotes -> Edit -> Delete -> 404)
    // ---------------------------------------------------------
    await page.goto(`${BASE_URL}/admin/products`, { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "إضافة منتج أو تصميم جديد" }).click();
    const prodModal = page.locator("div.fixed.inset-0 form");
    await prodModal.locator('input[dir="rtl"]').nth(0).fill("مطبخ اختبار كلاسيك");
    await prodModal.locator('input[dir="ltr"]').nth(0).fill("E2E Classic Kitchen");
    await prodModal.locator('input[dir="ltr"]').nth(1).fill("e2e-prod-slug");
    await prodModal.locator('input[dir="rtl"]').nth(1).fill("وصف قصير لاختبار المنتج");
    await prodModal.locator('input[dir="ltr"]').nth(2).fill("E2E short description");
    await prodModal.locator('textarea[dir="rtl"]').first().fill("وصف تفصيلي لاختبار المنتج");
    await prodModal.locator('textarea[dir="ltr"]').first().fill("E2E full description");
    await prodModal.locator('input[placeholder*="متوسط"]').fill("INTERNAL_COST_SECRET_777");
    await submitModalAndWaitClose();
    await page.locator("td", { hasText: "مطبخ اختبار كلاسيك" }).first().waitFor({ timeout: 15000 });

    await assertSsrContains("/products", "مطبخ اختبار كلاسيك", true);
    await assertSsrContains("/products/e2e-prod-slug", "مطبخ اختبار كلاسيك", true);
    await assertSsrContains("/products/e2e-prod-slug", "INTERNAL_COST_SECRET_777", false);

    // Edit product
    const prodRow = page.locator("tr", { hasText: "مطبخ اختبار كلاسيك" }).first();
    await prodRow.locator('button[title="تعديل"]').click();
    await page.locator('div.fixed.inset-0 form input[dir="rtl"]').nth(0).fill("مطبخ اختبار معدّل");
    await submitModalAndWaitClose();
    await page.locator("td", { hasText: "مطبخ اختبار معدّل" }).first().waitFor({ timeout: 15000 });
    await assertSsrContains("/products/e2e-prod-slug", "مطبخ اختبار معدّل", true);

    // Delete product
    const prodRowEdited = page.locator("tr", { hasText: "مطبخ اختبار معدّل" }).first();
    await prodRowEdited.locator('button[title="حذف"]').click();
    await page.locator("td", { hasText: "مطبخ اختبار معدّل" }).waitFor({ state: "hidden", timeout: 15000 });
    await assertSsrContains("/products", "مطبخ اختبار معدّل", false);
    const deletedProdRes = await fetchSsrHtml("/products/e2e-prod-slug");
    assert.equal(deletedProdRes.status, 404, "Deleted product slug must return HTTP 404");
    record("2. Products Create -> Private Field Strip -> Edit -> Delete -> 404");

    // ---------------------------------------------------------
    // 3. PROJECTS (Create -> Home+Projects -> Edit -> Delete -> 404)
    // ---------------------------------------------------------
    await page.goto(`${BASE_URL}/admin/projects`, { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "إضافة مشروع جديد" }).click();
    const projModal = page.locator("div.fixed.inset-0 form");
    await projModal.locator('input[dir="rtl"]').nth(0).fill("مشروع اختبار الشيخ زايد");
    await projModal.locator('input[dir="ltr"]').nth(0).fill("E2E Zayed Villa");
    await projModal.locator('input[dir="ltr"]').nth(1).fill("e2e-proj-slug");
    await projModal.locator('textarea[dir="rtl"]').first().fill("تنفيذ مطبخ كامل وتجاليد");
    await projModal.locator('textarea[dir="ltr"]').first().fill("Full bespoke kitchen execution");
    await submitModalAndWaitClose();
    await page.locator("h3", { hasText: "مشروع اختبار الشيخ زايد" }).first().waitFor({ timeout: 15000 });

    await assertSsrContains("/", "مشروع اختبار الشيخ زايد", true);
    await assertSsrContains("/projects", "مشروع اختبار الشيخ زايد", true);
    await assertSsrContains("/projects/e2e-proj-slug", "مشروع اختبار الشيخ زايد", true);

    const projCard = page.locator("div.rounded-3xl", { hasText: "مشروع اختبار الشيخ زايد" }).first();
    await projCard.getByRole("button", { name: "تعديل المشروع" }).click();
    await page.locator('div.fixed.inset-0 form input[dir="rtl"]').nth(0).fill("مشروع اختبار معدّل");
    await submitModalAndWaitClose();
    await page.locator("h3", { hasText: "مشروع اختبار معدّل" }).first().waitFor({ timeout: 15000 });
    await assertSsrContains("/projects/e2e-proj-slug", "مشروع اختبار معدّل", true);

    const projCardEdited = page.locator("div.rounded-3xl", { hasText: "مشروع اختبار معدّل" }).first();
    await projCardEdited.locator("button.text-red-400").click();
    await page.locator("h3", { hasText: "مشروع اختبار معدّل" }).waitFor({ state: "hidden", timeout: 15000 });
    await assertSsrContains("/", "مشروع اختبار معدّل", false);
    const deletedProjRes = await fetchSsrHtml("/projects/e2e-proj-slug");
    assert.equal(deletedProjRes.status, 404, "Deleted project slug must return HTTP 404");
    record("3. Projects Create -> Home+Projects -> Edit -> Delete -> 404");

    // ---------------------------------------------------------
    // 4. FAQs (Create -> Edit -> Delete)
    // ---------------------------------------------------------
    await page.goto(`${BASE_URL}/admin/faqs`, { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "إضافة سؤال جديد" }).click();
    const faqModal = page.locator("div.fixed.inset-0 form");
    await faqModal.locator('input[dir="rtl"]').first().fill("سؤال اختبار ضمان المطبخ؟");
    await faqModal.locator('input[dir="ltr"]').first().fill("E2E Warranty Question?");
    await faqModal.locator('textarea[dir="rtl"]').first().fill("نعم نقدم ضمان حقيقي 10 سنوات.");
    await faqModal.locator('textarea[dir="ltr"]').first().fill("Yes, genuine 10-year warranty.");
    await submitModalAndWaitClose();
    await page.locator("h3", { hasText: "سؤال اختبار ضمان المطبخ؟" }).first().waitFor({ timeout: 15000 });

    await assertSsrContains("/faq", "سؤال اختبار ضمان المطبخ؟", true);
    await assertSsrContains("/", "سؤال اختبار ضمان المطبخ؟", true);

    const faqCard = page.locator("div.rounded-2xl", { hasText: "سؤال اختبار ضمان المطبخ؟" }).first();
    await faqCard.locator('button[title="تعديل"]').click();
    await page.locator('div.fixed.inset-0 form input[dir="rtl"]').first().fill("سؤال اختبار معدّل؟");
    await submitModalAndWaitClose();
    await page.locator("h3", { hasText: "سؤال اختبار معدّل؟" }).first().waitFor({ timeout: 15000 });
    await assertSsrContains("/faq", "سؤال اختبار معدّل؟", true);

    const faqCardEdited = page.locator("div.rounded-2xl", { hasText: "سؤال اختبار معدّل؟" }).first();
    await faqCardEdited.locator('button[title="حذف"]').click();
    await page.locator("h3", { hasText: "سؤال اختبار معدّل؟" }).waitFor({ state: "hidden", timeout: 15000 });
    await assertSsrContains("/faq", "سؤال اختبار معدّل؟", false);
    record("4. FAQs Create -> Edit -> Delete");

    // ---------------------------------------------------------
    // 5. SERVICES (Create -> Edit -> Delete)
    // ---------------------------------------------------------
    await page.goto(`${BASE_URL}/admin/services`, { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "إضافة خدمة جديدة" }).click();
    const srvModal = page.locator("div.fixed.inset-0 form");
    await srvModal.locator('input[dir="rtl"]').first().fill("خدمة اختبار استشارات");
    await srvModal.locator('input[dir="ltr"]').first().fill("E2E Consultation Service");
    await srvModal.locator('textarea[dir="rtl"]').first().fill("وصف خدمة اختبار فوري");
    await srvModal.locator('textarea[dir="ltr"]').first().fill("E2E service description");
    await submitModalAndWaitClose();
    await page.locator("h3", { hasText: "خدمة اختبار استشارات" }).first().waitFor({ timeout: 15000 });

    await assertSsrContains("/services", "خدمة اختبار استشارات", true);

    const srvCard = page.locator("div.rounded-3xl", { hasText: "خدمة اختبار استشارات" }).first();
    await srvCard.getByRole("button", { name: "تعديل الخدمة" }).click();
    await page.locator('div.fixed.inset-0 form input[dir="rtl"]').first().fill("خدمة اختبار معدّلة");
    await submitModalAndWaitClose();
    await page.locator("h3", { hasText: "خدمة اختبار معدّلة" }).first().waitFor({ timeout: 15000 });
    await assertSsrContains("/services", "خدمة اختبار معدّلة", true);

    const srvCardEdited = page.locator("div.rounded-3xl", { hasText: "خدمة اختبار معدّلة" }).first();
    await srvCardEdited.locator("button.text-red-400").click();
    await page.locator("h3", { hasText: "خدمة اختبار معدّلة" }).waitFor({ state: "hidden", timeout: 15000 });
    await assertSsrContains("/services", "خدمة اختبار معدّلة", false);
    record("5. Services Create -> Edit -> Delete");

    // ---------------------------------------------------------
    // 6. TESTIMONIALS (Create -> Shows on Home -> Edit -> Delete -> Hides Section)
    // ---------------------------------------------------------
    await page.goto(`${BASE_URL}/admin/testimonials`, { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "إضافة رأي عميل جديد" }).click();
    const testModal = page.locator("div.fixed.inset-0 form");
    await testModal.locator('input[dir="rtl"]').nth(0).fill("م. سلمى اختبار");
    await testModal.locator('input[dir="ltr"]').nth(0).fill("Eng. Salma E2E");
    await testModal.locator('input[dir="rtl"]').nth(1).fill("التجمع الخامس");
    await testModal.locator('input[dir="ltr"]').nth(1).fill("New Cairo");
    await testModal.locator('textarea[dir="rtl"]').first().fill("شغل احترافي ودقة في المواعيد");
    await testModal.locator('textarea[dir="ltr"]').first().fill("Very professional craftsmanship");
    await submitModalAndWaitClose();
    await page.locator("h4", { hasText: "م. سلمى اختبار" }).first().waitFor({ timeout: 15000 });

    await assertSsrContains("/", "م. سلمى اختبار", true);
    await assertSsrContains("/", "شهادات نعتز بها", true);

    const testCard = page.locator("div.rounded-3xl", { hasText: "م. سلمى اختبار" }).first();
    await testCard.getByRole("button", { name: "تعديل" }).click();
    await page.locator('div.fixed.inset-0 form input[dir="rtl"]').nth(0).fill("م. سلمى معدّلة");
    await submitModalAndWaitClose();
    await page.locator("h4", { hasText: "م. سلمى معدّلة" }).first().waitFor({ timeout: 15000 });
    await assertSsrContains("/", "م. سلمى معدّلة", true);

    const testCardEdited = page.locator("div.rounded-3xl", { hasText: "م. سلمى معدّلة" }).first();
    await testCardEdited.getByRole("button", { name: "حذف" }).click();
    await page.locator("h4", { hasText: "م. سلمى معدّلة" }).waitFor({ state: "hidden", timeout: 15000 });
    await assertSsrContains("/", "م. سلمى معدّلة", false);
    await assertSsrContains("/", "شهادات نعتز بها", false);
    record("6. Testimonials Create -> Home Section Visible -> Edit -> Delete -> Section Hidden");

    // ---------------------------------------------------------
    // 7. STATS (Create -> Shows on Home -> Edit -> Delete -> Hides Section)
    // ---------------------------------------------------------
    await page.goto(`${BASE_URL}/admin/stats`, { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "إضافة إحصائية جديدة" }).click();
    const statModal = page.locator("div.fixed.inset-0 form");
    await statModal.locator('input[type="number"]').first().fill("850");
    await statModal.locator('input[dir="rtl"]').first().fill("مطبخ اختبار منجز");
    await statModal.locator('input[dir="ltr"]').first().fill("E2E Delivered Kitchens");
    await submitModalAndWaitClose();
    await page.locator("h3", { hasText: "مطبخ اختبار منجز" }).first().waitFor({ timeout: 15000 });

    await assertSsrContains("/", "مطبخ اختبار منجز", true);
    await assertSsrContains("/", "أرقام وإنجازات طراز", true);

    const statCard = page.locator("div.rounded-2xl", { hasText: "مطبخ اختبار منجز" }).first();
    await statCard.locator('button[title="تعديل"]').click();
    await page.locator('div.fixed.inset-0 form input[dir="rtl"]').first().fill("مطبخ اختبار معدّل");
    await submitModalAndWaitClose();
    await page.locator("h3", { hasText: "مطبخ اختبار معدّل" }).first().waitFor({ timeout: 15000 });
    await assertSsrContains("/", "مطبخ اختبار معدّل", true);

    const statCardEdited = page.locator("div.rounded-2xl", { hasText: "مطبخ اختبار معدّل" }).first();
    await statCardEdited.locator('button[title="حذف"]').click();
    await page.locator("h3", { hasText: "مطبخ اختبار معدّل" }).waitFor({ state: "hidden", timeout: 15000 });
    await assertSsrContains("/", "مطبخ اختبار معدّل", false);
    await assertSsrContains("/", "أرقام وإنجازات طراز", false);
    record("7. Stats Create -> Home Section Visible -> Edit -> Delete -> Section Hidden");

    // ---------------------------------------------------------
    // 8. SITE SETTINGS (Update Brand Name -> Public Header/Footer -> Restore)
    // ---------------------------------------------------------
    await page.goto(`${BASE_URL}/admin/settings`, { waitUntil: "domcontentloaded" });
    const brandArInput = page.locator('form input[dir="rtl"]').nth(0);
    await brandArInput.waitFor({ timeout: 15000 });
    const originalBrandName = await brandArInput.inputValue();
    await brandArInput.fill("طراز اختبار العلامة التجارية");
    await Promise.all([
      page.waitForResponse((r) => r.url().includes("/api/revalidate") && r.status() === 200),
      page.getByRole("button", { name: "حفظ كافة التغييرات" }).click(),
    ]);
    await page.waitForSelector("text=تم حفظ الإعدادات وتحديث الموقع بنجاح", { timeout: 15000 });

    await assertSsrContains("/", "طراز اختبار العلامة التجارية", true);

    // Restore original brand name
    await brandArInput.fill(originalBrandName || "طِراز للأثاث والمطابخ");
    await Promise.all([
      page.waitForResponse((r) => r.url().includes("/api/revalidate") && r.status() === 200),
      page.getByRole("button", { name: "حفظ كافة التغييرات" }).click(),
    ]);
    await page.waitForSelector("text=تم حفظ الإعدادات وتحديث الموقع بنجاح", { timeout: 15000 });
    await assertSsrContains("/", "طراز اختبار العلامة التجارية", false);
    record("8. Site Settings Update -> Public SSR -> Restore");

    // ---------------------------------------------------------
    // 9. HOMEPAGE SECTIONS (Initialize -> Edit Before/After -> Toggle Visibility -> Restore)
    // ---------------------------------------------------------
    await page.goto(`${BASE_URL}/admin/sections`, { waitUntil: "domcontentloaded" });
    const initSecBtn = page.getByRole("button", { name: "تهيئة الأقسام الافتراضية في Firestore" });
    const baHeader = page.locator("h3", { hasText: "شريط قبل وبعد" });
    await page.waitForFunction(
      () =>
        document.body.innerText.includes("شريط قبل وبعد") ||
        document.body.innerText.includes("تهيئة الأقسام الافتراضية"),
      { timeout: 15000 }
    );
    if (await initSecBtn.isVisible().catch(() => false)) {
      await Promise.all([
        page.waitForResponse((r) => r.url().includes("/api/revalidate") && r.status() === 200),
        initSecBtn.click(),
      ]);
      await baHeader.waitFor({ state: "visible", timeout: 15000 });
    }
    const baSecCard = page.locator("div.rounded-3xl", { hasText: "شريط قبل وبعد" }).first();
    await baSecCard.getByRole("button", { name: "تعديل المحتوى والصورة" }).click();
    const baHeadingAr = baSecCard.locator('input[dir="rtl"]').first();
    const originalBaHeading = await baHeadingAr.inputValue();
    await baHeadingAr.fill("عنوان مقارنة اختبار حي");
    await Promise.all([
      page.waitForResponse((r) => r.url().includes("/api/revalidate") && r.status() === 200),
      page.getByRole("button", { name: "حفظ ونشر التغييرات" }).click(),
    ]);
    await page.waitForSelector("text=تم حفظ ترتيب الأقسام ونشرها بنجاح", { timeout: 15000 });

    await assertSsrContains("/", "عنوان مقارنة اختبار حي", true);

    // Toggle visibility OFF -> assert hidden on Home DOM
    await baSecCard.locator('button[title="إخفاء القسم"]').click();
    await Promise.all([
      page.waitForResponse((r) => r.url().includes("/api/revalidate") && r.status() === 200),
      page.getByRole("button", { name: "حفظ ونشر التغييرات" }).click(),
    ]);
    await page.waitForSelector("text=تم حفظ ترتيب الأقسام ونشرها بنجاح", { timeout: 15000 });
    const pubCheckCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const pubCheckPage = await pubCheckCtx.newPage();
    await pubCheckPage.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
    assert.equal(
      await pubCheckPage.locator("h2", { hasText: "عنوان مقارنة اختبار حي" }).count(),
      0,
      "Hidden before_after section heading must not render in public DOM"
    );
    await pubCheckCtx.close();

    // Toggle visibility back ON & restore heading
    await baSecCard.locator('button[title="إظهار القسم"]').click();
    await baHeadingAr.fill(originalBaHeading);
    await Promise.all([
      page.waitForResponse((r) => r.url().includes("/api/revalidate") && r.status() === 200),
      page.getByRole("button", { name: "حفظ ونشر التغييرات" }).click(),
    ]);
    await page.waitForSelector("text=تم حفظ ترتيب الأقسام ونشرها بنجاح", { timeout: 15000 });
    await assertSsrContains("/", originalBaHeading, true);
    record("9. Homepage Sections Initialize -> Edit Text -> Toggle Visibility -> Restore");

    // ---------------------------------------------------------
    // 10. MATERIALS (Create -> Edit -> Delete)
    // ---------------------------------------------------------
    await page.goto(`${BASE_URL}/admin/materials`, { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "إضافة خامة جديدة" }).click();
    const matModal = page.locator("div.fixed.inset-0 form");
    await matModal.locator('input[dir="rtl"]').first().fill("خشب اختبار جوز أمريكي");
    await matModal.locator('input[dir="ltr"]').first().fill("E2E American Walnut");
    await matModal.locator('textarea[dir="rtl"]').first().fill("خامة اختبار فاخرة");
    await matModal.locator('textarea[dir="ltr"]').first().fill("E2E luxury wood material");
    await submitModalAndWaitClose();
    await page.locator("h3", { hasText: "خشب اختبار جوز أمريكي" }).first().waitFor({ timeout: 15000 });

    await assertSsrContains("/materials", "خشب اختبار جوز أمريكي", true);

    const matCard = page.locator("div.rounded-2xl", { hasText: "خشب اختبار جوز أمريكي" }).first();
    await matCard.locator("button").first().click();
    await page.locator('div.fixed.inset-0 form input[dir="rtl"]').first().fill("خشب اختبار معدّل");
    await submitModalAndWaitClose();
    await page.locator("h3", { hasText: "خشب اختبار معدّل" }).first().waitFor({ timeout: 15000 });
    await assertSsrContains("/materials", "خشب اختبار معدّل", true);

    const matCardEdited = page.locator("div.rounded-2xl", { hasText: "خشب اختبار معدّل" }).first();
    await matCardEdited.locator("button").nth(1).click();
    await page.locator("h3", { hasText: "خشب اختبار معدّل" }).waitFor({ state: "hidden", timeout: 15000 });
    await assertSsrContains("/materials", "خشب اختبار معدّل", false);
    record("10. Materials Create -> Edit -> Delete");

    // ---------------------------------------------------------
    // 11. CONFIGURATOR OPTIONS (Create -> Edit -> Delete)
    // ---------------------------------------------------------
    await page.goto(`${BASE_URL}/admin/configurator`, { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "إضافة خيار جديد" }).click();
    const cfgModal = page.locator("div.fixed.inset-0 form");
    await cfgModal.locator('input[dir="rtl"]').first().fill("توزيع جزيرة اختباري");
    await cfgModal.locator('input[dir="ltr"]').first().fill("E2E Island Layout");
    await submitModalAndWaitClose();
    await page.locator("h3", { hasText: "توزيع جزيرة اختباري" }).first().waitFor({ timeout: 15000 });

    await assertSsrContains("/configurator", "توزيع جزيرة اختباري", true);

    const cfgCard = page.locator("div.rounded-2xl", { hasText: "توزيع جزيرة اختباري" }).first();
    await cfgCard.getByRole("button", { name: "تعديل" }).click();
    await page.locator('div.fixed.inset-0 form input[dir="rtl"]').first().fill("توزيع جزيرة معدّل");
    await submitModalAndWaitClose();
    await page.locator("h3", { hasText: "توزيع جزيرة معدّل" }).first().waitFor({ timeout: 15000 });
    await assertSsrContains("/configurator", "توزيع جزيرة معدّل", true);

    const cfgCardEdited = page.locator("div.rounded-2xl", { hasText: "توزيع جزيرة معدّل" }).first();
    await cfgCardEdited.getByRole("button", { name: "حذف" }).click();
    await page.locator("h3", { hasText: "توزيع جزيرة معدّل" }).waitFor({ state: "hidden", timeout: 15000 });
    await assertSsrContains("/configurator", "توزيع جزيرة معدّل", false);
    record("11. Configurator Options Create -> Edit -> Delete");

    // ---------------------------------------------------------
    // 12. SCROLL SEQUENCES (Edit Title -> Verify SSR -> Restore)
    // ---------------------------------------------------------
    await page.goto(`${BASE_URL}/admin/scroll-videos`, { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "تعديل النصوص والإعدادات" }).first().click();
    const seqModal = page.locator("div.fixed.inset-0").filter({ hasText: "تعديل تسلسل:" }).last();
    const seqTitleAr = seqModal.locator('input[type="text"]').first();
    const originalSeqTitle = await seqTitleAr.inputValue();
    await seqTitleAr.fill("فصل مطبخ اختبار سينمائي");
    await seqModal.getByRole("button", { name: "حفظ التعديلات" }).click();
    await seqModal.waitFor({ state: "hidden", timeout: 15000 });

    await assertSsrContains("/", "فصل مطبخ اختبار سينمائي", true);

    // Restore original sequence title
    await page.getByRole("button", { name: "تعديل النصوص والإعدادات" }).first().click();
    const seqModalRestore = page.locator("div.fixed.inset-0").filter({ hasText: "تعديل تسلسل:" }).last();
    await seqModalRestore.locator('input[type="text"]').first().fill(originalSeqTitle);
    await seqModalRestore.getByRole("button", { name: "حفظ التعديلات" }).click();
    await seqModalRestore.waitFor({ state: "hidden", timeout: 15000 });
    record("12. Scroll Sequences Edit -> Public SSR -> Restore");

    // ---------------------------------------------------------
    // 13. REVALIDATION FAILURE SURFACING (HTTP 401 -> Red Error Alert)
    // ---------------------------------------------------------
    await page.goto(`${BASE_URL}/admin/stats`, { waitUntil: "domcontentloaded" });
    await page.route("**/api/revalidate**", (route) =>
      route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({
          revalidated: false,
          message: "E2E Simulated Revalidation 401 Failure",
        }),
      })
    );

    await page.getByRole("button", { name: "إضافة إحصائية جديدة" }).click();
    const errModal = page.locator("div.fixed.inset-0 form");
    await errModal.locator('input[type="number"]').first().fill("99");
    await errModal.locator('input[dir="rtl"]').first().fill("اختبار فشل التحديث");
    await errModal.locator('input[dir="ltr"]').first().fill("Reval Fail Test");
    await errModal.locator('button[type="submit"]').click();

    await page.waitForSelector("text=E2E Simulated Revalidation 401 Failure", { timeout: 15000 });
    await page.unroute("**/api/revalidate**");
    // Close modal & clean up test stat document
    const closeModalBtn = page.locator("div.fixed.inset-0 button", { hasText: "إلغاء" });
    if (await closeModalBtn.isVisible().catch(() => false)) {
      await closeModalBtn.click();
    }
    await page.reload({ waitUntil: "domcontentloaded" });
    const orphanStat = page.locator("div.rounded-2xl", { hasText: "اختبار فشل التحديث" }).first();
    await orphanStat.waitFor({ state: "visible", timeout: 15000 });
    await orphanStat.locator('button[title="حذف"]').click();
    await page.locator("h3", { hasText: "اختبار فشل التحديث" }).waitFor({ state: "hidden", timeout: 15000 });
    record("13. Revalidation 401 Failure Surfaces Error Banner in Admin");

    await ctx.close();
    assert.equal(pageErrors.length, 0, `Uncaught page errors: ${pageErrors.join("; ")}`);
  } finally {
    await browser.close();
  }

  console.log(`\nALL ${results.length}/13 PHASE 0 PROPAGATION & REVALIDATION CHECKS PASSED!`);
}

run().catch((err) => {
  console.error("PHASE 0 PROPAGATION TEST FAILED:", err);
  process.exit(1);
});
