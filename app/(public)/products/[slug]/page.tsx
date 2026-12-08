import React from "react";
import { notFound } from "next/navigation";
import { ProductDetailClient } from "@/components/public/ProductDetailClient";
import {
  getServerCategories,
  getServerPublishedProducts,
} from "@/lib/firebase/server-data";

export const revalidate = 60;

export default async function ProductDetailPage({
  params,
}: {
  params: { slug: string };
}) {
  const [products, categories] = await Promise.all([
    getServerPublishedProducts(),
    getServerCategories(),
  ]);

  const current = products.find((p) => p.slug === params.slug);
  if (!current) {
    notFound();
  }

  const category = categories.find((c) => c.id === current.categoryId) || null;
  const related = products
    .filter((p) => p.categoryId === current.categoryId && p.id !== current.id)
    .slice(0, 3);

  return (
    <ProductDetailClient
      slug={params.slug}
      initialProduct={current}
      initialCategory={category}
      initialRelated={related}
    />
  );
}
