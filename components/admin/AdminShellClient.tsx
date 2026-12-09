"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { AdminSidebar } from "./AdminSidebar";
import { AdminHeader } from "./AdminHeader";
import { AdminProvider } from "./AdminContext";
import type { AdminSessionUser, AdminRole } from "@/lib/auth/session";

function isRouteAuthorized(pathname: string, role: AdminRole): boolean {
  if (role === "superadmin") return true;
  if (role === "sales") {
    return pathname === "/admin" || pathname.startsWith("/admin/leads");
  }
  if (role === "editor") {
    return !pathname.startsWith("/admin/users") && !pathname.startsWith("/admin/leads");
  }
  return false;
}

function getPageTitle(pathname: string): string {
  if (pathname === "/admin") return "لوحة الإحصائيات العامة • Dashboard Overview";
  if (pathname.startsWith("/admin/leads")) return "إدارة الوارد والمقايسات • Leads CRM Inbox";
  if (pathname.startsWith("/admin/settings")) return "إعدادات الموقع والهوية • Site Settings";
  if (pathname.startsWith("/admin/sections")) return "منشئ الصفحات والأقسام • Page & Section Builder";
  if (pathname.startsWith("/admin/scroll-videos")) return "فيديوهات التمرير التفاعلية • Scroll Videos";
  if (pathname.startsWith("/admin/categories")) return "الأقسام والتصنيفات • Categories Management";
  if (pathname.startsWith("/admin/products")) return "كتالوج المنتجات والتصاميم • Products Catalog";
  if (pathname.startsWith("/admin/projects")) return "سابقة الأعمال المنفذة • Projects Showcase";
  if (pathname.startsWith("/admin/materials")) return "مكتبة الخامات والتشطيبات • Materials Library";
  if (pathname.startsWith("/admin/configurator")) return "خيارات محاكي المطابخ • Kitchen Configurator Options";
  if (pathname.startsWith("/admin/media")) return "مكتبة الوسائط والصور • Media Asset Library";
  if (pathname.startsWith("/admin/testimonials")) return "آراء العملاء • Testimonials Management";
  if (pathname.startsWith("/admin/stats")) return "الأرقام والإحصائيات • Stats Management";
  if (pathname.startsWith("/admin/faqs")) return "إدارة الأسئلة الشائعة • FAQs Management";
  if (pathname.startsWith("/admin/services")) return "الخدمات المعمارية • Services Management";
  if (pathname.startsWith("/admin/users")) return "المستخدمون والصلاحيات • Users & Roles";
  return "لوحة إدارة طراز (TERAZ CMS)";
}

export function AdminShellClient({
  user,
  isCloudConfigured,
  children,
}: {
  user: AdminSessionUser;
  isCloudConfigured: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname() || "/admin";
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const authorized = isRouteAuthorized(pathname, user.role);

  return (
    <AdminProvider user={user} isCloudConfigured={isCloudConfigured}>
      <div dir="rtl" className="min-h-screen bg-[#140F0D] text-cream flex">
        <div className="hidden lg:block shrink-0">
          <AdminSidebar />
        </div>

        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-black/70 backdrop-blur-sm"
              onClick={() => setMobileMenuOpen(false)}
            />
            <div className="relative z-10 w-64 bg-espresso h-full">
              <AdminSidebar onClose={() => setMobileMenuOpen(false)} />
            </div>
          </div>
        )}

        <div className="flex-1 flex flex-col min-w-0">
          <AdminHeader
            onMenuToggle={() => setMobileMenuOpen(!mobileMenuOpen)}
            title={getPageTitle(pathname)}
          />
          <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto">
            {authorized ? (
              children
            ) : (
              <div className="max-w-lg mx-auto my-20 p-8 rounded-3xl bg-espresso border border-red-500/30 text-center space-y-4">
                <ShieldAlert className="w-12 h-12 text-red-400 mx-auto" />
                <h2 className="text-lg font-bold text-cream">
                  غير مصرح لك بالوصول لهذه الصفحة (403 Forbidden)
                </h2>
                <p className="text-xs text-cream/70">
                  دور حسابك الحالي ({user.role}) لا يملك صلاحية فتح هذا القسم.
                </p>
                <Link
                  href={user.role === "sales" ? "/admin/leads" : "/admin"}
                  className="inline-block px-6 py-2.5 rounded-full bg-gold-light text-espresso font-bold text-xs"
                >
                  العودة إلى القسم المتاح
                </Link>
              </div>
            )}
          </main>
        </div>
      </div>
    </AdminProvider>
  );
}
