"use client";

import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { useLanguage } from "@/lib/i18n/LanguageContext";

export type RevealVariant =
  | "up"
  | "down"
  | "left"
  | "right"
  | "fade"
  | "clip"
  | "scale";

export interface RevealProps {
  children: React.ReactNode;
  variant?: RevealVariant;
  direction?: "up" | "down" | "left" | "right" | "none"; // Backward compatibility
  delay?: number;
  duration?: number;
  staggerIndex?: number;
  staggerDelay?: number;
  priority?: boolean; // Critical for LCP elements: renders immediately without delay or layout shift!
  className?: string;
  threshold?: number;
}

interface StaggerContextType {
  staggerDelay: number;
}

const StaggerContext = createContext<StaggerContextType | null>(null);

export function RevealStagger({
  children,
  staggerDelay = 0.08,
  className = "",
}: {
  children: React.ReactNode;
  staggerDelay?: number;
  className?: string;
}) {
  return (
    <StaggerContext.Provider value={{ staggerDelay }}>
      <div className={className}>{children}</div>
    </StaggerContext.Provider>
  );
}

export function Reveal({
  children,
  variant,
  direction,
  delay = 0,
  duration = 0.75,
  staggerIndex,
  staggerDelay = 0.08,
  priority = false,
  className = "",
  threshold = 80,
}: RevealProps) {
  const { language } = useLanguage();
  const shouldReduceMotion = useReducedMotion();
  const staggerCtx = useContext(StaggerContext);
  const ref = useRef<HTMLDivElement>(null);
  const [isMobile, setIsMobile] = useState(false);
  const [isRevealed, setIsRevealed] = useState(priority);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setIsMobile(window.innerWidth < 768);
  }, []);

  // Bulletproof visibility guarantee:
  // Triggers slightly before entering viewport AND immediately reveals if scrolled to or past,
  // ensuring no section ever remains stuck at opacity: 0 or hidden clip-path.
  useEffect(() => {
    if (priority || shouldReduceMotion || isRevealed) {
      if (!isRevealed) setIsRevealed(true);
      return;
    }

    const el = ref.current;
    if (!el || typeof window === "undefined") {
      setIsRevealed(true);
      return;
    }

    const checkPosition = () => {
      const rect = el.getBoundingClientRect();
      if (rect.top <= window.innerHeight + Math.max(40, threshold)) {
        setIsRevealed(true);
        return true;
      }
      return false;
    };

    if (checkPosition()) return;

    const marginPx = Math.max(80, Math.abs(threshold));
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.boundingClientRect.top <= window.innerHeight + marginPx) {
            setIsRevealed(true);
            observer.disconnect();
            break;
          }
        }
      },
      { rootMargin: `${marginPx}px 0px ${marginPx}px 0px`, threshold: 0.01 }
    );

    observer.observe(el);

    const onScroll = () => {
      if (checkPosition()) {
        observer.disconnect();
        window.removeEventListener("scroll", onScroll);
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
    };
  }, [priority, shouldReduceMotion, isRevealed, threshold]);

  // Resolve active variant with backward compatibility for direction prop
  const activeVariant: RevealVariant =
    variant ||
    (direction === "none" ? "fade" : (direction as RevealVariant)) ||
    "up";

  // Calculate staggered cascade delay
  const effectiveStaggerDelay = staggerCtx ? staggerCtx.staggerDelay : staggerDelay;
  const effectiveDelay =
    typeof staggerIndex === "number"
      ? delay + staggerIndex * effectiveStaggerDelay
      : delay;

  // LCP & Accessibility Guard: Show instantly if reduced motion or above-the-fold priority
  if (shouldReduceMotion || priority) {
    return (
      <div
        className={className}
        style={{ opacity: 1, transform: "none", clipPath: "none" }}
      >
        {children}
      </div>
    );
  }

  // Initial and Animate states using GPU-accelerated properties.
  // Keep opacity at 1 (visible by default) for text blocks so content is never invisible
  // or flagged for contrast failure while animations enhance entrance smoothly.
  const getInitial = () => {
    const yOffset = isMobile ? 12 : 20;
    const xOffset = isMobile ? 12 : 20;

    switch (activeVariant) {
      case "up":
        return { opacity: 1, y: yOffset };
      case "down":
        return { opacity: 1, y: -yOffset };
      case "left":
        return { opacity: 1, x: language === "ar" ? xOffset : -xOffset };
      case "right":
        return { opacity: 1, x: language === "ar" ? -xOffset : xOffset };
      case "clip":
        return {
          opacity: 1,
          clipPath: "inset(0 0 12% 0)",
          scale: 1.01,
        };
      case "scale":
        return { opacity: 1, scale: 0.98 };
      case "fade":
      default:
        return { opacity: 1 };
    }
  };

  const getAnimate = () => {
    switch (activeVariant) {
      case "clip":
        return {
          opacity: 1,
          clipPath: "inset(0 0 0% 0)",
          scale: 1,
        };
      case "scale":
        return {
          opacity: 1,
          scale: 1,
        };
      case "up":
      case "down":
      case "left":
      case "right":
        return {
          opacity: 1,
          y: 0,
          x: 0,
        };
      case "fade":
      default:
        return {
          opacity: 1,
        };
    }
  };

  // Luxury editorial ease curve
  const luxuryEase = [0.19, 1, 0.22, 1];

  return (
    <motion.div
      ref={ref}
      initial={false}
      animate={isRevealed ? getAnimate() : getInitial()}
      transition={{
        duration: isMobile ? Math.min(duration, 0.55) : duration,
        delay: isRevealed ? Math.min(effectiveDelay, 0.35) : 0,
        ease: luxuryEase,
      }}
      className={className}
      style={{
        willChange: activeVariant === "clip" ? "transform, opacity, clip-path" : "transform, opacity",
      }}
    >
      {children}
    </motion.div>
  );
}

// Hook for custom component integration
export function useReveal() {
  const shouldReduceMotion = useReducedMotion();
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setIsMobile(window.innerWidth < 768);
    }
  }, []);

  return {
    isReducedMotion: Boolean(shouldReduceMotion),
    isMobile,
  };
}
