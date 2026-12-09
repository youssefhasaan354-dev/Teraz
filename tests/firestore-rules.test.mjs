import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} from "@firebase/rules-unit-testing";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  setDoc,
  updateDoc,
  deleteDoc,
  where,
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
      await setDoc(doc(db, "sections/sec-hero"), {
        id: "sec-hero",
        type: "hero",
        order: 1,
        visible: true,
      });
      await setDoc(doc(db, "categories/cat-1"), {
        name: { ar: "مطابخ", en: "Kitchens" },
        order: 1,
      });
      await setDoc(doc(db, "materials/mat-1"), {
        name: { ar: "أرو طبيعي", en: "Natural Oak" },
        order: 1,
      });
      await setDoc(doc(db, "configurator/layouts/items/cfg-layout-l-shape"), {
        id: "cfg-layout-l-shape",
        type: "layouts",
        name: { ar: "حرف L", en: "L-Shape" },
        order: 1,
      });
      await setDoc(doc(db, "testimonials/test-1"), {
        name: { ar: "عميل حقيقي", en: "Verified Client" },
        rating: 5,
      });
      await setDoc(doc(db, "faqs/faq-1"), {
        question: { ar: "سؤال", en: "Question" },
        order: 1,
      });
      await setDoc(doc(db, "services/srv-1"), {
        title: { ar: "خدمة", en: "Service" },
        order: 1,
      });
      await setDoc(doc(db, "stats/stat-1"), {
        value: 10,
        order: 1,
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
        status: "archived",
        deletedAt: "2026-01-02T00:00:00Z",
      });
      await setDoc(doc(db, "products/prod-pub/private/pricing"), {
        internalNotesPrice: "Cost: 50,000 EGP",
      });
      await setDoc(doc(db, "projects/proj-pub"), {
        title: { ar: "مشروع منفذ", en: "Completed Project" },
        status: "published",
        createdAt: "2026-01-01T00:00:00Z",
      });
      await setDoc(doc(db, "projects/proj-draft"), {
        title: { ar: "مشروع مسودة", en: "Draft Project" },
        status: "draft",
        createdAt: "2026-01-01T00:00:00Z",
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
      const res = await promise;
      passed += 1;
      console.log(`  PASS: ${label}`);
      return res;
    };

    console.log("Running Firestore security rules assertions...");

    // 1. Anonymous cannot read leads, media, draft/deleted products/projects, or private pricing
    await check("anon cannot read leads", assertFails(getDoc(doc(anonDb, "leads/lead-existing"))));
    await check("anon cannot list leads", assertFails(getDocs(collection(anonDb, "leads"))));
    await check("anon cannot update leads", assertFails(updateDoc(doc(anonDb, "leads/lead-existing"), { status: "won" })));
    await check("anon cannot delete leads", assertFails(deleteDoc(doc(anonDb, "leads/lead-existing"))));
    await check("anon cannot read product private pricing", assertFails(getDoc(doc(anonDb, "products/prod-pub/private/pricing"))));
    await check("anon cannot read draft products", assertFails(getDoc(doc(anonDb, "products/prod-draft"))));
    await check("anon cannot read soft-deleted products", assertFails(getDoc(doc(anonDb, "products/prod-deleted"))));
    await check("anon cannot read draft projects", assertFails(getDoc(doc(anonDb, "projects/proj-draft"))));
    await check("anon cannot read media inventory", assertFails(getDoc(doc(anonDb, "media/media-1"))));
    await check("anon cannot read disabled scrollSequences", assertFails(getDoc(doc(anonDb, "scrollSequences/seq-disabled"))));

    // 2. Unfiltered list queries that could leak restricted docs MUST fail anonymously
    await check("anon cannot list unfiltered products", assertFails(getDocs(collection(anonDb, "products"))));
    await check("anon cannot list unfiltered projects", assertFails(getDocs(collection(anonDb, "projects"))));
    await check(
      "anon cannot list unfiltered scrollSequences",
      assertFails(getDocs(query(collection(anonDb, "scrollSequences"), orderBy("order", "asc"))))
    );

    // 3. Anonymous getDocs list queries matching exact client app queries MUST SUCCEED
    const prodSnap = await check(
      "anon can list published products via status=='published'",
      assertSucceeds(getDocs(query(collection(anonDb, "products"), where("status", "==", "published"))))
    );
    assert.equal(prodSnap.size, 1, "Only published product should be returned");

    const projSnap = await check(
      "anon can list published projects via status=='published'",
      assertSucceeds(getDocs(query(collection(anonDb, "projects"), where("status", "==", "published"))))
    );
    assert.equal(projSnap.size, 1, "Only published project should be returned");

    const seqSnap = await check(
      "anon can list enabled scrollSequences via enabled==true",
      assertSucceeds(
        getDocs(query(collection(anonDb, "scrollSequences"), where("enabled", "==", true), orderBy("order", "asc")))
      )
    );
    assert.equal(seqSnap.size, 1, "Only enabled scrollSequence should be returned");

    const catSnap = await check(
      "anon can list categories ordered by order",
      assertSucceeds(getDocs(query(collection(anonDb, "categories"), orderBy("order", "asc"))))
    );
    assert.equal(catSnap.size, 1);

    const secSnap = await check(
      "anon can list sections ordered by order",
      assertSucceeds(getDocs(query(collection(anonDb, "sections"), orderBy("order", "asc"))))
    );
    assert.equal(secSnap.size, 1);

    const matSnap = await check(
      "anon can list materials ordered by order",
      assertSucceeds(getDocs(query(collection(anonDb, "materials"), orderBy("order", "asc"))))
    );
    assert.equal(matSnap.size, 1);

    const testSnap = await check(
      "anon can list testimonials",
      assertSucceeds(getDocs(collection(anonDb, "testimonials")))
    );
    assert.equal(testSnap.size, 1);

    const faqSnap = await check(
      "anon can list faqs ordered by order",
      assertSucceeds(getDocs(query(collection(anonDb, "faqs"), orderBy("order", "asc"))))
    );
    assert.equal(faqSnap.size, 1);

    const srvSnap = await check(
      "anon can list services ordered by order",
      assertSucceeds(getDocs(query(collection(anonDb, "services"), orderBy("order", "asc"))))
    );
    assert.equal(srvSnap.size, 1);

    const statSnap = await check(
      "anon can list stats ordered by order",
      assertSucceeds(getDocs(query(collection(anonDb, "stats"), orderBy("order", "asc"))))
    );
    assert.equal(statSnap.size, 1);

    // 4. Configurator subcollection configurator/{type}/items/{id}
    const cfgListSnap = await check(
      "anon can list configurator/layouts/items",
      assertSucceeds(getDocs(query(collection(anonDb, "configurator", "layouts", "items"), orderBy("order", "asc"))))
    );
    assert.equal(cfgListSnap.size, 1);
    await check(
      "anon can get single configurator/layouts/items/{id}",
      assertSucceeds(getDoc(doc(anonDb, "configurator/layouts/items/cfg-layout-l-shape")))
    );
    await check(
      "anon cannot write configurator/layouts/items/{id}",
      assertFails(setDoc(doc(anonDb, "configurator/layouts/items/cfg-hack"), { order: 99 }))
    );
    await check(
      "sales cannot write configurator/layouts/items/{id}",
      assertFails(setDoc(doc(salesDb, "configurator/layouts/items/cfg-hack"), { order: 99 }))
    );
    await check(
      "editor can write configurator/layouts/items/{id}",
      assertSucceeds(setDoc(doc(editorDb, "configurator/layouts/items/cfg-new"), { order: 2 }))
    );

    // 5. Public settings read & lead creation validation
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

    // 6. Sales & Editor & Superadmin RBAC
    await check("sales can read leads", assertSucceeds(getDoc(doc(salesDb, "leads/lead-existing"))));
    await check("sales can update lead status", assertSucceeds(updateDoc(doc(salesDb, "leads/lead-existing"), { status: "contacted" })));
    await check("sales cannot edit products", assertFails(setDoc(doc(salesDb, "products/prod-new"), { title: { ar: "x", en: "x" }, status: "draft" })));
    await check("sales cannot edit settings", assertFails(updateDoc(doc(salesDb, "settings/site"), { hack: true })));
    await check("sales cannot read product private pricing", assertFails(getDoc(doc(salesDb, "products/prod-pub/private/pricing"))));
    await check("sales cannot write users collection", assertFails(setDoc(doc(salesDb, "users/sales-uid"), { role: "superadmin" })));

    await check("editor can write products", assertSucceeds(setDoc(doc(editorDb, "products/prod-draft"), { status: "published" }, { merge: true })));
    await check("editor can read/write product private pricing", assertSucceeds(getDoc(doc(editorDb, "products/prod-pub/private/pricing"))));
    await check("editor can write scrollSequences", assertSucceeds(updateDoc(doc(editorDb, "scrollSequences/seq-1"), { enabled: true })));
    await check("editor can read/write media", assertSucceeds(getDoc(doc(editorDb, "media/media-1"))));
    await check("editor cannot read leads PII", assertFails(getDoc(doc(editorDb, "leads/lead-existing"))));
    await check("editor cannot list leads PII", assertFails(getDocs(collection(editorDb, "leads"))));
    await check("editor cannot modify user roles", assertFails(updateDoc(doc(editorDb, "users/editor-uid"), { role: "superadmin" })));
    await check("editor can read own user profile", assertSucceeds(getDoc(doc(editorDb, "users/editor-uid"))));

    await check("superadmin can manage users", assertSucceeds(setDoc(doc(superDb, "users/new-staff"), { role: "editor" })));
    await check("superadmin can read leads", assertSucceeds(getDoc(doc(superDb, "leads/lead-existing"))));
    await check(
      "legacy hardcoded email without role claim is rejected on admin writes",
      assertFails(updateDoc(doc(legacyEmailSpoofDb, "settings/site"), { hacked: true }))
    );
    await check("default deny on unknown collections", assertFails(setDoc(doc(superDb, "unknownCollection/x"), { a: 1 })));

    assert.equal(passed, 50);
    console.log(`\nAll ${passed} Firestore rules assertions PASSED!`);
  } finally {
    await testEnv.cleanup();
  }
}

run().catch((err) => {
  console.error("Firestore rules test suite FAILED:", err);
  process.exit(1);
});
