"use client";

import React, { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";

interface ScrubTextHighlightProps {
  text: string;
  className?: string;
  textClassName?: string;
}

/**
 * Pure GPU opacity reveal without per-word scroll listeners (0ms scroll jank).
 */
export function ScrubTextHighlight({
  text,
  className = "",
  textClassName = "",
}: ScrubTextHighlightProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const shouldReduceMotion = useReducedMotion();
  const [highlighted, setHighlighted] = useState(false);

  useEffect(() => {
    if (shouldReduceMotion || highlighted) return;
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setHighlighted(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setHighlighted(true);
          observer.disconnect();
        }
      },
      { rootMargin: "0px 0px -10% 0px", threshold: 0.1 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [shouldReduceMotion, highlighted]);

  return (
    <div ref={containerRef} className={`relative select-none ${className}`}>
      <p
        className={`text-espresso font-bold leading-relaxed transition-opacity duration-700 ease-out ${textClassName}`}
        style={{ opacity: shouldReduceMotion || highlighted ? 1 : 0.72 }}
      >
        {text}
      </p>
    </div>
  );
}
