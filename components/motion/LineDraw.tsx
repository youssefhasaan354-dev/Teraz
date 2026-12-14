"use client";

import React, { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { getTickScrollState, subscribeMotionFrame } from "@/lib/motion-ticker";

interface LineDrawProps {
  variant?: "horizontal" | "arc" | "vertical";
  className?: string;
  delay?: number;
  duration?: number;
}

export function LineDraw({
  variant = "horizontal",
  className = "",
  delay = 0.2,
  duration = 1.2,
}: LineDrawProps) {
  const shouldReduceMotion = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const [isDrawn, setIsDrawn] = useState(false);

  useEffect(() => {
    if (shouldReduceMotion || isDrawn) {
      if (!isDrawn) setIsDrawn(true);
      return;
    }
    const el = ref.current;
    if (!el || typeof window === "undefined") {
      setIsDrawn(true);
      return;
    }

    const checkPosition = () => {
      const rect = el.getBoundingClientRect();
      if (rect.top <= window.innerHeight + 80) {
        setIsDrawn(true);
        return true;
      }
      return false;
    };

    if (checkPosition()) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.boundingClientRect.top <= window.innerHeight + 80) {
            setIsDrawn(true);
            observer.disconnect();
            break;
          }
        }
      },
      { rootMargin: "80px 0px", threshold: 0.01 }
    );
    observer.observe(el);

    let lastScrollY = -1;
    let shouldCheck = false;
    const unsubscribeTicker = subscribeMotionFrame({
      read: () => {
        const sy = getTickScrollState().scrollY;
        if (sy !== lastScrollY) {
          lastScrollY = sy;
          shouldCheck = true;
        }
      },
      write: () => {
        if (!shouldCheck) return;
        shouldCheck = false;
        if (checkPosition()) {
          observer.disconnect();
          unsubscribeTicker();
        }
      },
    });

    return () => {
      observer.disconnect();
      unsubscribeTicker();
    };
  }, [shouldReduceMotion, isDrawn]);

  if (shouldReduceMotion) {
    if (variant === "vertical") {
      return <div className={`w-px bg-gold/40 ${className}`} />;
    }
    return <div className={`h-px bg-gold/40 ${className}`} />;
  }

  if (variant === "vertical") {
    return (
      <div ref={ref} className={`relative w-px overflow-hidden ${className}`}>
        <motion.div
          initial={false}
          animate={{ scaleY: isDrawn ? 1 : 0, originY: 0 }}
          transition={{ duration, delay, ease: [0.22, 1, 0.36, 1] }}
          className="w-full h-full bg-gradient-to-b from-transparent via-gold to-transparent"
        />
      </div>
    );
  }

  if (variant === "arc") {
    return (
      <div ref={ref} className={`overflow-hidden flex justify-center ${className}`}>
        <motion.svg
          viewBox="0 0 200 40"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          initial={false}
          animate={{ scaleX: isDrawn ? 1 : 0, opacity: isDrawn ? 1 : 0.2 }}
          transition={{ duration, delay, ease: [0.22, 1, 0.36, 1] }}
          className="w-full max-w-[240px] origin-center"
        >
          <path
            d="M 10 30 Q 100 5 190 30"
            stroke="url(#goldGradientArc)"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <defs>
            <linearGradient id="goldGradientArc" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#B38B54" stopOpacity="0.2" />
              <stop offset="50%" stopColor="#D9B97E" stopOpacity="1" />
              <stop offset="100%" stopColor="#B38B54" stopOpacity="0.2" />
            </linearGradient>
          </defs>
        </motion.svg>
      </div>
    );
  }

  // Horizontal line by default
  return (
    <div ref={ref} className={`relative h-px w-full overflow-hidden ${className}`}>
      <motion.div
        initial={false}
        animate={{ scaleX: isDrawn ? 1 : 0, originX: 0.5 }}
        transition={{ duration, delay, ease: [0.22, 1, 0.36, 1] }}
        className="w-full h-full bg-gradient-to-r from-transparent via-gold to-transparent"
      />
    </div>
  );
}
