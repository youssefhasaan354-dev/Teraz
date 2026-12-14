"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { Phone, Mail, Clock, ShieldCheck, ArrowUp, Facebook, Instagram } from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { Category } from "@/lib/types";
import { initialCategories } from "@/lib/initial-data";
import { Reveal, RevealStagger } from "../motion/Reveal";
import { useSiteSettings } from "./SiteSettingsProvider";
import { getTickScrollState, subscribeMotionFrame } from "@/lib/motion-ticker";

const hasRemoteFirebase = Boolean(
  process.env.NEXT_PUBLIC_FIREBASE_API_KEY && process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID
);

export function Footer() {
  const { language, localize } = useLanguage();
  const { settings, categories: serverCategories } = useSiteSettings();
  const [categories, setCategories] = useState<Category[]>(serverCategories);
  const progressCircleRef = useRef<SVGCircleElement>(null);

  useEffect(() => {
    setCategories(serverCategories);
  }, [serverCategories]);

  useEffect(() => {
    if (!hasRemoteFirebase) {
      import("@/lib/firebase/firestore-service")
        .then(({ getCategories }) => getCategories())
        .then((cats) =>
          setCategories((prev) => (JSON.stringify(prev) === JSON.stringify(cats) ? prev : cats))
        )
        .catch(() => { });
    }

    let lastPct = -1;
    let nextOffset = 100;
    const unsubscribeTicker = subscribeMotionFrame({
      read: () => {
        const { scrollY, maxScroll } = getTickScrollState();
        if (maxScroll > 0) {
          const pct = Math.min(100, Math.max(0, (scrollY / maxScroll) * 100));
          if (Math.abs(pct - lastPct) >= 0.25) {
            lastPct = pct;
            nextOffset = 100 - pct;
          }
        }
      },
      write: () => {
        const circle = progressCircleRef.current;
        if (circle && lastPct >= 0) {
          circle.style.strokeDashoffset = String(nextOffset);
        }
      },
    });

    return () => unsubscribeTicker();
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <footer className="offscreen-section bg-espresso text-cream pt-16 pb-8 border-t border-gold/30 relative overflow-hidden">
      <h2 className="sr-only">{language === "ar" ? "تذييل الصفحة ومعلومات التواصل" : "Footer & Navigation"}</h2>
      {/* Decorative Background Glows */}
      <div className="absolute top-0 right-1/4 w-96 h-96 bg-gold/5 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-1/4 w-96 h-96 bg-gold/5 rounded-full blur-3xl pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <RevealStagger className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 lg:gap-8 pb-12 border-b border-cream/10">
          {/* Column 1: Brand Info & Tagline */}
          <Reveal variant="up" staggerIndex={0} className="lg:col-span-2 space-y-4">
            <Link href="/" className="inline-block group">
              <div className="relative w-52 h-14 transition-transform duration-300 group-hover:scale-105">
                <Image
                  src={settings.logo.light || "/brand/logo-light.svg"}
                  alt={`${localize(settings.brandName)} - TERAZ`}
                  fill
                  className="object-contain"
                />
              </div>
            </Link>

            <p className="text-sm text-cream/75 leading-relaxed max-w-md">
              {settings.footer?.aboutSummary
                ? localize(settings.footer.aboutSummary)
                : language === "ar"
                  ? "طراز (TERAZ) — علامة مصرية رائدة في تفصيل وتنفيذ المطابخ المودرن والكلاسيك، تجاليد الكلادينج المعمارية، والموبيليا الفاخرة والأثاث المكتبي بأعلى معايير الإتقان والجودة."
                  : "TERAZ — A distinguished Egyptian manufacturer specializing in contemporary custom kitchens, wall claddings, and tailored furniture for residences and corporate offices."}
            </p>

            {/* Service & Hours Badges */}
            <div className="flex flex-wrap gap-2 pt-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gold/15 text-gold-light text-xs font-semibold border border-gold/30">
                <Clock className="w-3.5 h-3.5" />
                <span>{localize(settings.contact.hoursNotice)}</span>
              </div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cream/10 text-cream/90 text-xs font-medium border border-cream/20">
                <ShieldCheck className="w-3.5 h-3.5 text-gold" />
                <span>{language === "ar" ? "ضمان معتمد حتى 10 سنوات" : "Certified 10-Yr Warranty"}</span>
              </div>
            </div>

            {/* Online only notice */}
            <p className="text-xs text-cream/80 pt-1">
              {settings.footer?.onlineNotice
                ? localize(settings.footer.onlineNotice)
                : localize(settings.contact.serviceArea)}
            </p>
          </Reveal>

          {/* Column 2: Categories */}
          <Reveal variant="up" staggerIndex={1}>
            <h3 className={`text-xs font-bold text-gold-light mb-4 ${language === "en" ? "uppercase tracking-widest" : ""}`}>
              {language === "ar" ? "أقسامنا" : "Disciplines"}
            </h3>
            <ul className="space-y-2.5 text-sm text-cream/85">
              {categories.map((c) => (
                <li key={c.id}>
                  <Link
                    href={`/categories/${c.slug}`}
                    className="hover:text-gold-light transition-colors flex items-center justify-between group"
                  >
                    <span>{localize(c.name)}</span>
                    <span className="opacity-0 group-hover:opacity-100 transition-opacity text-xs text-gold-light">
                      →
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </Reveal>

          {/* Column 3: Quick Links */}
          <Reveal variant="up" staggerIndex={2}>
            <h3 className={`text-xs font-bold text-gold-light mb-4 ${language === "en" ? "uppercase tracking-widest" : ""}`}>
              {language === "ar" ? "روابط سريعة" : "Quick Links"}
            </h3>
            <ul className="space-y-2.5 text-sm text-cream/85">
              <li>
                <Link href="/projects" className="hover:text-gold-light transition-colors">
                  {language === "ar" ? "أعمالنا المنفذة" : "Our Portfolio"}
                </Link>
              </li>
              <li>
                <Link href="/configurator" className="hover:text-cream transition-colors text-gold-light font-semibold">
                  {language === "ar" ? "محاكي تصميم المطابخ" : "Kitchen Configurator"}
                </Link>
              </li>
              <li>
                <Link href="/materials" className="hover:text-gold-light transition-colors">
                  {language === "ar" ? "مكتبة الخامات والتشطيبات" : "Materials & Finishes"}
                </Link>
              </li>
              <li>
                <Link href="/quote" className="hover:text-gold-light transition-colors">
                  {language === "ar" ? "طلب عرض سعر ومقايسة" : "Request a Quote"}
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-gold-light transition-colors">
                  {language === "ar" ? "عن طِراز وقيمنا" : "About Us"}
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-gold-light transition-colors">
                  {language === "ar" ? "تواصل معنا" : "Contact"}
                </Link>
              </li>
            </ul>
          </Reveal>

          {/* Column 4: Contact & Socials */}
          <Reveal variant="up" staggerIndex={3}>
            <h3 className="text-xs font-bold uppercase tracking-widest text-gold-light mb-4">
              {language === "ar" ? "بيانات التواصل" : "Get In Touch"}
            </h3>
            <ul className="space-y-3 text-sm text-cream/70">
              <li>
                <a
                  href={`tel:${settings.contact.phoneInternational || settings.contact.phone}`}
                  className="flex items-center gap-2 hover:text-gold-light transition-colors"
                >
                  <Phone className="w-4 h-4 text-gold shrink-0" />
                  <span dir="ltr">{settings.contact.phone}</span>
                </a>
              </li>
              <li>
                <a
                  href={`https://wa.me/${settings.contact.whatsapp}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 hover:text-gold-light transition-colors"
                >
                  <span className="w-4 h-4 rounded-full bg-[#25D366] text-white flex items-center justify-center text-[10px] font-bold shrink-0">
                    W
                  </span>
                  <span>
                    {language === "ar"
                      ? `واتساب: ${settings.contact.phone}`
                      : `WhatsApp: +${settings.contact.whatsapp}`}
                  </span>
                </a>
              </li>
              <li>
                <a
                  href={`mailto:${settings.contact.email}`}
                  className="flex items-center gap-2 hover:text-gold-light transition-colors break-all"
                >
                  <Mail className="w-4 h-4 text-gold shrink-0" />
                  <span>{settings.contact.email}</span>
                </a>
              </li>
            </ul>

            {/* Social Icons */}
            <div className="flex items-center gap-3 pt-4">
              {settings.contact.facebook && (
                <a
                  href={settings.contact.facebook}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Facebook"
                  className="w-11 h-11 min-h-[44px] min-w-[44px] rounded-full bg-cream/10 border border-gold/30 flex items-center justify-center text-cream hover:bg-gold hover:text-espresso transition-all"
                >
                  <Facebook className="w-5 h-5" />
                </a>
              )}
              {settings.contact.instagram && (
                <a
                  href={settings.contact.instagram}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Instagram"
                  className="w-11 h-11 min-h-[44px] min-w-[44px] rounded-full bg-cream/10 border border-gold/30 flex items-center justify-center text-cream hover:bg-gold hover:text-espresso transition-all"
                >
                  <Instagram className="w-5 h-5" />
                </a>
              )}
            </div>
          </Reveal>
        </RevealStagger>

        {/* Bottom Bar: Copyright & Back to Top with Circular Progress */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-cream/80">
          <p>
            {settings.footer?.copyrightText
              ? localize(settings.footer.copyrightText)
              : language === "ar"
                ? "جميع الحقوق محفوظة © طراز للأثاث والمطابخ (TERAZ) 2026. عِش الأناقة."
                : "All Rights Reserved © TERAZ Furniture & Kitchens 2026. Live in Elegance."}
          </p>

          <div className="flex items-center gap-6">
            <Link href="/privacy" className="hover:text-cream transition-colors">
              {language === "ar" ? "سياسة الخصوصية" : "Privacy Policy"}
            </Link>
            <Link href="/terms" className="hover:text-cream transition-colors">
              {language === "ar" ? "الشروط والأحكام" : "Terms & Conditions"}
            </Link>

            {/* Back to top with Circular SVG Progress Ring */}
            <button
              onClick={scrollToTop}
              aria-label={language === "ar" ? "العودة إلى أعلى الصفحة" : "Scroll to top of page"}
              className="relative w-11 h-11 min-h-[44px] min-w-[44px] rounded-full bg-cream/10 border border-gold-light/40 flex items-center justify-center text-gold-light hover:bg-gold-light hover:text-espresso transition-all shadow-md active:scale-95 group"
            >
              <svg className="w-11 h-11 absolute inset-0 -rotate-90 pointer-events-none" viewBox="0 0 36 36">
                <circle
                  cx="18"
                  cy="18"
                  r="16"
                  fill="none"
                  className="stroke-cream/10"
                  strokeWidth="2.5"
                />
                <circle
                  ref={progressCircleRef}
                  cx="18"
                  cy="18"
                  r="16"
                  fill="none"
                  className="stroke-gold transition-all duration-150"
                  strokeWidth="2.5"
                  strokeDasharray="100"
                  strokeDashoffset={100}
                  strokeLinecap="round"
                />
              </svg>
              <ArrowUp className="w-4 h-4 group-hover:-translate-y-0.5 transition-transform" />
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
