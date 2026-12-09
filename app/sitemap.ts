import type { MetadataRoute } from "next";
import {
  getServerCategories,
  getServerPublishedProducts,
  getServerPublishedProjects,
} from "@/lib/firebase/server-data";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://teraz-eg.vercel.app").replace(
    /\/$/,
    ""
  );
  const now = new Date();

  const staticPaths = [
    { path: "", priority: 1.0, changeFrequency: "weekly" as const },
    { path: "/categories", priority: 0.9, changeFrequency: "weekly" as const },
    { path: "/products", priority: 0.9, changeFrequency: "weekly" as const },
    { path: "/projects", priority: 0.9, changeFrequency: "weekly" as const },
    { path: "/configurator", priority: 0.9, changeFrequency: "monthly" as const },
    { path: "/materials", priority: 0.8, changeFrequency: "monthly" as const },
    { path: "/services", priority: 0.8, changeFrequency: "monthly" as const },
    { path: "/quote", priority: 0.9, changeFrequency: "monthly" as const },
    { path: "/about", priority: 0.7, changeFrequency: "monthly" as const },
    { path: "/faq", priority: 0.7, changeFrequency: "monthly" as const },
    { path: "/contact", priority: 0.8, changeFrequency: "monthly" as const },
    { path: "/privacy", priority: 0.3, changeFrequency: "yearly" as const },
    { path: "/terms", priority: 0.3, changeFrequency: "yearly" as const },
  ];

  const [categories, products, projects] = await Promise.all([
    getServerCategories().catch(() => []),
    getServerPublishedProducts().catch(() => []),
    getServerPublishedProjects().catch(() => []),
  ]);

  return [
    ...staticPaths.map((s) => ({
      url: `${siteUrl}${s.path}`,
      lastModified: now,
      changeFrequency: s.changeFrequency,
      priority: s.priority,
    })),
    ...categories.map((cat) => ({
      url: `${siteUrl}/categories/${cat.slug}`,
      lastModified: cat.createdAt ? new Date(cat.createdAt) : now,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    ...products.map((prod) => ({
      url: `${siteUrl}/products/${prod.slug}`,
      lastModified: prod.createdAt ? new Date(prod.createdAt) : now,
      changeFrequency: "weekly" as const,
      priority: 0.75,
    })),
    ...projects.map((proj) => ({
      url: `${siteUrl}/projects/${proj.slug}`,
      lastModified: proj.createdAt ? new Date(proj.createdAt) : now,
      changeFrequency: "monthly" as const,
      priority: 0.75,
    })),
  ];
}
