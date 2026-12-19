import { unstable_cache } from "next/cache";
import { adminDb, isAdminConfigured } from "./admin";
import {
  initialCategories,
  initialProducts,
  initialProjects,
  initialSiteSettings,
  initialPageSections,
  initialMaterials,
  initialScrollSequences,
  syncLocalSequenceManifest,
  initialFAQs,
  initialServices,
  initialConfiguratorOptions,
} from "../initial-data";
import type {
  Category,
  Product,
  Project,
  SiteSettings,
  PageSection,
  MaterialItem,
  ScrollSequenceManifest,
  FAQItem,
  ServiceItem,
  Testimonial,
  StatItem,
  ConfiguratorOption,
} from "../types";

function stripPrivateProduct(raw: any): Product {
  const { internalNotesPrice: _stripped, ...pub } = raw || {};
  return pub as Product;
}

function cachedRead<T>(key: string, tag: string, loader: () => Promise<T>): () => Promise<T> {
  return unstable_cache(loader, [`teraz-server-${key}`], {
    revalidate: 60,
    tags: ["teraz-cms", tag],
  });
}

export const getServerSiteSettings = cachedRead<SiteSettings>(
  "settings-site",
  "settings",
  async () => {
    if (isAdminConfigured && adminDb) {
      try {
        const snap = await adminDb.collection("settings").doc("site").get();
        if (snap.exists) {
          const data = snap.data() as Partial<SiteSettings>;
          return {
            ...initialSiteSettings,
            ...data,
            logo: { ...initialSiteSettings.logo, ...data.logo },
            contact: { ...initialSiteSettings.contact, ...data.contact },
            whatsappMessages: {
              ...initialSiteSettings.whatsappMessages,
              ...data.whatsappMessages,
            },
            seoDefaults: { ...initialSiteSettings.seoDefaults, ...data.seoDefaults },
            features: { ...initialSiteSettings.features, ...data.features },
            analytics: { ...initialSiteSettings.analytics, ...data.analytics },
            footer: { ...initialSiteSettings.footer!, ...data.footer },
            navigation: data.navigation?.links?.length
              ? data.navigation
              : initialSiteSettings.navigation,
            cookieConsent: data.cookieConsent || initialSiteSettings.cookieConsent,
          };
        }
      } catch (err) {
        console.error("getServerSiteSettings failed:", err);
      }
    }
    return initialSiteSettings;
  }
);

export const getServerPageSections = cachedRead<PageSection[]>(
  "sections",
  "sections",
  async () => {
    if (isAdminConfigured && adminDb) {
      try {
        const snap = await adminDb.collection("sections").orderBy("order", "asc").get();
        return snap.docs.map((d) => ({ ...(d.data() as PageSection), id: d.id }));
      } catch (err) {
        console.error("getServerPageSections failed:", err);
        return [];
      }
    }
    return initialPageSections;
  }
);

export const getServerCategories = cachedRead<Category[]>(
  "categories",
  "categories",
  async () => {
    if (isAdminConfigured && adminDb) {
      try {
        const snap = await adminDb.collection("categories").orderBy("order", "asc").get();
        return snap.docs
          .map((d) => ({ ...(d.data() as Category), id: d.id }))
          .filter((c) => !c.deletedAt);
      } catch (err) {
        console.error("getServerCategories failed:", err);
        return [];
      }
    }
    return initialCategories;
  }
);

export const getServerPublishedProducts = cachedRead<Product[]>(
  "products-published",
  "products",
  async () => {
    if (isAdminConfigured && adminDb) {
      try {
        const snap = await adminDb
          .collection("products")
          .where("status", "==", "published")
          .get();
        return snap.docs
          .map((d) => stripPrivateProduct({ ...d.data(), id: d.id }))
          .filter((p) => !p.deletedAt && p.status === "published");
      } catch (err) {
        console.error("getServerPublishedProducts failed:", err);
        return [];
      }
    }
    return initialProducts.filter((p) => p.status === "published").map(stripPrivateProduct);
  }
);

export const getServerPublishedProjects = cachedRead<Project[]>(
  "projects-published",
  "projects",
  async () => {
    if (isAdminConfigured && adminDb) {
      try {
        const snap = await adminDb
          .collection("projects")
          .where("status", "==", "published")
          .get();
        return snap.docs
          .map((d) => ({ ...(d.data() as Project), id: d.id }))
          .filter((p) => !p.deletedAt && p.status === "published");
      } catch (err) {
        console.error("getServerPublishedProjects failed:", err);
        return [];
      }
    }
    return initialProjects.filter((p) => p.status === "published");
  }
);

