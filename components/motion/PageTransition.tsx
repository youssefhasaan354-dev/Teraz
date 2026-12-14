"use client";

import React, { useEffect, useState, useRef } from "react";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import Image from "next/image";
import { scheduleScrollTriggerRefresh } from "@/lib/motion-ticker";

export function PageTransition() {
  const pathname = usePathname();
  const shouldReduceMotion = useReducedMotion();
  const [isTransitioning, setIsTransitioning] = useState(false);
  const isFirstMount = useRef(true);

  useEffect(() => {
    if (isFirstMount.current) {
      isFirstMount.current = false;
      return;
    }
    if (shouldReduceMotion) return;

    // Trigger transition curtain on route change (SmoothScrollProvider handles scroll-to-top)
    setIsTransitioning(true);

    const timer = setTimeout(() => {
      setIsTransitioning(false);
      // Debounced GSAP ScrollTrigger recalculations after layout shifts
      scheduleScrollTriggerRefresh(120);
    }, 550);

    return () => clearTimeout(timer);
  }, [pathname, shouldReduceMotion]);

  if (shouldReduceMotion) return null;

  return (
    <AnimatePresence mode="wait">
      {isTransitioning && (
        <motion.div
          key="route-curtain"
          initial={{ clipPath: "polygon(0 0, 100% 0, 100% 0, 0 0)" }}
          animate={{ clipPath: "polygon(0 0, 100% 0, 100% 100%, 0 100%)" }}
          exit={{ clipPath: "polygon(0 100%, 100% 100%, 100% 100%, 0 100%)" }}
          transition={{ duration: 0.5, ease: [0.76, 0, 0.24, 1] }}
          className="fixed inset-0 z-[9999] bg-espresso flex items-center justify-center pointer-events-none select-none"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.3 }}
            className="flex flex-col items-center gap-3"
          >
            <div className="relative w-28 h-16">
              <Image
                src="/brand/logo-light.svg"
                alt="TERAZ"
                fill
                priority
                className="object-contain"
              />
            </div>
            <div className="w-16 h-0.5 bg-gradient-to-r from-transparent via-gold to-transparent" />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
