import React from "react";
import { ProductsClient } from "@/components/public/ProductsClient";
import {
  getServerCategories,
  getServerPublishedProducts,
} from "@/lib/firebase/server-data";

export const revalidate = 60;

export default async function ProductsPage() {
  const [products, categories] = await Promise.all([
    getServerPublishedProducts(),
    getServerCategories(),
  ]);

  return <ProductsClient initialProducts={products} initialCategories={categories} />;
}
