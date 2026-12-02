"use client";

import React, { useEffect, useRef, useState, useCallback, useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronDown, ArrowLeft, ArrowRight, Sparkles } from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { ScrollSequenceManifest, SequenceOverlay } from "@/lib/types";
import { MOTION_CONFIG, getChapterScrollLengthVh } from "@/lib/motion-config";

// Global Sequence Cache with LRU disposal (Max 6 active sequences decoded in memory)
type FrameCache = {
  frames: Map<number, ImageBitmap | HTMLImageElement>;
  lastAccess: number;
};
const globalSequenceCache = new Map<string, FrameCache>();
const MAX_ACTIVE_SEQUENCES = 6;

function touchSequenceCache(id: string): FrameCache {
  let entry = globalSequenceCache.get(id);
  if (!entry) {
    // If over limit, evict oldest
    if (globalSequenceCache.size >= MAX_ACTIVE_SEQUENCES) {
      let oldestId: string | null = null;
      let oldestTime = Infinity;
      globalSequenceCache.forEach((val, key) => {
        if (val.lastAccess < oldestTime) {
          oldestTime = val.lastAccess;
          oldestId = key;
        }
      });
      if (oldestId) {
        const evicted = globalSequenceCache.get(oldestId);
        if (evicted) {
          evicted.frames.forEach((bitmap) => {
            if ("close" in bitmap && typeof (bitmap as any).close === "function") {
              (bitmap as ImageBitmap).close();
            }
          });
        }
        globalSequenceCache.delete(oldestId);
      }
    }
    entry = { frames: new Map(), lastAccess: Date.now() };
    globalSequenceCache.set(id, entry);
  } else {
    entry.lastAccess = Date.now();
  }
  return entry;
}

interface ScrollVideoSectionProps {
  manifest: ScrollSequenceManifest;
  priority?: boolean; // True for hero above-the-fold
  className?: string;
  onProgress?: (progress: number) => void;
}

function computeOverlayVisualState(
  progress: number,
  start: number,
  end: number,
  isInitialVisible: boolean
): { opacity: number; translateYOffset: number; active: boolean } {
  if (progress < start || progress > end) {
    return { opacity: 0, translateYOffset: 10, active: false };
  }

  const overlayCfg = MOTION_CONFIG.scrollVideo.overlay;
  const span = Math.max(overlayCfg.minSpan, end - start);
  const edge = Math.min(overlayCfg.maxEdgeFade, span * overlayCfg.edgeRatioOfSpan);

  // Edge fade-in (skipped if this overlay sits at progress 0.00 so hero text shows on load)
  if (!isInitialVisible && progress < start + edge) {
    const t = Math.max(0, Math.min(1, (progress - start) / edge));
    return {
      opacity: t,
      translateYOffset: (1 - t) * overlayCfg.enterTranslateY,
      active: t > overlayCfg.activeOpacityThreshold,
    };
  }

  // Edge fade-out
  if (progress > end - edge) {
    const t = Math.max(0, Math.min(1, (end - progress) / edge));
    return {
      opacity: t,
      translateYOffset: (1 - t) * overlayCfg.exitTranslateY,
      active: t > overlayCfg.activeOpacityThreshold,
    };
  }

  // Long static HOLD plateau (>= 56% of the overlay's progress window; well above 35%)
  return { opacity: 1, translateYOffset: 0, active: true };
}

