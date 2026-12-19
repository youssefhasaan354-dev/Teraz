export interface LocalizedText {
  ar: string;
  en: string;
}

export interface SiteSettings {
  brandName: LocalizedText;
  tagline: LocalizedText;
  logo: {
    full: string;
    light: string;
    mark: string;
    favicon?: string;
  };
  contact: {
    phone: string;
    phoneInternational: string;
    whatsapp: string;
    email: string;
    facebook: string;
    instagram: string;
    showAddressMap: boolean;
    addressText?: LocalizedText;
    mapEmbedUrl?: string;
    isAlwaysOpen: boolean;
    hoursNotice: LocalizedText;
    serviceArea: LocalizedText;
  };
  themeTokens: {
    espresso: string;
    cream: string;
    creamAlt: string;
    gold: string;
    goldLight: string;
    taupe: string;
  };
  whatsappMessages: {
    defaultMsg: LocalizedText;
    productPrefix: LocalizedText;
  };
  seoDefaults: {
    metaTitle: LocalizedText;
    metaDescription: LocalizedText;
    ogImage: string;
    keywords: string[];
  };
  features: {
    showStats: boolean;
    showTestimonials: boolean;
    showBlog: boolean;
    showTeam: boolean;
    maintenanceMode: boolean;
    maintenanceMessage?: LocalizedText;
  };
  analytics: {
    ga4Id?: string;
    metaPixelId?: string;
  };
  emailSettings?: {
    adminRecipientEmail: string;
    senderName?: string;
    sendCustomerConfirmation: boolean;
    customerSubject?: LocalizedText;
    customerBody?: LocalizedText;
  };
  cookieConsent?: {
    enabled: boolean;
    message: LocalizedText;
    acceptLabel: LocalizedText;
    declineLabel: LocalizedText;
  };
  navigation?: {
    links: { href: string; label: LocalizedText; highlight?: boolean; visible: boolean }[];
  };
  footer?: {
    aboutSummary: LocalizedText;
    copyrightText: LocalizedText;
    onlineNotice?: LocalizedText;
  };
  updatedAt: string;
}

export interface SubCategory {
  id: string;
  slug: string;
  name: LocalizedText;
}

export interface Category {
  id: string;
  slug: string;
  name: LocalizedText;
  description: LocalizedText;
  order: number;
  featured: boolean;
  coverImage: string;
  subcategories: SubCategory[];
  isDemo?: boolean;
  deletedAt?: string;
  createdAt: string;
  updatedAt?: string;
  sequenceId?: string;
}

export interface ProductSpec {
  label: LocalizedText;
  value: LocalizedText;
}

export interface Product {
  id: string;
  slug: string;
  title: LocalizedText;
  categoryId: string;
  subcategoryId?: string;
  shortDescription: LocalizedText;
  fullDescription: LocalizedText;
  images: string[];
  specs: ProductSpec[];
  materials: LocalizedText[];
  colorsFinishes: LocalizedText[];
  dimensions?: LocalizedText;
  internalNotesPrice?: string; // Admin-only subcollection/doc; stripped from public reads
  featured: boolean;
  status: "published" | "draft" | "archived";
  isDemo?: boolean;
  deletedAt?: string;
  createdAt: string;
  updatedAt?: string;
  sequenceId?: string;
}

export interface Project {
  id: string;
  slug: string;
  title: LocalizedText;
  categoryId: string;
  description: LocalizedText;
  images: string[];
  beforeAfterPair?: {
    beforeImage: string;
    afterImage: string;
    caption: LocalizedText;
  };
  clientLocation?: LocalizedText;
  duration?: LocalizedText;
  featured: boolean;
  status: "published" | "draft" | "archived";
  isDemo?: boolean;
  deletedAt?: string;
  createdAt: string;
}

export interface ConfiguratorOption {
  id: string;
  type: "layouts" | "doorFinishes" | "countertops" | "handles";
  name: LocalizedText;
  category?: string;
  thumbnail: string;
  previewLayer?: string;
  hexColor?: string;
  order: number;
  isDefault?: boolean;
}

export interface Lead {
  id: string;
  type: "quote" | "contact" | "whatsapp_click" | "configurator";
  fullName: string;
  phone: string;
  email?: string;
  serviceType: string;
  spaceDetails?: string;
  selectedMaterial?: string;
  budgetRange?: string; // Captured in multi-step quote only
  configuratorState?: Record<string, string>;
  preferredContactTime?: string;
  message?: string;
  attachments?: string[];
  status: "new" | "in_progress" | "won" | "lost";
  notes?: string;
  assignedTo?: string;
  emailStatus?: "sent" | "failed" | "skipped";
  emailError?: string;
  createdAt: string;
}

