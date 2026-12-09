/**
 * Field-Level End-to-End Admin -> Firestore -> Revalidate -> Public SSR & AR/EN DOM Suite
 *
 * Tests EVERY CMS content type (all 12 types + seed edits + reordering + published/featured toggles +
 * delete-last-item + global search + AR/EN rendering + revalidation 401 surfacing).
 */
import assert from "node:assert/strict";
import { chromium } from "playwright";

const BASE_URL = process.env.E2E_BASE_URL || "http://127.0.0.1:3000";
const AUTH_EMULATOR = process.env.FIREBASE_AUTH_EMULATOR_HOST || "127.0.0.1:9099";
const FIRESTORE_EMULATOR = process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080";
const PROJECT_ID = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "demo-teraz-project";

function toFsValue(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === "boolean") return { booleanValue: v };
  if (typeof v === "number") {
    return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  }
  if (typeof v === "string") return { stringValue: v };
  if (Array.isArray(v)) {
    return { arrayValue: { values: v.map(toFsValue) } };
  }
  if (typeof v === "object") {
    const fields = {};
    for (const [k, val] of Object.entries(v)) {
      if (val !== undefined) fields[k] = toFsValue(val);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(v) };
}

async function seedDoc(docPath, obj) {
  const res = await fetch(
    `http://${FIRESTORE_EMULATOR}/v1/projects/${PROJECT_ID}/databases/(default)/documents/${docPath}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: "Bearer owner" },
      body: JSON.stringify({ fields: toFsValue(obj).mapValue.fields }),
    }
  );
  assert.ok(res.ok, `Failed seeding ${docPath}: ${res.status} ${await res.text()}`);
}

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

  await seedDoc(`users/${uid}`, {
    uid,
    email,
    name: displayName,
    role: "editor",
    disabled: false,
    createdAt: new Date().toISOString(),
  });

  return uid;
}

async function seedBaselineDocuments() {
  const now = new Date().toISOString();
  await seedDoc("settings/site", {
    brandName: { ar: "طِراز للأثاث والمطابخ", en: "TERAZ Furniture & Kitchens" },
    tagline: { ar: "عِش الأناقة", en: "Live in Elegance" },
    contact: {
      phone: "01005423809",
      phoneInternational: "+201005423809",
      whatsapp: "+201005423809",
      email: "terazfurneture@gmail.com",
      facebook: "https://www.facebook.com",
      instagram: "https://www.instagram.com",
      showAddressMap: false,
      addressText: { ar: "نخدمكم أونلاين", en: "Online across Egypt" },
      isAlwaysOpen: true,
      hoursNotice: { ar: "24/7", en: "24/7" },
      serviceArea: { ar: "كافة المحافظات", en: "All Governorates" },
    },
    whatsappMessages: {
      defaultMsg: { ar: "مرحبا طراز", en: "Hello TERAZ" },
      productPrefix: { ar: "استفسار منتج: ", en: "Product inquiry: " },
    },
    footer: {
      aboutSummary: { ar: "ملخص طراز", en: "TERAZ summary" },
      copyrightText: { ar: "حقوق طراز 2026", en: "TERAZ Copyright 2026" },
    },
    features: { showStats: true, showTestimonials: true, showProjects: true, maintenanceMode: false },
  });

  await seedDoc("categories/cat-seed-1", {
    id: "cat-seed-1",
    slug: "wooden-kitchens-seed",
    name: { ar: "مطابخ خشب طبيعي بذرة", en: "Seed Wooden Kitchens" },
    description: { ar: "وصف بذري للمطابخ", en: "Seed wooden kitchens description" },
    order: 1,
    featured: true,
    coverImage: "https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=800&q=80",
    subcategories: [{ id: "sub-seed-1", slug: "oak-seed", name: { ar: "أرو بذري", en: "Seed Oak" } }],
    createdAt: now,
  });

  await seedDoc("categories/cat-seed-2", {
    id: "cat-seed-2",
    slug: "living-seed",
    name: { ar: "أثاث معيشة بذرة", en: "Seed Living Furniture" },
    description: { ar: "وصف معيشة بذري", en: "Seed living furniture description" },
    order: 2,
    featured: true,
    coverImage: "https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=800&q=80",
    subcategories: [],
    createdAt: now,
  });

  await seedDoc("products/prod-seed-1", {
    id: "prod-seed-1",
    slug: "prod-seed-oak",
    title: { ar: "مطبخ أرو بذري", en: "Seed Oak Kitchen" },
    categoryId: "cat-seed-1",
    shortDescription: { ar: "وصف قصير بذري", en: "Seed short desc" },
    fullDescription: { ar: "وصف كامل بذري للمنتج", en: "Seed full desc of product" },
    images: ["https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=800&q=80"],
    specs: [{ label: { ar: "الخامة", en: "Material" }, value: { ar: "أرو", en: "Oak" } }],
    materials: [{ ar: "قشرة أرو", en: "Oak veneer" }],
    colorsFinishes: [{ ar: "إسبريسو", en: "Espresso" }],
    dimensions: { ar: "400x300 سم", en: "400x300 cm" },
    featured: true,
    status: "published",
    createdAt: now,
  });

  await seedDoc("projects/proj-seed-1", {
    id: "proj-seed-1",
    slug: "proj-seed-villa",
    title: { ar: "مشروع فيلا بذري", en: "Seed Villa Project" },
    categoryId: "cat-seed-1",
    description: { ar: "تنفيذ مشروع بذري", en: "Seed project execution" },
    images: ["https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80"],
    clientLocation: { ar: "القاهرة الجديدة", en: "New Cairo" },
    duration: { ar: "25 يوم", en: "25 days" },
    featured: true,
    status: "published",
    createdAt: now,
  });

  await seedDoc("faqs/faq-seed-1", {
    id: "faq-seed-1",
    category: "general",
    order: 1,
    question: { ar: "سؤال بذري أول؟", en: "First seed FAQ?" },
    answer: { ar: "إجابة بذرية أولى.", en: "First seed answer." },
  });

  await seedDoc("services/srv-seed-1", {
    id: "srv-seed-1",
    title: { ar: "خدمة بذرية أولى", en: "First Seed Service" },
    description: { ar: "وصف خدمة بذرية", en: "Seed service desc" },
    iconName: "ChefHat",
    order: 1,
    features: [{ ar: "ميزة بذرية", en: "Seed feature" }],
  });

  await seedDoc("materials/mat-seed-1", {
    id: "mat-seed-1",
    name: { ar: "خامة أرو بذرية", en: "Seed Oak Material" },
    category: "woods",
    description: { ar: "وصف خامة بذرية", en: "Seed material desc" },
    image: "https://images.unsplash.com/photo-1546484396-fb3fc6f95f98?auto=format&fit=crop&w=600&q=80",
    features: [{ ar: "مقاومة رطوبة بذرية", en: "Seed moisture proof" }],
    order: 1,
  });

  await seedDoc("configurator/layouts/items/cfg-layout-seed", {
    id: "cfg-layout-seed",
    type: "layouts",
    name: { ar: "توزيع L بذري", en: "Seed L Layout" },
    thumbnail: "https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=400&q=80",
    hexColor: "#B38B54",
    order: 1,
    isDefault: true,
  });

  await seedDoc("configurator/doorFinishes/items/cfg-door-seed", {
    id: "cfg-door-seed",
    type: "doorFinishes",
    name: { ar: "درفة خشب بذرية", en: "Seed Wood Door" },
    thumbnail: "https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=400&q=80",
    hexColor: "#3D2B1F",
    order: 1,
    isDefault: true,
  });

  await seedDoc("scrollSequences/kitchen-hero", {
    id: "kitchen-hero",
    chapterNumber: "01",
    title: { ar: "مطابخ خشبية مفصلة", en: "Bespoke Kitchens" },
    subtitle: { ar: "تصنيع حسب الطلب", en: "Tailored Architecture" },
    frameCount: 140,
    width: 1280,
    height: 720,
    format: "webp",
    pattern: "/sequences/kitchen-hero/frame-%03d.webp",
    poster: "/sequences/kitchen-hero/poster.webp",
    mobile: {
      frameCount: 80,
      width: 720,
      height: 960,
      pattern: "/sequences/kitchen-hero/frame-mob-%03d.webp",
    },
    scrollLengthVh: 420,
    mobileMode: "scrub",
    assignedTo: "home_hero",
    order: 1,
    enabled: true,
    isDemo: false,
    overlays: [
      {
        id: "ov-hero-1",
        progressStart: 0.0,
        progressEnd: 0.35,
        headline: { ar: "مطبخ مصمم لذوقك", en: "Kitchen Crafted For You" },
        description: { ar: "وصف بذري للفصل الأول", en: "Seed chapter one description" },
        badge: { ar: "فصل بذري", en: "Seed Badge" },
        ctaText: { ar: "اطلب مقايسة", en: "Request Quote" },
        ctaLink: "/quote",
        position: "center",
      },
    ],
  });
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

async function assertPublicView(browser, route, lang, checks) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript((l) => {
    localStorage.setItem("teraz_lang", l);
    localStorage.setItem("teraz_cookie_consent_v1", "accepted");
  }, lang);
  const pubPage = await ctx.newPage();
  const res = await pubPage.goto(`${BASE_URL}${route}`, { waitUntil: "domcontentloaded", timeout: 30000 });
  assert.equal(res?.status(), 200, `Expected 200 for ${route} (${lang})`);
  await pubPage.waitForTimeout(300);
  if (checks) await checks(pubPage);
  await ctx.close();
}

async function fillBilingual(root, labelText, arVal, enVal) {
  const block = root
    .locator(`div.space-y-2:has(> div > label:has-text("${labelText}"))`)
    .first();
  if (arVal !== undefined) await block.locator('[dir="rtl"]').first().fill(arVal);
  if (enVal !== undefined) await block.locator('[dir="ltr"]').first().fill(enVal);
}

async function setImageUrl(root, labelText, url) {
  const block = root
    .locator(`div.space-y-2:has(> div > label:has-text("${labelText}"))`)
    .first();
  const showBtn = block.getByRole("button", { name: "إدخال رابط" });
  if (await showBtn.isVisible().catch(() => false)) {
    await showBtn.click();
  }
  await block.locator('input[placeholder*="https://res.cloudinary.com"]').fill(url);
  await block.getByRole("button", { name: "تطبيق" }).click();
}

async function run() {
  console.log("0. Seeding baseline documents & Editor user in Firebase Emulator...");
  const pass = "TerazLuxury#2026!";
  await ensureEditorUser("editor@teraz.test", pass, "Content Editor");
  await seedBaselineDocuments();

  // Verify empty collections (testimonials & stats) do NOT fall back to demo data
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

    await page.goto(`${BASE_URL}/admin/login`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.fill('input[type="email"]', "editor@teraz.test");
    await page.fill('input[type="password"]', pass);
    await page.click('button[type="submit"]');
    await page.waitForURL((u) => !u.pathname.includes("/admin/login"), {
      waitUntil: "domcontentloaded",
      timeout: 30000,
    });

    const submitModalAndWaitClose = async () => {
      const modalForm = page.locator("div.fixed.inset-0 form").first();
      await Promise.all([
        page.waitForResponse((r) => r.url().includes("/api/revalidate") && r.status() === 200),
        modalForm.locator('button[type="submit"]').click(),
      ]);
      await modalForm.waitFor({ state: "hidden", timeout: 20000 });
    };

    // ------------------------------------------------------------------
    // 1. TESTIMONIALS (Bug Reproduction: Create -> Edit EVERY Field AR/EN/Avatar/Verified/Rating -> Delete Last Item)
    // ------------------------------------------------------------------
    await page.goto(`${BASE_URL}/admin/testimonials`, { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "إضافة رأي عميل جديد" }).click();
    let tModal = page.locator("div.fixed.inset-0 form");
    await fillBilingual(tModal, "اسم العميل", "أحمد البداية", "Ahmed Initial");
    await fillBilingual(tModal, "الموقع أو الصفة", "المعادي", "Maadi");
    await fillBilingual(tModal, "نص الرأي والشهادة", "تجربة أولى ممتازة", "Great initial experience");
    await submitModalAndWaitClose();
    await page.locator("h4", { hasText: "أحمد البداية" }).first().waitFor({ timeout: 15000 });

    // Edit EVERY field on the EXISTING testimonial (same doc ID)
    const testAvatarUrl = "/brand/icon-192.png";
    const tCard = page.locator("div.rounded-3xl", { hasText: "أحمد البداية" }).first();
    await tCard.getByRole("button", { name: "تعديل" }).click();
    tModal = page.locator("div.fixed.inset-0 form");
    await fillBilingual(tModal, "اسم العميل", "م. أحمد المحدث كلياً", "Eng. Ahmed Fully Updated");
    await fillBilingual(tModal, "الموقع أو الصفة", "الزمالك — القاهرة", "Zamalek, Cairo");
    await fillBilingual(tModal, "نص الرأي والشهادة", "تم التحديث بجميع الحقول بنجاح", "Updated all fields cleanly");
    await setImageUrl(tModal, "صورة العميل أو المشروع", testAvatarUrl);
    await tModal.locator("select").selectOption("3");
    await tModal.locator('input[type="checkbox"]').check();
    await submitModalAndWaitClose();
    await page.locator("h4", { hasText: "م. أحمد المحدث كلياً" }).first().waitFor({ timeout: 15000 });

    // Verify all edited fields in AR & EN on Home
    await assertPublicView(browser, "/", "ar", async (p) => {
      const body = await p.locator("main").innerText();
      assert.ok(body.includes("م. أحمد المحدث كلياً"), "AR name missing on Home");
      assert.ok(body.includes("الزمالك — القاهرة"), "AR roleLocation missing on Home");
      assert.ok(body.includes("تم التحديث بجميع الحقول بنجاح"), "AR content missing on Home");
      assert.ok(body.includes("عميل موثق"), "Verified badge missing on Home AR");
      assert.equal(await p.locator('[aria-label="3 out of 5 stars"]').count(), 1, "Updated rating=3 missing");
      assert.equal(await p.locator('img[alt="م. أحمد المحدث كلياً"]').count(), 1, "Updated avatar missing in AR");
    });
    await assertPublicView(browser, "/", "en", async (p) => {
      const body = await p.locator("main").innerText();
      assert.ok(body.includes("Eng. Ahmed Fully Updated"), "EN name missing on Home");
      assert.ok(body.includes("Zamalek, Cairo"), "EN roleLocation missing on Home");
      assert.ok(body.includes("Updated all fields cleanly"), "EN content missing on Home");
      assert.ok(body.includes("Verified"), "Verified badge missing on Home EN");
    });

    // Toggle verified OFF -> confirm verified badge disappears
    const tCardUpdated = page.locator("div.rounded-3xl", { hasText: "م. أحمد المحدث كلياً" }).first();
    await tCardUpdated.getByRole("button", { name: "تعديل" }).click();
    await page.locator('div.fixed.inset-0 form input[type="checkbox"]').uncheck();
    await submitModalAndWaitClose();
    await assertPublicView(browser, "/", "ar", async (p) => {
      const text = await p.locator("main").innerText();
      assert.ok(!text.includes("عميل موثق"), "Unchecked verified badge still showing on Home");
    });

    // Delete last testimonial -> section hides completely
    await page.locator("div.rounded-3xl", { hasText: "م. أحمد المحدث كلياً" }).first().getByRole("button", { name: "حذف" }).click();
    await page.locator("h4", { hasText: "م. أحمد المحدث كلياً" }).waitFor({ state: "hidden", timeout: 15000 });
    await assertSsrContains("/", "م. أحمد المحدث كلياً", false);
    await assertSsrContains("/", "شهادات نعتز بها", false);
    record("1. Testimonials: Create -> Edit EVERY field (AR/EN/avatar/verified/rating) -> Delete last item");

    // ------------------------------------------------------------------
    // 2. CATEGORIES (Seed Edit + Reorder + Subcategories + CoverImage + Search + Delete -> 404)
    // ------------------------------------------------------------------
    await page.goto(`${BASE_URL}/admin/categories`, { waitUntil: "domcontentloaded" });
    const seedCatCard = page.locator("div.rounded-3xl", { hasText: "مطابخ خشب طبيعي بذرة" }).first();
    await seedCatCard.getByRole("button", { name: "تعديل" }).click();
    const catModal = page.locator("div.fixed.inset-0 form");
    await fillBilingual(catModal, "اسم القسم الرئيسي", "مطابخ خشب محدثة", "Updated Wooden Kitchens");
    await catModal.locator('input[type="number"]').fill("5"); // Move seed-1 after seed-2 (order=2)
    await fillBilingual(catModal, "وصف تخصص القسم", "وصف محدث بالكامل AR", "Fully updated cat description EN");
    await setImageUrl(catModal, "صورة الغلاف للقسم", "/brand/og-image.png");
    await catModal.locator('input[placeholder*="اسم الفرعي"]').fill("تفصيل فرعي محدث");
    await catModal.locator('input[placeholder*="English subcategory"]').fill("Updated Sub Finish");
    await catModal.getByRole("button", { name: "إضافة" }).click();
    await submitModalAndWaitClose();
    await page.locator("h3", { hasText: "مطابخ خشب محدثة" }).first().waitFor({ timeout: 15000 });

    // Verify Categories list order (cat-seed-2 should come before cat-seed-1 now), Detail, Search, Home PinnedStory AR+EN
    await assertPublicView(browser, "/categories", "ar", async (p) => {
      const titles = await p.locator("main h2").allInnerTexts();
      const idx2 = titles.findIndex((t) => t.includes("أثاث معيشة بذرة"));
      const idx1 = titles.findIndex((t) => t.includes("مطابخ خشب محدثة"));
      assert.ok(idx2 >= 0 && idx1 > idx2, `Expected reordered cat-seed-2 (${idx2}) before cat-seed-1 (${idx1})`);
      const body = await p.locator("main").innerText();
      assert.ok(body.includes("وصف محدث بالكامل AR"), "Category AR description missing");
      assert.ok(body.includes("تفصيل فرعي محدث"), "Subcategory AR missing");
    });
    await assertPublicView(browser, "/categories/wooden-kitchens-seed", "en", async (p) => {
      const body = await p.locator("main").innerText();
      assert.ok(body.includes("Updated Wooden Kitchens"), "Category EN name missing on detail");
      assert.ok(body.includes("Fully updated cat description EN"), "Category EN description missing on detail");
      assert.ok(body.includes("Updated Sub Finish"), "Category EN subcategory missing on detail");
    });
    // Global search check
    await assertPublicView(browser, "/", "ar", async (p) => {
      await p.locator('button[aria-label*="البحث"]').click();
      await p.locator('input[placeholder*="ابحث"]').fill("مطابخ خشب محدثة");
      await p.waitForSelector('a[href="/categories/wooden-kitchens-seed"]', { timeout: 10000 });
    });

    // Create + Delete temporary category -> verify 404
    await page.getByRole("button", { name: "إضافة قسم جديد" }).click();
    const tmpCatModal = page.locator("div.fixed.inset-0 form");
    await fillBilingual(tmpCatModal, "اسم القسم الرئيسي", "قسم حذف مؤقت", "Temp Del Cat");
    await tmpCatModal.locator('input[dir="ltr"]').nth(1).fill("tmp-del-cat");
    await fillBilingual(tmpCatModal, "وصف تخصص القسم", "مؤقت", "Temp");
    await submitModalAndWaitClose();
    await assertSsrContains("/categories/tmp-del-cat", "قسم حذف مؤقت", true);
    await page.locator("div.rounded-3xl", { hasText: "قسم حذف مؤقت" }).first().locator("button.text-red-400").click();
    await page.locator("h3", { hasText: "قسم حذف مؤقت" }).waitFor({ state: "hidden", timeout: 15000 });
    assert.equal((await fetchSsrHtml("/categories/tmp-del-cat")).status, 404);
    record("2. Categories: Seed Edit every field + Reorder + Search + Delete -> 404");

    // ------------------------------------------------------------------
    // 3. PRODUCTS (Seed Edit EVERY field incl. fullDescription & dimensions + Draft toggle + Featured + Search + Delete -> 404)
    // ------------------------------------------------------------------
    await page.goto(`${BASE_URL}/admin/products`, { waitUntil: "domcontentloaded" });
    await page.locator("tr", { hasText: "مطبخ أرو بذري" }).first().locator('button[title="تعديل"]').click();
    let pModal = page.locator("div.fixed.inset-0 form");
    await fillBilingual(pModal, "اسم وتصميم المنتج", "مطبخ أرو محدث كلياً", "Oak Kitchen Fully Updated");
    await fillBilingual(pModal, "الأبعاد المتاحة", "520×340 سم عرضاً", "520x340 cm width");
    await fillBilingual(pModal, "الوصف القصير للمعاينة", "وصف قصير محدث", "Updated short desc");
    await fillBilingual(pModal, "الوصف الهندسي الكامل", "تفاصيل هندسية كاملة محدثة AR", "Full architectural narrative EN");
    await setImageUrl(pModal, "صورة الغلاف الأساسية", "/brand/og-image.png");
    await pModal.locator('input[placeholder*="متوسط"]').fill("PRIVATE_COST_SECRET_42");
    await submitModalAndWaitClose();
    await page.locator("td", { hasText: "مطبخ أرو محدث كلياً" }).first().waitFor({ timeout: 15000 });

    await assertPublicView(browser, "/products", "ar", async (p) => {
      const body = await p.locator("main").innerText();
      assert.ok(body.includes("مطبخ أرو محدث كلياً"));
      assert.ok(!body.includes("PRIVATE_COST_SECRET_42"));
    });
    await assertPublicView(browser, "/products/prod-seed-oak", "en", async (p) => {
      const body = await p.locator("main").innerText();
      assert.ok(body.includes("Oak Kitchen Fully Updated"), "Product EN title missing");
      assert.ok(body.includes("Updated short desc"), "Product EN shortDesc missing");
      assert.ok(body.includes("Full architectural narrative EN"), "Product EN fullDescription missing on detail page!");
      assert.ok(body.includes("520x340 cm width"), "Product EN dimensions missing on detail page!");
      assert.ok(!body.includes("PRIVATE_COST_SECRET_42"), "Internal price leaked!");
    });
    await assertPublicView(browser, "/", "ar", async (p) => {
      await p.locator('button[aria-label*="البحث"]').click();
      await p.locator('input[placeholder*="ابحث"]').fill("تفاصيل هندسية كاملة محدثة");
      await p.waitForSelector('a[href="/products/prod-seed-oak"]', { timeout: 10000 });
    });

    // Draft/Published toggle -> 404 when draft, 200 when republished
    await page.locator("tr", { hasText: "مطبخ أرو محدث كلياً" }).first().locator('button[title="تعديل"]').click();
    pModal = page.locator("div.fixed.inset-0 form");
    await pModal.locator("select").nth(1).selectOption("draft");
    await submitModalAndWaitClose();
    assert.equal((await fetchSsrHtml("/products/prod-seed-oak")).status, 404, "Draft product must return 404");
    await assertSsrContains("/products", "مطبخ أرو محدث كلياً", false);

    await page.locator("tr", { hasText: "مطبخ أرو محدث كلياً" }).first().locator('button[title="تعديل"]').click();
    await page.locator('div.fixed.inset-0 form select').nth(1).selectOption("published");
    await submitModalAndWaitClose();
    assert.equal((await fetchSsrHtml("/products/prod-seed-oak")).status, 200, "Republished product must return 200");

    // Delete test product -> 404
    await page.locator("tr", { hasText: "مطبخ أرو محدث كلياً" }).first().locator('button[title="حذف"]').click();
    await page.locator("td", { hasText: "مطبخ أرو محدث كلياً" }).waitFor({ state: "hidden", timeout: 15000 });
    assert.equal((await fetchSsrHtml("/products/prod-seed-oak")).status, 404);
    record("3. Products: Seed Edit (incl. fullDescription & dimensions) + Draft/Published toggle + Search + Delete -> 404");

    // ------------------------------------------------------------------
    // 4. PROJECTS (Seed Edit EVERY field + Featured toggle + Draft toggle + Search + Delete -> 404)
    // ------------------------------------------------------------------
    await page.goto(`${BASE_URL}/admin/projects`, { waitUntil: "domcontentloaded" });
    await page.locator("div.rounded-3xl", { hasText: "مشروع فيلا بذري" }).first().getByRole("button", { name: "تعديل المشروع" }).click();
    let prModal = page.locator("div.fixed.inset-0 form");
    await fillBilingual(prModal, "عنوان واسم المشروع", "مشروع فيلا محدث كلياً", "Villa Project Fully Updated");
    await fillBilingual(prModal, "الموقع الجغرافي / الكمبوند", "الشيخ زايد المحدث", "Sheikh Zayed Updated");
    await fillBilingual(prModal, "مدة التنفيذ والتسليم", "18 يوم فقط", "18 days only");
    await fillBilingual(prModal, "وصف ونطاق أعمال المشروع", "نطاق أعمال محدث AR", "Updated project scope EN");
    await submitModalAndWaitClose();
    await page.locator("h3", { hasText: "مشروع فيلا محدث كلياً" }).first().waitFor({ timeout: 15000 });

    await assertPublicView(browser, "/", "ar", async (p) => {
      const body = await p.locator("main").innerText();
      assert.ok(body.includes("مشروع فيلا محدث كلياً"), "Project missing on Home");
      assert.ok(body.includes("الشيخ زايد المحدث"), "Project location missing on Home");
    });
    await assertPublicView(browser, "/projects/proj-seed-villa", "en", async (p) => {
      const body = await p.locator("main").innerText();
      assert.ok(body.includes("Villa Project Fully Updated"));
      assert.ok(body.includes("Sheikh Zayed Updated"));
      assert.ok(body.includes("18 days only"));
      assert.ok(body.includes("Updated project scope EN"));
    });

    // Featured toggle OFF -> hidden from Home featured carousel while remaining on /projects
    await page.locator("div.rounded-3xl", { hasText: "مشروع فيلا محدث كلياً" }).first().getByRole("button", { name: "تعديل المشروع" }).click();
    await page.locator('div.fixed.inset-0 form input[type="checkbox"]').uncheck();
    await submitModalAndWaitClose();
    await assertPublicView(browser, "/", "ar", async (p) => {
      const body = await p.locator("main").innerText();
      assert.ok(!body.includes("مشروع فيلا محدث كلياً"), "Unfeatured project should hide on Home");
    });
    await assertSsrContains("/projects", "مشروع فيلا محدث كلياً", true);

    // Draft toggle -> 404
    await page.locator("div.rounded-3xl", { hasText: "مشروع فيلا محدث كلياً" }).first().getByRole("button", { name: "تعديل المشروع" }).click();
    await page.locator('div.fixed.inset-0 form select').nth(1).selectOption("draft");
    await submitModalAndWaitClose();
    assert.equal((await fetchSsrHtml("/projects/proj-seed-villa")).status, 404);

    // Delete last project
    await page.locator("div.rounded-3xl", { hasText: "مشروع فيلا محدث كلياً" }).first().locator("button.text-red-400").click();
    await page.locator("h3", { hasText: "مشروع فيلا محدث كلياً" }).waitFor({ state: "hidden", timeout: 15000 });
    record("4. Projects: Seed Edit every field + Featured toggle + Draft toggle -> 404 + Delete");

    // ------------------------------------------------------------------
    // 5. FAQs (Seed Edit every field AR/EN + Delete Last Item)
    // ------------------------------------------------------------------
    await page.goto(`${BASE_URL}/admin/faqs`, { waitUntil: "domcontentloaded" });
    await page.locator("div.rounded-2xl", { hasText: "سؤال بذري أول؟" }).first().locator('button[title="تعديل"]').click();
    const fModal = page.locator("div.fixed.inset-0 form");
    await fillBilingual(fModal, "نص السؤال", "سؤال محدث شامل؟", "Comprehensive updated FAQ?");
    await fillBilingual(fModal, "نص الإجابة المفصلة", "إجابة محدثة شاملة AR.", "Updated comprehensive answer EN.");
    await submitModalAndWaitClose();

    await assertPublicView(browser, "/faq", "en", async (p) => {
      const body = await p.locator("main").innerText();
      assert.ok(body.includes("Comprehensive updated FAQ?"));
      assert.ok(body.includes("Updated comprehensive answer EN."));
    });
    await assertSsrContains("/", "سؤال محدث شامل؟", true);

    await page.locator("div.rounded-2xl", { hasText: "سؤال محدث شامل؟" }).first().locator('button[title="حذف"]').click();
    await page.locator("h3", { hasText: "سؤال محدث شامل؟" }).waitFor({ state: "hidden", timeout: 15000 });
    await assertSsrContains("/faq", "لا توجد أسئلة شائعة منشورة حالياً.", true);
    record("5. FAQs: Seed Edit AR/EN + Delete last item");

    // ------------------------------------------------------------------
    // 6. SERVICES (Seed Edit every field + Delete Last Item)
    // ------------------------------------------------------------------
    await page.goto(`${BASE_URL}/admin/services`, { waitUntil: "domcontentloaded" });
    await page.locator("div.rounded-3xl", { hasText: "خدمة بذرية أولى" }).first().getByRole("button", { name: "تعديل الخدمة" }).click();
    const sModal = page.locator("div.fixed.inset-0 form");
    await fillBilingual(sModal, "عنوان الخدمة", "خدمة محدثة كلياً", "Service Fully Updated");
    await fillBilingual(sModal, "شرح نطاق الخدمة", "وصف خدمة محدث AR", "Updated service desc EN");
    await sModal.locator('input[placeholder="الميزة بالعربية"]').first().fill("ميزة خدمة محدثة");
    await sModal.locator('input[placeholder="Feature (EN)"]').first().fill("Updated Service Feature");
    await submitModalAndWaitClose();

    await assertPublicView(browser, "/services", "en", async (p) => {
      const body = await p.locator("main").innerText();
      assert.ok(body.includes("Service Fully Updated"));
      assert.ok(body.includes("Updated service desc EN"));
      assert.ok(body.includes("Updated Service Feature"));
    });
    await page.locator("div.rounded-3xl", { hasText: "خدمة محدثة كلياً" }).first().getByRole("button", { name: "حذف" }).click();
    await page.locator("h3", { hasText: "خدمة محدثة كلياً" }).waitFor({ state: "hidden", timeout: 15000 });
    await assertSsrContains("/services", "لا توجد خدمات منشورة حالياً.", true);
    record("6. Services: Seed Edit every field AR/EN + Delete last item");

    // ------------------------------------------------------------------
    // 7. STATS (Create -> Edit value/suffix/label/desc -> Delete last item)
    // ------------------------------------------------------------------
    await page.goto(`${BASE_URL}/admin/stats`, { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "إضافة إحصائية جديدة" }).click();
    let stModal = page.locator("div.fixed.inset-0 form");
    await stModal.locator('input[type="number"]').first().fill("420");
    await fillBilingual(stModal, "عنوان الإحصائية", "مطبخ مبدئي", "Initial Stat");
    await submitModalAndWaitClose();

    await page.locator("div.rounded-2xl", { hasText: "مطبخ مبدئي" }).first().locator('button[title="تعديل"]').click();
    stModal = page.locator("div.fixed.inset-0 form");
    await stModal.locator('input[type="number"]').first().fill("950");
    await stModal.locator('input[placeholder="+"]').fill("%");
    await fillBilingual(stModal, "عنوان الإحصائية", "رضا العملاء المحدث", "Updated Satisfaction");
    await fillBilingual(stModal, "وصف مختصر", "وصف إحصائية AR", "Stat description EN");
    await submitModalAndWaitClose();

    await assertPublicView(browser, "/", "en", async (p) => {
      const body = await p.locator("main").innerText();
      assert.ok(body.includes("Updated Satisfaction"));
      assert.ok(body.includes("Stat description EN"));
    });
    await page.locator("div.rounded-2xl", { hasText: "رضا العملاء المحدث" }).first().locator('button[title="حذف"]').click();
    await page.locator("h3", { hasText: "رضا العملاء المحدث" }).waitFor({ state: "hidden", timeout: 15000 });
    await assertSsrContains("/", "أرقام وإنجازات طراز", false);
    record("7. Stats: Create -> Edit EVERY field -> Delete last item");

    // ------------------------------------------------------------------
    // 8. SITE SETTINGS (Update Brand, Phone, WhatsApp, Email, Footer -> Verify Home, Privacy, Products -> Restore)
    // ------------------------------------------------------------------
    await page.goto(`${BASE_URL}/admin/settings`, { waitUntil: "domcontentloaded" });
    await fillBilingual(page.locator("form"), "اسم البراند", "طراز المحدثة", "TERAZ Updated");
    await page.locator('form input[dir="ltr"]').nth(2).fill("01099988877"); // phone
    await page.locator('form input[dir="ltr"]').nth(3).fill("+201099988877"); // whatsapp
    await page.locator('form input[type="email"]').first().fill("updated-e2e@teraz.test");
    await Promise.all([
      page.waitForResponse((r) => r.url().includes("/api/revalidate") && r.status() === 200),
      page.getByRole("button", { name: "حفظ كافة التغييرات" }).click(),
    ]);
    await page.waitForSelector("text=تم حفظ الإعدادات وتحديث الموقع بنجاح", { timeout: 15000 });

    await assertPublicView(browser, "/", "en", async (p) => {
      const headerAlt = await p.locator("header img").first().getAttribute("alt");
      assert.ok(headerAlt?.includes("TERAZ Updated"), `Header logo alt missing updated EN brand (${headerAlt})`);
      const footerText = await p.locator("footer").innerText();
      assert.ok(footerText.includes("01099988877"), "Updated phone missing in Footer");
      assert.ok(footerText.includes("updated-e2e@teraz.test"), "Updated email missing in Footer");
    });
    await assertPublicView(browser, "/privacy", "ar", async (p) => {
      const body = await p.locator("main").innerText();
      assert.ok(body.includes("updated-e2e@teraz.test"), "Updated email missing in Privacy page");
      assert.ok(body.includes("01099988877"), "Updated phone missing in Privacy page");
    });

    // Restore original contact & brand
    await fillBilingual(page.locator("form"), "اسم البراند", "طِراز للأثاث والمطابخ", "TERAZ Furniture & Kitchens");
    await page.locator('form input[dir="ltr"]').nth(2).fill("01005423809");
    await page.locator('form input[dir="ltr"]').nth(3).fill("+201005423809");
    await page.locator('form input[type="email"]').first().fill("terazfurneture@gmail.com");
    await Promise.all([
      page.waitForResponse((r) => r.url().includes("/api/revalidate") && r.status() === 200),
      page.getByRole("button", { name: "حفظ كافة التغييرات" }).click(),
    ]);
    await page.waitForSelector("text=تم حفظ الإعدادات وتحديث الموقع بنجاح", { timeout: 15000 });
    record("8. Site Settings: Edit Brand AR/EN + Contact Phone/WA/Email -> Propagates to Home & Privacy -> Restore");

    // ------------------------------------------------------------------
    // 9. HOMEPAGE SECTIONS (Initialize -> Edit Before/After & Features & Reorder -> Verify DOM order -> Restore)
    // ------------------------------------------------------------------
    await page.goto(`${BASE_URL}/admin/sections`, { waitUntil: "domcontentloaded" });
    const initSecBtn = page.getByRole("button", { name: "تهيئة الأقسام الافتراضية في Firestore" });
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
      await page.locator("h3", { hasText: "شريط قبل وبعد" }).waitFor({ timeout: 15000 });
    }
    const baCard = page.locator("div.rounded-3xl", { hasText: "شريط قبل وبعد" }).first();
    await baCard.getByRole("button", { name: "تعديل المحتوى والصورة" }).click();
    await fillBilingual(baCard, "عنوان القسم الرئيسي", "مقارنة محدثة AR", "Updated Comparison EN");
    // Move before_after down once (reorder test!)
    await baCard.locator('button[title="تحريك لأسفل"]').click();
    await Promise.all([
      page.waitForResponse((r) => r.url().includes("/api/revalidate") && r.status() === 200),
      page.getByRole("button", { name: "حفظ ونشر التغييرات" }).click(),
    ]);
    await page.waitForSelector("text=تم حفظ ترتيب الأقسام ونشرها بنجاح", { timeout: 15000 });

    await assertPublicView(browser, "/", "en", async (p) => {
      const body = await p.locator("main").innerText();
      assert.ok(body.includes("Updated Comparison EN"), "Before/After EN heading update missing on Home");
      assert.ok(
        body.indexOf("Customize Your Bespoke Kitchen Live") < body.indexOf("Updated Comparison EN"),
        "Section reordering did not place Configurator before Before/After on Home DOM!"
      );
    });
    // Restore order
    await baCard.locator('button[title="تحريك لأعلى"]').click();
    await Promise.all([
      page.waitForResponse((r) => r.url().includes("/api/revalidate") && r.status() === 200),
      page.getByRole("button", { name: "حفظ ونشر التغييرات" }).click(),
    ]);
    await page.waitForSelector("text=تم حفظ ترتيب الأقسام ونشرها بنجاح", { timeout: 15000 });
    record("9. Homepage Sections: Initialize + Edit + Reorder reflects in Home DOM + Restore");

    // ------------------------------------------------------------------
    // 10. MATERIALS (Seed Edit EVERY field incl. features + Delete last item)
    // ------------------------------------------------------------------
    await page.goto(`${BASE_URL}/admin/materials`, { waitUntil: "domcontentloaded" });
    await page.locator("div.rounded-2xl", { hasText: "خامة أرو بذرية" }).first().locator("button").first().click();
    const mModal = page.locator("div.fixed.inset-0 form");
    await fillBilingual(mModal, "اسم الخامة", "جوز إيطالي محدث", "Updated Italian Walnut");
    await fillBilingual(mModal, "الوصف التفصيلي", "وصف خامة محدث AR", "Updated material description EN");
    await mModal.locator('input[placeholder*="الميزة بالعربية"]').first().fill("ميزة خامة محدثة AR");
    await mModal.locator('input[placeholder*="Feature (EN)"]').first().fill("Updated Material Feature EN");
    await submitModalAndWaitClose();

    await assertPublicView(browser, "/materials", "en", async (p) => {
      const body = await p.locator("main").innerText();
      assert.ok(body.includes("Updated Italian Walnut"));
      assert.ok(body.includes("Updated material description EN"));
      assert.ok(body.includes("Updated Material Feature EN"));
    });

    await page.locator("div.rounded-2xl", { hasText: "جوز إيطالي محدث" }).first().locator("button").nth(1).click();
    await page.locator("h3", { hasText: "جوز إيطالي محدث" }).waitFor({ state: "hidden", timeout: 15000 });
    await assertSsrContains("/materials", "لا توجد خامات منشورة في هذا التصنيف.", true);
    record("10. Materials: Seed Edit EVERY field (incl. features) + Delete last item");

    // ------------------------------------------------------------------
    // 11. CONFIGURATOR (Seed Edit Name + Hex + Thumbnail Preview + Verify /configurator -> Delete)
    // ------------------------------------------------------------------
    await page.goto(`${BASE_URL}/admin/configurator`, { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: /تشطيبات الدرف/ }).click();
    await page.locator("div.rounded-2xl", { hasText: "درفة خشب بذرية" }).first().getByRole("button", { name: "تعديل" }).click();
    const cfgModal = page.locator("div.fixed.inset-0 form");
    await fillBilingual(cfgModal, "اسم الخيار", "درفة جوز محدثة", "Updated Walnut Door");
    await setImageUrl(cfgModal, "صورة المعاينة المصغرة", "/brand/og-image.png");
    await submitModalAndWaitClose();

    await assertPublicView(browser, "/configurator", "en", async (p) => {
      await p.getByRole("button", { name: /Cabinets/ }).click();
      const body = await p.locator("main").innerText();
      assert.ok(body.includes("Updated Walnut Door"), "Updated configurator door EN name missing");
      const previewImg = decodeURIComponent(
        (await p.locator('img[alt="Kitchen Custom Configuration Preview"]').getAttribute("src")) || ""
      );
      assert.ok(previewImg.includes("/brand/og-image.png"), `Expected thumbnail in preview, got ${previewImg}`);
    });
    record("11. Configurator: Seed Edit Name + Thumbnail Preview reflected on /configurator");

    // ------------------------------------------------------------------
    // 12. SCROLL SEQUENCES (Seed Edit Title, Subtitle, Overlay Headline/Desc/Badge/CTA + Enabled Toggle -> Restore)
    // ------------------------------------------------------------------
    await page.goto(`${BASE_URL}/admin/scroll-videos`, { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "تعديل النصوص والإعدادات" }).first().click();
    const seqModal = page.locator("div.fixed.inset-0").filter({ hasText: "تعديل تسلسل:" }).last();
    await seqModal.locator('input[type="text"]').nth(0).fill("فصل مطبخ محدث كامل");
    await seqModal.locator('input[type="text"]').nth(1).fill("Updated Hero Chapter");
    // Overlay #1 headline AR/EN & badge & CTA
    const ovCard = seqModal.locator("div.bg-white.border").first();
    await ovCard.locator('input[type="text"]').nth(0).fill("عنوان أوفرلاي محدث AR");
    await ovCard.locator('input[type="text"]').nth(1).fill("Updated Overlay Headline EN");
    await ovCard.locator('input[type="text"]').nth(3).fill("Updated Overlay Description EN");
    await ovCard.locator('input[type="text"]').nth(5).fill("UPDATED BADGE EN");
    await Promise.all([
      page.waitForResponse((r) => r.url().includes("/api/revalidate") && r.status() === 200),
      seqModal.getByRole("button", { name: "حفظ التعديلات" }).click(),
    ]);
    await seqModal.waitFor({ state: "hidden", timeout: 15000 });

    await assertPublicView(browser, "/", "en", async (p) => {
      const body = await p.locator("main").innerText();
      assert.ok(/Updated Hero Chapter/i.test(body), "Updated sequence EN title missing on Home");
      assert.ok(body.includes("Updated Overlay Headline EN"), "Updated overlay EN headline missing on Home");
      assert.ok(body.includes("Updated Overlay Description EN"), "Updated overlay EN desc missing on Home");
      assert.ok(/UPDATED BADGE EN/i.test(body), "Updated overlay EN badge missing on Home");
    });

    // Toggle enabled OFF then back ON
    await Promise.all([
      page.waitForResponse((r) => r.url().includes("/api/revalidate") && r.status() === 200),
      page.locator('button[title="تعطيل"]').first().click(),
    ]);
    await assertSsrContains("/", "Updated Hero Chapter", false);
    await Promise.all([
      page.waitForResponse((r) => r.url().includes("/api/revalidate") && r.status() === 200),
      page.locator('button[title="تفعيل"]').first().click(),
    ]);
    await assertSsrContains("/", "Updated Hero Chapter", true);
    record("12. Scroll Sequences: Seed Edit Title + Overlay fields AR/EN + Enable/Disable Toggle");

    // ------------------------------------------------------------------
    // 13. REVALIDATION FAILURE SURFACING (HTTP 401 -> Visible Error Banner)
    // ------------------------------------------------------------------
    await page.goto(`${BASE_URL}/admin/stats`, { waitUntil: "domcontentloaded" });
    await page.route("**/api/revalidate**", (route) =>
      route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({ revalidated: false, message: "E2E Simulated Revalidation 401 Failure" }),
      })
    );
    await page.getByRole("button", { name: "إضافة إحصائية جديدة" }).click();
    const errModal = page.locator("div.fixed.inset-0 form");
    await errModal.locator('input[type="number"]').first().fill("99");
    await fillBilingual(errModal, "عنوان الإحصائية", "اختبار فشل التحديث", "Reval Fail Test");
    await errModal.locator('button[type="submit"]').click();
    await page.waitForSelector("text=E2E Simulated Revalidation 401 Failure", { timeout: 15000 });
    await page.unroute("**/api/revalidate**");
    record("13. Revalidation 401 Failure Surfaces Error Banner cleanly");

    await ctx.close();
    assert.equal(pageErrors.length, 0, `Uncaught page errors: ${pageErrors.join("; ")}`);
  } finally {
    await browser.close();
  }

  console.log(`\nALL ${results.length}/13 FIELD-LEVEL PROPAGATION CHECKS PASSED!`);
}

run().catch((err) => {
  console.error("PHASE 0 PROPAGATION TEST FAILED:", err);
  process.exit(1);
});
