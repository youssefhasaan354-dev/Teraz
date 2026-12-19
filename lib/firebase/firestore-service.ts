import {
  db,
  isFirebaseConfigured,
} from "./config";
import { CMS_COLLECTION_TAGS, CmsCollectionTag } from "./cms-tags";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc as firestoreSetDoc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  where,
} from "firebase/firestore";
import {
  SiteSettings,
  Category,
  Product,
  Project,
  ConfiguratorOption,
  Testimonial,
  FAQItem,
  ServiceItem,
  StatItem,
  Lead,
  MediaItem,
  ScrollSequenceManifest,
  MaterialItem,
  PageSection,
  AdminUser,
} from "../types";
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
  initialScrollSequences,
  syncLocalSequenceManifest,
  initialMaterials,
  initialPageSections,
} from "../initial-data";

/**
 * Triggers ISR + Data Cache invalidation after every admin mutation.
 * Throws explicitly if /api/revalidate rejects or fails so admin forms surface
 * the cache invalidation error instead of silently claiming success.
 */
async function triggerClientRevalidation(tag?: string): Promise<void> {
  if (typeof window === "undefined") return;
  const url = tag ? `/api/revalidate?all=1&tag=${encodeURIComponent(tag)}` : "/api/revalidate?all=1";
  const res = await fetch(url, { method: "POST", cache: "no-store" });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(
      body?.message ||
        body?.error ||
        `تم الحفظ في قاعدة البيانات لكن تعذر تحديث كاش الصفحات العامة (HTTP ${res.status}). • Saved to Firestore, but public cache revalidation failed.`
    );
  }
}

/**
 * Single centralized mutation gate for every CMS collection:
 * writes to Firestore when configured, immediately invalidates its cache tag + public paths,
 * and updates the local fallback store consistently.
 */
