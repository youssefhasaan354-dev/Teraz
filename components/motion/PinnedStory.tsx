"use client";

import React, { useState, useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Sparkles } from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { Category, PageSection } from "@/lib/types";
import { getTickScrollState, scheduleScrollTriggerRefresh, subscribeMotionFrame } from "@/lib/motion-ticker";

interface PinnedStoryProps {
  categories: Category[];
  sectionData?: PageSection["data"];
}

export function PinnedStory({ categories, sectionData }: PinnedStoryProps) {
  const { language, localize } = useLanguage();
  const [activeIndex, setActiveIndex] = useState(0);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia("(max-width: 768px)").matches : false
  );
  const [isReducedMotion, setIsReducedMotion] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia("(prefers-reduced-motion: reduce)").matches : false
  );
  const containerRef = useRef<HTMLDivElement>(null);
  const activeIdxRef = useRef(0);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mobileQuery = window.matchMedia("(max-width: 768px)");

    const checkMedia = () => {
      setIsReducedMotion(motionQuery.matches);
      setIsMobile(mobileQuery.matches);
    };

    checkMedia();
    motionQuery.addEventListener("change", checkMedia);
    mobileQuery.addEventListener("change", checkMedia);

    // Debounced ScrollTrigger recalculation after mount
    scheduleScrollTriggerRefresh(150);

    // On mobile or reduced motion, disable scroll listener
    if (mobileQuery.matches || motionQuery.matches) {
      return () => {
        motionQuery.removeEventListener("change", checkMedia);
        mobileQuery.removeEventListener("change", checkMedia);
      };
    }

    let cachedTopOffset = 0;
    let cachedTotalHeight = 0;
    let lastCheckedY = -1;
    let pendingIdx = -1;

    const measureContainer = () => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      cachedTopOffset = rect.top + window.scrollY;
      cachedTotalHeight = Math.max(1, containerRef.current.offsetHeight - window.innerHeight);
      lastCheckedY = -1;
    };

    const resizeObserver =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(measureContainer) : null;
    resizeObserver?.observe(document.body);

    measureContainer();
    window.addEventListener("resize", measureContainer, { passive: true });

    const unsubscribeTicker = subscribeMotionFrame({
      read: () => {
        if (!containerRef.current || cachedTotalHeight <= 0) return;
        const sy = getTickScrollState().scrollY;
        if (sy === lastCheckedY) return;
        lastCheckedY = sy;
        const currentScroll = sy - cachedTopOffset;
        if (currentScroll >= 0) {
          const progress = Math.min(Math.max(currentScroll / cachedTotalHeight, 0), 0.999);
          const index = Math.floor(progress * categories.length);
          if (index !== activeIdxRef.current) {
            pendingIdx = index;
          }
        }
      },
      write: () => {
        if (pendingIdx >= 0 && pendingIdx !== activeIdxRef.current) {
          activeIdxRef.current = pendingIdx;
          setActiveIndex(pendingIdx);
        }
        pendingIdx = -1;
      },
    });

    return () => {
      resizeObserver?.disconnect();
      unsubscribeTicker();
      window.removeEventListener("resize", measureContainer);
      motionQuery.removeEventListener("change", checkMedia);
      mobileQuery.removeEventListener("change", checkMedia);
    };
  }, [categories.length]);

  if (!categories || categories.length === 0) return null;

  const currentCategory = categories[activeIndex] || categories[0];

  return (
    <div
      ref={containerRef}
      data-motion-component="PinnedStory"
      data-active-index={activeIndex}
      className="relative w-full bg-espresso"
      style={{
        height: isMobile || isReducedMotion ? "auto" : `${categories.length * 70}vh`,
      }}
    >
      {/* Sticky Viewport on Desktop; Clean section on Mobile */}
      <div
        className={`${isMobile || isReducedMotion
            ? "relative py-16"
            : "sticky top-0 h-screen"
          } w-full flex items-center justify-center overflow-hidden bg-espresso text-cream`}
      >
        {/* Background Image Crossfade */}
        <div className="absolute inset-0 z-0">
          {categories.map((cat, idx) => (
            <div
              key={cat.id}
              className={`absolute inset-0 transition-opacity duration-700 ease-out ${idx === activeIndex
                  ? "opacity-35 scale-100"
                  : "opacity-0 scale-105 pointer-events-none"
                }`}
            >
              <Image
                src={cat.coverImage}
                alt={localize(cat.name)}
                fill
                priority={idx === 0}
                className="object-cover"
              />
            </div>
          ))}
          <div className="absolute inset-0 bg-gradient-to-t from-espresso via-espresso/70 to-espresso/40" />
        </div>

        {/* Foreground Content Card */}
        <div className="relative z-10 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Text & Steps Column */}
          <div className="lg:col-span-6 space-y-6">
            {/* Progress Step Pills */}
            <div className="flex items-center gap-2">
              {categories.map((cat, idx) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  className="py-3 px-1 min-h-[44px] flex items-center justify-center focus:outline-none"
                  aria-label={`Jump to ${localize(cat.name)}`}
                >
                  <span
                    className={`h-2 rounded-full transition-all duration-300 block ${idx === activeIndex
                        ? "w-10 bg-gold"
                        : "w-3 bg-cream/30 hover:bg-cream/60"
                      }`}
                  />
                </button>
              ))}
              <span className="text-xs font-semibold text-gold-light ms-2">
                0{activeIndex + 1} / 0{categories.length}
              </span>
            </div>

            {/* Discipline Tag */}
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-gold/20 text-gold-light text-xs font-bold border border-gold/40">
              <Sparkles className="w-3.5 h-3.5 text-gold" />
              <span>
                {(sectionData?.heading && localize(sectionData.heading)) ||
                  (language === "ar"
                    ? "تخصصات طِراز الاستثنائية"
                    : "TERAZ Signature Craft")}
              </span>
            </div>

            {/* Category Title */}
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-cream">
              {localize(currentCategory.name)}
            </h2>

            {/* Category Description */}
            <p className="text-sm sm:text-base text-cream/80 leading-relaxed max-w-xl">
              {localize(currentCategory.description)}
            </p>

            {/* Subcategories Tags */}
            {currentCategory.subcategories &&
              currentCategory.subcategories.length > 0 && (
                <div className="space-y-2">
                  <span className="text-xs uppercase tracking-wider text-gold-light/90 block font-semibold">
                    {language === "ar"
                      ? "أبرز التشطيبات والخيارات:"
                      : "Key Finishes & Options:"}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {currentCategory.subcategories.map((sub) => (
                      <span
                        key={sub.id}
                        className="px-3 py-1 rounded-lg bg-cream/10 border border-cream/20 text-xs font-medium text-cream/90"
                      >
                        {localize(sub.name)}
                      </span>
                    ))}
                  </div>
                </div>
              )}

            {/* Actions */}
            <div className="pt-2 flex flex-wrap items-center gap-4">
              <Link
                href={`/categories/${currentCategory.slug}`}
                className="px-6 py-3 rounded-full bg-gold text-espresso font-bold text-xs uppercase tracking-wider hover:bg-gold-light transition-all flex items-center gap-2 shadow-lg"
              >
                <span>
                  {language === "ar" ? "استكشف التشكيلة الكاملة" : "Explore Collection"}
                </span>
                <span>{language === "ar" ? "←" : "→"}</span>
              </Link>

              <Link
                href={`/quote?service=${currentCategory.slug}`}
                className="px-5 py-3 rounded-full bg-transparent text-cream hover:text-gold border border-gold/40 text-xs font-bold transition-all"
              >
                {language === "ar" ? "اطلب مقايسة خاصة" : "Request Custom Quote"}
              </Link>
            </div>
          </div>

          {/* Interactive Feature Visual Card */}
          <div className="lg:col-span-6 flex flex-col rounded-3xl overflow-hidden border-2 border-gold-light/30 shadow-2xl bg-espresso">
            <div className="relative aspect-[4/3] w-full overflow-hidden">
              <Image
                src={currentCategory.coverImage}
                alt={localize(currentCategory.name)}
                fill
                className="object-cover transition-transform duration-700 hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-espresso/60 via-transparent to-transparent pointer-events-none" />
            </div>
            <div className="px-5 py-3.5 bg-espresso/95 border-t border-gold-light/20 flex items-center justify-between text-xs text-cream">
              <span className="font-medium text-gold-light">
                {language === "ar"
                  ? "تصنيع بالطلب وتوريد لكافة المحافظات"
                  : "Custom Built & Installed Nationwide"}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
