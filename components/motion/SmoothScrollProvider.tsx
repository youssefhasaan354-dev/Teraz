"use client";

import React, { createContext, useContext, useEffect, useState, useRef } from "react";
import { usePathname } from "next/navigation";
import type Lenis from "lenis";
import { MOTION_CONFIG } from "@/lib/motion-config";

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
  scrollTo: () => {},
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
    };

    updateMedia();
    motionQuery.addEventListener("change", updateMedia);
    mobileQuery.addEventListener("change", updateMedia);

    // If reduced motion is requested or running on mobile, use native scroll to preserve 60fps & 0ms TBT
    if (motionQuery.matches || mobileQuery.matches) {
      return () => {
        motionQuery.removeEventListener("change", updateMedia);
        mobileQuery.removeEventListener("change", updateMedia);
      };
    }

    let instance: any = null;
    let tickerCallback: any = null;
    let gsapRef: any = null;
    let resizeObserver: ResizeObserver | null = null;
    let refreshTimeout: ReturnType<typeof setTimeout> | null = null;
    let loadHandler: (() => void) | null = null;

    // Dynamically load Lenis and GSAP ScrollTrigger on desktop only to avoid main-thread TBT on mobile
    Promise.all([
      import("lenis"),
      import("gsap"),
      import("gsap/ScrollTrigger"),
    ]).then(([{ default: LenisClass }, { gsap }, { ScrollTrigger }]) => {
      gsap.registerPlugin(ScrollTrigger);
      gsapRef = gsap;

      instance = new LenisClass({
        duration: MOTION_CONFIG.lenis.duration,
        easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), // calm luxury deceleration
        orientation: "vertical",
        gestureOrientation: "vertical",
        smoothWheel: MOTION_CONFIG.lenis.smoothWheel,
        wheelMultiplier: MOTION_CONFIG.lenis.wheelMultiplier,
        touchMultiplier: MOTION_CONFIG.lenis.touchMultiplier,
        infinite: false,
      });

      lenisRef.current = instance;
      setLenis(instance);

      instance.on("scroll", ScrollTrigger.update);

      tickerCallback = (time: number) => {
        instance.raf(time * 1000);
      };

      gsap.ticker.add(tickerCallback);
      gsap.ticker.lagSmoothing(0);

      // Keep ScrollTrigger boundaries synchronized when lazy/dynamic sections or images alter height
      const scheduleRefresh = () => {
        if (refreshTimeout) clearTimeout(refreshTimeout);
        refreshTimeout = setTimeout(() => {
          ScrollTrigger.refresh();
        }, 150);
      };

      if (typeof ResizeObserver !== "undefined") {
        resizeObserver = new ResizeObserver(scheduleRefresh);
        resizeObserver.observe(document.body);
      }

      loadHandler = scheduleRefresh;
      window.addEventListener("load", loadHandler);
    });

    return () => {
      motionQuery.removeEventListener("change", updateMedia);
      mobileQuery.removeEventListener("change", updateMedia);
      if (refreshTimeout) clearTimeout(refreshTimeout);
      if (resizeObserver) resizeObserver.disconnect();
      if (loadHandler) window.removeEventListener("load", loadHandler);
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
      import("gsap/ScrollTrigger").then(({ ScrollTrigger }) => {
        setTimeout(() => {
          ScrollTrigger.refresh();
        }, 100);
      });
    } else if (typeof window !== "undefined") {
      window.scrollTo(0, 0);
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
    </SmoothScrollContext.Provider>
  );
}
