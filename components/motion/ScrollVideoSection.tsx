"use client";

import React, { useEffect, useRef, useState, useCallback, useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronDown, ArrowLeft, ArrowRight, Sparkles } from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { ScrollSequenceManifest, SequenceOverlay } from "@/lib/types";
import { MOTION_CONFIG, getChapterScrollLengthVh } from "@/lib/motion-config";
import { syncLocalSequenceManifest } from "@/lib/initial-data";
import { subscribeMotionFrame, scheduleAfterFirstFrameIdle } from "@/lib/motion-ticker";
import {
  MotionMode,
  removeMotionSectionDebug,
  updateMotionSectionDebug,
} from "@/lib/motion-debug";

const TINY_AVIF_DATA_URI =
  "data:image/avif;base64,AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAAD5bWV0YQAAAAAAAAAvaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAFBpY3R1cmVIYW5kbGVyAAAAAA5waXRtAAAAAAABAAAAHmlsb2MAAAAARAAAAQABAAAAAQAAASEAAAAWAAAAKGlpbmYAAAAAAAEAAAAaaW5mZQIAAAAAAQAAYXYwMUNvbG9yAAAAAGppcHJwAAAAS2lwY28AAAAUaXNwZQAAAAAAAAACAAAAAgAAABBwaXhpAAAAAAMICAgAAAAMYXYxQ4EADAAAAAATY29scm5jbHgAAgACAAIAAAAAF2lwbWEAAAAAAAAAAQABBAECgwQAAAAebWRhdAoFGAA2wCAyDRgAAABQAAAAALATSyg=";

let cachedAvifSupported: boolean | null = null;
let avifSupportPromise: Promise<boolean> | null = null;

/**
 * Decodes a tiny AVIF data URI once per session and caches the result.
 */
export function detectAvifSupport(): Promise<boolean> {
  if (cachedAvifSupported !== null) return Promise.resolve(cachedAvifSupported);
  if (avifSupportPromise) return avifSupportPromise;
  if (typeof window === "undefined") return Promise.resolve(false);

  avifSupportPromise = (async () => {
    try {
      const imgDecoded = await new Promise<boolean>((resolve) => {
        const img = new window.Image();
        img.onload = () => resolve(img.width > 0 && img.height > 0);
        img.onerror = () => resolve(false);
        img.src = TINY_AVIF_DATA_URI;
      });
      if (!imgDecoded) return false;

      if ("createImageBitmap" in window && typeof createImageBitmap === "function") {
        const res = await fetch(TINY_AVIF_DATA_URI);
        if (!res.ok) return false;
        const blob = await res.blob();
        const bmp = await createImageBitmap(blob);
        const ok = bmp.width > 0 && bmp.height > 0;
        bmp.close?.();
        return ok;
      }
      return true;
    } catch {
      return false;
    }
  })().then((supported) => {
    cachedAvifSupported = supported;
    return supported;
  });

  return avifSupportPromise;
}

// Global Sequence Cache with Sliding Window & LRU Disposal (Max 2 active sequences in memory)
type FrameCache = {
  frames: Map<number, ImageBitmap | HTMLImageElement>;
  lastAccess: number;
  bytesPerFrame: number;
};
const globalSequenceCache = new Map<string, FrameCache>();
const MAX_ACTIVE_SEQUENCES = 2;

function disposeFrameAsset(asset: ImageBitmap | HTMLImageElement) {
  if ("close" in asset && typeof (asset as ImageBitmap).close === "function") {
    try {
      (asset as ImageBitmap).close();
    } catch {
      // ignore already closed bitmaps
    }
  }
}

function updateGlobalCacheByteReport() {
  if (typeof window === "undefined") return;
  let totalBytes = 0;
  globalSequenceCache.forEach((entry) => {
    totalBytes += entry.frames.size * entry.bytesPerFrame;
  });
  (window as any).__terazSequenceCacheBytes = totalBytes;
}

function touchSequenceCache(
  id: string,
  bytesPerFrame = 720 * 960 * 4,
  maxActive = MAX_ACTIVE_SEQUENCES
): FrameCache {
  let entry = globalSequenceCache.get(id);
  if (!entry) {
    // If over limit, evict oldest sequence(s)
    while (globalSequenceCache.size >= maxActive) {
      let oldestId: string | null = null;
      let oldestTime = Infinity;
      globalSequenceCache.forEach((val, key) => {
        if (val.lastAccess < oldestTime) {
          oldestTime = val.lastAccess;
          oldestId = key;
        }
      });
      if (!oldestId) break;
      const evicted = globalSequenceCache.get(oldestId);
      if (evicted) {
        evicted.frames.forEach(disposeFrameAsset);
        evicted.frames.clear();
      }
      globalSequenceCache.delete(oldestId);
    }
    entry = { frames: new Map(), lastAccess: Date.now(), bytesPerFrame };
    globalSequenceCache.set(id, entry);
    updateGlobalCacheByteReport();
  } else {
    entry.lastAccess = Date.now();
    if (bytesPerFrame > 0) entry.bytesPerFrame = bytesPerFrame;
  }
  return entry;
}

/**
 * Compressed-frame cache: raw AVIF/WebP bytes are small (~20-50 KB) so we keep them for the
 * whole sequence while only a small window of decoded bitmaps lives in RAM. Decoding from a
 * cached Blob is local and fast, so scrolling never waits on the network once bytes are in.
 */
const frameBlobCache = new Map<string, Blob>();
const frameBlobInflight = new Map<string, Promise<Blob | null>>();

function fetchFrameBlob(url: string): Promise<Blob | null> {
  const cached = frameBlobCache.get(url);
  if (cached) return Promise.resolve(cached);
  let pending = frameBlobInflight.get(url);
  if (!pending) {
    pending = fetch(url)
      .then(async (res) => {
        if (!res.ok) return null;
        const blob = await res.blob();
        frameBlobCache.set(url, blob);
        return blob;
      })
      .finally(() => {
        frameBlobInflight.delete(url);
      });
    frameBlobInflight.set(url, pending);
  }
  return pending;
}

/**
 * Evicts decoded frames far from the active index to keep RAM bounded while
 * always preserving keyframes (frame 1 and coarse anchors) for instant scroll jumps.
 */
