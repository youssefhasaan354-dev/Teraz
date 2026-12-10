"use client";

import React, { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";

interface ScrollProgressProps {
  className?: string;
}

export function ScrollProgress({ className = "" }: ScrollProgressProps) {
  const shouldReduceMotion = useReducedMotion();
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (shouldReduceMotion || typeof window === "undefined") return;

    let maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    let rafPending = false;

    const recalcBounds = () => {
      maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    };

    const syncBar = () => {
      rafPending = false;
      if (!barRef.current) return;
      const ratio = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      barRef.current.style.transform = `scaleX(${ratio.toFixed(4)})`;
    };

    const onScroll = () => {
      if (!rafPending) {
        rafPending = true;
        requestAnimationFrame(syncBar);
      }
    };

    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(recalcBounds) : null;
    ro?.observe(document.body);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", recalcBounds, { passive: true });
    syncBar();

    return () => {
      ro?.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", recalcBounds);
    };
  }, [shouldReduceMotion]);

  if (shouldReduceMotion) return null;

  return (
    <div
      ref={barRef}
      style={{ transform: "scaleX(0)", transformOrigin: "0%" }}
      className={`fixed top-0 left-0 right-0 h-[2.5px] bg-gradient-to-r from-gold via-gold-light to-gold z-50 pointer-events-none ${className}`}
    />
  );
}
