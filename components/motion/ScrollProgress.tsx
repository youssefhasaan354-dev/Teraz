"use client";

import React, { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";
import { getTickScrollState, subscribeMotionFrame } from "@/lib/motion-ticker";

interface ScrollProgressProps {
  className?: string;
}

export function ScrollProgress({ className = "" }: ScrollProgressProps) {
  const shouldReduceMotion = useReducedMotion();
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (shouldReduceMotion || typeof window === "undefined") return;

    let lastRatio = -1;
    let nextRatio = 0;
    const unsubscribeTicker = subscribeMotionFrame({
      read: () => {
        const { scrollY, maxScroll } = getTickScrollState();
        nextRatio = Math.min(1, Math.max(0, scrollY / Math.max(1, maxScroll)));
      },
      write: () => {
        if (!barRef.current || Math.abs(nextRatio - lastRatio) < 0.0005) return;
        lastRatio = nextRatio;
        barRef.current.style.transform = `scaleX(${nextRatio.toFixed(4)})`;
      },
    });

    return () => {
      unsubscribeTicker();
    };
  }, [shouldReduceMotion]);

  if (shouldReduceMotion) return null;

  return (
    <div
      ref={barRef}
      data-motion-component="ScrollProgress"
      style={{ transform: "scaleX(0)", transformOrigin: "0%" }}
      className={`fixed top-0 left-0 right-0 h-[2.5px] bg-gradient-to-r from-gold via-gold-light to-gold z-50 pointer-events-none ${className}`}
    />
  );
}
