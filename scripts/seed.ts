/**
 * TERAZ Furniture & Kitchens (طراز) — Idempotent Cloud Firestore Seeder (Admin SDK)
 *
 * - Automatically loads `.env.local` / `.env` before initializing Firebase Admin.
 * - Safe to run multiple times (`set` only when missing unless `--force` is passed).
 * - Never seeds fake testimonials, fake stats, or demo projects into production Firestore.
 * - Keeps the 6 real scroll sequences (`isDemo: false`) and stores product `internalNotesPrice`
 *   ONLY inside `products/{id}/private/pricing`.
 *
 * Usage:
 *   npx tsx scripts/seed.ts [--force]
 */

import "./load-env";
import { adminDb, isAdminConfigured } from "../lib/firebase/admin";
import {
  initialSiteSettings,
  initialCategories,
  initialProducts,
  initialConfiguratorOptions,
  initialFAQs,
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
      "Error: Firebase Admin credentials missing. Set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY in .env.local (or Firestore Emulator)."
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
        await privRef.set(
          { internalNotesPrice, updatedAt: new Date().toISOString() },
          { merge: true }
        );
      }
    }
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

  for (const faq of initialFAQs) {
    track(await writeIfMissingOrForced("faqs", faq.id, faq));
  }

  for (const srv of initialServices) {
    track(await writeIfMissingOrForced("services", srv.id, srv));
  }

  for (const seq of initialScrollSequences) {
    track(await writeIfMissingOrForced("scrollSequences", seq.id, seq));
  }

  console.log(`Seed complete: written=${written}, preserved_existing=${kept}`);
}

seedFirestore().catch((err) => {
  console.error("Seed error:", err);
  process.exit(1);
});
