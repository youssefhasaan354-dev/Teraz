/**
 * TERAZ — Centralized Scroll Motion & Video Scrollytelling Configuration
 * ----------------------------------------------------------------------
 * Tune every scroll feel, frame-damping, pinned chapter height, and
 * overlay HOLD timing parameter from this single file.
 */

export const MOTION_CONFIG = {
  /**
   * Lenis Desktop Smooth Scroll Physics
   * Note: Mobile devices skip Lenis and use native touch momentum for 0ms TBT.
   */
  lenis: {
    /** Single-pass smooth scroll lerp factor (0.08–0.12 = silky responsive without lag or wobble) */
    lerp: 0.1,
    /** Mouse wheel travel multiplier (< 1 slows slightly for control, 1 = native) */
    wheelMultiplier: 0.85,
    /** Touch drag multiplier for trackpads / touchscreens */
    touchMultiplier: 1.1,
    smoothWheel: true,
  },

  /**
   * ScrollVideoSection Canvas Scrubbing & Chapter Pacing
   */
  scrollVideo: {
    /** Per-frame interpolation factor when direct fallback damping is used */
    frameDamping: 0.1,
    /** When false on desktop, frame index follows Lenis's smoothed scroll position 1:1 (prevents stacked lag/wobble) */
    enableDesktopFrameSpring: false,
    /** Critically-damped spring angular velocity (rad/s) for desktop override (if enabled) & mobile touch flicks */
    desktopSpringOmega: 15,
    mobileSpringOmega: 11.5,
    /** Sliding window radius of decoded ImageBitmaps kept around active frame (bounded memory budget) */
    windowRadiusDesktop: 6,
    windowRadiusMobile: 10,
    /** Max active sequence caches kept simultaneously (1 for >=1600px desktop / mobile to cap decoded RAM) */
    maxActiveSequencesHighRes: 1,
    /** Sequence count threshold at/above which two-frame alpha blending is disabled on desktop (zero ghosting) */
    singleFrameThreshold: 180,
    /** Threshold below which lerped progress snaps cleanly to target progress */
    frameEpsilon: 0.0004,
    /** GSAP ScrollTrigger scrub: `true` tracks smoothed scroll immediately with zero stacked scrub lag */
    scrub: true as boolean | number,

    /**
     * Pinned chapter scroll distances measured in viewport-height (vh) units.
     * Higher vh = slower camera playback and longer reading time per chapter.
     */
    chapters: {
      /** Ch. 01: Hero kitchen orbit */
      hero: {
        desktopVh: 420,
        mobileVh: 330,
      },
      /** Ch. 02–06: Bedrooms, Living, Aluminum Kitchens, Cladding, Office */
      standard: {
        desktopVh: 370,
        mobileVh: 290,
      },
    },

    /**
     * Progress-synced overlay fade & static HOLD timing.
     * With a typical 0.30 progress window and 0.045 maxEdgeFade, each overlay
     * holds fully static (opacity: 1) for >= 70% of its window (well above 35%).
     */
    overlay: {
      /** Minimum normalized span (0..1) assumed when computing edge fades */
      minSpan: 0.05,
      /** Maximum fade-in/fade-out edge length in normalized chapter progress (0..1) */
      maxEdgeFade: 0.045,
      /** Maximum share of a single overlay's window spent fading on one side (<= 0.32 keeps >= 36% static HOLD) */
      edgeRatioOfSpan: 0.22,
      /** Minimum opacity before pointer-events become clickable */
      activeOpacityThreshold: 0.15,
      /** Vertical slide offset (px) during entrance and exit transitions */
      enterTranslateY: 12,
      exitTranslateY: -8,
    },

    /**
     * Gentle chapter-end snapping to settle cleanly on the closing CTA and chapter exit
     * without grabbing or overshooting mid-chapter exploration.
     */
    snap: {
      startSnapBelow: 0.025,
      ctaZoneStart: 0.84,
      ctaZoneEnd: 0.94,
      ctaStopProgress: 0.87,
      endSnapAbove: 0.965,
      durationMin: 0.25,
      durationMax: 0.55,
      delay: 0.22,
      ease: "power2.out",
    },
  },
} as const;

/**
 * Resolves the effective pin height (in vh) for a given ScrollVideoSection sequence.
 */
export function getChapterScrollLengthVh(
  sequenceId: string,
  isMobile: boolean,
  explicitDesktopVh?: number,
  isHeroOverride?: boolean
): number {
  const isHero = isHeroOverride || sequenceId === "kitchen-hero";
  const preset = isHero
    ? MOTION_CONFIG.scrollVideo.chapters.hero
    : MOTION_CONFIG.scrollVideo.chapters.standard;

  const desktopVh = explicitDesktopVh && explicitDesktopVh > 0 ? explicitDesktopVh : preset.desktopVh;
  if (!isMobile) return desktopVh;

  // If using the configured preset desktopVh, return the exact mobileVh preset;
  // if an admin customized a longer desktopVh, scale proportionally using the preset ratio.
  if (desktopVh === preset.desktopVh) {
    return preset.mobileVh;
  }
  const ratio = preset.mobileVh / preset.desktopVh;
  return Math.max(260, Math.round(desktopVh * ratio));
}
