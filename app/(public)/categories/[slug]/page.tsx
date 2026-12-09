import React from "react";
import { notFound } from "next/navigation";
import { CategoryDetailClient } from "@/components/public/CategoryDetailClient";
import {
  getServerCategories,
  getServerPublishedProducts,
  getServerScrollSequences,
} from "@/lib/firebase/server-data";

export const revalidate = 60;

export default async function CategoryDetailPage({
  params,
}: {
  params: { slug: string };
}) {
  const [categories, products, sequences] = await Promise.all([
    getServerCategories(),
    getServerPublishedProducts(),
    getServerScrollSequences(),
  ]);

  const current = categories.find((c) => c.slug === params.slug);
  if (!current) {
    notFound();
  }

  const catProducts = products.filter((p) => p.categoryId === current.id);

  return (
    <CategoryDetailClient
      slug={params.slug}
      initialCategory={current}
      initialProducts={catProducts}
      initialSequences={sequences}
    />
  );
}