async function mutateAndRevalidate<T>(
  tag: CmsCollectionTag,
  firestoreOp: (firestore: NonNullable<typeof db>) => Promise<void>,
  localOp: () => T
): Promise<T> {
  if (isFirebaseConfigured && db) {
    await firestoreOp(db);
    await triggerClientRevalidation(tag);
  }
  return localOp();
}

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((v) => stripUndefinedDeep(v)) as unknown as T;
  }
  if (
    value !== null &&
    typeof value === "object" &&
    Object.getPrototypeOf(value) === Object.prototype
  ) {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(value as Record<string, any>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

function setDoc(ref: any, data: any, options?: any) {
  const cleaned = stripUndefinedDeep(data);
  return options ? firestoreSetDoc(ref, cleaned, options) : firestoreSetDoc(ref, cleaned);
}

function stripPrivateProductFields(p: Product): Product {
  const { internalNotesPrice: _private, ...clean } = p;
  return clean;
}

// ==========================================
// LOCAL DEV / OFFLINE FALLBACK STORE
// ==========================================
class ResilientLocalStore {
  private settings: SiteSettings = initialSiteSettings;
  private categories: Category[] = initialCategories;
  private products: Product[] = initialProducts;
  private projects: Project[] = initialProjects;
  private configurator: ConfiguratorOption[] = initialConfiguratorOptions;
  private testimonials: Testimonial[] = initialTestimonials;
  private faqs: FAQItem[] = initialFAQs;
  private stats: StatItem[] = initialStats;
  private services: ServiceItem[] = initialServices;
  private sequences: ScrollSequenceManifest[] = initialScrollSequences;
  private materials: MaterialItem[] = initialMaterials;
  private sections: PageSection[] = initialPageSections;
  private users: AdminUser[] = [];
  private leads: Lead[] = [
    {
      id: "lead-1",
      type: "quote",
      fullName: "م. كريم الشناوي",
      phone: "01099887766",
      email: "karim.shennawy@gmail.com",
      serviceType: "wooden_kitchens",
      spaceDetails: "مساحة المطبخ 4.5 * 3.8 متر في كمبوند بالم هيلز التجمع",
      selectedMaterial: "أرو طبيعي مع كوارتز كالاكاتا",
      budgetRange: "150,000 - 250,000 ج.م",
      preferredContactTime: "مساءً بعد الساعة 5",
      notes: "نود عمل جزيرة عريضة وإضاءة ليد بالرفوف الزجاجية",
      status: "new",
      createdAt: new Date(Date.now() - 3600000 * 4).toISOString(),
    },
    {
      id: "lead-2",
      type: "whatsapp_click",
      fullName: "د. هالة فهمي",
      phone: "01233445566",
      serviceType: "cladding",
      spaceDetails: "تجاليد جدار التلفزيون في صالة الاستقبال بالشيخ زايد",
      status: "in_progress",
      notes: "تم التواصل هاتفياً وتحديد موعد للمعاينة الهندسية يوم الخميس",
      createdAt: new Date(Date.now() - 3600000 * 24).toISOString(),
    },
    {
      id: "lead-3",
      type: "contact",
      fullName: "أ. أحمد الصاوي",
      phone: "01001122334",
      serviceType: "office",
      message: "نحتاج تأثيث مقر شركة استيراد وتصدير بالمنصورة يشمل 8 مكاتب وطاولة اجتماعات",
      status: "won",
      notes: "تم توقيع العقد وبدء مرحلة التصنيع",
      createdAt: new Date(Date.now() - 3600000 * 72).toISOString(),
    },
  ];
  private media: MediaItem[] = [
    {
      id: "med-1",
      publicId: "demo/kitchen-1",
      url: "https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=1200&q=80",
      storagePath: "demo/kitchen-1.jpg",
      folder: "teraz/demo",
      filename: "kitchen-royal-oak.jpg",
      mimeType: "image/jpeg",
      sizeBytes: 845000,
      altText: { ar: "مطبخ رويال أوك ذو الجزيرة الرخامية", en: "Royal Oak Island Kitchen" },
      tags: ["kitchen", "wood", "quartz"],
      isDemo: true,
      uploadedAt: new Date().toISOString(),
    },
    {
      id: "med-2",
      publicId: "demo/kitchen-aluminum",
      url: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80",
      storagePath: "demo/kitchen-aluminum.jpg",
      folder: "teraz/demo",
      filename: "kitchen-nero-aluminum.jpg",
      mimeType: "image/jpeg",
      sizeBytes: 912000,
      altText: { ar: "مطبخ ألوميتال أسود غير لامع", en: "Matte Black Aluminum Kitchen" },
      tags: ["kitchen", "aluminum", "modern"],
      isDemo: true,
      uploadedAt: new Date().toISOString(),
    },
    {
      id: "med-3",
      publicId: "demo/cladding-slat",
      url: "https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1200&q=80",
      storagePath: "demo/cladding-slat.jpg",
      folder: "teraz/demo",
      filename: "cladding-walnut-slats.jpg",
      mimeType: "image/jpeg",
      sizeBytes: 742000,
      altText: { ar: "تجاليد خشبية مضلعة مع إضاءة ليد", en: "Acoustic Slatted Walnut Cladding" },
      tags: ["cladding", "wood", "lighting"],
      isDemo: true,
      uploadedAt: new Date().toISOString(),
    },
  ];

  constructor() {
    this.hydrateFromStorage();
  }

  private hydrateFromStorage() {
    if (typeof window === "undefined") return;
    try {
      const readJson = <T,>(key: string): T | null => {
        const raw = localStorage.getItem(key);
        return raw ? (JSON.parse(raw) as T) : null;
      };
      const s = readJson<SiteSettings>("teraz_store_settings");
      if (s && typeof s === "object") this.settings = { ...initialSiteSettings, ...s };
      const c = readJson<Category[]>("teraz_store_categories");
      if (Array.isArray(c) && c.length > 0) this.categories = c;
      const p = readJson<Product[]>("teraz_store_products");
      if (Array.isArray(p) && p.length > 0) this.products = p;
      const pr = readJson<Project[]>("teraz_store_projects");
      if (Array.isArray(pr) && pr.length > 0) this.projects = pr;
      const cf = readJson<ConfiguratorOption[]>("teraz_store_configurator");
      if (Array.isArray(cf) && cf.length > 0) this.configurator = cf;
      const l = readJson<Lead[]>("teraz_store_leads");
      if (Array.isArray(l)) this.leads = l;
      const m = readJson<MediaItem[]>("teraz_store_media");
      if (Array.isArray(m)) this.media = m;
      const sq = readJson<ScrollSequenceManifest[]>("teraz_store_sequences");
      if (Array.isArray(sq) && sq.length > 0) this.sequences = sq;
      const mat = readJson<MaterialItem[]>("teraz_store_materials");
      if (Array.isArray(mat) && mat.length > 0) this.materials = mat;
      const sec = readJson<PageSection[]>("teraz_store_sections");
      if (Array.isArray(sec) && sec.length > 0) this.sections = sec;
      const faqs = readJson<FAQItem[]>("teraz_store_faqs");
      if (Array.isArray(faqs) && faqs.length > 0) this.faqs = faqs;
      const srvs = readJson<ServiceItem[]>("teraz_store_services");
      if (Array.isArray(srvs) && srvs.length > 0) this.services = srvs;
      const tests = readJson<Testimonial[]>("teraz_store_testimonials");
      if (Array.isArray(tests) && tests.length > 0) this.testimonials = tests;
    } catch {
      // ignore hydration mismatch
    }
  }

  private save(key: string, data: unknown) {
    if (typeof window === "undefined") return;
    try {
      localStorage.setItem(key, JSON.stringify(data));
    } catch {
      // ignore quota error in local dev
    }
  }

  getSettings(): SiteSettings {
    return this.settings || initialSiteSettings;
  }
  updateSettings(data: Partial<SiteSettings>): SiteSettings {
    this.settings = { ...this.settings, ...data, updatedAt: new Date().toISOString() };
    this.save("teraz_store_settings", this.settings);
    return this.settings;
  }

  getCategories(): Category[] {
    return [...(this.categories.length ? this.categories : initialCategories)].sort((a, b) => a.order - b.order);
  }
  saveCategory(cat: Category): Category {
    const idx = this.categories.findIndex((c) => c.id === cat.id);
    if (idx >= 0) this.categories[idx] = cat;
    else this.categories.push(cat);
    this.save("teraz_store_categories", this.categories);
    return cat;
  }
  deleteCategory(id: string) {
    this.categories = this.categories.filter((c) => c.id !== id);
    this.save("teraz_store_categories", this.categories);
  }

  getProducts(): Product[] {
    return [...(this.products.length ? this.products : initialProducts)];
  }
  saveProduct(prod: Product): Product {
    const idx = this.products.findIndex((p) => p.id === prod.id);
    if (idx >= 0) this.products[idx] = prod;
    else this.products.unshift(prod);
    this.save("teraz_store_products", this.products);
    return prod;
  }
  deleteProduct(id: string) {
    this.products = this.products.filter((p) => p.id !== id);
    this.save("teraz_store_products", this.products);
  }

  getProjects(): Project[] {
    return [...(this.projects.length ? this.projects : initialProjects)];
  }
  saveProject(proj: Project): Project {
    const idx = this.projects.findIndex((p) => p.id === proj.id);
    if (idx >= 0) this.projects[idx] = proj;
    else this.projects.unshift(proj);
    this.save("teraz_store_projects", this.projects);
    return proj;
  }
  deleteProject(id: string) {
    this.projects = this.projects.filter((p) => p.id !== id);
    this.save("teraz_store_projects", this.projects);
  }

  getConfiguratorOptions(): ConfiguratorOption[] {
    return [...this.configurator].sort((a, b) => a.order - b.order);
  }
  saveConfiguratorOption(opt: ConfiguratorOption): ConfiguratorOption {
    const idx = this.configurator.findIndex((o) => o.id === opt.id);
    if (idx >= 0) this.configurator[idx] = opt;
    else this.configurator.push(opt);
    this.save("teraz_store_configurator", this.configurator);
    return opt;
  }
  deleteConfiguratorOption(id: string) {
    this.configurator = this.configurator.filter((o) => o.id !== id);
    this.save("teraz_store_configurator", this.configurator);
  }

  getTestimonials(): Testimonial[] {
    return [...this.testimonials];
  }
  saveTestimonial(item: Testimonial): Testimonial {
    const idx = this.testimonials.findIndex((t) => t.id === item.id);
    if (idx >= 0) this.testimonials[idx] = item;
    else this.testimonials.unshift(item);
    this.save("teraz_store_testimonials", this.testimonials);
    return item;
  }
  deleteTestimonial(id: string) {
    this.testimonials = this.testimonials.filter((t) => t.id !== id);
    this.save("teraz_store_testimonials", this.testimonials);
  }

  getFAQs(): FAQItem[] {
    return [...this.faqs].sort((a, b) => a.order - b.order);
  }
  saveFAQ(item: FAQItem): FAQItem {
    const idx = this.faqs.findIndex((f) => f.id === item.id);
    if (idx >= 0) this.faqs[idx] = item;
    else this.faqs.push(item);
    this.save("teraz_store_faqs", this.faqs);
    return item;
  }
  deleteFAQ(id: string) {
    this.faqs = this.faqs.filter((f) => f.id !== id);
    this.save("teraz_store_faqs", this.faqs);
  }

  getStats(): StatItem[] {
    return [...this.stats].sort((a, b) => a.order - b.order);
  }
  saveStat(item: StatItem): StatItem {
    const idx = this.stats.findIndex((s) => s.id === item.id);
    if (idx >= 0) this.stats[idx] = item;
    else this.stats.push(item);
    this.save("teraz_store_stats", this.stats);
    return item;
  }
  deleteStat(id: string) {
    this.stats = this.stats.filter((s) => s.id !== id);
    this.save("teraz_store_stats", this.stats);
  }

  getServices(): ServiceItem[] {
    return [...this.services].sort((a, b) => a.order - b.order);
  }
  saveService(item: ServiceItem): ServiceItem {
    const idx = this.services.findIndex((s) => s.id === item.id);
    if (idx >= 0) this.services[idx] = item;
    else this.services.push(item);
    this.save("teraz_store_services", this.services);
    return item;
  }
  deleteService(id: string) {
    this.services = this.services.filter((s) => s.id !== id);
    this.save("teraz_store_services", this.services);
  }

  getMaterials(): MaterialItem[] {
    return [...this.materials].sort((a, b) => (a.order || 0) - (b.order || 0));
  }
  saveMaterial(item: MaterialItem): MaterialItem {
    const idx = this.materials.findIndex((m) => m.id === item.id);
    if (idx >= 0) this.materials[idx] = item;
    else this.materials.push(item);
    this.save("teraz_store_materials", this.materials);
    return item;
  }
  deleteMaterial(id: string) {
    this.materials = this.materials.filter((m) => m.id !== id);
    this.save("teraz_store_materials", this.materials);
  }

  getSections(): PageSection[] {
    return [...this.sections].sort((a, b) => a.order - b.order);
  }
  saveSections(list: PageSection[]): PageSection[] {
    this.sections = [...list];
    this.save("teraz_store_sections", this.sections);
    return this.sections;
  }

  getLeads(): Lead[] {
    return [...this.leads].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }
  createLead(data: Omit<Lead, "id" | "createdAt" | "status">, forcedId?: string): Lead {
    const newLead: Lead = {
      ...data,
      id: forcedId || "lead-" + Date.now(),
      status: "new",
      createdAt: new Date().toISOString(),
    };
    this.leads.unshift(newLead);
    this.save("teraz_store_leads", this.leads);
    return newLead;
  }
  updateLeadStatus(id: string, status: Lead["status"], notes?: string): Lead | undefined {
    const lead = this.leads.find((l) => l.id === id);
    if (lead) {
      lead.status = status;
      if (notes !== undefined) lead.notes = notes;
      this.save("teraz_store_leads", this.leads);
    }
    return lead;
  }
  deleteLead(id: string) {
    this.leads = this.leads.filter((l) => l.id !== id);
    this.save("teraz_store_leads", this.leads);
  }

  getMedia(): MediaItem[] {
    return [...this.media];
  }
  saveMedia(item: MediaItem): MediaItem {
    const idx = this.media.findIndex((m) => m.id === item.id);
    if (idx >= 0) this.media[idx] = item;
    else this.media.unshift(item);
    this.save("teraz_store_media", this.media);
    return item;
  }
  deleteMedia(id: string) {
    this.media = this.media.filter((m) => m.id !== id);
    this.save("teraz_store_media", this.media);
  }

  getSequences(): ScrollSequenceManifest[] {
    return [...this.sequences].sort((a, b) => (a.order || 0) - (b.order || 0));
  }
  getSequenceById(id: string): ScrollSequenceManifest | undefined {
    return this.sequences.find((s) => s.id === id);
  }
  saveSequence(item: ScrollSequenceManifest): ScrollSequenceManifest {
    const idx = this.sequences.findIndex((s) => s.id === item.id);
    if (idx >= 0) {
      this.sequences[idx] = { ...this.sequences[idx], ...item, updatedAt: new Date().toISOString() };
    } else {
      this.sequences.push({ ...item, createdAt: new Date().toISOString() });
    }
    this.save("teraz_store_sequences", this.sequences);
    return item;
  }
  deleteSequence(id: string) {
    this.sequences = this.sequences.filter((s) => s.id !== id);
    this.save("teraz_store_sequences", this.sequences);
  }

  getUsers(): AdminUser[] {
    return [...this.users];
  }
}

export const localStore = new ResilientLocalStore();

// ==========================================
// FIRESTORE ASYNC WRAPPERS (WITH FALLBACK)
// ==========================================

export async function getSiteSettings(): Promise<SiteSettings> {
  if (isFirebaseConfigured && db) {
    try {
      const snap = await getDoc(doc(db, "settings", "site"));
      if (snap.exists()) {
        return { ...initialSiteSettings, ...(snap.data() as Partial<SiteSettings>) };
      }
    } catch {
      // fallback
    }
  }
  return localStore.getSettings();
}

export async function updateSiteSettings(settings: Partial<SiteSettings>): Promise<SiteSettings> {
  const payload = { ...settings, updatedAt: new Date().toISOString() };
  return mutateAndRevalidate(
    CMS_COLLECTION_TAGS.settings,
    async (firestore) => {
      await setDoc(doc(firestore, "settings", "site"), payload, { merge: true });
    },
    () => localStore.updateSettings(payload)
  );
}

// Page Sections — never fall back to initial-data when Firebase is configured
export async function getPageSections(): Promise<PageSection[]> {
  if (isFirebaseConfigured && db) {
    const snap = await getDocs(query(collection(db, "sections"), orderBy("order", "asc")));
    return snap.docs.map((d) => ({ ...d.data(), id: d.id } as PageSection));
  }
  return localStore.getSections();
}

export async function savePageSections(sections: PageSection[]): Promise<PageSection[]> {
  const ordered = sections.map((s, idx) => ({ ...s, order: idx + 1 }));
  return mutateAndRevalidate(
    CMS_COLLECTION_TAGS.sections,
    async (firestore) => {
      await Promise.all(
        ordered.map((sec) => setDoc(doc(firestore, "sections", sec.id), sec, { merge: true }))
      );
    },
    () => localStore.saveSections(ordered)
  );
}

// Categories — never fall back to initial-data when Firebase is configured
export async function getCategories(includeDeleted = false): Promise<Category[]> {
  if (isFirebaseConfigured && db) {
    const q = query(collection(db, "categories"), orderBy("order", "asc"));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => ({ ...d.data(), id: d.id } as Category));
    return includeDeleted ? list : list.filter((c) => !c.deletedAt);
  }
  const local = localStore.getCategories();
  return includeDeleted ? local : local.filter((c) => !c.deletedAt);
}

export async function getCategoryBySlug(slug: string): Promise<Category | undefined> {
  const categories = await getCategories();
  if (isFirebaseConfigured && db) {
    return categories.find((c) => c.slug === slug);
  }
  return categories.find((c) => c.slug === slug) || initialCategories.find((c) => c.slug === slug);
}

export async function saveCategory(category: Category): Promise<Category> {
  const clean: Category = { ...category, updatedAt: new Date().toISOString() };
  return mutateAndRevalidate(
    CMS_COLLECTION_TAGS.categories,
    async (firestore) => {
      await setDoc(doc(firestore, "categories", clean.id), clean, { merge: true });
    },
    () => localStore.saveCategory(clean)
  );
}

export async function deleteCategory(id: string, hard = false): Promise<void> {
  return mutateAndRevalidate(
    CMS_COLLECTION_TAGS.categories,
    async (firestore) => {
      if (hard) {
        await deleteDoc(doc(firestore, "categories", id));
      } else {
        await updateDoc(doc(firestore, "categories", id), { deletedAt: new Date().toISOString() });
      }
    },
    () => {
      if (hard) {
        localStore.deleteCategory(id);
      } else {
        const existing = localStore.getCategories().find((c) => c.id === id);
        if (existing) localStore.saveCategory({ ...existing, deletedAt: new Date().toISOString() });
      }
    }
  );
}

export async function restoreCategory(id: string): Promise<void> {
  return mutateAndRevalidate(
    CMS_COLLECTION_TAGS.categories,
    async (firestore) => {
      await updateDoc(doc(firestore, "categories", id), { deletedAt: null });
    },
    () => {
      const existing = localStore.getCategories().find((c) => c.id === id);
      if (existing) {
        const { deletedAt: _d, ...rest } = existing;
        localStore.saveCategory(rest as Category);
      }
    }
  );
}

// Products (internalNotesPrice isolated in products/{id}/private/pricing!)
export async function getProducts(
  categoryId?: string,
  options?: { includePrivate?: boolean; includeDrafts?: boolean; includeDeleted?: boolean }
): Promise<Product[]> {
  if (isFirebaseConfigured && db) {
    const ref = collection(db, "products");
    const q = options?.includeDrafts ? ref : query(ref, where("status", "==", "published"));
    const snap = await getDocs(q);
    let items = snap.docs.map((d) => ({ ...d.data(), id: d.id } as Product));
    if (!options?.includeDeleted) items = items.filter((p) => !p.deletedAt);
    if (categoryId) items = items.filter((p) => p.categoryId === categoryId);

    if (options?.includePrivate) {
      items = await Promise.all(
        items.map(async (prod) => {
          try {
            const privSnap = await getDoc(doc(db!, "products", prod.id, "private", "pricing"));
            if (privSnap.exists()) {
              return { ...prod, internalNotesPrice: privSnap.data()?.internalNotesPrice || "" };
            }
          } catch {
            // ignore if not permitted
          }
          return prod;
        })
      );
    } else {
      items = items.map(stripPrivateProductFields);
    }
    return items;
  }
  let prods = localStore.getProducts();
  if (!options?.includeDeleted) prods = prods.filter((p) => !p.deletedAt);
  if (!options?.includeDrafts) prods = prods.filter((p) => p.status === "published");
  if (categoryId) prods = prods.filter((p) => p.categoryId === categoryId);
  return options?.includePrivate ? prods : prods.map(stripPrivateProductFields);
}

export async function getProductBySlug(slug: string): Promise<Product | undefined> {
  const prods = await getProducts();
  if (isFirebaseConfigured && db) {
    return prods.find((p) => p.slug === slug);
  }
  return prods.find((p) => p.slug === slug) || stripPrivateProductFields(initialProducts.find((p) => p.slug === slug)!);
}

export async function saveProduct(product: Product): Promise<Product> {
  const { internalNotesPrice, ...publicData } = {
    ...product,
    updatedAt: new Date().toISOString(),
  };

  return mutateAndRevalidate(
    CMS_COLLECTION_TAGS.products,
    async (firestore) => {
      await setDoc(doc(firestore, "products", product.id), publicData, { merge: true });
      if (internalNotesPrice !== undefined) {
        await setDoc(
          doc(firestore, "products", product.id, "private", "pricing"),
          { internalNotesPrice, updatedAt: new Date().toISOString() },
          { merge: true }
        );
      }
    },
    () => localStore.saveProduct(product)
  );
}

export async function deleteProduct(id: string, hard = false): Promise<void> {
  return mutateAndRevalidate(
    CMS_COLLECTION_TAGS.products,
    async (firestore) => {
      if (hard) {
        await deleteDoc(doc(firestore, "products", id));
      } else {
        await updateDoc(doc(firestore, "products", id), {
          deletedAt: new Date().toISOString(),
          status: "archived",
        });
      }
    },
    () => {
      if (hard) localStore.deleteProduct(id);
      else {
        const existing = localStore.getProducts().find((p) => p.id === id);
        if (existing) {
          localStore.saveProduct({
            ...existing,
            status: "archived",
            deletedAt: new Date().toISOString(),
          });
        }
      }
    }
  );
}

export async function restoreProduct(id: string): Promise<void> {
  return mutateAndRevalidate(
    CMS_COLLECTION_TAGS.products,
    async (firestore) => {
      await updateDoc(doc(firestore, "products", id), {
        deletedAt: null,
        status: "published",
      });
    },
    () => {
      const existing = localStore.getProducts().find((p) => p.id === id);
      if (existing) {
        const { deletedAt: _d, ...rest } = existing;
        localStore.saveProduct({ ...(rest as Product), status: "published" });
      }
    }
  );
}

// Projects
export async function getProjects(options?: { includeDrafts?: boolean; includeDeleted?: boolean }): Promise<Project[]> {
  if (isFirebaseConfigured && db) {
    const ref = collection(db, "projects");
    const q = options?.includeDrafts ? ref : query(ref, where("status", "==", "published"));
    const snap = await getDocs(q);
    let items = snap.docs.map((d) => ({ ...d.data(), id: d.id } as Project));
    if (!options?.includeDeleted) items = items.filter((p) => !p.deletedAt && p.status !== "archived");
    return items;
  }
  let local = localStore.getProjects();
  if (!options?.includeDeleted) local = local.filter((p) => !p.deletedAt);
  if (!options?.includeDrafts) local = local.filter((p) => p.status === "published");
  return local;
}

export async function getProjectBySlug(slug: string): Promise<Project | undefined> {
  const projects = await getProjects();
  if (isFirebaseConfigured && db) {
    return projects.find((p) => p.slug === slug);
  }
  return projects.find((p) => p.slug === slug) || initialProjects.find((p) => p.slug === slug);
}

export async function saveProject(project: Project): Promise<Project> {
  return mutateAndRevalidate(
    CMS_COLLECTION_TAGS.projects,
    async (firestore) => {
      await setDoc(doc(firestore, "projects", project.id), project, { merge: true });
    },
    () => localStore.saveProject(project)
  );
}

export async function deleteProject(id: string, hard = false): Promise<void> {
  return mutateAndRevalidate(
    CMS_COLLECTION_TAGS.projects,
    async (firestore) => {
      if (hard) await deleteDoc(doc(firestore, "projects", id));
      else {
        await updateDoc(doc(firestore, "projects", id), {
          deletedAt: new Date().toISOString(),
          status: "archived",
        });
      }
    },
    () => {
      if (hard) localStore.deleteProject(id);
      else {
        const existing = localStore.getProjects().find((p) => p.id === id);
        if (existing) {
          localStore.saveProject({
            ...existing,
            status: "archived",
            deletedAt: new Date().toISOString(),
          });
        }
      }
    }
  );
}

export async function restoreProject(id: string): Promise<void> {
  return mutateAndRevalidate(
    CMS_COLLECTION_TAGS.projects,
    async (firestore) => {
      await updateDoc(doc(firestore, "projects", id), {
        deletedAt: null,
        status: "published",
      });
    },
    () => {
      const existing = localStore.getProjects().find((p) => p.id === id);
      if (existing) {
        const { deletedAt: _d, ...rest } = existing;
        localStore.saveProject({ ...(rest as Project), status: "published" });
      }
    }
  );
}

// Configurator Options — never fall back to initial-data when Firebase is configured
export async function getConfiguratorOptions(): Promise<ConfiguratorOption[]> {
  if (isFirebaseConfigured && db) {
    const types: ConfiguratorOption["type"][] = ["layouts", "doorFinishes", "countertops", "handles"];
    const snaps = await Promise.all(
      types.map((t) => getDocs(query(collection(db!, "configurator", t, "items"), orderBy("order", "asc"))))
    );
    const all: ConfiguratorOption[] = [];
    snaps.forEach((s) => s.forEach((d) => all.push({ ...d.data(), id: d.id } as ConfiguratorOption)));
    return all.sort((a, b) => a.order - b.order);
  }
  return localStore.getConfiguratorOptions();
}

export async function saveConfiguratorOption(opt: ConfiguratorOption): Promise<ConfiguratorOption> {
  return mutateAndRevalidate(
    CMS_COLLECTION_TAGS.configurator,
    async (firestore) => {
      await setDoc(doc(firestore, "configurator", opt.type, "items", opt.id), opt, { merge: true });
    },
    () => localStore.saveConfiguratorOption(opt)
  );
}

export async function deleteConfiguratorOption(id: string, type?: ConfiguratorOption["type"]): Promise<void> {
  const resolvedType =
    type || localStore.getConfiguratorOptions().find((o) => o.id === id)?.type || "layouts";
  return mutateAndRevalidate(
    CMS_COLLECTION_TAGS.configurator,
    async (firestore) => {
      await deleteDoc(doc(firestore, "configurator", resolvedType, "items", id));
    },
    () => localStore.deleteConfiguratorOption(id)
  );
}

// Testimonials — never fall back to initial-data when Firebase is configured
export async function getTestimonials(): Promise<Testimonial[]> {
  if (isFirebaseConfigured && db) {
    const snap = await getDocs(collection(db, "testimonials"));
    return snap.docs
      .map((d) => ({ ...d.data(), id: d.id } as Testimonial))
      .sort((a, b) => (a.id || "").localeCompare(b.id || ""));
  }
  return localStore.getTestimonials();
}

export async function saveTestimonial(item: Testimonial): Promise<Testimonial> {
  return mutateAndRevalidate(
    CMS_COLLECTION_TAGS.testimonials,
    async (firestore) => {
      await setDoc(doc(firestore, "testimonials", item.id), item, { merge: true });
    },
    () => localStore.saveTestimonial(item)
  );
}

export async function deleteTestimonial(id: string): Promise<void> {
  return mutateAndRevalidate(
    CMS_COLLECTION_TAGS.testimonials,
    async (firestore) => {
      await deleteDoc(doc(firestore, "testimonials", id));
    },
    () => localStore.deleteTestimonial(id)
  );
}

// FAQs — never fall back to initial-data when Firebase is configured
export async function getFAQs(): Promise<FAQItem[]> {
  if (isFirebaseConfigured && db) {
    const snap = await getDocs(query(collection(db, "faqs"), orderBy("order", "asc")));
    return snap.docs.map((d) => ({ ...d.data(), id: d.id } as FAQItem));
  }
  return localStore.getFAQs();
}

export async function saveFAQ(item: FAQItem): Promise<FAQItem> {
  return mutateAndRevalidate(
    CMS_COLLECTION_TAGS.faqs,
    async (firestore) => {
      await setDoc(doc(firestore, "faqs", item.id), item, { merge: true });
    },
    () => localStore.saveFAQ(item)
  );
}

export async function deleteFAQ(id: string): Promise<void> {
  return mutateAndRevalidate(
    CMS_COLLECTION_TAGS.faqs,
    async (firestore) => {
      await deleteDoc(doc(firestore, "faqs", id));
    },
    () => localStore.deleteFAQ(id)
  );
}

// Stats — never fall back to initial-data when Firebase is configured
export async function getStats(): Promise<StatItem[]> {
  if (isFirebaseConfigured && db) {
    const snap = await getDocs(query(collection(db, "stats"), orderBy("order", "asc")));
    return snap.docs.map((d) => ({ ...d.data(), id: d.id } as StatItem));
  }
  return localStore.getStats();
}

export async function saveStat(item: StatItem): Promise<StatItem> {
  return mutateAndRevalidate(
    CMS_COLLECTION_TAGS.stats,
    async (firestore) => {
      await setDoc(doc(firestore, "stats", item.id), item, { merge: true });
    },
    () => localStore.saveStat(item)
  );
}

export async function deleteStat(id: string): Promise<void> {
  return mutateAndRevalidate(
    CMS_COLLECTION_TAGS.stats,
    async (firestore) => {
      await deleteDoc(doc(firestore, "stats", id));
    },
    () => localStore.deleteStat(id)
  );
}

// Services — never fall back to initial-data when Firebase is configured
export async function getServices(): Promise<ServiceItem[]> {
  if (isFirebaseConfigured && db) {
    const snap = await getDocs(query(collection(db, "services"), orderBy("order", "asc")));
    return snap.docs.map((d) => ({ ...d.data(), id: d.id } as ServiceItem));
  }
  return localStore.getServices();
}

export async function saveService(item: ServiceItem): Promise<ServiceItem> {
  return mutateAndRevalidate(
    CMS_COLLECTION_TAGS.services,
    async (firestore) => {
      await setDoc(doc(firestore, "services", item.id), item, { merge: true });
    },
    () => localStore.saveService(item)
  );
}

export async function deleteService(id: string): Promise<void> {
  return mutateAndRevalidate(
    CMS_COLLECTION_TAGS.services,
    async (firestore) => {
      await deleteDoc(doc(firestore, "services", id));
    },
    () => localStore.deleteService(id)
  );
}

// Materials — never fall back to initial-data when Firebase is configured
export async function getMaterials(includeDeleted = false): Promise<MaterialItem[]> {
  if (isFirebaseConfigured && db) {
    const snap = await getDocs(query(collection(db, "materials"), orderBy("order", "asc")));
    const list = snap.docs.map((d) => ({ ...d.data(), id: d.id } as MaterialItem));
    return includeDeleted ? list : list.filter((m) => !m.deletedAt);
  }
  const local = localStore.getMaterials();
  return includeDeleted ? local : local.filter((m) => !m.deletedAt);
}

export async function saveMaterial(item: MaterialItem): Promise<MaterialItem> {
  return mutateAndRevalidate(
    CMS_COLLECTION_TAGS.materials,
    async (firestore) => {
      await setDoc(doc(firestore, "materials", item.id), item, { merge: true });
    },
    () => localStore.saveMaterial(item)
  );
}

export async function deleteMaterial(id: string): Promise<void> {
  return mutateAndRevalidate(
    CMS_COLLECTION_TAGS.materials,
    async (firestore) => {
      await deleteDoc(doc(firestore, "materials", id));
    },
    () => localStore.deleteMaterial(id)
  );
}

// Leads CRM
export async function getLeads(): Promise<Lead[]> {
  if (isFirebaseConfigured && db) {
    try {
      const snap = await getDocs(query(collection(db, "leads"), orderBy("createdAt", "desc")));
      if (!snap.empty) {
        return snap.docs.map((d) => ({ ...d.data(), id: d.id } as Lead));
      }
    } catch {
      // fallback
    }
  }
  return localStore.getLeads();
}

export async function createLead(data: Omit<Lead, "id" | "createdAt" | "status">): Promise<Lead> {
  const newId = "lead-" + Date.now();
  const payload: Lead = {
    ...data,
    id: newId,
    status: "new",
    createdAt: new Date().toISOString(),
  };
  if (isFirebaseConfigured && db) {
    await setDoc(doc(db, "leads", newId), payload);
  }
  return localStore.createLead(data, newId);
}

export async function updateLeadStatus(id: string, status: Lead["status"], notes?: string): Promise<Lead | undefined> {
  if (isFirebaseConfigured && db) {
    const payload: Record<string, unknown> = { status };
    if (notes !== undefined) payload.notes = notes;
    await updateDoc(doc(db, "leads", id), payload);
  }
  return localStore.updateLeadStatus(id, status, notes);
}

export async function deleteLead(id: string): Promise<void> {
  if (isFirebaseConfigured && db) {
    await deleteDoc(doc(db, "leads", id));
  }
  localStore.deleteLead(id);
}

export async function restoreLead(lead: Lead): Promise<Lead> {
  if (isFirebaseConfigured && db) {
    await setDoc(doc(db, "leads", lead.id), lead);
  }
  return localStore.createLead(lead, lead.id);
}

// Media Library
export async function getMediaItems(): Promise<MediaItem[]> {
  if (isFirebaseConfigured && db) {
    try {
      const snap = await getDocs(query(collection(db, "media"), orderBy("uploadedAt", "desc")));
      if (!snap.empty) {
        return snap.docs.map((d) => ({ ...d.data(), id: d.id } as MediaItem));
      }
    } catch {
      // fallback
    }
  }
  return localStore.getMedia();
}

export async function saveMediaItem(item: MediaItem): Promise<MediaItem> {
  const payload: MediaItem = {
    ...item,
    updatedAt: new Date().toISOString(),
  };
  if (isFirebaseConfigured && db) {
    await setDoc(doc(db, "media", payload.id), payload, { merge: true });
  }
  return localStore.saveMedia(payload);
}

export async function deleteMediaItem(id: string): Promise<void> {
  if (isFirebaseConfigured && db) {
    await deleteDoc(doc(db, "media", id));
  }
  localStore.deleteMedia(id);
}

// Scroll Sequences — never fall back to initial-data when Firebase is configured
export async function getScrollSequences(includeDisabled = false): Promise<ScrollSequenceManifest[]> {
  if (isFirebaseConfigured && db) {
    const q = includeDisabled
      ? query(collection(db, "scrollSequences"), orderBy("order", "asc"))
      : query(
          collection(db, "scrollSequences"),
          where("enabled", "==", true),
          orderBy("order", "asc")
        );
    const snap = await getDocs(q);
    const list = snap.docs.map((d) =>
      syncLocalSequenceManifest({ ...d.data(), id: d.id } as ScrollSequenceManifest)
    );
    return includeDisabled ? list : list.filter((s) => s.enabled !== false);
  }
  const local = localStore.getSequences();
  const base = local && local.length > 0 ? local : initialScrollSequences;
  return includeDisabled ? base : base.filter((s) => s.enabled !== false);
}

export async function getScrollSequenceById(id: string): Promise<ScrollSequenceManifest | undefined> {
  if (isFirebaseConfigured && db) {
    const snap = await getDoc(doc(db, "scrollSequences", id));
    if (snap.exists()) {
      return syncLocalSequenceManifest({ ...snap.data(), id: snap.id } as ScrollSequenceManifest);
    }
    return undefined;
  }
  return localStore.getSequenceById(id);
}

export async function saveScrollSequence(seq: ScrollSequenceManifest): Promise<ScrollSequenceManifest> {
  const payload: ScrollSequenceManifest = {
    ...seq,
    updatedAt: new Date().toISOString(),
  };
  return mutateAndRevalidate(
    CMS_COLLECTION_TAGS.scrollSequences,
    async (firestore) => {
      await setDoc(doc(firestore, "scrollSequences", payload.id), payload, { merge: true });
    },
    () => localStore.saveSequence(payload)
  );
}

export async function deleteScrollSequence(id: string): Promise<void> {
  return mutateAndRevalidate(
    CMS_COLLECTION_TAGS.scrollSequences,
    async (firestore) => {
      await deleteDoc(doc(firestore, "scrollSequences", id));
    },
    () => localStore.deleteSequence(id)
  );
}