export const getServerMaterials = cachedRead<MaterialItem[]>(
  "materials",
  "materials",
  async () => {
    if (isAdminConfigured && adminDb) {
      try {
        const snap = await adminDb.collection("materials").orderBy("order", "asc").get();
        return snap.docs
          .map((d) => ({ ...(d.data() as MaterialItem), id: d.id }))
          .filter((m) => !m.deletedAt);
      } catch (err) {
        console.error("getServerMaterials failed:", err);
        return [];
      }
    }
    return initialMaterials;
  }
);

export const getServerFAQs = cachedRead<FAQItem[]>("faqs", "faqs", async () => {
  if (isAdminConfigured && adminDb) {
    try {
      const snap = await adminDb.collection("faqs").orderBy("order", "asc").get();
      return snap.docs.map((d) => ({ ...(d.data() as FAQItem), id: d.id }));
    } catch (err) {
      console.error("getServerFAQs failed:", err);
      return [];
    }
  }
  return initialFAQs;
});

export const getServerServices = cachedRead<ServiceItem[]>(
  "services",
  "services",
  async () => {
    if (isAdminConfigured && adminDb) {
      try {
        const snap = await adminDb.collection("services").orderBy("order", "asc").get();
        return snap.docs.map((d) => ({ ...(d.data() as ServiceItem), id: d.id }));
      } catch (err) {
        console.error("getServerServices failed:", err);
        return [];
      }
    }
    return initialServices;
  }
);

export const getServerTestimonials = cachedRead<Testimonial[]>(
  "testimonials",
  "testimonials",
  async () => {
    if (isAdminConfigured && adminDb) {
      try {
        const snap = await adminDb.collection("testimonials").get();
        return snap.docs
          .map((d) => ({ ...(d.data() as Testimonial), id: d.id }))
          .sort((a, b) => (a.id || "").localeCompare(b.id || ""));
      } catch (err) {
        console.error("getServerTestimonials failed:", err);
        return [];
      }
    }
    return [];
  }
);

export const getServerStats = cachedRead<StatItem[]>("stats", "stats", async () => {
  if (isAdminConfigured && adminDb) {
    try {
      const snap = await adminDb.collection("stats").orderBy("order", "asc").get();
      return snap.docs.map((d) => ({ ...(d.data() as StatItem), id: d.id }));
    } catch (err) {
      console.error("getServerStats failed:", err);
      return [];
    }
  }
  return [];
});

export const getServerConfiguratorOptions = cachedRead<ConfiguratorOption[]>(
  "configurator-options",
  "configurator",
  async () => {
    if (isAdminConfigured && adminDb) {
      try {
        const types: ConfiguratorOption["type"][] = [
          "layouts",
          "doorFinishes",
          "countertops",
          "handles",
        ];
        const snaps = await Promise.all(
          types.map((t) =>
            adminDb!.collection("configurator").doc(t).collection("items").orderBy("order", "asc").get()
          )
        );
        const all: ConfiguratorOption[] = [];
        snaps.forEach((s) =>
          s.forEach((d) => all.push({ ...(d.data() as ConfiguratorOption), id: d.id }))
        );
        return all.sort((a, b) => a.order - b.order);
      } catch (err) {
        console.error("getServerConfiguratorOptions failed:", err);
        return [];
      }
    }
    return initialConfiguratorOptions;
  }
);

export const getServerScrollSequences = cachedRead<ScrollSequenceManifest[]>(
  "scroll-sequences",
  "scroll-sequences",
  async () => {
    if (isAdminConfigured && adminDb) {
      try {
        const snap = await adminDb
          .collection("scrollSequences")
          .where("enabled", "==", true)
          .orderBy("order", "asc")
          .get();
        return snap.docs.map((d) =>
          syncLocalSequenceManifest({ ...(d.data() as ScrollSequenceManifest), id: d.id })
        );
      } catch (err) {
        console.error("getServerScrollSequences failed:", err);
        return [];
      }
    }
    return initialScrollSequences.filter((s) => s.enabled !== false);
  }
);