export interface PageSection {
  id: string;
  type: "hero" | "storytelling" | "projects" | "configurator" | "features" | "process" | "stats" | "testimonials" | "before_after" | "faq" | "cta";
  order: number;
  visible: boolean;
  data: {
    heading?: LocalizedText;
    subheading?: LocalizedText;
    body?: LocalizedText;
    ctaText?: LocalizedText;
    ctaLink?: string;
    mediaUrl?: string;
    mediaType?: "image" | "video";
    customFields?: Record<string, any>;
  };
}

export interface Testimonial {
  id: string;
  name: LocalizedText;
  roleLocation: LocalizedText;
  content: LocalizedText;
  rating: number;
  avatar?: string;
  verified: boolean;
  isDemo?: boolean;
}

export interface FAQItem {
  id: string;
  question: LocalizedText;
  answer: LocalizedText;
  category: string;
  order: number;
}

export interface ServiceItem {
  id: string;
  title: LocalizedText;
  description: LocalizedText;
  iconName: string;
  features: LocalizedText[];
  order: number;
}

export interface StatItem {
  id: string;
  value: number;
  suffix: string;
  label: LocalizedText;
  description?: LocalizedText;
  order: number;
}

export interface MediaItem {
  id: string;
  publicId?: string;
  url: string;
  storagePath: string;
  folder?: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  width?: number;
  height?: number;
  altText: LocalizedText;
  tags: string[];
  usedIn?: string[];
  isDemo?: boolean;
  uploadedAt: string;
  updatedAt?: string;
}

export interface MaterialItem {
  id: string;
  name: LocalizedText;
  category: "woods" | "surfaces" | "metals" | "hardware";
  description: LocalizedText;
  image: string;
  features: LocalizedText[];
  order?: number;
  deletedAt?: string;
}

export interface SequenceOverlay {
  id: string;
  progressStart: number; // 0.0 - 1.0 (e.g., 0.1)
  progressEnd: number;   // 0.0 - 1.0 (e.g., 0.35)
  headline: LocalizedText;
  subheadline?: LocalizedText;
  description?: LocalizedText;
  badge?: LocalizedText;
  position?: "top-right" | "top-left" | "center-right" | "center-left" | "center" | "bottom-right" | "bottom-left";
  ctaText?: LocalizedText;
  ctaLink?: string;
}

export interface ScrollSequenceManifest {
  id: string;
  title: LocalizedText;
  subtitle?: LocalizedText;
  chapterNumber?: string; // e.g. "01"
  frameCount: number; // Desktop frames, e.g. 90
  width: number; // e.g. 1280
  height: number; // e.g. 720
  format: "webp" | "avif" | "jpeg";
  pattern: string; // e.g. "/sequences/kitchen-hero/frame-%03d.avif"
  fallbackPattern?: string; // e.g. "/sequences/kitchen-hero/frame-w-%03d.webp"
  fallbackFrameCount?: number; // e.g. 120
  mobile: {
    frameCount: number; // e.g. 120
    width: number; // e.g. 720
    height?: number; // e.g. 960
    format?: "webp" | "avif" | "jpeg";
    pattern: string; // e.g. "/sequences/kitchen-hero/frame-mob-%03d.avif"
    fallbackPattern?: string; // e.g. "/sequences/kitchen-hero/frame-mobw-%03d.webp"
    fallbackFrameCount?: number; // e.g. 90
  };
  poster: string; // e.g. "/sequences/kitchen-hero/poster.webp"
  scrollLengthVh: number; // e.g. 300 (or shorter on mobile)
  overlays: SequenceOverlay[];
  mobileMode: "scrub" | "still";
  enabled: boolean;
  assignedTo?: "home_hero" | "home_chapter" | "category" | "none";
  assignedTargetId?: string; // e.g. category ID
  order?: number;
  theme?: "espresso" | "cream";
  isDemo?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface AdminUser {
  uid: string;
  email: string;
  displayName: string;
  role: "superadmin" | "editor" | "sales" | "super_admin";
  disabled?: boolean;
  lastLogin?: string;
  createdAt?: string;
}
