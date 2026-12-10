"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Search, Globe, Menu, X, ChevronDown, Sparkles, Phone, MessageCircle } from "lucide-react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { Category } from "@/lib/types";
import { initialCategories } from "@/lib/initial-data";
import { GlobalSearch } from "./GlobalSearch";

const hasRemoteFirebase = Boolean(
  process.env.NEXT_PUBLIC_FIREBASE_API_KEY && process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID
);
import { ScrollProgress } from "../motion/ScrollProgress";
import { useSiteSettings } from "./SiteSettingsProvider";

export function Header() {
  const { language, toggleLanguage, localize } = useLanguage();
  const { settings, categories: serverCategories } = useSiteSettings();
  const pathname = usePathname();
  const shouldReduceMotion = useReducedMotion();
  const [isScrolled, setIsScrolled] = useState(false);
  const [isVisible, setIsVisible] = useState(true);
  const lastScrollYRef = useRef(0);
  const isScrolledRef = useRef(false);
  const isVisibleRef = useRef(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [megaMenuOpen, setMegaMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [categories, setCategories] = useState<Category[]>(serverCategories);

  useEffect(() => {
    setCategories(serverCategories);
  }, [serverCategories]);

  useEffect(() => {
    if (hasRemoteFirebase) return;
    import("@/lib/firebase/firestore-service")
      .then(({ getCategories }) => getCategories())
      .then((cats) =>
        setCategories((prev) => (JSON.stringify(prev) === JSON.stringify(cats) ? prev : cats))
      )
      .catch(() => {});
  }, []);

  useEffect(() => {
    let rafPending = false;
    const syncHeader = () => {
      rafPending = false;
      const currentScrollY = window.scrollY;
      const nextScrolled = currentScrollY > 20;
      if (nextScrolled !== isScrolledRef.current) {
        isScrolledRef.current = nextScrolled;
        setIsScrolled(nextScrolled);
      }

      // Hide on scroll down past hero, show on scroll up (update React state only on boolean flip)
      const nextVisible = !(currentScrollY > 120 && currentScrollY > lastScrollYRef.current);
      if (nextVisible !== isVisibleRef.current) {
        isVisibleRef.current = nextVisible;
        setIsVisible(nextVisible);
      }
      lastScrollYRef.current = currentScrollY;
    };

    const handleScroll = () => {
      if (!rafPending) {
        rafPending = true;
        requestAnimationFrame(syncHeader);
      }
    };

    syncHeader();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Close menus on route change
  useEffect(() => {
    setMobileMenuOpen(false);
    setMegaMenuOpen(false);
  }, [pathname]);

  const navLinks = (settings.navigation?.links || [])
    .filter((l) => l.visible !== false)
    .map((l) => ({
      href: l.href,
      label: localize(l.label),
      highlight: l.highlight,
    }));

  return (
    <>
      <ScrollProgress />
      <header
        className={`fixed top-0 left-0 right-0 z-40 transition-all duration-300 transform ${
          isVisible ? "translate-y-0" : "-translate-y-full"
        } ${
          isScrolled
            ? "bg-cream/95 md:backdrop-blur-md shadow-md py-2.5 border-b border-gold/25"
            : "bg-cream/95 md:bg-cream/90 md:backdrop-blur-md py-3.5 border-b border-gold/15 shadow-sm"
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between">
            {/* Logo */}
            <Link href="/" className="flex items-center gap-3 group shrink-0">
              <div className="relative w-44 sm:w-52 h-12 transition-transform duration-300 group-hover:scale-[1.02]">
                <Image
                  src={settings.logo.full || "/brand/logo-full.svg"}
                  alt={`${localize(settings.brandName)} - TERAZ`}
                  fill
                  priority
                  className="object-contain"
                />
              </div>
            </Link>

            {/* Desktop Navigation */}
            <nav className="hidden lg:flex items-center gap-1.5 xl:gap-2">
              {/* Home */}
              <Link
                href="/"
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                  language === "en" ? "tracking-wide" : ""
                } ${
                  pathname === "/"
                    ? "text-espresso bg-gold/15 font-bold"
                    : "text-espresso/80 hover:text-espresso hover:bg-cream-dark/60"
                }`}
              >
                {language === "ar" ? "الرئيسية" : "Home"}
              </Link>

              {/* Categories with Mega Menu Trigger */}
              <div
                className="relative"
                onMouseEnter={() => setMegaMenuOpen(true)}
                onMouseLeave={() => setMegaMenuOpen(false)}
              >
                <button
                  onClick={() => setMegaMenuOpen(!megaMenuOpen)}
                  aria-expanded={megaMenuOpen}
                  aria-haspopup="true"
                  aria-label={language === "ar" ? "عرض أقسام طراز" : "View disciplines"}
                  className={`flex items-center gap-1 px-3 py-2 min-h-[44px] rounded-full text-xs font-semibold text-espresso/80 hover:text-espresso hover:bg-cream-dark/60 transition-colors ${
                    language === "en" ? "tracking-wide" : ""
                  }`}
                >
                  <span>{language === "ar" ? "أقسامنا الفاخرة" : "Disciplines"}</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-200 ${
                      megaMenuOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {/* Staggered Mega Menu Dropdown */}
                <AnimatePresence>
                  {megaMenuOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 10, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 8, scale: 0.98 }}
                      transition={{ duration: 0.22, ease: "easeOut" }}
                      className="absolute top-full -left-20 rtl:-right-20 mt-2 w-[540px] p-4 bg-espresso text-cream rounded-3xl shadow-2xl border border-gold/40 z-50 overflow-hidden"
                    >
                      <div className="flex items-center justify-between pb-3 border-b border-gold/20 mb-3 px-2">
                        <span
                          className={`text-[11px] font-bold text-gold-light ${
                            language === "en" ? "uppercase tracking-widest" : ""
                          }`}
                        >
                          {language === "ar" ? "التخصصات الرئيسية" : "Signature Disciplines"}
                        </span>
                        <Link
                          href="/categories"
                          className="text-[11px] text-cream/85 hover:text-gold-light transition-colors"
                        >
                          {language === "ar" ? "عرض كافة الأقسام ←" : "View All Categories →"}
                        </Link>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        {categories.map((cat, idx) => (
                          <motion.div
                            key={cat.id}
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: idx * 0.04 }}
                          >
                            <Link
                              href={`/categories/${cat.slug}`}
                              className="group/item flex items-center gap-3 p-2 rounded-2xl hover:bg-cream/10 transition-colors border border-transparent hover:border-gold/20"
                            >
                              <div className="relative w-12 h-12 rounded-xl overflow-hidden shrink-0 border border-gold/30">
                                <Image
                                  src={cat.coverImage}
                                  alt={localize(cat.name)}
                                  fill
                                  className="object-cover group-hover/item:scale-110 transition-transform duration-500"
                                />
                              </div>
                              <div className="overflow-hidden">
                                <span className="text-xs font-bold text-cream group-hover/item:text-gold-light transition-colors block truncate">
                                  {localize(cat.name)}
                                </span>
                                <span className="text-[10px] text-cream/60 block truncate">
                                  {localize(cat.description)}
                                </span>
                              </div>
                            </Link>
                          </motion.div>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Remaining Nav Links */}
              {navLinks.slice(1).map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`px-3 py-2 min-h-[44px] flex items-center rounded-full text-xs font-semibold transition-colors ${
                    language === "en" ? "tracking-wide" : ""
                  } ${
                    pathname === link.href
                      ? "text-espresso bg-gold/15 font-bold"
                      : link.highlight
                      ? "text-gold font-bold bg-gold/10 hover:bg-espresso hover:text-cream"
                      : "text-espresso/80 hover:text-espresso hover:bg-cream-dark/60"
                  }`}
                >
                  {link.label}
                </Link>
              ))}
            </nav>

            {/* Actions: Search, Language, Quote CTA */}
            <div className="flex items-center gap-2 sm:gap-3">
              {/* Search Modal Trigger */}
              <button
                onClick={() => setSearchOpen(true)}
                aria-label={language === "ar" ? "البحث في محتوى الموقع" : "Search website content"}
                className="w-11 h-11 min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-espresso/80 hover:text-espresso hover:bg-cream-dark/60 transition-colors"
              >
                <Search className="w-4 h-4" />
              </button>

              {/* Language Toggle */}
              <button
                onClick={toggleLanguage}
                className="flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-full text-xs font-bold text-espresso border border-gold/30 hover:border-gold hover:bg-gold/10 transition-all"
              >
                <Globe className="w-3.5 h-3.5 text-gold" />
                <span>{language === "ar" ? "EN" : "عربي"}</span>
              </button>

              {/* Quote CTA Button */}
              <Link
                href="/quote"
                className={`group hidden sm:inline-flex items-center gap-2 px-4 py-2 min-h-[44px] rounded-full bg-espresso text-cream font-bold text-xs border border-gold/40 hover:bg-gold-light hover:text-espresso transition-all shadow-md active:scale-95 ${
                  language === "en" ? "uppercase tracking-wider" : ""
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-gold-light group-hover:text-espresso transition-colors" />
                <span>{language === "ar" ? "عرض سعر" : "Quote"}</span>
              </Link>

              {/* Mobile Menu Hamburger */}
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                aria-label={mobileMenuOpen ? (language === "ar" ? "إغلاق القائمة" : "Close menu") : (language === "ar" ? "فتح القائمة الرئيسية" : "Open menu")}
                aria-expanded={mobileMenuOpen}
                className="lg:hidden w-11 h-11 min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-espresso hover:bg-cream-dark/60 transition-colors"
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Full-Screen Mobile Drawer with Staggered Entrance */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-espresso/95 backdrop-blur-xl flex flex-col justify-between p-6 text-cream lg:hidden"
          >
            <div className="flex items-center justify-between pb-6 border-b border-gold/20">
              <div className="relative w-36 h-10">
                <Image
                  src={settings.logo.light || "/brand/logo-light.svg"}
                  alt={localize(settings.brandName)}
                  fill
                  className="object-contain"
                />
              </div>
              <button
                onClick={() => setMobileMenuOpen(false)}
                aria-label={language === "ar" ? "إغلاق القائمة" : "Close navigation menu"}
                className="w-11 h-11 min-h-[44px] min-w-[44px] rounded-full border border-gold-light/40 flex items-center justify-center text-gold-light hover:bg-gold-light hover:text-espresso transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <motion.nav
              initial="hidden"
              animate="visible"
              variants={{
                visible: { transition: { staggerChildren: 0.08 } },
              }}
              className="py-8 space-y-4 text-center overflow-y-auto"
            >
              {[
                { href: "/", label: language === "ar" ? "الرئيسية" : "Home" },
                { href: "/categories", label: language === "ar" ? "أقسامنا الفاخرة" : "Disciplines" },
                { href: "/products", label: language === "ar" ? "كتالوج التصاميم" : "Bespoke Products" },
                { href: "/projects", label: language === "ar" ? "أعمالنا ومشاريعنا" : "Projects" },
                { href: "/configurator", label: language === "ar" ? "صمّم مطبخك تفاعليًا" : "Configurator", highlight: true },
                { href: "/materials", label: language === "ar" ? "الخامات والتشطيبات" : "Materials" },
                { href: "/about", label: language === "ar" ? "من نحن وقصتنا" : "About TERAZ" },
                { href: "/services", label: language === "ar" ? "خدماتنا المتكاملة" : "Services" },
                { href: "/faq", label: language === "ar" ? "الأسئلة الشائعة" : "FAQ" },
                { href: "/contact", label: language === "ar" ? "تواصل معنا" : "Contact" },
              ].map((item, i) => (
                <motion.div
                  key={item.href}
                  variants={{
                    hidden: { opacity: 0, y: 15 },
                    visible: { opacity: 1, y: 0 },
                  }}
                >
                  <Link
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`block py-2 text-lg font-bold transition-colors ${
                      pathname === item.href
                        ? "text-gold-light"
                        : item.highlight
                        ? "text-gold-light font-extrabold"
                        : "text-cream/90 hover:text-gold-light"
                    }`}
                  >
                    {item.label}
                  </Link>
                </motion.div>
              ))}
            </motion.nav>

            <div className="pt-6 border-t border-gold/20 flex flex-col gap-3 text-center">
              <Link
                href="/quote"
                onClick={() => setMobileMenuOpen(false)}
                className={`w-full py-3.5 rounded-full bg-gold-light text-espresso hover:bg-cream font-bold text-xs flex items-center justify-center gap-2 shadow-xl transition-colors ${
                  language === "en" ? "uppercase tracking-wider" : ""
                }`}
              >
                <Sparkles className="w-4 h-4" />
                <span>{language === "ar" ? "طلب مقايسة وعرض سعر مجاني" : "Request Free Quote"}</span>
              </Link>
              <div className="flex items-center justify-center gap-4 pt-2 text-xs text-cream/85">
                <a
                  href={`tel:${settings.contact.phoneInternational || settings.contact.phone}`}
                  className="hover:text-gold-light transition-colors"
                >
                  {settings.contact.phone}
                </a>
                <span>•</span>
                <button onClick={toggleLanguage} className="text-gold-light font-bold">
                  {language === "ar" ? "English Version" : "النسخة العربية"}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Global Search Modal */}
      <GlobalSearch isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
}
