import { adminDb, isAdminConfigured } from "./admin";
import {
  initialCategories,
  initialProducts,
  initialProjects,
  initialSiteSettings,
  initialPageSections,
  initialMaterials,
  initialScrollSequences,
} from "../initial-data";
import type {
  Category,
  Product,
  Project,
  SiteSettings,
  PageSection,
  MaterialItem,
  ScrollSequenceManifest,
} from "../types";

function stripPrivateProduct(raw: any): Product {
  const { internalNotesPrice: _stripped, ...pub } = raw || {};
  return pub as Product;
}

export async function getServerSiteSettings(): Promise<SiteSettings> {
  if (isAdminConfigured && adminDb) {
    try {
      const snap = await adminDb.collection("settings").doc("site").get();
      if (snap.exists) {
        return { ...initialSiteSettings, ...(snap.data() as Partial<SiteSettings>) };
      }
    } catch {
      // Fallback safely to seed defaults
    }
  }
  return initialSiteSettings;
}

export async function getServerCategories(): Promise<Category[]> {
  if (isAdminConfigured && adminDb) {
    try {
      const snap = await adminDb.collection("categories").orderBy("order", "asc").get();
      if (!snap.empty) {
        const list = snap.docs
          .map((d) => ({ ...(d.data() as Category), id: d.id }))
          .filter((c) => !c.deletedAt);
        if (list.length > 0) return list;
      }
    } catch {
      // Fallback
    }
  }
  return initialCategories;
}

export async function getServerPublishedProducts(): Promise<Product[]> {
  if (isAdminConfigured && adminDb) {
    try {
      const snap = await adminDb
        .collection("products")
        .where("status", "==", "published")
        .get();
      if (!snap.empty) {
        const list = snap.docs
          .map((d) => stripPrivateProduct({ ...d.data(), id: d.id }))
          .filter((p) => !p.deletedAt);
        if (list.length > 0) return list;
      }
    } catch {
      // Fallback
    }
  }
  return initialProducts.filter((p) => p.status === "published").map(stripPrivateProduct);
}

export async function getServerPublishedProjects(): Promise<Project[]> {
  if (isAdminConfigured && adminDb) {
    try {
      const snap = await adminDb
        .collection("projects")
        .where("status", "==", "published")
        .get();
      if (!snap.empty) {
        const list = snap.docs
          .map((d) => ({ ...(d.data() as Project), id: d.id }))
          .filter((p) => !p.deletedAt);
        if (list.length > 0) return list;
      }
    } catch {
      // Fallback
    }
  }
  return initialProjects.filter((p) => p.status === "published");
}

export async function getServerPageSections(): Promise<PageSection[]> {
  if (isAdminConfigured && adminDb) {
    try {
      const snap = await adminDb.collection("sections").orderBy("order", "asc").get();
      if (!snap.empty) {
        return snap.docs.map((d) => ({ ...(d.data() as PageSection), id: d.id }));
      }
    } catch {
      // Fallback
    }
  }
  return initialPageSections;
}

export async function getServerMaterials(): Promise<MaterialItem[]> {
  if (isAdminConfigured && adminDb) {
    try {
      const snap = await adminDb.collection("materials").orderBy("order", "asc").get();
      if (!snap.empty) {
        return snap.docs
          .map((d) => ({ ...(d.data() as MaterialItem), id: d.id }))
          .filter((m) => !m.deletedAt);
      }
    } catch {
      // Fallback
    }
  }
  return initialMaterials;
}

export async function getServerScrollSequences(): Promise<ScrollSequenceManifest[]> {
  if (isAdminConfigured && adminDb) {
    try {
      const snap = await adminDb
        .collection("scrollSequences")
        .orderBy("order", "asc")
        .get();
      if (!snap.empty) {
        const list = snap.docs
          .map((d) => ({ ...(d.data() as ScrollSequenceManifest), id: d.id }))
          .filter((s) => s.enabled !== false);
        if (list.length > 0) return list;
      }
    } catch {
      // Fallback
    }
  }
  return initialScrollSequences;
}
