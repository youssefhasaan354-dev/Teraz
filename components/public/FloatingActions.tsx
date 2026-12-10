"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MessageCircle, Phone, Sparkles } from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { useSiteSettings } from "./SiteSettingsProvider";

export function FloatingActions() {
  const { language, localize } = useLanguage();
  const { settings } = useSiteSettings();
  const pathname = usePathname();
  const [isVisible, setIsVisible] = useState(true);
  const [isWideDesktop, setIsWideDesktop] = useState(true);
  const [isHeroZone, setIsHeroZone] = useState(true);
  const stateRef = useRef({ vis: true, wide: true, hero: true });

  useEffect(() => {
    if (typeof window === "undefined") return;

    let rafPending = false;
    const updateLayout = () => {
      rafPending = false;
      const wide = window.innerWidth >= 1280;
      const hasVideoHero = pathname === "/" || pathname.startsWith("/categories/");
      const hero = !wide && hasVideoHero && window.scrollY < 480;
      const vis = wide || hero;

      const prev = stateRef.current;
      if (prev.wide !== wide || prev.hero !== hero || prev.vis !== vis) {
        stateRef.current = { vis, wide, hero: hasVideoHero && window.scrollY < 480 };
        setIsWideDesktop(wide);
        setIsHeroZone(hasVideoHero && window.scrollY < 480);
        setIsVisible(vis);
      }
    };

    const scheduleUpdate = () => {
      if (!rafPending) {
        rafPending = true;
        requestAnimationFrame(updateLayout);
      }
    };

    updateLayout();
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate, { passive: true });
    return () => {
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
    };
  }, [pathname]);

  const defaultMsg =
    localize(settings.whatsappMessages?.defaultMsg) ||
    (language === "ar"
      ? "السلام عليكم، أنا مهتم بخدماتكم من خلال موقع طراز للأثاث."
      : "Hello TERAZ team, I'm interested in your furniture and kitchens.");

  const waDigits = (settings.contact.whatsapp || "201005423809").replace(/\D/g, "");
  const whatsappUrl = `https://wa.me/${waDigits}?text=${encodeURIComponent(defaultMsg)}`;
  const telHref = `tel:${settings.contact.phoneInternational || settings.contact.phone || "+201005423809"}`;

  const showFloatingCorner = isWideDesktop || isHeroZone;

  return (
    <>
      {showFloatingCorner && (
        <div
          data-floating-actions="true"
          className={`fixed bottom-4 z-50 flex flex-col gap-2.5 transition-all duration-300 ${
            language === "ar" ? "left-3 sm:left-4 items-start" : "right-3 sm:right-4 items-end"
          } ${isVisible ? "translate-y-0 opacity-100" : "translate-y-16 opacity-0 pointer-events-none"}`}
        >
          {/* Quote Floating Button */}
          <Link
            href="/quote"
            className="group flex items-center gap-1.5 bg-espresso text-cream px-3.5 py-2 rounded-full shadow-2xl border border-gold-light/40 hover:border-gold-light hover:bg-black transition-all pulse-gold"
          >
            <Sparkles className="w-3.5 h-3.5 text-gold-light group-hover:rotate-12 transition-transform shrink-0" />
            <span className="text-xs font-semibold whitespace-nowrap">
              {language === "ar" ? "اطلب عرض سعر" : "Request Quote"}
            </span>
          </Link>

          <div className="flex items-center gap-2">
            {/* Direct Call Button */}
            <a
              href={telHref}
              aria-label="Call Teraz"
              className="w-11 h-11 rounded-full bg-cream-dark text-espresso border border-gold/40 flex items-center justify-center shadow-lg hover:scale-110 hover:bg-gold hover:text-white transition-all"
            >
              <Phone className="w-4 h-4" />
            </a>

            {/* WhatsApp Button */}
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="WhatsApp Chat"
              className="w-11 h-11 rounded-full bg-[#1F9D55] text-white flex items-center justify-center shadow-2xl hover:scale-110 hover:shadow-green-500/30 transition-all"
            >
              <MessageCircle className="w-5 h-5 fill-current" />
            </a>
          </div>
        </div>
      )}
    </>
  );
}
