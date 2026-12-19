"use client";

/**
 * Centralized Single-Loop Motion & ScrollTrigger Ticker
 * ------------------------------------------------------
 * Ensures all canvas sequences, progress indicators, and scroll listeners
 * share ONE requestAnimationFrame / GSAP ticker loop, batching all DOM/scroll
 * reads before DOM/canvas writes to eliminate layout thrashing.
 */

export interface MotionFrameTask {
  /** Called first every active frame to read scroll state / targets */
  read?: (dtMs: number, now: number) => void;
  /** Called second every active frame to perform canvas / GPU transform writes */
  write?: (dtMs: number, now: number) => void;
}

const tasks = new Set<MotionFrameTask>();
let externalDriverActive = false;
let fallbackRafId: number | null = null;
let lastFallbackNow = 0;
let nativeScrollBound = false;

let cachedScrollY = 0;
let cachedMaxScroll = 1;
let cachedInnerWidth = 1440;
let cachedInnerHeight = 900;
let layoutRo: ResizeObserver | null = null;

let refreshTimer: ReturnType<typeof setTimeout> | null = null;
let lastRefreshAt = 0;

function updateViewportBounds() {
  if (typeof window === "undefined") return;
  cachedInnerWidth = window.innerWidth || 1440;
  cachedInnerHeight = window.innerHeight || 900;
  cachedMaxScroll = Math.max(1, document.documentElement.scrollHeight - cachedInnerHeight);
}

/**
 * Returns the cached scroll metrics read once per tick (no layout thrashing across subscribers).
 */
export function getTickScrollState() {
  return {
    scrollY: cachedScrollY,
    maxScroll: cachedMaxScroll,
    innerWidth: cachedInnerWidth,
    innerHeight: cachedInnerHeight,
  };
}

function onNativeScroll() {
  if (!externalDriverActive && tasks.size > 0) {
    ensureFallbackLoop();
  }
}

function bindGlobalBoundsWatchers() {
  if (typeof window === "undefined" || nativeScrollBound) return;
  nativeScrollBound = true;
  updateViewportBounds();
  cachedScrollY = window.scrollY;
  window.addEventListener("scroll", onNativeScroll, { passive: true });
  window.addEventListener("resize", updateViewportBounds, { passive: true });
  if (typeof ResizeObserver !== "undefined" && document.body) {
    layoutRo = new ResizeObserver(updateViewportBounds);
    layoutRo.observe(document.body);
  }
}

function stopFallbackLoop() {
  if (fallbackRafId !== null && typeof cancelAnimationFrame !== "undefined") {
    cancelAnimationFrame(fallbackRafId);
    fallbackRafId = null;
  }
}

function runFallbackFrame(now: number) {
  fallbackRafId = null;
  if (externalDriverActive || tasks.size === 0) return;
  const dtMs = lastFallbackNow > 0 ? Math.min(Math.max(now - lastFallbackNow, 4), 50) : 16.67;
  lastFallbackNow = now;
  tickMotionSubscribers(dtMs, now);
  if (!externalDriverActive && tasks.size > 0) {
    fallbackRafId = requestAnimationFrame(runFallbackFrame);
  }
}

function ensureFallbackLoop() {
  if (externalDriverActive || fallbackRafId !== null || tasks.size === 0) return;
  if (typeof requestAnimationFrame === "undefined") return;
  lastFallbackNow = performance.now();
  fallbackRafId = requestAnimationFrame(runFallbackFrame);
}

/**
 * Called by SmoothScrollProvider's GSAP ticker (one loop driving Lenis + ScrollVideo).
 */
export function setExternalTickerActive(active: boolean) {
  externalDriverActive = active;
  if (active) {
    stopFallbackLoop();
  } else if (tasks.size > 0) {
    ensureFallbackLoop();
  }
}

/**
 * Executes all registered frame tasks in strict Read -> Write phase order.
 */
export function tickMotionSubscribers(dtMs: number, now: number) {
  if (typeof window !== "undefined") {
    cachedScrollY = window.scrollY;
  }
  if (tasks.size === 0) return;
  const snapshot = Array.from(tasks);
  for (let i = 0; i < snapshot.length; i++) {
    snapshot[i].read?.(dtMs, now);
  }
  for (let i = 0; i < snapshot.length; i++) {
    snapshot[i].write?.(dtMs, now);
  }
}

/**
 * Subscribe a frame task to the unified single ticker loop.
 */
export function subscribeMotionFrame(task: MotionFrameTask): () => void {
  bindGlobalBoundsWatchers();
  tasks.add(task);
  if (!externalDriverActive) {
    ensureFallbackLoop();
  }
  return () => {
    tasks.delete(task);
    if (tasks.size === 0) {
      stopFallbackLoop();
    }
  };
}

/**
 * Global debounced ScrollTrigger.refresh() to prevent refresh storms when multiple
 * dynamic or pinned sections mount/resize concurrently.
 */
export function scheduleScrollTriggerRefresh(delayMs = 180) {
  if (typeof window === "undefined") return;
  if (refreshTimer) clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => {
    refreshTimer = null;
    const now = performance.now();
    // Skip redundant refresh if another triggered cleanly < 80ms ago
    if (now - lastRefreshAt < 80) return;
    lastRefreshAt = now;
    import("gsap/ScrollTrigger")
      .then(({ ScrollTrigger }) => {
        ScrollTrigger.refresh();
      })
      .catch(() => {});
  }, delayMs);
}

/**
 * Defers non-critical startup work until after the first painted frame + idle slot
 * (or immediately upon first user scroll/pointer/touch intent).
 */
export function scheduleAfterFirstFrameIdle(
  callback: () => void,
  timeoutMs = 1500
): () => void {
  if (typeof window === "undefined") return () => {};
  let cancelled = false;
  let fired = false;
  let rafId = 0;
  let idleId = 0;
  let timerId: ReturnType<typeof setTimeout> | null = null;

  const cleanupListeners = () => {
    window.removeEventListener("scroll", wakeNow);
    window.removeEventListener("pointerdown", wakeNow);
    window.removeEventListener("touchstart", wakeNow);
    window.removeEventListener("wheel", wakeNow);
  };

  const runOnce = () => {
    if (cancelled || fired) return;
    fired = true;
    cleanupListeners();
    callback();
  };

  const wakeNow = () => {
    if (idleId && "cancelIdleCallback" in window) {
      (window as any).cancelIdleCallback(idleId);
      idleId = 0;
    }
    if (timerId) {
      clearTimeout(timerId);
      timerId = null;
    }
    runOnce();
  };

  window.addEventListener("scroll", wakeNow, { passive: true, once: true });
  window.addEventListener("pointerdown", wakeNow, { passive: true, once: true });
  window.addEventListener("touchstart", wakeNow, { passive: true, once: true });
  window.addEventListener("wheel", wakeNow, { passive: true, once: true });

  rafId = requestAnimationFrame(() => {
    if (cancelled || fired) return;
    if ("requestIdleCallback" in window) {
      idleId = (window as any).requestIdleCallback(runOnce, { timeout: timeoutMs });
    } else {
      timerId = setTimeout(runOnce, Math.min(timeoutMs, 350));
    }
  });

  return () => {
    cancelled = true;
    cleanupListeners();
    if (rafId) cancelAnimationFrame(rafId);
    if (idleId && "cancelIdleCallback" in window) {
      (window as any).cancelIdleCallback(idleId);
    }
    if (timerId) clearTimeout(timerId);
  };
}