function pruneSlidingWindow(
  id: string,
  centerIdx: number,
  radius: number,
  totalFrames: number,
  protectedIdx?: number
) {
  const entry = globalSequenceCache.get(id);
  if (!entry || entry.frames.size <= radius * 2 + 4) return;
  const highResClip = totalFrames >= 180;
  const anchorStep = highResClip ? totalFrames : Math.max(8, Math.floor(totalFrames / 8));
  let removedAny = false;
  entry.frames.forEach((asset, idx) => {
    const isPinnedAnchor = highResClip
      ? idx === 1 || idx === totalFrames || (protectedIdx !== undefined && idx === protectedIdx)
      : idx <= 2 ||
      idx === totalFrames ||
      idx % anchorStep === 1 ||
      (protectedIdx !== undefined && idx === protectedIdx);
    if (!isPinnedAnchor && Math.abs(idx - centerIdx) > radius) {
      disposeFrameAsset(asset);
      entry.frames.delete(idx);
      removedAny = true;
    }
  });
  if (removedAny) updateGlobalCacheByteReport();
}

/**
 * Builds progressive loading queue:
 * - Priority Hero: frames 1..21 (scroll start 0-20) first, then every 4th frame across
 *   the whole sequence, then all remaining frames sequentially.
 * - Standard chapters / mobile: compact start window, then every 4th frame, then the rest.
 */
function buildProgressiveFrameOrder(
  totalFrames: number,
  isPriority: boolean,
  isMobile: boolean
): number[] {
  const seen = new Set<number>();
  const order: number[] = [];

  const pushUnique = (idx: number) => {
    if (idx >= 1 && idx <= totalFrames && !seen.has(idx)) {
      seen.add(idx);
      order.push(idx);
    }
  };

  // 1. Favor scroll start (frames 0-20 => 1..21 on disk for desktop hero; compact lighter set on mobile)
  const startCount = isPriority ? (isMobile ? 12 : 21) : isMobile ? 4 : 8;
  for (let i = 1; i <= startCount; i++) {
    pushUnique(i);
  }

  // 2. Every 4th frame across the whole sequence so rapid flicks always land near a decoded frame
  for (let i = 1; i <= totalFrames; i += 4) {
    pushUnique(i);
  }

  // 3. Fill in all remaining frames sequentially
  for (let i = 1; i <= totalFrames; i++) {
    pushUnique(i);
  }

  return order;
}

