"use client";

import React, { createContext, useContext, useEffect, useState, useRef } from "react";
import { usePathname } from "next/navigation";
import type Lenis from "lenis";
import { MOTION_CONFIG } from "@/lib/motion-config";
import {
  setExternalTickerActive,
  tickMotionSubscribers,
  scheduleScrollTriggerRefresh,
  scheduleAfterFirstFrameIdle,
} from "@/lib/motion-ticker";
import { updateMotionEngineDebug } from "@/lib/motion-debug";
import { MotionDebugOverlay } from "./MotionDebugOverlay";

interface SmoothScrollContextType {
  lenis: Lenis | null;
  isReducedMotion: boolean;
  isMobile: boolean;
  scrollTo: (target: string | number | HTMLElement, options?: any) => void;
}

const SmoothScrollContext = createContext<SmoothScrollContextType>({
  lenis: null,
  isReducedMotion: false,
  isMobile: false,
  scrollTo: () => { },
});

export const useLenis = () => useContext(SmoothScrollContext);

export function SmoothScrollProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [lenis, setLenis] = useState<Lenis | null>(null);
  const [isReducedMotion, setIsReducedMotion] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // Detect accessibility preferences and device viewport
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mobileQuery = window.matchMedia("(max-width: 768px)");

    const updateMedia = () => {
      setIsReducedMotion(motionQuery.matches);
      setIsMobile(mobileQuery.matches);
      updateMotionEngineDebug({
        isReducedMotion: motionQuery.matches,
        isMobile: mobileQuery.matches,
      });
    };

    updateMedia();
    motionQuery.addEventListener("change", updateMedia);
    mobileQuery.addEventListener("change", updateMedia);

    // If reduced motion is requested, skip Lenis & GSAP tickers to respect user accessibility
    if (motionQuery.matches) {
      return () => {
        motionQuery.removeEventListener("change", updateMedia);
        mobileQuery.removeEventListener("change", updateMedia);
      };
    }

    let instance: any = null;
    let tickerCallback: any = null;
    let gsapRef: any = null;
    let resizeObserver: ResizeObserver | null = null;
    let loadHandler: (() => void) | null = null;
    let disposed = false;

    const isTouchMobile = mobileQuery.matches;
    let cancelIdleSchedule: (() => void) | null = null;

    const bootstrapMotionEngine = () => {
      if (disposed) return;

      const loaders: Promise<any>[] = [
        import("gsap"),
        import("gsap/ScrollTrigger"),
        isTouchMobile ? Promise.resolve(null) : import("lenis"),
      ];

      Promise.all(loaders).then(([{ gsap }, { ScrollTrigger }, lenisMod]) => {
        if (disposed) return;
        gsap.registerPlugin(ScrollTrigger);
        gsapRef = gsap;
        let hasLenis = false;

        if (!isTouchMobile && lenisMod?.default) {
          const LenisClass = lenisMod.default;
          instance = new LenisClass({
            lerp: MOTION_CONFIG.lenis.lerp,
            orientation: "vertical",
            gestureOrientation: "vertical",
            smoothWheel: MOTION_CONFIG.lenis.smoothWheel,
            wheelMultiplier: MOTION_CONFIG.lenis.wheelMultiplier,
            touchMultiplier: MOTION_CONFIG.lenis.touchMultiplier,
            infinite: false,
          });

          // Sync any pre-init scroll offset cleanly with zero jump
          if (window.scrollY > 0) {
            instance.scrollTo(window.scrollY, { immediate: true });
          }

          lenisRef.current = instance;
          setLenis(instance);
          instance.on("scroll", ScrollTrigger.update);
          hasLenis = true;
        }

        let longFramesCount = 0;
        let lastDebugUpdateAt = 0;
        updateMotionEngineDebug({
          lenisInitialized: hasLenis,
          scrollTriggerInitialized: true,
          scrollTriggerCount: ScrollTrigger.getAll().length,
          longFramesCount: 0,
        });

        let lastTickTime = performance.now();
        tickerCallback = (time: number) => {
          const now = performance.now();
          const rawDt = lastTickTime > 0 ? now - lastTickTime : 16.67;
          if (rawDt > 25) {
            longFramesCount += 1;
          }
          const dtMs = Math.min(Math.max(rawDt, 4), 50);
          lastTickTime = now;
          if (instance) {
            instance.raf(time * 1000);
          }
          tickMotionSubscribers(dtMs, now);
          if (now - lastDebugUpdateAt >= 200) {
            lastDebugUpdateAt = now;
            updateMotionEngineDebug({
              scrollTriggerCount: ScrollTrigger.getAll().length,
              longFramesCount,
            });
          }
        };

        setExternalTickerActive(true);
        gsap.ticker.add(tickerCallback);
        gsap.ticker.lagSmoothing(0);

        const handleBodyLayout = () => scheduleScrollTriggerRefresh(180);

        if (typeof ResizeObserver !== "undefined") {
          resizeObserver = new ResizeObserver(handleBodyLayout);
          resizeObserver.observe(document.body);
        }

        loadHandler = handleBodyLayout;
        window.addEventListener("load", loadHandler);
      });
    };

    // On desktop, start Lenis + GSAP immediately before first scroll interaction so there is zero
    // native-to-Lenis switchover jump; on mobile keep idle deferral for fast hydration/LCP.
    if (!isTouchMobile) {
      bootstrapMotionEngine();
    } else {
      cancelIdleSchedule = scheduleAfterFirstFrameIdle(bootstrapMotionEngine, 1600);
    }

    return () => {
      disposed = true;
      cancelIdleSchedule?.();
      motionQuery.removeEventListener("change", updateMedia);
      mobileQuery.removeEventListener("change", updateMedia);
      if (resizeObserver) resizeObserver.disconnect();
      if (loadHandler) window.removeEventListener("load", loadHandler);
      setExternalTickerActive(false);
      updateMotionEngineDebug({
        lenisInitialized: false,
        scrollTriggerInitialized: false,
      });
      if (gsapRef && tickerCallback) {
        gsapRef.ticker.remove(tickerCallback);
      }
      if (instance) {
        instance.destroy();
        lenisRef.current = null;
        setLenis(null);
      }
    };
  }, []);

  // Reset scroll and recalculate ScrollTrigger positions on route transition
  useEffect(() => {
    if (lenisRef.current) {
      lenisRef.current.scrollTo(0, { immediate: true });
      scheduleScrollTriggerRefresh(120);
    } else if (typeof window !== "undefined") {
      window.scrollTo(0, 0);
      scheduleScrollTriggerRefresh(120);
    }
  }, [pathname]);

  const scrollTo = (target: string | number | HTMLElement, options?: any) => {
    if (lenisRef.current) {
      lenisRef.current.scrollTo(target, options);
    } else if (typeof window !== "undefined") {
      if (typeof target === "number") {
        window.scrollTo({ top: target, behavior: "smooth" });
      } else if (typeof target === "string") {
        const el = document.querySelector(target);
        el?.scrollIntoView({ behavior: "smooth" });
      } else if (target instanceof HTMLElement) {
        target.scrollIntoView({ behavior: "smooth" });
      }
    }
  };

  return (
    <SmoothScrollContext.Provider
      value={{
        lenis,
        isReducedMotion,
        isMobile,
        scrollTo,
      }}
    >
      {children}
      <MotionDebugOverlay />
    </SmoothScrollContext.Provider>
  );
}
