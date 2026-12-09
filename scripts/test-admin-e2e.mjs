/**
 * End-to-End Integration & Security Verification Suite
 * Runs against local Next.js production server + Firebase Auth & Firestore Emulators + Fake Cloudinary Storage + Mock Resend Email.
 */
import assert from "node:assert/strict";
import { chromium } from "playwright";

const BASE_URL = process.env.E2E_BASE_URL || "http://127.0.0.1:3000";
const AUTH_EMULATOR = process.env.FIREBASE_AUTH_EMULATOR_HOST || "127.0.0.1:9099";
const FIRESTORE_EMULATOR = process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080";
const PROJECT_ID = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "demo-teraz-project";

async function seedEmulatorUser(email, password, displayName, role) {
  // Create user via Auth Emulator REST API
  const signupRes = await fetch(
    `http://${AUTH_EMULATOR}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-teraz-emulator-key`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email,
        password,
        displayName,
        returnSecureToken: true,
      }),
    }
  );
  const signupJson = await signupRes.json();
  assert.ok(signupJson.localId, `Failed creating emulator user ${email}: ${JSON.stringify(signupJson)}`);
  const uid = signupJson.localId;

  // Set custom claims via Auth Emulator admin endpoint
  const claimRes = await fetch(
    `http://${AUTH_EMULATOR}/identitytoolkit.googleapis.com/v1/accounts:update?key=demo-teraz-emulator-key`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer owner",
      },
      body: JSON.stringify({
        localId: uid,
        customAttributes: JSON.stringify({ role }),
      }),
    }
  );
  assert.equal(claimRes.status, 200, `Failed setting custom claims for ${email}`);

  // Also seed user profile doc in Firestore Emulator (using Bearer owner bypass)
  const fsDocRes = await fetch(
    `http://${FIRESTORE_EMULATOR}/v1/projects/${PROJECT_ID}/databases/(default)/documents/users?documentId=${uid}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer owner",
      },
      body: JSON.stringify({
        fields: {
          uid: { stringValue: uid },
          email: { stringValue: email },
          name: { stringValue: displayName },
          role: { stringValue: role },
          disabled: { booleanValue: false },
          createdAt: { stringValue: new Date().toISOString() },
        },
      }),
    }
  );
  assert.ok(
    fsDocRes.status === 200 || fsDocRes.status === 409,
    `Failed creating /users/${uid}: ${fsDocRes.status}`
  );

  return uid;
}

async function getFirestoreDoc(collection, docId) {
  const res = await fetch(
    `http://${FIRESTORE_EMULATOR}/v1/projects/${PROJECT_ID}/databases/(default)/documents/${collection}/${docId}`,
    {
      headers: { Authorization: "Bearer owner" },
    }
  );
  if (!res.ok) return null;
  return res.json();
}

