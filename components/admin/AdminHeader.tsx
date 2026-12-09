"use client";

import React, { useState } from "react";
import { Menu, RefreshCw, CheckCircle2, AlertTriangle } from "lucide-react";
import { useAdminContext } from "./AdminContext";

interface AdminHeaderProps {
  onMenuToggle: () => void;
  title: string;
}

const ROLE_LABELS: Record<string, string> = {
  superadmin: "Super Admin",
  editor: "Editor",
  sales: "Sales",
};

export function AdminHeader({ onMenuToggle, title }: AdminHeaderProps) {
  const { user, isCloudConfigured } = useAdminContext();
  const [revalidating, setRevalidating] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const canPublish = user?.role === "superadmin" || user?.role === "editor";

  const handleRevalidate = async () => {
    setRevalidating(true);
    try {
      const res = await fetch("/api/revalidate?all=1", {
        method: "POST",
      });
      if (res.ok) {
        setToastMessage("تم نشر التحديثات وتطهير ذاكرة الموقع بنجاح! Live site revalidated.");
      } else {
        setToastMessage("تعذر تحديث الكاش (تحقق من الصلاحيات).");
      }
    } catch {
      setToastMessage("حدث خطأ أثناء الاتصال بالخادم.");
    } finally {
      setRevalidating(false);
      setTimeout(() => setToastMessage(null), 3500);
    }
  };

  const initials = (user?.displayName || user?.email || "AD")
    .slice(0, 2)
    .toUpperCase();

  return (
    <>
      <header className="h-16 bg-espresso border-b border-gold/20 flex items-center justify-between px-4 sm:px-8 text-cream sticky top-0 z-30">
        <div className="flex items-center gap-4 min-w-0">
          <button
            type="button"
            onClick={onMenuToggle}
            aria-label="Toggle Navigation Menu"
            className="lg:hidden p-2 rounded-xl text-cream hover:bg-espresso-400"
          >
            <Menu className="w-5 h-5" />
          </button>

          <h1 className="text-base sm:text-lg font-bold text-cream truncate">
            {title}
          </h1>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {canPublish && (
            <button
              type="button"
              onClick={handleRevalidate}
              disabled={revalidating}
              className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-gold/15 text-gold-light border border-gold/40 text-xs font-bold hover:bg-gold-light hover:text-espresso transition-all shadow-sm"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${revalidating ? "animate-spin" : ""}`} />
              <span>{revalidating ? "جاري النشر..." : "نشر التغييرات • Publish Live"}</span>
            </button>
          )}

          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-espresso-400 border border-gold/30 text-xs text-cream/90 font-medium">
            <div className="w-6 h-6 rounded-full bg-gold-light text-espresso flex items-center justify-center font-bold text-[10px]">
              {initials}
            </div>
            <div className="hidden md:flex flex-col leading-tight">
              <span className="text-[11px] font-bold text-cream truncate max-w-[140px]">
                {user?.displayName || user?.email || "Admin"}
              </span>
              <span className="text-[10px] text-gold-light">
                {ROLE_LABELS[user?.role || ""] || user?.role}
              </span>
            </div>
          </div>
        </div>

        {toastMessage && (
          <div className="fixed bottom-6 start-6 z-50 bg-espresso border border-gold text-cream px-4 py-3 rounded-2xl shadow-2xl flex items-center gap-2 text-xs font-bold animate-fadeIn">
            <CheckCircle2 className="w-4 h-4 text-gold-light shrink-0" />
            <span>{toastMessage}</span>
          </div>
        )}
      </header>

      {!isCloudConfigured && (
        <div
          role="status"
          className="bg-amber-500/15 border-b border-amber-500/40 text-amber-200 px-4 sm:px-8 py-2.5 text-xs font-semibold flex items-center gap-2"
        >
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
          <span>
            الوضع المحلي: التغييرات لا تُحفظ على السحابة (يرجى ضبط مفاتيح Firebase وCloudinary للنشر الفعلي). • Local mode: changes are not saved online.
          </span>
        </div>
      )}
    </>
  );
}
