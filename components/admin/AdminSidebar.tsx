"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Settings,
  Layers,
  FolderTree,
  Package,
  Briefcase,
  Sliders,
  Image as ImageIcon,
  MessageSquareQuote,
  HelpCircle,
  Wrench,
  Globe,
  LogOut,
  Sparkles,
  Film,
  ShieldCheck,
  Palette,
} from "lucide-react";
import { useAdminContext } from "./AdminContext";
import { signOut } from "firebase/auth";
import { auth } from "@/lib/firebase/config";
import type { AdminRole } from "@/lib/auth/session";

interface AdminSidebarProps {
  onClose?: () => void;
}

interface SidebarLink {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: AdminRole[];
  isLeads?: boolean;
  isNew?: boolean;
}

export function AdminSidebar({ onClose }: AdminSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, unreadLeadsCount, isDirty } = useAdminContext();
  const [loggingOut, setLoggingOut] = useState(false);

  const role: AdminRole = user?.role || "sales";

  const links: SidebarLink[] = [
    { href: "/admin", label: "نظرة عامة • Overview", icon: LayoutDashboard, roles: ["superadmin", "editor", "sales"] },
    { href: "/admin/leads", label: "الوارد والمقايسات • Leads CRM", icon: Users, roles: ["superadmin", "sales"], isLeads: true },
    { href: "/admin/settings", label: "إعدادات الموقع • Site Settings", icon: Settings, roles: ["superadmin", "editor"] },
    { href: "/admin/sections", label: "منشئ الأقسام • Page Builder", icon: Layers, roles: ["superadmin", "editor"] },
    { href: "/admin/scroll-videos", label: "فيديوهات التمرير • Scroll Videos", icon: Film, roles: ["superadmin", "editor"], isNew: true },
    { href: "/admin/categories", label: "الأقسام • Categories", icon: FolderTree, roles: ["superadmin", "editor"] },
    { href: "/admin/products", label: "المنتجات • Products", icon: Package, roles: ["superadmin", "editor"] },
    { href: "/admin/projects", label: "أعمالنا • Projects", icon: Briefcase, roles: ["superadmin", "editor"] },
    { href: "/admin/materials", label: "الخامات • Materials", icon: Palette, roles: ["superadmin", "editor"] },
    { href: "/admin/configurator", label: "خيارات المحاكي • Configurator", icon: Sliders, roles: ["superadmin", "editor"] },
    { href: "/admin/media", label: "مكتبة الوسائط • Media", icon: ImageIcon, roles: ["superadmin", "editor"] },
    { href: "/admin/testimonials", label: "آراء العملاء • Testimonials", icon: MessageSquareQuote, roles: ["superadmin", "editor"] },
    { href: "/admin/stats", label: "الأرقام والإحصائيات • Stats", icon: Sparkles, roles: ["superadmin", "editor"] },
    { href: "/admin/faqs", label: "الأسئلة الشائعة • FAQs", icon: HelpCircle, roles: ["superadmin", "editor"] },
    { href: "/admin/services", label: "الخدمات • Services", icon: Wrench, roles: ["superadmin", "editor"] },
    { href: "/admin/users", label: "المستخدمون والصلاحيات • Users", icon: ShieldCheck, roles: ["superadmin"] },
  ];

  const visibleLinks = links.filter((l) => l.roles.includes(role));

  const handleLinkClick = (e: React.MouseEvent) => {
    if (isDirty) {
      const leave = window.confirm(
        "توجد تعديلات غير محفوظة في هذه الصفحة. هل تريد المتابعة دون حفظ؟\nUnsaved changes detected. Leave without saving?"
      );
      if (!leave) {
        e.preventDefault();
        return;
      }
    }
    if (onClose) onClose();
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/session", { method: "DELETE" });
      if (auth) {
        await signOut(auth).catch(() => {});
      }
    } finally {
      router.replace("/admin/login");
      router.refresh();
    }
  };

  return (
    <aside className="w-64 bg-espresso border-e border-gold/20 flex flex-col justify-between h-screen sticky top-0 text-cream select-none">
      <div>
        <div className="p-6 border-b border-gold/20">
          <Link href="/admin" onClick={handleLinkClick} className="block">
            <div className="relative w-40 h-10 mb-2">
              <Image
                src="/brand/logo-light.svg"
                alt="TERAZ Admin"
                fill
                priority
                className="object-contain"
              />
            </div>
            <div className="flex items-center gap-1.5 text-[10px] text-gold-light font-bold uppercase tracking-widest">
              <Sparkles className="w-3 h-3" />
              <span>Full CMS &amp; CRM Portal</span>
            </div>
          </Link>
        </div>

        <nav className="p-4 space-y-1 overflow-y-auto max-h-[calc(100vh-195px)] no-scrollbar">
          {visibleLinks.map((link) => {
            const Icon = link.icon;
            const isActive = pathname === link.href;
            const badgeText = link.isLeads
              ? unreadLeadsCount > 0
                ? String(unreadLeadsCount)
                : null
              : link.isNew
              ? "جديد"
              : null;

            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={handleLinkClick}
                className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                  isActive
                    ? "bg-gold-light text-espresso font-bold shadow-md"
                    : "text-cream/80 hover:text-cream hover:bg-espresso-400"
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{link.label}</span>
                </div>
                {badgeText && (
                  <span
                    aria-label={link.isLeads ? `Unread leads: ${badgeText}` : undefined}
                    className={`text-[10px] px-2 py-0.5 rounded-full font-bold shrink-0 ${
                      isActive
                        ? "bg-espresso text-gold-light"
                        : link.isLeads
                        ? "bg-amber-500 text-espresso"
                        : "bg-gold/20 text-gold-light"
                    }`}
                  >
                    {badgeText}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="p-4 border-t border-gold/20 space-y-2 bg-espresso-400/50">
        <Link
          href="/"
          target="_blank"
          className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-cream/85 hover:text-gold-light hover:bg-espresso-300 transition-colors"
        >
          <Globe className="w-4 h-4 text-gold-light" />
          <span>زيارة الموقع المباشر • Live Site</span>
        </Link>

        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-red-400 hover:bg-red-500/10 transition-colors disabled:opacity-50"
        >
          <LogOut className="w-4 h-4" />
          <span>{loggingOut ? "جاري الخروج..." : "تسجيل الخروج • Logout"}</span>
        </button>
      </div>
    </aside>
  );
}
