import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} from "@firebase/rules-unit-testing";
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
} from "firebase/firestore";

const PROJECT_ID = "teraz-rules-test";
const rules = fs.readFileSync(path.resolve(process.cwd(), "firestore.rules"), "utf8");

function parseEmulatorHost() {
  const raw = process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080";
  const [host, portStr] = raw.split(":");
  return { host, port: Number(portStr) || 8080 };
}

async function run() {
  const { host, port } = parseEmulatorHost();
  const testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      host,
      port,
      rules,
    },
  });

  try {
    // Seed baseline data bypassing security rules
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, "settings/site"), {
        brandName: { ar: "طراز", en: "Teraz" },
      });
      await setDoc(doc(db, "categories/cat-1"), {
        name: { ar: "مطابخ", en: "Kitchens" },
        visible: true,
        order: 1,
      });
      await setDoc(doc(db, "categories/cat-hidden"), {
        name: { ar: "مخفي", en: "Hidden" },
        visible: false,
        order: 2,
      });
      await setDoc(doc(db, "products/prod-pub"), {
        title: { ar: "مطبخ كلاسيك", en: "Classic Kitchen" },
        status: "published",
        featured: true,
        createdAt: "2026-01-01T00:00:00Z",
      });
      await setDoc(doc(db, "products/prod-draft"), {
        title: { ar: "مسودة", en: "Draft" },
        status: "draft",
        createdAt: "2026-01-01T00:00:00Z",
      });
      await setDoc(doc(db, "products/prod-deleted"), {
        title: { ar: "محذوف", en: "Deleted" },
        status: "published",
        deletedAt: "2026-01-02T00:00:00Z",
      });
      await setDoc(doc(db, "products/prod-pub/private/pricing"), {
        internalNotesPrice: "Cost: 50,000 EGP",
      });
      await setDoc(doc(db, "scrollSequences/seq-1"), {
        id: "seq-1",
        enabled: true,
        order: 1,
      });
      await setDoc(doc(db, "scrollSequences/seq-disabled"), {
        id: "seq-disabled",
        enabled: false,
        order: 2,
      });
      await setDoc(doc(db, "media/media-1"), {
        id: "media-1",
        url: "https://res.cloudinary.com/demo/image/upload/sample.jpg",
      });
      await setDoc(doc(db, "leads/lead-existing"), {
        fullName: "Ahmed Hassan",
        phone: "+201001234567",
        serviceType: "kitchen",
        status: "new",
        createdAt: "2026-01-01T00:00:00Z",
      });
      await setDoc(doc(db, "users/editor-uid"), {
        email: "editor@teraz.test",
        role: "editor",
      });
    });

    const anonDb = testEnv.unauthenticatedContext().firestore();
    const salesDb = testEnv
      .authenticatedContext("sales-uid", { role: "sales", email: "sales@teraz.test" })
      .firestore();
    const editorDb = testEnv
      .authenticatedContext("editor-uid", { role: "editor", email: "editor@teraz.test" })
      .firestore();
    const superDb = testEnv
      .authenticatedContext("super-uid", { role: "superadmin", email: "owner@teraz.test" })
      .firestore();

    // Even if email is the legacy hardcoded email WITHOUT role claim, access must fail
    const legacyEmailSpoofDb = testEnv
      .authenticatedContext("spoof-uid", { email: "terazfurneture@gmail.com" })
      .firestore();

    let passed = 0;
    const check = async (label, promise) => {
      await promise;
      passed += 1;
      console.log(`  PASS: ${label}`);
    };

    console.log("Running Firestore security rules assertions...");

    // 1. Anonymous cannot read leads, media, draft/deleted products, or private pricing
    await check("anon cannot read leads", assertFails(getDoc(doc(anonDb, "leads/lead-existing"))));
    await check("anon cannot update leads", assertFails(updateDoc(doc(anonDb, "leads/lead-existing"), { status: "won" })));
    await check("anon cannot delete leads", assertFails(deleteDoc(doc(anonDb, "leads/lead-existing"))));
    await check("anon cannot read product private pricing", assertFails(getDoc(doc(anonDb, "products/prod-pub/private/pricing"))));
    await check("anon cannot read draft products", assertFails(getDoc(doc(anonDb, "products/prod-draft"))));
    await check("anon cannot read soft-deleted products", assertFails(getDoc(doc(anonDb, "products/prod-deleted"))));
    await check("anon cannot read hidden categories", assertFails(getDoc(doc(anonDb, "categories/cat-hidden"))));
    await check("anon cannot read media inventory", assertFails(getDoc(doc(anonDb, "media/media-1"))));
    await check("anon cannot read disabled scrollSequences", assertFails(getDoc(doc(anonDb, "scrollSequences/seq-disabled"))));

    // 2. Public read allowed for published/visible docs & valid lead create
    await check("anon can read published product", assertSucceeds(getDoc(doc(anonDb, "products/prod-pub"))));
    await check("anon can read visible category", assertSucceeds(getDoc(doc(anonDb, "categories/cat-1"))));
    await check("anon can read enabled scrollSequence", assertSucceeds(getDoc(doc(anonDb, "scrollSequences/seq-1"))));
    await check("anon can read settings", assertSucceeds(getDoc(doc(anonDb, "settings/site"))));
    await check(
      "anon can create valid lead",
      assertSucceeds(
        setDoc(doc(anonDb, "leads/lead-valid"), {
          fullName: "Nour El Din",
          phone: "+201112223334",
          serviceType: "kitchen",
          status: "new",
          message: "Modern matte wood kitchen",
        })
      )
    );
    await check(
      "anon cannot create lead with tampered status or extra fields",
      assertFails(
        setDoc(doc(anonDb, "leads/lead-tamper"), {
          fullName: "Nour El Din",
          phone: "+201112223334",
          serviceType: "kitchen",
          status: "won",
          notes: "Free discount approved",
        })
      )
    );
    await check(
      "anon cannot create lead with short phone",
      assertFails(
        setDoc(doc(anonDb, "leads/lead-short"), {
          fullName: "Ab",
          phone: "123",
          serviceType: "kitchen",
          status: "new",
        })
      )
    );

    // 3. Sales RBAC: can read/update leads, CANNOT edit content or private pricing or user roles
    await check("sales can read leads", assertSucceeds(getDoc(doc(salesDb, "leads/lead-existing"))));
    await check("sales can update lead status", assertSucceeds(updateDoc(doc(salesDb, "leads/lead-existing"), { status: "contacted" })));
    await check("sales cannot edit products", assertFails(setDoc(doc(salesDb, "products/prod-new"), { title: { ar: "x", en: "x" }, status: "draft" })));
    await check("sales cannot edit settings", assertFails(updateDoc(doc(salesDb, "settings/site"), { hack: true })));
    await check("sales cannot read product private pricing", assertFails(getDoc(doc(salesDb, "products/prod-pub/private/pricing"))));
    await check("sales cannot write users collection", assertFails(setDoc(doc(salesDb, "users/sales-uid"), { role: "superadmin" })));

    // 4. Editor RBAC: can edit content/media/sequences/private pricing, CANNOT read leads or change user roles
    await check("editor can write products", assertSucceeds(setDoc(doc(editorDb, "products/prod-draft"), { status: "published" }, { merge: true })));
    await check("editor can read/write product private pricing", assertSucceeds(getDoc(doc(editorDb, "products/prod-pub/private/pricing"))));
    await check("editor can write scrollSequences", assertSucceeds(updateDoc(doc(editorDb, "scrollSequences/seq-1"), { enabled: true })));
    await check("editor can read/write media", assertSucceeds(getDoc(doc(editorDb, "media/media-1"))));
    await check("editor cannot read leads PII", assertFails(getDoc(doc(editorDb, "leads/lead-existing"))));
    await check("editor cannot modify user roles", assertFails(updateDoc(doc(editorDb, "users/editor-uid"), { role: "superadmin" })));
    await check("editor can read own user profile", assertSucceeds(getDoc(doc(editorDb, "users/editor-uid"))));

    // 5. Superadmin RBAC & no email bypass & default deny
    await check("superadmin can manage users", assertSucceeds(setDoc(doc(superDb, "users/new-staff"), { role: "editor" })));
    await check("superadmin can read leads", assertSucceeds(getDoc(doc(superDb, "leads/lead-existing"))));
    await check(
      "legacy hardcoded email without role claim is rejected on admin writes",
      assertFails(updateDoc(doc(legacyEmailSpoofDb, "settings/site"), { hacked: true }))
    );
    await check("default deny on unknown collections", assertFails(setDoc(doc(superDb, "unknownCollection/x"), { a: 1 })));

    assert.equal(passed, 33);
    console.log(`\nAll ${passed} Firestore rules assertions PASSED!`);
  } finally {
    await testEnv.cleanup();
  }
}

run().catch((err) => {
  console.error("Firestore rules test suite FAILED:", err);
  process.exit(1);
});
