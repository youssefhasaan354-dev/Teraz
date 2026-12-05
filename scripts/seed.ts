/**
 * TERAZ Furniture & Kitchens (طراز) — Idempotent Cloud Firestore Seeder (Admin SDK)
 *
 * - Safe to run multiple times (`set` only when missing unless `--force` is passed).
 * - Never overwrites edited content unless `--force` is specified.
 * - Marks demo assets cleanly with `isDemo: true`, while keeping existing 6 real
 *   scroll sequences (`isDemo: false`) as defaults.
 * - Stores product `internalNotesPrice` ONLY inside `products/{id}/private/pricing`.
 *
 * Usage:
 *   npx tsx scripts/seed.ts [--force]
 */

import { adminDb, isAdminConfigured } from "../lib/firebase/admin";
import {
  initialSiteSettings,
  initialCategories,
  initialProducts,
  initialProjects,
  initialConfiguratorOptions,
  initialTestimonials,
  initialFAQs,
  initialStats,
  initialServices,
  initialMaterials,
  initialPageSections,
  initialScrollSequences,
} from "../lib/initial-data";

const forceOverwrite = process.argv.includes("--force");

async function writeIfMissingOrForced(
  collectionPath: string,
  docId: string,
  data: Record<string, any>
) {
  if (!adminDb) return "skipped";
  const ref = adminDb.collection(collectionPath).doc(docId);
  if (!forceOverwrite) {
    const snap = await ref.get();
    if (snap.exists) return "kept";
  }
  await ref.set(data, { merge: true });
  return "written";
}

async function seedFirestore() {
  console.log(`[TERAZ] Starting idempotent Firestore seed (force=${forceOverwrite})...`);

  if (!isAdminConfigured || !adminDb) {
    console.error(
      "Error: Firebase Admin credentials missing. Set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY (or Firestore Emulator)."
    );
    process.exit(1);
  }

  let written = 0;
  let kept = 0;
  const track = (res: string) => {
    if (res === "written") written++;
    else kept++;
  };

  track(await writeIfMissingOrForced("settings", "site", initialSiteSettings));

  for (const sec of initialPageSections) {
    track(await writeIfMissingOrForced("sections", sec.id, sec));
  }

  for (const cat of initialCategories) {
    track(await writeIfMissingOrForced("categories", cat.id, cat));
  }

  for (const prod of initialProducts) {
    const { internalNotesPrice, ...publicProd } = prod;
    const status = await writeIfMissingOrForced("products", prod.id, publicProd);
    track(status);

    if (internalNotesPrice !== undefined) {
      const privRef = adminDb
        .collection("products")
        .doc(prod.id)
        .collection("private")
        .doc("pricing");
      const privSnap = await privRef.get();
      if (forceOverwrite || !privSnap.exists) {
        await privRef.set({ internalNotesPrice, updatedAt: new Date().toISOString() }, { merge: true });
      }
    }
  }

  for (const proj of initialProjects) {
    track(await writeIfMissingOrForced("projects", proj.id, proj));
  }

  for (const mat of initialMaterials) {
    track(await writeIfMissingOrForced("materials", mat.id, mat));
  }

  for (const opt of initialConfiguratorOptions) {
    const optRef = adminDb
      .collection("configurator")
      .doc(opt.type)
      .collection("items")
      .doc(opt.id);
    if (forceOverwrite || !(await optRef.get()).exists) {
      await optRef.set(opt, { merge: true });
      written++;
    } else {
      kept++;
    }
  }

  for (const test of initialTestimonials) {
    track(await writeIfMissingOrForced("testimonials", test.id, test));
  }

  for (const faq of initialFAQs) {
    track(await writeIfMissingOrForced("faqs", faq.id, faq));
  }

  for (const stat of initialStats) {
    track(await writeIfMissingOrForced("stats", stat.id, stat));
  }

  for (const srv of initialServices) {
    track(await writeIfMissingOrForced("services", srv.id, srv));
  }

  for (const seq of initialScrollSequences) {
    track(await writeIfMissingOrForced("scrollSequences", seq.id, seq));
  }

  const demoMedia = [
    {
      id: "med-demo-1",
      publicId: "demo/kitchen-royal-oak",
      url: "https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=1200&q=80",
      storagePath: "demo/kitchen-royal-oak.jpg",
      folder: "teraz/demo",
      filename: "kitchen-royal-oak.jpg",
      mimeType: "image/jpeg",
      sizeBytes: 845000,
      width: 1200,
      height: 800,
      altText: { ar: "مطبخ رويال أوك ذو الجزيرة الرخامية", en: "Royal Oak Island Kitchen" },
      tags: ["demo", "kitchen", "wood"],
      isDemo: true,
      uploadedAt: new Date().toISOString(),
    },
    {
      id: "med-demo-2",
      publicId: "demo/kitchen-nero-aluminum",
      url: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80",
      storagePath: "demo/kitchen-nero-aluminum.jpg",
      folder: "teraz/demo",
      filename: "kitchen-nero-aluminum.jpg",
      mimeType: "image/jpeg",
      sizeBytes: 912000,
      width: 1200,
      height: 800,
      altText: { ar: "مطبخ ألوميتال أسود غير لامع", en: "Matte Black Aluminum Kitchen" },
      tags: ["demo", "kitchen", "aluminum"],
      isDemo: true,
      uploadedAt: new Date().toISOString(),
    },
  ];

  for (const med of demoMedia) {
    track(await writeIfMissingOrForced("media", med.id, med));
  }

  console.log(`Seed complete: written=${written}, preserved_existing=${kept}`);
}

seedFirestore().catch((err) => {
  console.error("Seed error:", err);
  process.exit(1);
});
