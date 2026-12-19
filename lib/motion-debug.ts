"use client";

export type MotionMode = "animated" | "still" | "sparse";

export interface MotionSectionDebugReasons {
  reducedMotion: boolean;
  prefersReducedMotion: boolean;
  saveData: boolean;
  effectiveType: string;
  slowMobileConnection: boolean;
  forcePosterFallback: boolean;
  avifSupported: boolean;
  usingFallback: boolean;
  lightweightNetwork: boolean;
  mobileMode?: string;
}

export interface MotionSectionDebugInfo {
  id: string;
  chapterNumber?: string;
  mode: MotionMode;
  reason: string;
  reasons: MotionSectionDebugReasons;
  isMobile: boolean;
  pattern: string;
  totalFrames: number;
  framesDecoded: number;
  failedFramesCount: number;
  currentFrameIndex: number;
  scrollProgress: number;
  lenisInitialized: boolean;
  scrollTriggerInitialized: boolean;
  updatedAt: number;
}

export interface MotionDebugSnapshot {
  enabled: boolean;
  lenisInitialized: boolean;
  scrollTriggerInitialized: boolean;
  scrollTriggerCount: number;
  longFramesCount: number;
  isReducedMotion: boolean;
  isMobile: boolean;
  sections: Record<string, MotionSectionDebugInfo>;
}

const initialState: MotionDebugSnapshot = {
  enabled: false,
  lenisInitialized: false,
  scrollTriggerInitialized: false,
  scrollTriggerCount: 0,
  longFramesCount: 0,
  isReducedMotion: false,
  isMobile: false,
  sections: {},
};

function getTargetStore(): MotionDebugSnapshot {
  if (typeof window === "undefined") return initialState;
  const w = window as unknown as { __motionDebug?: MotionDebugSnapshot };
  if (!w.__motionDebug) {
    w.__motionDebug = {
      ...initialState,
      sections: {},
    };
  }
  return w.__motionDebug;
}

export function isMotionDebugQueryEnabled(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return new URLSearchParams(window.location.search).get("motiondebug") === "1";
  } catch {
    return false;
  }
}

export function updateMotionEngineDebug(patch: Partial<Omit<MotionDebugSnapshot, "sections">>) {
  if (typeof window === "undefined") return;
  const store = getTargetStore();
  Object.assign(store, patch);
  for (const key of Object.keys(store.sections)) {
    store.sections[key] = {
      ...store.sections[key],
      lenisInitialized: store.lenisInitialized,
      scrollTriggerInitialized: store.scrollTriggerInitialized,
    };
  }
}

export function updateMotionSectionDebug(
  id: string,
  sectionData: Omit<MotionSectionDebugInfo, "lenisInitialized" | "scrollTriggerInitialized" | "updatedAt">
) {
  if (typeof window === "undefined") return;
  const store = getTargetStore();
  store.sections[id] = {
    ...sectionData,
    lenisInitialized: store.lenisInitialized,
    scrollTriggerInitialized: store.scrollTriggerInitialized,
    updatedAt: Date.now(),
  };
}

export function removeMotionSectionDebug(id: string) {
  if (typeof window === "undefined") return;
  const store = getTargetStore();
  delete store.sections[id];
}

export function readMotionDebugSnapshot(): MotionDebugSnapshot {
  return getTargetStore();
}
