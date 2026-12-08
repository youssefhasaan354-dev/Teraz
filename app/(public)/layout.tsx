import React from "react";
import { PublicLayoutClient } from "@/components/public/PublicLayoutClient";
import { getServerCategories, getServerSiteSettings } from "@/lib/firebase/server-data";

export const revalidate = 60;

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [settings, categories] = await Promise.all([
    getServerSiteSettings(),
    getServerCategories(),
  ]);

  return (
    <PublicLayoutClient initialSettings={settings} initialCategories={categories}>
      {children}
    </PublicLayoutClient>
  );
}
