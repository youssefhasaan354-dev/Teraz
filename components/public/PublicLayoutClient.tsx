"use client";

import React from "react";
import { Header } from "@/components/public/Header";
import { Footer } from "@/components/public/Footer";
import { FloatingActions } from "@/components/public/FloatingActions";
import { CustomCursor } from "@/components/public/CustomCursor";
import { Preloader } from "@/components/public/Preloader";
import { SmoothScrollProvider } from "@/components/motion/SmoothScrollProvider";
import { PageTransition } from "@/components/motion/PageTransition";
import {
  SiteSettingsProvider,
  CookieConsentBanner,
  ConsentAnalytics,
  MaintenanceGate,
} from "@/components/public/SiteSettingsProvider";
import type { Category, SiteSettings } from "@/lib/types";

export function PublicLayoutClient({
  initialSettings,
  initialCategories,
  children,
}: {
  initialSettings: SiteSettings;
  initialCategories: Category[];
  children: React.ReactNode;
}) {
  return (
    <SiteSettingsProvider
      initialSettings={initialSettings}
      initialCategories={initialCategories}
    >
      <ConsentAnalytics />
      <MaintenanceGate>
        <SmoothScrollProvider>
          <div className="relative min-h-screen flex flex-col justify-between overflow-x-clip selection:bg-gold selection:text-white">
            <PageTransition />
            <Preloader />
            <CustomCursor />
            <Header />
            <main className="flex-grow pt-20">{children}</main>
            <FloatingActions />
            <CookieConsentBanner />
            <Footer />
          </div>
        </SmoothScrollProvider>
      </MaintenanceGate>
    </SiteSettingsProvider>
  );
}