export function ScrollVideoSection({
  manifest,
  priority = false,
  className = "",
  onProgress,
}: ScrollVideoSectionProps) {
  const { language, localize } = useLanguage();
  const isRtl = language === "ar";

  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const triggerRef = useRef<any>(null);

  const [isMobile, setIsMobile] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [inProximity, setInProximity] = useState(priority);
  const [loadedCount, setLoadedCount] = useState(0);
  const [posterHidden, setPosterHidden] = useState(false);
  const [currentProgress, setCurrentProgress] = useState(0);

  // Derive active settings based on viewport
  const totalFrames = useMemo(() => {
    return isMobile ? manifest.mobile.frameCount : manifest.frameCount;
  }, [isMobile, manifest]);

  const framePattern = useMemo(() => {
    return isMobile ? manifest.mobile.pattern : manifest.pattern;
  }, [isMobile, manifest]);

  // Construct frame URL from pattern
  const getFrameUrl = useCallback(
    (index: number) => {
      const paddedIndex = String(index).padStart(3, "0");
      return framePattern.replace("%03d", paddedIndex);
    },
    [framePattern]
  );

  // Check Reduced Motion & Mobile Viewport
  useEffect(() => {
    if (typeof window === "undefined") return;

    const mediaMobile = window.matchMedia("(max-width: 768px)");
    setIsMobile(mediaMobile.matches);

    const mediaReduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const hasSaveData = (navigator as any)?.connection?.saveData === true;
    setReducedMotion(mediaReduced.matches || hasSaveData);

    const handleMobileChange = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    const handleReducedChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);

    mediaMobile.addEventListener("change", handleMobileChange);
    mediaReduced.addEventListener("change", handleReducedChange);

    return () => {
      mediaMobile.removeEventListener("change", handleMobileChange);
      mediaReduced.removeEventListener("change", handleReducedChange);
    };
  }, []);

  // Proximity Observer (Loads sequence when within 1.5 viewports)
  useEffect(() => {
    if (priority || inProximity) return;
    const container = containerRef.current;
    if (!container) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const [entry] = entries;
        if (entry.isIntersecting) {
          setInProximity(true);
          observer.disconnect();
        }
      },
      { rootMargin: "150% 0px 150% 0px", threshold: 0 }
    );

    observer.observe(container);
    return () => observer.disconnect();
  }, [priority, inProximity]);

  // Frame Loading Pipeline
  const loadSingleFrame = useCallback(
    async (index: number): Promise<ImageBitmap | HTMLImageElement | null> => {
      const cache = touchSequenceCache(manifest.id);
      if (cache.frames.has(index)) {
        return cache.frames.get(index)!;
      }

      const url = getFrameUrl(index);
      try {
        if ("createImageBitmap" in window && typeof createImageBitmap === "function") {
          const res = await fetch(url);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const blob = await res.blob();
          const bitmap = await createImageBitmap(blob);
          cache.frames.set(index, bitmap);
          return bitmap;
        } else {
          return new Promise((resolve) => {
            const img = new window.Image();
            img.crossOrigin = "anonymous";
            img.onload = () => {
              cache.frames.set(index, img);
              resolve(img);
            };
            img.onerror = () => resolve(null);
            img.src = url;
          });
        }
      } catch (err) {
        return null;
      }
    },
    [getFrameUrl, manifest.id]
  );

  // Progressive frame streaming:
  // 1. Eagerly load initial frames (deferred on priority hero so LCP finishes with 0 contention)
  // 2. Stream remaining frames in batches via requestIdleCallback / microtasks
  useEffect(() => {
    if (!inProximity || reducedMotion) return;

    let isCancelled = false;
    const cache = touchSequenceCache(manifest.id);

    const startStreaming = () => {
      if (isCancelled) return;
      const eagerCount = isMobile ? (priority ? 2 : 4) : Math.min(8, totalFrames);
      const eagerPromises: Promise<any>[] = [];

      for (let i = 1; i <= eagerCount; i++) {
        if (!cache.frames.has(i)) {
          eagerPromises.push(loadSingleFrame(i));
        }
      }

      Promise.all(eagerPromises).then(() => {
        if (isCancelled) return;
        setLoadedCount(cache.frames.size);

        // Stream the rest gradually
        let nextIndex = eagerCount + 1;
        const loadNextBatch = () => {
          if (isCancelled || nextIndex > totalFrames) return;

          const batchSize = isMobile ? 3 : 5;
          const batchPromises: Promise<any>[] = [];
          for (let b = 0; b < batchSize && nextIndex <= totalFrames; b++, nextIndex++) {
            if (!cache.frames.has(nextIndex)) {
              batchPromises.push(loadSingleFrame(nextIndex));
            }
          }

          Promise.all(batchPromises).then(() => {
            if (isCancelled) return;
            setLoadedCount(cache.frames.size);
            if (nextIndex <= totalFrames) {
              if ("requestIdleCallback" in window) {
                (window as any).requestIdleCallback(() => loadNextBatch(), { timeout: 350 });
              } else {
                setTimeout(loadNextBatch, 80);
              }
            }
          });
        };

        if ("requestIdleCallback" in window) {
          (window as any).requestIdleCallback(() => loadNextBatch(), { timeout: 350 });
        } else {
          setTimeout(loadNextBatch, 80);
        }
      });
    };

    // If hero priority, wait for first scroll or 1.5s idle to ensure LCP is 100% unblocked
    if (priority) {
      let idleTimer: any = null;
      const scrollHandler = () => {
        window.removeEventListener("scroll", scrollHandler);
        if (idleTimer) clearTimeout(idleTimer);
        startStreaming();
      };
      window.addEventListener("scroll", scrollHandler, { passive: true, once: true });
      idleTimer = setTimeout(() => {
        window.removeEventListener("scroll", scrollHandler);
        startStreaming();
      }, 1500);

      return () => {
        isCancelled = true;
        window.removeEventListener("scroll", scrollHandler);
        if (idleTimer) clearTimeout(idleTimer);
      };
    } else {
      startStreaming();
      return () => {
        isCancelled = true;
      };
    }
  }, [inProximity, reducedMotion, totalFrames, loadSingleFrame, manifest.id, isMobile, priority]);

  // Canvas Drawing & ScrollTrigger Scrubbing Engine
  useEffect(() => {
    if (reducedMotion || !inProximity || typeof window === "undefined") return;

    let ctx: CanvasRenderingContext2D | null = null;
    let rafId: number | null = null;
    let targetProgress = 0;
    let lerpedProgress = 0;
    let lastDrawnFrameIndex = -1;
    let isMounted = true;

    const canvas = canvasRef.current;
    if (!canvas) return;
    ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    // Nearest loaded frame finder (guarantees zero blank canvas frames)
    const findNearestLoadedFrame = (targetIndex: number) => {
      const cache = touchSequenceCache(manifest.id);
      if (cache.frames.has(targetIndex)) {
        return cache.frames.get(targetIndex)!;
      }
      // Outward search
      for (let offset = 1; offset < totalFrames; offset++) {
        const left = targetIndex - offset;
        const right = targetIndex + offset;
        if (left >= 1 && cache.frames.has(left)) return cache.frames.get(left)!;
        if (right <= totalFrames && cache.frames.has(right)) return cache.frames.get(right)!;
      }
      return null;
    };

    // Render Canvas Cover Fit
    const drawFrame = (frame: ImageBitmap | HTMLImageElement) => {
      if (!ctx || !canvas) return;
      try {
        const cw = canvas.width;
        const ch = canvas.height;
        const fw = frame.width;
        const fh = frame.height;

        const hRatio = cw / fw;
        const vRatio = ch / fh;
        const ratio = Math.max(hRatio, vRatio);
        const shiftX = (cw - fw * ratio) / 2;
        const shiftY = (ch - fh * ratio) / 2;

        ctx.drawImage(frame, 0, 0, fw, fh, shiftX, shiftY, fw * ratio, fh * ratio);
      } catch (err) {
        // Frame might have been closed or invalid, silently ignore
      }
    };

    // Animation Loop with Centralized Luxury Damping
    const { frameDamping, frameEpsilon } = MOTION_CONFIG.scrollVideo;
    const renderLoop = () => {
      if (!isMounted) return;

      const diff = targetProgress - lerpedProgress;
      if (Math.abs(diff) > frameEpsilon) {
        lerpedProgress += diff * frameDamping;
      } else {
        lerpedProgress = targetProgress;
      }

      // Calculate frame index (1 to totalFrames)
      const targetFrame = Math.max(1, Math.min(totalFrames, Math.round(lerpedProgress * (totalFrames - 1)) + 1));

      if (targetFrame !== lastDrawnFrameIndex) {
        const frame = findNearestLoadedFrame(targetFrame);
        if (frame) {
          drawFrame(frame);
          lastDrawnFrameIndex = targetFrame;
          if (!posterHidden) setPosterHidden(true);
        } else {
          // Immediately fetch the missing frame so it renders quickly
          loadSingleFrame(targetFrame).then((f) => {
            if (f && isMounted) {
              drawFrame(f);
              lastDrawnFrameIndex = targetFrame;
              if (!posterHidden) setPosterHidden(true);
            }
          });
        }
      }

      rafId = requestAnimationFrame(renderLoop);
    };

    // Handle High-DPI Canvas Resizing
    const resizeCanvas = () => {
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      lastDrawnFrameIndex = -1; // force redraw
    };

    resizeCanvas();
    window.addEventListener("resize", resizeCanvas, { passive: true });
    rafId = requestAnimationFrame(renderLoop);

    // Dynamic import GSAP and ScrollTrigger
    let stInstance: any = null;
    Promise.all([import("gsap"), import("gsap/ScrollTrigger")]).then(([gsapMod, stMod]) => {
      if (!isMounted || !containerRef.current) return;
      const gsap = gsapMod.default || gsapMod;
      const ScrollTrigger = stMod.ScrollTrigger;
      gsap.registerPlugin(ScrollTrigger);

      const targetVh = getChapterScrollLengthVh(
        manifest.id,
        isMobile,
        manifest.scrollLengthVh,
        manifest.assignedTo === "home_hero"
      );
      const { scrub, snap: snapCfg } = MOTION_CONFIG.scrollVideo;

      stInstance = ScrollTrigger.create({
        trigger: containerRef.current,
        start: "top top",
        end: () => `+=${Math.round((window.innerHeight * targetVh) / 100)}`,
        pin: true,
        pinSpacing: true,
        invalidateOnRefresh: true,
        scrub,
        anticipatePin: 1,
        snap: {
          snapTo: (value: number) => {
            if (value > 0 && value < snapCfg.startSnapBelow) return 0;
            if (value >= snapCfg.ctaZoneStart && value <= snapCfg.ctaZoneEnd) return snapCfg.ctaStopProgress;
            if (value > snapCfg.endSnapAbove && value < 1) return 1;
            return value;
          },
          duration: { min: snapCfg.durationMin, max: snapCfg.durationMax },
          delay: snapCfg.delay,
          ease: snapCfg.ease,
          inertia: false,
        },
        onUpdate: (self: any) => {
          if (!isMounted) return;
          targetProgress = self.progress;
          setCurrentProgress(self.progress);
          if (onProgress) onProgress(self.progress);
        },
      });

      triggerRef.current = stInstance;
      requestAnimationFrame(() => {
        if (isMounted) ScrollTrigger.refresh();
      });
    });

    return () => {
      isMounted = false;
      window.removeEventListener("resize", resizeCanvas);
      if (rafId) cancelAnimationFrame(rafId);
      if (stInstance) stInstance.kill(true);
    };
  }, [reducedMotion, inProximity, manifest, totalFrames, posterHidden, onProgress, isMobile, loadSingleFrame]);

  // Reduced motion / Fallback still layout
  if (reducedMotion || (isMobile && manifest.mobileMode === "still")) {
    return (
      <section
        ref={containerRef}
        aria-label={localize(manifest.title)}
        className={`relative w-full min-h-[90vh] flex items-center justify-center overflow-hidden bg-espresso text-cream ${className}`}
      >
        <div className="absolute inset-0 z-0">
          <Image
            src={manifest.poster}
            alt={localize(manifest.title)}
            fill
            priority={priority}
            unoptimized={true}
            className="object-cover opacity-60"
            sizes="100vw"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-espresso via-espresso/50 to-transparent" />
        </div>

        <div className="relative z-10 max-w-5xl mx-auto px-6 py-24 text-center">
          {manifest.chapterNumber && (
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-gold/15 border border-gold/30 text-gold text-xs font-semibold mb-6">
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                {isRtl ? `الفصل ${manifest.chapterNumber}` : `Chapter ${manifest.chapterNumber}`}
              </span>
            </div>
          )}
          {priority ? (
            <h1 className="text-3xl md:text-5xl lg:text-6xl font-serif font-bold text-cream mb-6 leading-tight">
              {localize(manifest.title)}
            </h1>
          ) : (
            <h2 className="text-3xl md:text-5xl lg:text-6xl font-serif font-bold text-cream mb-6 leading-tight">
              {localize(manifest.title)}
            </h2>
          )}
          {manifest.subtitle && (
            <p className="text-base md:text-xl text-cream/80 max-w-2xl mx-auto mb-8 font-sans">
              {localize(manifest.subtitle)}
            </p>
          )}
          <div className="flex flex-wrap justify-center gap-4">
            <Link
              href="/quote"
              className="inline-flex items-center gap-2 px-8 py-3.5 rounded-full bg-gold hover:bg-gold-light text-espresso font-bold transition-all shadow-lg hover:scale-105"
            >
              <span>{isRtl ? "طلب مقايسة" : "Request a Quote"}</span>
              {isRtl ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-screen overflow-hidden bg-espresso select-none ${className}`}
      aria-label={localize(manifest.title)}
    >
      {/* 1. Hardware Accelerated Pinned Canvas */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover z-0 block pointer-events-none"
      />

      {/* 2. Priority Poster Image (Prevents any flash of unpainted canvas and serves LCP) */}
      <div
        className={`absolute inset-0 z-10 transition-opacity duration-700 pointer-events-none ${
          posterHidden ? "opacity-0 invisible" : "opacity-100 visible"
        }`}
      >
        <Image
          src={manifest.poster}
          alt={localize(manifest.title)}
          fill
          priority={priority}
          unoptimized={true}
          className="object-cover"
          sizes="100vw"
        />
      </div>

      {/* 3. Luxury Espresso Vignette & Gradient Scrim */}
      <div className="absolute inset-0 z-20 pointer-events-none bg-gradient-to-t from-espresso/90 via-espresso/30 to-espresso/65" />
      <div className="absolute inset-0 z-20 pointer-events-none bg-radial-vignette opacity-60" />

      {/* 4. Architectural Chapter HUD & Progress Bar */}
      <div className="absolute top-20 sm:top-24 md:top-28 inset-x-0 z-30 px-3 sm:px-6 md:px-12 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        {manifest.chapterNumber && (
          <div
            className={`inline-flex items-center gap-2 max-w-[62vw] sm:max-w-none px-3 sm:px-3.5 py-1.5 rounded-full bg-espresso/85 backdrop-blur-md border border-gold-light/35 text-gold-light text-xs font-bold shadow-lg ${
              !isRtl ? "tracking-wider uppercase" : ""
            }`}
          >
            <Sparkles className="w-3 h-3 text-gold-light shrink-0" />
            <span className="shrink-0">{isRtl ? `فصل ${manifest.chapterNumber}` : `CH ${manifest.chapterNumber}`}</span>
            <span className="text-gold-light/40 shrink-0">•</span>
            <span className="text-cream/95 font-medium truncate">{localize(manifest.title)}</span>
          </div>
        )}

        {/* Minimalist Gold Scrollytelling Progress Hairline */}
        <div className="flex items-center gap-2.5 sm:gap-3 px-2.5 sm:px-3 py-1.5 rounded-full bg-espresso/80 backdrop-blur-md border border-gold-light/25 shadow-md shrink-0">
          <div className="w-14 sm:w-20 md:w-32 h-[2px] bg-cream/20 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-gold-accent to-gold-light transition-all duration-75 ease-out rounded-full"
              style={{ width: `${Math.round(currentProgress * 100)}%` }}
            />
          </div>
          <span className="text-[11px] font-mono text-gold-light font-bold">
            {String(Math.round(currentProgress * 100)).padStart(2, "0")}%
          </span>
        </div>
      </div>

      {/* 5. Progress-Synced Text Overlays (Hold-Static, Zero Overlap) */}
      <div className="absolute inset-0 z-30 pointer-events-none flex flex-col justify-center pt-28 pb-28 sm:pt-28 sm:pb-24 px-4 sm:px-6 md:px-16 lg:px-24">
        {manifest.overlays.map((overlay, idx) => {
          const { opacity, translateYOffset, active } = computeOverlayVisualState(
            currentProgress,
            overlay.progressStart,
            overlay.progressEnd,
            idx === 0 && overlay.progressStart <= 0.02
          );

          // Position styles
          const positionClass =
            overlay.position === "center"
              ? "items-center text-center max-w-3xl mx-auto"
              : overlay.position === "center-right"
              ? isRtl
                ? "items-start text-start max-w-xl ms-0 me-auto"
                : "items-start text-start max-w-xl me-0 ms-auto"
              : overlay.position === "center-left"
              ? isRtl
                ? "items-start text-start max-w-xl me-0 ms-auto"
                : "items-start text-start max-w-xl ms-0 me-auto"
              : "items-center text-center max-w-2xl mx-auto";

          return (
            <div
              key={overlay.id}
              aria-hidden={!active}
              style={{
                opacity,
                transform: `translate3d(0, calc(-50% + ${translateYOffset}px), 0)`,
                visibility: opacity > 0.01 ? "visible" : "hidden",
              }}
              className={`absolute inset-x-4 sm:inset-x-6 md:inset-x-16 lg:inset-x-24 top-[48%] sm:top-1/2 flex flex-col ${positionClass} ${
                active ? "pointer-events-auto" : "pointer-events-none"
              }`}
            >
              <div
                className={`bg-espresso/75 backdrop-blur-md border border-gold-light/25 rounded-3xl px-5 py-5 sm:px-9 sm:py-8 shadow-2xl max-w-full flex flex-col gap-3.5 ${
                  overlay.position === "center" || !overlay.position
                    ? "items-center text-center"
                    : "items-start text-start"
                }`}
              >
                {overlay.badge && (
                  <div
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gold-light/15 border border-gold-light/40 text-gold-light text-xs font-semibold shadow-sm ${
                      isRtl ? "font-accent text-sm" : "uppercase tracking-wider"
                    }`}
                  >
                    <Sparkles className="w-3 h-3 shrink-0" />
                    <span>{localize(overlay.badge)}</span>
                  </div>
                )}

                {priority && idx === 0 ? (
                  <h1
                    className={`hero-display-h1 font-serif font-bold text-cream drop-shadow-md ${
                      isRtl ? "!leading-[1.35]" : "!leading-[1.15]"
                    }`}
                  >
                    {localize(overlay.headline)}
                  </h1>
                ) : (
                  <h2
                    className={`text-[clamp(1.65rem,3.8vw,3.25rem)] font-serif font-bold text-cream drop-shadow-md ${
                      isRtl ? "leading-[1.35]" : "leading-[1.15]"
                    }`}
                  >
                    {localize(overlay.headline)}
                  </h2>
                )}

                {overlay.description && (
                  <p
                    className={`prose-measure text-sm sm:text-base md:text-lg text-cream/90 font-sans ${
                      isRtl ? "leading-[1.8]" : "leading-[1.65]"
                    }`}
                  >
                    {localize(overlay.description)}
                  </p>
                )}

                {overlay.ctaText && overlay.ctaLink && (
                  <div className="pt-1">
                    <Link
                      href={overlay.ctaLink}
                      className="inline-flex items-center gap-3 px-7 py-3.5 sm:px-8 sm:py-4 rounded-full bg-gold-light hover:bg-cream text-espresso font-bold text-sm md:text-base shadow-xl hover:shadow-gold/20 hover:scale-105 transition-all duration-300 pointer-events-auto"
                    >
                      <span>{localize(overlay.ctaText)}</span>
                      {isRtl ? <ArrowLeft className="w-4 h-4 shrink-0" /> : <ArrowRight className="w-4 h-4 shrink-0" />}
                    </Link>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* 6. Subtle Scroll-Down Cue (Opposite FloatingActions on mobile/tablet, centered on desktop) */}
      <div
        className={`absolute bottom-5 sm:bottom-6 z-30 flex flex-col transition-opacity duration-500 pointer-events-none ${
          isRtl
            ? "right-3 sm:right-6 items-end xl:inset-x-0 xl:items-center"
            : "left-3 sm:left-6 items-start xl:inset-x-0 xl:items-center"
        } ${currentProgress < 0.12 ? "opacity-95" : "opacity-0"}`}
      >
        <div className="inline-flex flex-col items-center gap-0.5 px-3 sm:px-4 py-1.5 sm:py-2 rounded-full bg-espresso/85 backdrop-blur-md border border-gold-light/25 text-gold-light shadow-lg">
          <span className={`text-[10px] sm:text-[11px] font-medium ${!isRtl ? "tracking-widest uppercase" : ""}`}>
            {isRtl ? "مرر للاستكشاف" : "Scroll to Explore"}
          </span>
          <ChevronDown className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-gold-light animate-bounce" />
        </div>
      </div>
    </div>
  );
}
