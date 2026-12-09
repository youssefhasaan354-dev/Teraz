export const CMS_COLLECTION_TAGS = {
  settings: "settings",
  sections: "sections",
  categories: "categories",
  products: "products",
  projects: "projects",
  configurator: "configurator",
  testimonials: "testimonials",
  faqs: "faqs",
  stats: "stats",
  services: "services",
  materials: "materials",
  scrollSequences: "scroll-sequences",
} as const;

export type CmsCollectionTag =
  (typeof CMS_COLLECTION_TAGS)[keyof typeof CMS_COLLECTION_TAGS];

export const ALL_CMS_CACHE_TAGS: string[] = [
  "teraz-cms",
  ...Object.values(CMS_COLLECTION_TAGS),
];
