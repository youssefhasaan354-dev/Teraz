import React from "react";
import { CategoriesClient } from "@/components/public/CategoriesClient";
import { getServerCategories } from "@/lib/firebase/server-data";

export const revalidate = 60;

export default async function CategoriesPage() {
  const categories = await getServerCategories();
  return <CategoriesClient initialCategories={categories} />;
}