function getPriorityEagerCount(isPriority: boolean, isMobile: boolean, queueLength: number): number {
  const desired = isPriority ? (isMobile ? 12 : 21) : isMobile ? 4 : 8;
  return Math.min(desired, queueLength);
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
  manifest: rawManifest,
  priority = false,
  className = "",
  onProgress,
}: ScrollVideoSectionProps) {
  const manifest = useMemo(() => syncLocalSequenceManifest(rawManifest), [rawManifest]);
  const { language, localize } = useLanguage();
  const isRtl = language === "ar";

  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const triggerRef = useRef<any>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const progressTextRef = useRef<HTMLSpanElement>(null);
  const scrollCueRef = useRef<HTMLDivElement>(null);
  const overlayRefs = useRef<(HTMLDivElement | null)[]>([]);
  const overlayCacheRef = useRef<
    Array<{ opacity: string; transform: string; vis: string; active: boolean }>
  >([]);
  const lastPctRef = useRef<number>(-1);
  const activeCenterRef = useRef<number>(1);
  const scrollDirRef = useRef<number>(1);
  const targetProgressRef = useRef<number>(0);

  const [isMobile, setIsMobile] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [lightweightNetwork, setLightweightNetwork] = useState(false);
  const [idleReady, setIdleReady] = useState(false);
  const [inProximity, setInProximity] = useState(false);
  const [posterHidden, setPosterHidden] = useState(false);
  const [avifSupported, setAvifSupported] = useState<boolean>(() => cachedAvifSupported ?? true);
  const [sectionForceFallback, setSectionForceFallback] = useState(false);
  const avifFailureCountRef = useRef(0);
  const failedRequestsCountRef = useRef(0);
  const failedIndicesRef = useRef<Set<number>>(new Set());
  const lastGoodFrameRef = useRef<{ index: number; asset: ImageBitmap | HTMLImageElement } | null>(null);
  const lastReportedFrameRef = useRef<number>(1);
  const conditionReasonsRef = useRef({
    prefersReducedMotion: false,
    saveData: false,
    effectiveType: "unknown",
    slowMobileConnection: false,
  });

  useEffect(() => {
    setSectionForceFallback(false);
    failedIndicesRef.current.clear();
  }, [manifest.id, manifest.pattern, manifest.mobile?.pattern]);

  const primaryUsesAvif = isMobile
    ? (manifest.mobile.pattern || "").includes(".avif")
    : (manifest.pattern || "").includes(".avif");
  const activeFallbackPattern = isMobile ? manifest.mobile.fallbackPattern : manifest.fallbackPattern;
  const activeFallbackFrameCount = isMobile
    ? manifest.mobile.fallbackFrameCount
    : manifest.fallbackFrameCount;
  const shouldFallbackFromAvif = primaryUsesAvif && !avifSupported;
  const hasWebpFallback = Boolean(activeFallbackPattern);
  const usingFallbackPattern = (shouldFallbackFromAvif || sectionForceFallback) && hasWebpFallback;
  const forcePosterFallback = shouldFallbackFromAvif && !hasWebpFallback;
  const shouldUseStillMode = reducedMotion || (isMobile && manifest.mobileMode === "still") || forcePosterFallback;

  // Derive active settings based on viewport, runtime AVIF capability, & fallback status
  const totalFrames = useMemo(() => {
    if (usingFallbackPattern && activeFallbackFrameCount) {
      return activeFallbackFrameCount;
    }
    return isMobile ? manifest.mobile.frameCount : manifest.frameCount;
  }, [isMobile, manifest, usingFallbackPattern, activeFallbackFrameCount]);

  const framePattern = useMemo(() => {
    if (usingFallbackPattern && activeFallbackPattern) {
      return activeFallbackPattern;
    }
    return isMobile ? manifest.mobile.pattern : manifest.pattern;
  }, [isMobile, manifest, usingFallbackPattern, activeFallbackPattern]);

  const publishSectionDebug = useCallback(
    (progressOverride?: number, frameIndexOverride?: number) => {
      const reasons = conditionReasonsRef.current;
      const mode: MotionMode = shouldUseStillMode
        ? "still"
        : lightweightNetwork
          ? "sparse"
          : "animated";
      const reasonParts: string[] = [];
      if (reasons.prefersReducedMotion) reasonParts.push("reducedMotion");
      if (reasons.saveData) reasonParts.push("saveData");
      if (reasons.slowMobileConnection) reasonParts.push(`effectiveType=${reasons.effectiveType} (mobile)`);
      else if (reasons.effectiveType && reasons.effectiveType !== "4g" && reasons.effectiveType !== "unknown") {
        reasonParts.push(
          isMobile
            ? `effectiveType=${reasons.effectiveType}`
            : `effectiveType=${reasons.effectiveType} (ignored on desktop)`
        );
      }
      if (isMobile && manifest.mobileMode === "still") reasonParts.push("mobileMode=still");
      if (forcePosterFallback) reasonParts.push("forcePosterFallback (AVIF unsupported & no fallback)");
      else if (!avifSupported && primaryUsesAvif) reasonParts.push("AVIF unsupported -> WebP fallback");
      else if (sectionForceFallback) reasonParts.push("frame-error -> fallback pattern");
      if (reasonParts.length === 0) reasonParts.push("ok");

      const cachedEntry = globalSequenceCache.get(manifest.id);
      updateMotionSectionDebug(manifest.id, {
        id: manifest.id,
        chapterNumber: manifest.chapterNumber,
        mode,
        reason: reasonParts.join(", "),
        reasons: {
          reducedMotion,
          prefersReducedMotion: reasons.prefersReducedMotion,
          saveData: reasons.saveData,
          effectiveType: reasons.effectiveType,
          slowMobileConnection: reasons.slowMobileConnection,
          forcePosterFallback,
          avifSupported,
          usingFallback: usingFallbackPattern,
          lightweightNetwork,
          mobileMode: manifest.mobileMode,
        },
        isMobile,
        pattern: framePattern,
        totalFrames,
        framesDecoded: cachedEntry ? cachedEntry.frames.size : 0,
        failedFramesCount: failedRequestsCountRef.current,
        currentFrameIndex: frameIndexOverride ?? lastReportedFrameRef.current,
        scrollProgress: progressOverride ?? targetProgressRef.current,
      });
    },
    [
      shouldUseStillMode,
      lightweightNetwork,
      isMobile,
      manifest.id,
      manifest.chapterNumber,
      manifest.mobileMode,
      forcePosterFallback,
      avifSupported,
      primaryUsesAvif,
      sectionForceFallback,
      reducedMotion,
      usingFallbackPattern,
      framePattern,
      totalFrames,
    ]
  );

  useEffect(() => {
    publishSectionDebug();
  }, [publishSectionDebug]);

  useEffect(() => {
    return () => {
      removeMotionSectionDebug(manifest.id);
    };
  }, [manifest.id]);

  const estimatedBytesPerFrame = useMemo(() => {
    const w = isMobile ? manifest.mobile.width || 720 : manifest.width || 1280;
    const h = isMobile ? (manifest.mobile as { height?: number }).height || 1280 : manifest.height || 720;
    return w * h * 4;
  }, [isMobile, manifest]);

  // Construct frame URL from pattern
  const getFrameUrl = useCallback(
    (index: number) => {
      const paddedIndex = String(index).padStart(3, "0");
      return framePattern.replace("%03d", paddedIndex);
    },
    [framePattern]
  );

  // Check Reduced Motion, Save-Data / Slow Connections, & Mobile Viewport
  useEffect(() => {
    if (typeof window === "undefined") return;

    const mediaMobile = window.matchMedia("(max-width: 1024px) and (orientation: portrait), (max-width: 768px)");
    const mediaReduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const conn = (navigator as any)?.connection;

    const evaluateConditions = () => {
      const mobile = mediaMobile.matches;
      const prefersReduced = mediaReduced.matches;
      const saveData = conn?.saveData === true;
      const eff = typeof conn?.effectiveType === "string" ? conn.effectiveType : "unknown";
      // On DESKTOP never downgrade based on navigator.connection.effectiveType;
      // only explicit saveData === true and prefers-reduced-motion: reduce.
      const slowMobile = mobile && (eff === "slow-2g" || eff === "2g");

      conditionReasonsRef.current = {
        prefersReducedMotion: prefersReduced,
        saveData,
        effectiveType: eff,
        slowMobileConnection: slowMobile,
      };

      setIsMobile(mobile);
      setReducedMotion(prefersReduced || saveData || slowMobile);
      setLightweightNetwork(mobile && eff === "3g");
    };

    evaluateConditions();
    mediaMobile.addEventListener("change", evaluateConditions);
    mediaReduced.addEventListener("change", evaluateConditions);
    conn?.addEventListener?.("change", evaluateConditions);

    return () => {
      mediaMobile.removeEventListener("change", evaluateConditions);
      mediaReduced.removeEventListener("change", evaluateConditions);
      conn?.removeEventListener?.("change", evaluateConditions);
    };
  }, []);

  // Defer GSAP init & sequence decoding until after first paint + requestIdleCallback (or immediate user intent)
  useEffect(() => {
    if (typeof window === "undefined") return;
    return scheduleAfterFirstFrameIdle(() => {
      setIdleReady(true);
    }, isMobile ? 1600 : 300);
  }, [isMobile]);

  // Probe AVIF decoding once per session whenever desktop or mobile sequence uses AVIF
  useEffect(() => {
    if (!idleReady || !primaryUsesAvif || typeof window === "undefined") return;
    let active = true;
    detectAvifSupport().then((ok) => {
      if (active) setAvifSupported(ok);
    });
    return () => {
      active = false;
    };
  }, [idleReady, primaryUsesAvif]);

  // Proximity Observer: never decode any sequence until its section is near the viewport
  useEffect(() => {
    if (inProximity) return;
    const container = containerRef.current;
    if (!container || typeof IntersectionObserver === "undefined") {
      setInProximity(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInProximity(true);
          observer.disconnect();
        }
      },
      { rootMargin: priority ? "100% 0px 100% 0px" : "120% 0px 120% 0px", threshold: 0 }
    );

    observer.observe(container);
    return () => observer.disconnect();
  }, [priority, inProximity]);

  const maxActiveSequences =
    isMobile || (manifest.width || 0) >= 1600
      ? MOTION_CONFIG.scrollVideo.maxActiveSequencesHighRes
      : MAX_ACTIVE_SEQUENCES;
  const desktopVh = getChapterScrollLengthVh(
    manifest.id,
    false,
    manifest.scrollLengthVh,
    manifest.assignedTo === "home_hero"
  );
  const mobileVh = getChapterScrollLengthVh(
    manifest.id,
    true,
    manifest.scrollLengthVh,
    manifest.assignedTo === "home_hero"
  );

  // Frame Loading Pipeline with off-main-thread decode + fallback switch + sliding window cache
  const loadSingleFrame = useCallback(
    async (index: number): Promise<ImageBitmap | HTMLImageElement | null> => {
      if (failedIndicesRef.current.has(index)) return null;
      const cache = touchSequenceCache(manifest.id, estimatedBytesPerFrame, maxActiveSequences);
      if (cache.frames.has(index)) {
        return cache.frames.get(index)!;
      }

      const url = getFrameUrl(index);
      const isAvifUrl = url.includes(".avif");
      const handleFrameError = (isDecodeError: boolean) => {
        failedRequestsCountRef.current += 1;
        failedIndicesRef.current.add(index);

        if (isAvifUrl && isDecodeError) {
          avifFailureCountRef.current += 1;
          if (avifFailureCountRef.current >= 5 && cachedAvifSupported !== false) {
            cachedAvifSupported = false;
            lastGoodFrameRef.current = null;
            const staleEntry = globalSequenceCache.get(manifest.id);
            if (staleEntry) {
              staleEntry.frames.forEach(disposeFrameAsset);
              staleEntry.frames.clear();
            }
            setAvifSupported(false);
            publishSectionDebug();
            return;
          }
        }

        // Automatically try fallbackPattern if available and not yet active; otherwise hold last good frame
        // A few isolated bad frames just hold the last good frame; only a real pattern of failures downgrades the whole section.
        if (activeFallbackPattern && !usingFallbackPattern && failedIndicesRef.current.size >= 6) {
          lastGoodFrameRef.current = null;
          failedIndicesRef.current.clear();
          const staleEntry = globalSequenceCache.get(manifest.id);
          if (staleEntry) {
            staleEntry.frames.forEach(disposeFrameAsset);
            staleEntry.frames.clear();
          }
          setSectionForceFallback(true);
        }
        publishSectionDebug();
      };

      try {
        if ("createImageBitmap" in window && typeof createImageBitmap === "function") {
          const blob = await fetchFrameBlob(url);
          if (!blob) {
            handleFrameError(false);
            return null;
          }
          const bitmap = await createImageBitmap(blob);
          avifFailureCountRef.current = 0;
          cache.frames.set(index, bitmap);
          updateGlobalCacheByteReport();
          publishSectionDebug();
          return bitmap;
        } else {
          return await new Promise((resolve) => {
            const img = new window.Image();
            img.crossOrigin = "anonymous";
            img.decoding = "async";
            img.onload = async () => {
              try {
                if (typeof img.decode === "function") await img.decode();
              } catch {
                // ignore decode rejection on already loaded image
              }
              avifFailureCountRef.current = 0;
              cache.frames.set(index, img);
              updateGlobalCacheByteReport();
              publishSectionDebug();
              resolve(img);
            };
            img.onerror = () => {
              handleFrameError(true);
              resolve(null);
            };
            img.src = url;
          });
        }
      } catch {
        handleFrameError(true);
        return null;
      }
    },
    [
      getFrameUrl,
      manifest.id,
      estimatedBytesPerFrame,
      maxActiveSequences,
      activeFallbackPattern,
      usingFallbackPattern,
      publishSectionDebug,
    ]
  );

  // Clear failed indices reset hook cleanly on framePattern changes before streaming starts
  useEffect(() => {
    failedIndicesRef.current.clear();
  }, [framePattern]);
  // 1. Poster loads immediately as priority LCP element
  // 2. Priority hero favors scroll start (frames 1..21 desktop / lighter on mobile),
  //    then anchors across clip, then fills near the active sliding window in scroll direction.
  useEffect(() => {
    if (!inProximity || !idleReady || shouldUseStillMode) return;

    let isCancelled = false;
    const rawOrder = buildProgressiveFrameOrder(totalFrames, priority, isMobile);
    const frameQueue = lightweightNetwork
      ? rawOrder.filter((idx, i) => i < 8 || idx === 1 || idx === totalFrames || idx % 3 === 1)
      : rawOrder;

    const windowRadius = isMobile
      ? MOTION_CONFIG.scrollVideo.windowRadiusMobile
      : MOTION_CONFIG.scrollVideo.windowRadiusDesktop;

    const pickNextWindowIndex = (activeCache: FrameCache): number | null => {
      const center = activeCenterRef.current || 1;
      const dir = scrollDirRef.current >= 0 ? 1 : -1;
      // 1. Prioritize frames ahead in scroll direction inside active sliding window
      for (let step = 0; step <= windowRadius; step++) {
        const ahead = center + dir * step;
        if (
          ahead >= 1 &&
          ahead <= totalFrames &&
          !activeCache.frames.has(ahead) &&
          !failedIndicesRef.current.has(ahead)
        ) {
          return ahead;
        }
      }
      // 2. Backfill behind inside sliding window
      for (let step = 1; step <= windowRadius; step++) {
        const behind = center - dir * step;
        if (
          behind >= 1 &&
          behind <= totalFrames &&
          !activeCache.frames.has(behind) &&
          !failedIndicesRef.current.has(behind)
        ) {
          return behind;
        }
      }
      // 3. Keyframe anchors across sequence for fast scrub responsiveness
      const anchorStep = Math.max(8, Math.floor(totalFrames / 8));
      for (let idx = 1; idx <= totalFrames; idx += anchorStep) {
        if (!activeCache.frames.has(idx) && !failedIndicesRef.current.has(idx)) return idx;
      }
      return null;
    };

    const startStreaming = () => {
      if (isCancelled) return;
      const cache = touchSequenceCache(manifest.id, estimatedBytesPerFrame, maxActiveSequences);
      const eagerCount = getPriorityEagerCount(priority, isMobile, frameQueue.length);
      const eagerSlice = frameQueue.slice(0, eagerCount);
      const eagerPromises: Promise<any>[] = [];

      for (const idx of eagerSlice) {
        if (!cache.frames.has(idx)) {
          eagerPromises.push(loadSingleFrame(idx));
        }
      }

      Promise.all(eagerPromises).then(() => {
        if (isCancelled) return;

        let queueIdx = eagerCount;
        const scheduleNext = (cb: () => void) => {
          if ("requestIdleCallback" in window) {
            (window as any).requestIdleCallback(cb, { timeout: 220 });
          } else {
            setTimeout(cb, 50);
          }
        };

        const loadNextBatch = () => {
          if (isCancelled) return;
          const activeCache = globalSequenceCache.get(manifest.id);
          if (!activeCache) return;

          const batchPromises: Promise<any>[] = [];
          const tried = new Set<number>();

          for (let b = 0; b < 2; b++) {
            const winNext = pickNextWindowIndex(activeCache);
            if (winNext !== null && !tried.has(winNext)) {
              tried.add(winNext);
              batchPromises.push(loadSingleFrame(winNext));
              continue;
            }
            if (!lightweightNetwork && queueIdx < frameQueue.length) {
              while (queueIdx < frameQueue.length) {
                const candidate = frameQueue[queueIdx++];
                if (
                  !activeCache.frames.has(candidate) &&
                  !tried.has(candidate) &&
                  Math.abs(candidate - (activeCenterRef.current || 1)) <= windowRadius
                ) {
                  tried.add(candidate);
                  batchPromises.push(loadSingleFrame(candidate));
                  break;
                }
              }
            }
          }

          if (batchPromises.length === 0) return;

          Promise.all(batchPromises).then(() => {
            if (isCancelled) return;
            scheduleNext(loadNextBatch);
          });
        };

        scheduleNext(loadNextBatch);
      });
    };

    // Since idleReady already waits past first frame + requestIdleCallback (or immediate user scroll),
    // start streaming immediately once in proximity & idle!
    startStreaming();
    return () => {
      isCancelled = true;
    };
  }, [
    inProximity,
    idleReady,
    shouldUseStillMode,
    lightweightNetwork,
    totalFrames,
    loadSingleFrame,
    manifest.id,
    estimatedBytesPerFrame,
    isMobile,
    priority,
    maxActiveSequences,
  ]);

  // Byte prefetcher: pull the compressed bytes of the whole sequence (nearest-ahead first) so that
  // decoding during scroll never waits on the network.
  useEffect(() => {
    if (!inProximity || !idleReady || shouldUseStillMode || lightweightNetwork) return;
    const reasons = conditionReasonsRef.current;
    if (reasons.saveData || (isMobile && (reasons.effectiveType === "2g" || reasons.effectiveType === "slow-2g" || reasons.effectiveType === "3g"))) {
      return;
    }
    let cancelled = false;
    let active = 0;
    const concurrency = isMobile ? 4 : 6;
    const attempted = new Set<number>();

    const pickNext = (): number | null => {
      const center = activeCenterRef.current || 1;
      const dir = scrollDirRef.current >= 0 ? 1 : -1;
      for (let step = 0; step < totalFrames; step++) {
        const ahead = center + dir * step;
        if (ahead >= 1 && ahead <= totalFrames && !attempted.has(ahead) && !frameBlobCache.has(getFrameUrl(ahead))) {
          return ahead;
        }
      }
      for (let step = 1; step < totalFrames; step++) {
        const behind = center - dir * step;
        if (behind >= 1 && behind <= totalFrames && !attempted.has(behind) && !frameBlobCache.has(getFrameUrl(behind))) {
          return behind;
        }
      }
      return null;
    };

    const pump = () => {
      while (!cancelled && active < concurrency) {
        const idx = pickNext();
        if (idx === null) return;
        attempted.add(idx);
        active += 1;
        fetchFrameBlob(getFrameUrl(idx))
          .catch(() => null)
          .finally(() => {
            active -= 1;
            if (!cancelled) pump();
          });
      }
    };

    const timer = window.setTimeout(pump, 400);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [inProximity, idleReady, shouldUseStillMode, lightweightNetwork, isMobile, totalFrames, getFrameUrl]);

  // Effect 1: Deferred ScrollTrigger progress/snap observer paired with native CSS sticky wrapper
  // (Zero startup long task during hydration, zero pin-spacer DOM mutations)
  useEffect(() => {
    if (shouldUseStillMode || !idleReady || typeof window === "undefined") return;
    let isMounted = true;
    let stInstance: any = null;
    let prevTargetProgress = 0;

    Promise.all([import("gsap"), import("gsap/ScrollTrigger")]).then(([gsapMod, stMod]) => {
      if (!isMounted || !containerRef.current) return;
      const gsap = gsapMod.default || gsapMod;
      const ScrollTrigger = stMod.ScrollTrigger;
      gsap.registerPlugin(ScrollTrigger);

      const { scrub, snap: snapCfg } = MOTION_CONFIG.scrollVideo;

      stInstance = ScrollTrigger.create({
        trigger: containerRef.current,
        start: "top top",
        end: "bottom bottom",
        pin: false,
        invalidateOnRefresh: true,
        scrub,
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
          if (self.progress !== prevTargetProgress) {
            scrollDirRef.current = self.progress >= prevTargetProgress ? 1 : -1;
            prevTargetProgress = self.progress;
          }
          targetProgressRef.current = self.progress;
          if (onProgress) onProgress(self.progress);
        },
      });

      triggerRef.current = stInstance;
    });

    return () => {
      isMounted = false;
      if (stInstance) stInstance.kill(true);
    };
  }, [shouldUseStillMode, idleReady, manifest, isMobile, onProgress]);

  // Effect 2: Unified Ticker Canvas Drawing & Progressive Frame Render (starts lazily via inProximity + idleReady)
  useEffect(() => {
    if (shouldUseStillMode || !inProximity || !idleReady || typeof window === "undefined") return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = (canvas.getContext("2d", {
      alpha: false,
      desynchronized: true,
    } as CanvasRenderingContext2DSettings) || canvas.getContext("2d", { alpha: false })) as CanvasRenderingContext2D | null;
    if (!ctx) return;

    let lerpedProgress = targetProgressRef.current;
    let progressVelocity = 0;
    let lastDrawnFrameKey = "";
    let lastPrunedCenter = -100;
    let hasDrawnOnce = false;
    let forceRedraw = true;
    let posterDismissed = false;
    let isMounted = true;
    let frameReadState: {
      frameAIdx: number;
      frameBIdx: number;
      alpha: number;
      isActive: boolean;
      needsDomSync: boolean;
      syncedProgress: number;
    } | null = null;

    const inFlightFetches = new Set<number>();
    const windowRadius = isMobile
      ? MOTION_CONFIG.scrollVideo.windowRadiusMobile
      : MOTION_CONFIG.scrollVideo.windowRadiusDesktop;

    // Close-range fallback (used only when canvas has never painted or a near frame <= 6 away exists)
    const findNearLoadedFrame = (cache: FrameCache, targetIndex: number, maxRange = 6) => {
      if (cache.frames.has(targetIndex)) {
        return cache.frames.get(targetIndex)!;
      }
      for (let offset = 1; offset <= maxRange; offset++) {
        const left = targetIndex - offset;
        const right = targetIndex + offset;
        if (left >= 1 && cache.frames.has(left)) return cache.frames.get(left)!;
        if (right <= totalFrames && cache.frames.has(right)) return cache.frames.get(right)!;
      }
      return null;
    };

    const scheduleFrameFetch = (idx: number) => {
      if (
        idx < 1 ||
        idx > totalFrames ||
        inFlightFetches.has(idx) ||
        inFlightFetches.size >= 6 ||
        failedIndicesRef.current.has(idx)
      ) {
        return;
      }
      inFlightFetches.add(idx);
      loadSingleFrame(idx).then((loaded) => {
        inFlightFetches.delete(idx);
        if (loaded && isMounted) {
          forceRedraw = true;
        }
      });
    };

    // Draw one image with cover fit & high-quality filtering
    const drawCover = (frame: ImageBitmap | HTMLImageElement) => {
      const cw = canvas.width;
      const ch = canvas.height;
      const fw = frame.width;
      const fh = frame.height;
      if (!cw || !ch || !fw || !fh) return;

      const hRatio = cw / fw;
      const vRatio = ch / fh;
      const ratio = Math.max(hRatio, vRatio);
      const shiftX = (cw - fw * ratio) / 2;
      const shiftY = (ch - fh * ratio) / 2;

      ctx.drawImage(frame, 0, 0, fw, fh, shiftX, shiftY, fw * ratio, fh * ratio);
    };

    // Draw frame i and optional frame i+1 blended with globalAlpha = fractional part (1 pass per tick)
    const drawBlendedFrames = (
      frameA: ImageBitmap | HTMLImageElement,
      frameB: ImageBitmap | HTMLImageElement | null,
      blendAlpha: number
    ) => {
      try {
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        if (frameB && blendAlpha >= 0.98) {
          ctx.globalAlpha = 1;
          drawCover(frameB);
          return;
        }
        ctx.globalAlpha = 1;
        drawCover(frameA);
        if (frameB && blendAlpha > 0.02) {
          ctx.globalAlpha = blendAlpha;
          drawCover(frameB);
          ctx.globalAlpha = 1;
        }
      } catch {
        ctx.globalAlpha = 1;
      }
    };

    const syncDomForProgress = (progress: number) => {
      const pct = Math.round(progress * 100);
      if (pct !== lastPctRef.current) {
        lastPctRef.current = pct;
        if (progressBarRef.current) {
          progressBarRef.current.style.transform = `scaleX(${Math.max(0, Math.min(1, progress)).toFixed(4)})`;
        }
        if (progressTextRef.current) {
          progressTextRef.current.textContent = `${String(pct).padStart(2, "0")}%`;
        }
        if (scrollCueRef.current) {
          scrollCueRef.current.style.opacity = progress < 0.12 ? "0.95" : "0";
        }
      }

      manifest.overlays.forEach((overlay, idx) => {
        const el = overlayRefs.current[idx];
        if (!el) return;
        const { opacity, translateYOffset, active } = computeOverlayVisualState(
          progress,
          overlay.progressStart,
          overlay.progressEnd,
          idx === 0 && overlay.progressStart <= 0.02
        );
        const vis = opacity > 0.01 ? "visible" : "hidden";
        const nextTransform = `translate3d(0, calc(-50% + ${translateYOffset.toFixed(1)}px), 0)`;
        const nextOpacity = opacity.toFixed(3);
        const prev = overlayCacheRef.current[idx];

        if (!prev || prev.opacity !== nextOpacity) el.style.opacity = nextOpacity;
        if (!prev || prev.transform !== nextTransform) el.style.transform = nextTransform;
        if (!prev || prev.vis !== vis) el.style.visibility = vis;
        if (!prev || prev.active !== active) {
          el.setAttribute("aria-hidden", String(!active));
          if (active) {
            el.classList.add("pointer-events-auto");
            el.classList.remove("pointer-events-none");
          } else {
            el.classList.remove("pointer-events-auto");
            el.classList.add("pointer-events-none");
          }
        }
        overlayCacheRef.current[idx] = {
          opacity: nextOpacity,
          transform: nextTransform,
          vis,
          active,
        };
      });
    };

    // Backing store sizing: exact displaySize * min(dpr, 2 desktop / 1.5 mobile)
    // (Read ONLY on resize/mount, never inside the rAF/ticker draw loop)
    const resizeCanvas = () => {
      const rect = canvas.getBoundingClientRect();
      const dispW = rect.width || window.innerWidth;
      const dispH = rect.height || window.innerHeight;
      const cappedDpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
      const targetW = Math.max(1, Math.round(dispW * cappedDpr));
      const targetH = Math.max(1, Math.round(dispH * cappedDpr));

      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
        // Assigning canvas width/height resets 2D context state; restore high-quality sampling immediately
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
      }
      forceRedraw = true;
    };

    resizeCanvas();
    window.addEventListener("resize", resizeCanvas, { passive: true });

    const {
      frameEpsilon,
      desktopSpringOmega,
      mobileSpringOmega,
      enableDesktopFrameSpring,
      singleFrameThreshold,
    } = MOTION_CONFIG.scrollVideo;
    const useSingleFrameSnap = !isMobile && totalFrames >= singleFrameThreshold;
    const useSpring = isMobile || enableDesktopFrameSpring;
    const springOmega = isMobile ? mobileSpringOmega : desktopSpringOmega;
    let lastLoggedScrollY = 0;

    // Register into single app-wide Read -> Write ticker loop (runs immediately after Lenis raf on the same tick)
    const unsubscribeTicker = subscribeMotionFrame({
      read: (dtMs: number) => {
        if (!isMounted) return;
        const targetProgress = targetProgressRef.current;
        let moved = false;

        if (!useSpring) {
          // Single-smoother mode: follow Lenis-smoothed scroll position directly with zero stacked spring lag
          if (lerpedProgress !== targetProgress) {
            lerpedProgress = targetProgress;
            progressVelocity = 0;
            moved = true;
          }
        } else {
          const diff = lerpedProgress - targetProgress;
          if (Math.abs(diff) > frameEpsilon || Math.abs(progressVelocity) > 0.0008) {
            // Critically-damped spring smooths mobile touch flicks
            const dt = Math.min(Math.max(dtMs / 1000, 0.004), 0.05);
            const exp = Math.exp(-springOmega * dt);
            const nextDiff = (diff + (progressVelocity + springOmega * diff) * dt) * exp;
            progressVelocity =
              (progressVelocity - springOmega * (progressVelocity + springOmega * diff) * dt) * exp;
            lerpedProgress = Math.max(0, Math.min(1, targetProgress + nextDiff));
            moved = true;
          } else if (lerpedProgress !== targetProgress) {
            lerpedProgress = targetProgress;
            progressVelocity = 0;
            moved = true;
          }
        }

        const maxIdxZero = Math.max(0, totalFrames - 1);
        const floatPos = Math.max(0, Math.min(maxIdxZero, lerpedProgress * maxIdxZero));
        const baseZeroIdx = useSingleFrameSnap ? Math.round(floatPos) : Math.floor(floatPos);
        const frameAIdx = Math.max(1, Math.min(totalFrames, baseZeroIdx + 1));
        const frameBIdx = useSingleFrameSnap ? frameAIdx : Math.min(totalFrames, frameAIdx + 1);
        const alpha =
          !useSingleFrameSnap && frameBIdx > frameAIdx
            ? Math.max(0, Math.min(1, floatPos - baseZeroIdx))
            : 0;

        activeCenterRef.current = frameAIdx;
        lastLoggedScrollY = window.scrollY;

        const isActive = !hasDrawnOnce || forceRedraw || moved;
        if (!isActive) {
          frameReadState = null;
          return;
        }

        frameReadState = {
          frameAIdx,
          frameBIdx,
          alpha,
          isActive,
          needsDomSync: moved || !hasDrawnOnce,
          syncedProgress: lerpedProgress,
        };
      },
      write: () => {
        if (!isMounted || !frameReadState) return;
        const { frameAIdx, frameBIdx, alpha, needsDomSync, syncedProgress } = frameReadState;

        if (needsDomSync) {
          syncDomForProgress(syncedProgress);
        }

        const cache = touchSequenceCache(manifest.id, estimatedBytesPerFrame, maxActiveSequences);
        const hasExactA = cache.frames.has(frameAIdx);
        // Never flash far/missing frames once painted: hold the last drawn frame on canvas while next frame decodes
        const frameA = hasExactA
          ? cache.frames.get(frameAIdx)!
          : findNearLoadedFrame(cache, frameAIdx, hasDrawnOnce ? 2 : totalFrames);

        const frameB =
          !useSingleFrameSnap && alpha > 0.02 && frameBIdx !== frameAIdx && cache.frames.has(frameBIdx)
            ? cache.frames.get(frameBIdx)!
            : null;

        if (!hasExactA) scheduleFrameFetch(frameAIdx);
        if (!useSingleFrameSnap && alpha > 0.02 && frameBIdx !== frameAIdx && !frameB) {
          scheduleFrameFetch(frameBIdx);
        }

        // Direction-aware lookahead prefetch + bounded sliding-window memory eviction
        const dir = scrollDirRef.current >= 0 ? 1 : -1;
        for (let look = 1; look <= Math.max(3, windowRadius - 1); look++) {
          const targetPrefetch = frameAIdx + dir * look;
          if (targetPrefetch >= 1 && targetPrefetch <= totalFrames && !cache.frames.has(targetPrefetch)) {
            scheduleFrameFetch(targetPrefetch);
          }
        }
        if (Math.abs(frameAIdx - lastPrunedCenter) >= 3) {
          lastPrunedCenter = frameAIdx;
          pruneSlidingWindow(
            manifest.id,
            frameAIdx,
            windowRadius,
            totalFrames,
            lastGoodFrameRef.current?.index
          );
        }

        const sectionRect =
          hasDrawnOnce && (window as unknown as { __motionDebug?: { enabled?: boolean } }).__motionDebug?.enabled
            ? containerRef.current?.getBoundingClientRect()
            : null;
        if (sectionRect && sectionRect.top < window.innerHeight * 0.5 && sectionRect.bottom > window.innerHeight * 0.5) {
          const w = window as unknown as {
            __motionMiss?: { ticks: number; misses: number; holdSum: number; maxHold: number };
          };
          const m = (w.__motionMiss ||= { ticks: 0, misses: 0, holdSum: 0, maxHold: 0 });
          m.ticks += 1;
          if (!hasExactA) {
            m.misses += 1;
            const hold = Math.abs(frameAIdx - (lastGoodFrameRef.current?.index ?? frameAIdx));
            m.holdSum += hold;
            if (hold > m.maxHold) m.maxHold = hold;
          }
        }

        const resolvedFrameA =
          frameA || (hasDrawnOnce ? lastGoodFrameRef.current?.asset ?? null : null);
        const resolvedIdx = frameA
          ? frameAIdx
          : lastGoodFrameRef.current?.index ?? frameAIdx;

        if (resolvedFrameA) {
          if (frameA) {
            lastGoodFrameRef.current = { index: frameAIdx, asset: frameA };
          }
          const quantizedAlpha = frameB ? Math.round(alpha * 24) : 0;
          const nextKey = `${resolvedIdx}:${frameB ? frameBIdx : 0}:${quantizedAlpha}:${canvas.width}x${canvas.height}`;
          if (!hasDrawnOnce || forceRedraw || nextKey !== lastDrawnFrameKey) {
            drawBlendedFrames(resolvedFrameA, frameB, alpha);
            lastDrawnFrameKey = nextKey;
            hasDrawnOnce = true;
            forceRedraw = false;
            lastReportedFrameRef.current = frameAIdx;
            const log = ((window as any).__terazDebugFrameLog ||= []);
            if (log.length > 600) log.shift();
            log.push({ scrollY: lastLoggedScrollY, frameIdx: frameAIdx });
            publishSectionDebug(syncedProgress, frameAIdx);
          } else if (needsDomSync) {
            lastReportedFrameRef.current = frameAIdx;
            publishSectionDebug(syncedProgress, frameAIdx);
          }
          // Preserve priority hero poster as stable LCP candidate until the user scrolls past 0.2%
          const readyToHidePoster = !priority || syncedProgress > 0.002;
          if (!posterDismissed && hasDrawnOnce && readyToHidePoster) {
            posterDismissed = true;
            setPosterHidden(true);
          }
        } else if (needsDomSync) {
          lastReportedFrameRef.current = frameAIdx;
          publishSectionDebug(syncedProgress, frameAIdx);
        }
      },
    });

    return () => {
      isMounted = false;
      window.removeEventListener("resize", resizeCanvas);
      unsubscribeTicker();
    };
  }, [
    shouldUseStillMode,
    idleReady,
    inProximity,
    manifest,
    framePattern,
    totalFrames,
    isMobile,
    priority,
    loadSingleFrame,
    estimatedBytesPerFrame,
    maxActiveSequences,
    publishSectionDebug,
  ]);

  // Reduced motion / Save-Data / Poster-only fallback layout
  if (shouldUseStillMode) {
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
      data-scroll-video-section="true"
      className={`scroll-video-wrapper relative w-full bg-espresso select-none ${className}`}
      style={
        {
          "--sv-desktop-vh": `${desktopVh}vh`,
          "--sv-mobile-vh": `${mobileVh}vh`,
        } as React.CSSProperties
      }
      aria-label={localize(manifest.title)}
    >
      <div className="sticky top-0 w-full h-screen overflow-hidden bg-espresso">
        {/* 1. Hardware Accelerated Pinned Canvas */}
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover z-0 block pointer-events-none"
        />

        {/* 2. Priority Poster Image (Prevents any flash of unpainted canvas and serves LCP cleanly inside <100% viewport bounds) */}
        <div
          className={`absolute inset-x-0 ${priority ? "inset-y-[1px]" : "inset-y-0"} z-10 transition-opacity duration-700 pointer-events-none ${posterHidden ? "opacity-0 invisible" : "opacity-100 visible"
            }`}
        >
          <Image
            src={manifest.poster}
            alt={localize(manifest.title)}
            fill
            priority={priority}
            fetchPriority={priority ? "high" : undefined}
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
              className={`inline-flex items-center gap-2 max-w-[62vw] sm:max-w-none px-3 sm:px-3.5 py-1.5 rounded-full bg-espresso/90 md:backdrop-blur-[4px] border border-gold-light/35 text-gold-light text-xs font-bold shadow-lg ${!isRtl ? "tracking-wider uppercase" : ""
                }`}
            >
              <Sparkles className="w-3 h-3 text-gold-light shrink-0" />
              <span className="shrink-0">{isRtl ? `فصل ${manifest.chapterNumber}` : `CH ${manifest.chapterNumber}`}</span>
              <span className="text-gold-light/40 shrink-0">•</span>
              <span className="text-cream/95 font-medium truncate">{localize(manifest.title)}</span>
            </div>
          )}

          {/* Minimalist Gold Scrollytelling Progress Hairline */}
          <div className="flex items-center gap-2.5 sm:gap-3 px-2.5 sm:px-3 py-1.5 rounded-full bg-espresso/90 md:backdrop-blur-[4px] border border-gold-light/25 shadow-md shrink-0">
            <div className="w-14 sm:w-20 md:w-32 h-[2px] bg-cream/20 rounded-full overflow-hidden">
              <div
                ref={progressBarRef}
                className={`w-full h-full bg-gradient-to-r from-gold-accent to-gold-light rounded-full ${isRtl ? "origin-right" : "origin-left"
                  }`}
                style={{ transform: "scaleX(0)" }}
              />
            </div>
            <span ref={progressTextRef} className="text-[11px] font-mono text-gold-light font-bold">
              00%
            </span>
          </div>
        </div>

        {/* 5. Progress-Synced Text Overlays (Hold-Static, Zero Overlap) */}
        <div className="absolute inset-0 z-30 pointer-events-none flex flex-col justify-center pt-28 pb-28 sm:pt-28 sm:pb-24 px-4 sm:px-6 md:px-16 lg:px-24">
          {manifest.overlays.map((overlay, idx) => {
            const { opacity, translateYOffset, active } = computeOverlayVisualState(
              0,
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
                ref={(el) => {
                  overlayRefs.current[idx] = el;
                }}
                aria-hidden={!active}
                style={{
                  opacity,
                  transform: `translate3d(0, calc(-50% + ${translateYOffset}px), 0)`,
                  visibility: opacity > 0.01 ? "visible" : "hidden",
                }}
                className={`absolute inset-x-4 sm:inset-x-6 md:inset-x-16 lg:inset-x-24 top-[48%] sm:top-1/2 flex flex-col ${positionClass} ${active ? "pointer-events-auto" : "pointer-events-none"
                  }`}
              >
                <div
                  className={`bg-espresso/88 md:bg-espresso/82 md:backdrop-blur-[4px] border border-gold-light/25 rounded-3xl px-5 py-5 sm:px-9 sm:py-8 shadow-2xl max-w-full flex flex-col gap-3.5 ${overlay.position === "center" || !overlay.position
                      ? "items-center text-center"
                      : "items-start text-start"
                    }`}
                >
                  {overlay.badge && (
                    <div
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gold-light/15 border border-gold-light/40 text-gold-light text-xs font-semibold shadow-sm ${isRtl ? "font-accent text-sm" : "uppercase tracking-wider"
                        }`}
                    >
                      <Sparkles className="w-3 h-3 shrink-0" />
                      <span>{localize(overlay.badge)}</span>
                    </div>
                  )}

                  {priority && idx === 0 ? (
                    <h1
                      className={`hero-display-h1 font-serif font-bold text-cream drop-shadow-md ${isRtl ? "!leading-[1.35]" : "!leading-[1.15]"
                        }`}
                    >
                      {localize(overlay.headline)}
                    </h1>
                  ) : (
                    <h2
                      className={`text-[clamp(1.65rem,3.8vw,3.25rem)] font-serif font-bold text-cream drop-shadow-md ${isRtl ? "leading-[1.35]" : "leading-[1.15]"
                        }`}
                    >
                      {localize(overlay.headline)}
                    </h2>
                  )}

                  {overlay.description && (
                    <p
                      className={`prose-measure text-sm sm:text-base md:text-lg text-cream/90 font-sans ${isRtl ? "leading-[1.8]" : "leading-[1.65]"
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
          ref={scrollCueRef}
          style={{ opacity: 0.95 }}
          className={`absolute bottom-5 sm:bottom-6 z-30 flex flex-col transition-opacity duration-500 pointer-events-none ${isRtl
              ? "right-3 sm:right-6 items-end xl:inset-x-0 xl:items-center"
              : "left-3 sm:left-6 items-start xl:inset-x-0 xl:items-center"
            }`}
        >
          <div className="inline-flex flex-col items-center gap-0.5 px-3 sm:px-4 py-1.5 sm:py-2 rounded-full bg-espresso/90 md:backdrop-blur-[4px] border border-gold-light/25 text-gold-light shadow-lg">
            <span className={`text-[10px] sm:text-[11px] font-medium ${!isRtl ? "tracking-widest uppercase" : ""}`}>
              {isRtl ? "مرر للاستكشاف" : "Scroll to Explore"}
            </span>
            <ChevronDown className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-gold-light animate-bounce" />
          </div>
        </div>
      </div>
    </div>
  );
}