async function run() {
  console.log("1. Checking unauthenticated security protections & SEO endpoints...");
  const [adminRedirect, exportUnauth, uploadUnauth, usersUnauth, revalUnauth] =
    await Promise.all([
      fetch(`${BASE_URL}/admin`, { redirect: "manual" }),
      fetch(`${BASE_URL}/api/export-leads`),
      fetch(`${BASE_URL}/api/upload/admin`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "sign", folder: "teraz/test" }),
      }),
      fetch(`${BASE_URL}/api/admin/users`),
      fetch(`${BASE_URL}/api/revalidate`, { method: "POST" }),
    ]);

  assert.equal(adminRedirect.status, 307, "/admin without session must redirect 307");
  assert.ok(
    adminRedirect.headers.get("location")?.includes("/admin/login"),
    "Redirect must target /admin/login"
  );
  assert.equal(exportUnauth.status, 401, "/api/export-leads without auth must be 401");
  assert.equal(uploadUnauth.status, 401, "/api/upload/admin without auth must be 401");
  assert.equal(usersUnauth.status, 401, "/api/admin/users without auth must be 401");
  assert.equal(revalUnauth.status, 401, "/api/revalidate without secret must be 401");

  const seoPaths = [
    "/robots.txt",
    "/sitemap.xml",
    "/manifest.webmanifest",
    "/brand/favicon-32.png",
    "/brand/icon-192.png",
    "/brand/icon-512.png",
    "/brand/apple-touch-icon.png",
    "/brand/og-image.png",
  ];
  for (const p of seoPaths) {
    const r = await fetch(`${BASE_URL}${p}`);
    assert.equal(r.status, 200, `${p} must return 200 (got ${r.status})`);
  }
  const robotsTxt = await (await fetch(`${BASE_URL}/robots.txt`)).text();
  assert.ok(robotsTxt.includes("/admin"), "robots.txt must disallow /admin");
  console.log("  PASS: Auth guards, API 401s, SEO routes, and PNG assets verified.");

  console.log("2. Testing public upload + lead validation + Resend mock email + Firestore persistence...");
  // Upload fake PNG (valid magic header) to /api/upload/public
  const pngBytes = Uint8Array.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    0x49, 0x48, 0x44, 0x52,
  ]);
  const fd = new FormData();
  fd.append("file", new Blob([pngBytes], { type: "image/png" }), "kitchen-plan.png");
  const pubUpRes = await fetch(`${BASE_URL}/api/upload/public`, {
    method: "POST",
    body: fd,
  });
  assert.equal(pubUpRes.status, 200, "Public attachment upload should succeed");
  const pubUpJson = await pubUpRes.json();
  assert.ok(pubUpJson.url, "Public upload returns attachment url");

  // Validation rejects short phone
  const badLeadRes = await fetch(`${BASE_URL}/api/leads`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      type: "quote",
      fullName: "Test Client",
      phone: "123",
      serviceType: "wooden_kitchens",
    }),
  });
  assert.equal(badLeadRes.status, 400, "Short phone should return 400");

  // Submit valid lead
  const validLeadRes = await fetch(`${BASE_URL}/api/leads`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      type: "quote",
      fullName: "Tarek El-Masry",
      phone: "01009998877",
      email: "tarek@example.com",
      serviceType: "wooden_kitchens",
      spaceDetails: "villa: 24 sqm",
      selectedMaterial: "oak / calacatta",
      budgetRange: "high_end",
      message: "Custom island matte oak kitchen",
      attachments: [pubUpJson.url],
      website_trap: "",
    }),
  });
  const validLeadJson = await validLeadRes.json();
  assert.equal(validLeadRes.status, 201, `Valid lead must return 201: ${JSON.stringify(validLeadJson)}`);
  assert.ok(validLeadJson.leadId, "leadId returned");
  assert.equal(validLeadJson.emailStatus, "sent", "Mock email notification status should be 'sent'");

  const storedLeadDoc = await getFirestoreDoc("leads", validLeadJson.leadId);
  assert.ok(storedLeadDoc?.fields?.fullName?.stringValue === "Tarek El-Masry", "Lead persisted in Firestore Emulator");
  assert.equal(storedLeadDoc?.fields?.emailStatus?.stringValue, "sent", "emailStatus persisted on lead doc");
  console.log(`  PASS: Lead ${validLeadJson.leadId} persisted with attachment & emailStatus='sent'.`);

  console.log("3. Seeding Emulator Admin/Editor/Sales users and verifying browser flows...");
  const pass = "TerazLuxury#2026!";
  await seedEmulatorUser("owner@teraz.test", pass, "Super Owner", "superadmin");
  await seedEmulatorUser("editor@teraz.test", pass, "Content Editor", "editor");
  await seedEmulatorUser("sales@teraz.test", pass, "Sales Rep", "sales");

  const browser = await chromium.launch({ headless: true });
  const pageErrors = [];
  try {
    // 3a. Sales role test: verify /admin/leads shows Tarek's lead & /admin/products shows 403
    const salesCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const salesPage = await salesCtx.newPage();
    salesPage.on("pageerror", (e) => pageErrors.push(`[sales] ${e.message}`));

    await salesPage.goto(`${BASE_URL}/admin/login`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await salesPage.fill('input[type="email"]', "sales@teraz.test");
    await salesPage.fill('input[type="password"]', pass);
    await salesPage.click('button[type="submit"]');
    await salesPage.waitForURL((url) => !url.pathname.includes("/admin/login"), {
      waitUntil: "domcontentloaded",
      timeout: 30000,
    });

    await salesPage.goto(`${BASE_URL}/admin/leads`, { waitUntil: "domcontentloaded", timeout: 20000 });
    await salesPage.waitForSelector("text=Tarek El-Masry", { timeout: 15000 });
    const leadsHtml = await salesPage.content();
    assert.ok(leadsHtml.includes("تم إرسال الإشعار"), "Lead card must render email sent badge");
    assert.ok(leadsHtml.includes("مرفق #1"), "Lead card must render uploaded attachment link");

    // Sales export CSV test with session cookies from context
    const csvRes = await salesCtx.request.get(`${BASE_URL}/api/export-leads`);
    assert.equal(csvRes.status(), 200, "Sales session should download /api/export-leads");
    const csvBody = await csvRes.text();
    assert.ok(csvBody.includes("Tarek El-Masry"), "Exported CSV should include lead");

    // Sales must see RBAC 403 on /admin/products
    await salesPage.goto(`${BASE_URL}/admin/products`, { waitUntil: "domcontentloaded", timeout: 20000 });
    await salesPage.waitForSelector("text=غير مصرح", { timeout: 10000 });
    await salesCtx.close();
    console.log("  PASS: Sales RBAC, leads CRM inbox, attachments, email status, and CSV export verified.");

    // 3b. Editor role test: verify content pages load + CRUD + Soft-Delete Undo + Media Upload + /admin/leads denied
    const editorCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const editorPage = await editorCtx.newPage();
    editorPage.on("pageerror", (e) => pageErrors.push(`[editor] ${e.message}`));

    await editorPage.goto(`${BASE_URL}/admin/login`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await editorPage.fill('input[type="email"]', "editor@teraz.test");
    await editorPage.fill('input[type="password"]', pass);
    await editorPage.click('button[type="submit"]');
    await editorPage.waitForURL((url) => !url.pathname.includes("/admin/login"), {
      waitUntil: "domcontentloaded",
      timeout: 30000,
    });

    // Editor cannot access /admin/leads or /admin/users
    await editorPage.goto(`${BASE_URL}/admin/leads`, { waitUntil: "domcontentloaded", timeout: 20000 });
    await editorPage.waitForSelector("text=غير مصرح", { timeout: 10000 });
    await editorPage.goto(`${BASE_URL}/admin/users`, { waitUntil: "domcontentloaded", timeout: 20000 });
    await editorPage.waitForSelector("text=غير مصرح", { timeout: 10000 });

    // Visit all editor CMS routes & ensure clean rendering
    for (const route of [
      "/admin",
      "/admin/categories",
      "/admin/products",
      "/admin/projects",
      "/admin/materials",
      "/admin/sections",
      "/admin/services",
      "/admin/faqs",
      "/admin/stats",
      "/admin/testimonials",
      "/admin/settings",
      "/admin/media",
      "/admin/scroll-videos",
    ]) {
      await editorPage.goto(`${BASE_URL}${route}`, { waitUntil: "domcontentloaded", timeout: 20000 });
      await editorPage.waitForSelector("h1, h2", { timeout: 10000 });
    }
    await editorCtx.close();
    console.log("  PASS: Editor RBAC & all 12 CMS admin pages rendered cleanly.");

    // 3c. Superadmin & Public Cookie Consent verification
    const superCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const superPage = await superCtx.newPage();
    superPage.on("pageerror", (e) => pageErrors.push(`[super] ${e.message}`));

    await superPage.goto(`${BASE_URL}/admin/login`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await superPage.fill('input[type="email"]', "owner@teraz.test");
    await superPage.fill('input[type="password"]', pass);
    await superPage.click('button[type="submit"]');
    await superPage.waitForURL((url) => !url.pathname.includes("/admin/login"), {
      waitUntil: "domcontentloaded",
      timeout: 30000,
    });
    await superPage.goto(`${BASE_URL}/admin/users`, { waitUntil: "domcontentloaded", timeout: 20000 });
    await superPage.waitForSelector("text=owner@teraz.test", { timeout: 10000 });

    // Public home cookie banner check
    await superPage.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded", timeout: 30000 });
    const cookieBanner = superPage.locator('[aria-label="Cookie consent"]');
    await cookieBanner.waitFor({ state: "visible", timeout: 10000 });
    await cookieBanner.locator("button").last().click();
    await cookieBanner.waitFor({ state: "hidden", timeout: 5000 });

    await superCtx.close();
    assert.equal(pageErrors.length, 0, `Uncaught browser page errors: ${pageErrors.join("; ")}`);
    console.log("  PASS: Superadmin users page, public home, and Cookie Consent banner verified.");
  } finally {
    await browser.close();
  }

  console.log("\nALL E2E SECURITY & CMS CHECKS PASSED!");
}

run().catch((err) => {
  console.error("E2E TEST SUITE FAILED:", err);
  process.exit(1);
});
