"use client";

import React, { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { getTickScrollState, subscribeMotionFrame } from "@/lib/motion-ticker";

interface ImageRevealProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  duration?: number;
  priority?: boolean;
  direction?: "up" | "right" | "left" | "down" | "center";
}

export function ImageReveal({
  children,
  className = "",
  delay = 0,
  duration = 0.9,
  priority = false,
  direction = "center",
}: ImageRevealProps) {
  const shouldReduceMotion = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const [isRevealed, setIsRevealed] = useState(priority);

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
      if (rect.top <= window.innerHeight + 100) {
        setIsRevealed(true);
        return true;
      }
      return false;
    };

    if (checkPosition()) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.boundingClientRect.top <= window.innerHeight + 100) {
            setIsRevealed(true);
            observer.disconnect();
            break;
          }
        }
      },
      { rootMargin: "100px 0px 100px 0px", threshold: 0.01 }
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
  }, [priority, shouldReduceMotion, isRevealed]);

  if (shouldReduceMotion || priority) {
    return (
      <div className={`overflow-hidden ${className}`}>
        <div className="w-full h-full">{children}</div>
      </div>
    );
  }

  // Architectural clip-path variations
  const clipVariants = {
    center: {
      hidden: { clipPath: "polygon(10% 10%, 90% 10%, 90% 90%, 10% 90%)", opacity: 0.15 },
      visible: {
        clipPath: "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)",
        opacity: 1,
        transition: {
          duration,
          delay,
          ease: [0.25, 1, 0.5, 1],
        },
      },
    },
    up: {
      hidden: { clipPath: "polygon(0% 100%, 100% 100%, 100% 100%, 0% 100%)", opacity: 0.3 },
      visible: {
        clipPath: "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)",
        opacity: 1,
        transition: {
          duration,
          delay,
          ease: [0.25, 1, 0.5, 1],
        },
      },
    },
    right: {
      hidden: { clipPath: "polygon(0% 0%, 0% 0%, 0% 100%, 0% 100%)", opacity: 0.3 },
      visible: {
        clipPath: "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)",
        opacity: 1,
        transition: {
          duration,
          delay,
          ease: [0.25, 1, 0.5, 1],
        },
      },
    },
    left: {
      hidden: { clipPath: "polygon(100% 0%, 100% 0%, 100% 100%, 100% 100%)", opacity: 0.3 },
      visible: {
        clipPath: "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)",
        opacity: 1,
        transition: {
          duration,
          delay,
          ease: [0.25, 1, 0.5, 1],
        },
      },
    },
    down: {
      hidden: { clipPath: "polygon(0% 0%, 100% 0%, 100% 0%, 0% 0%)", opacity: 0.3 },
      visible: {
        clipPath: "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)",
        opacity: 1,
        transition: {
          duration,
          delay,
          ease: [0.25, 1, 0.5, 1],
        },
      },
    },
  };

  const selectedClip = clipVariants[direction] || clipVariants.center;

  return (
    <motion.div
      ref={ref}
      initial={false}
      animate={isRevealed ? "visible" : "hidden"}
      variants={selectedClip}
      className={`relative overflow-hidden ${className}`}
    >
      <motion.div
        initial={false}
        animate={{ scale: isRevealed ? 1 : 1.08 }}
        transition={{
          duration: duration * 1.25,
          delay,
          ease: [0.25, 1, 0.5, 1],
        }}
        className="w-full h-full"
      >
        {children}
      </motion.div>
    </motion.div>
  );
}
