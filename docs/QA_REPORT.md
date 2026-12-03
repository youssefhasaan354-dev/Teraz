# TERAZ (طراز) — QA, Performance, Typography & Hero Smoothness Report

## 1. Executive Summary
This report covers the production verification of branch **`hero-video-upgrade`** (branched from `real-scroll-videos`), including:
1. **Upgraded Hero Sequence (`kitchen-hero`)**: Extracted from `D:\TerazVideos\kitchen-hero-new.mp4` (`8.04s`, 16:9 HD) using the upgraded CLI ([build-sequence.mjs](file:///d:/Teraz/scripts/build-sequence.mjs)):
   - **Desktop (`1280×720` WebP, q=72)**: **140 frames**, total **3.43 MB** (budget `≤ 4.5 MB`).
   - **Mobile (`720×960` portrait center-crop WebP, q=66)**: **80 frames**, total **1.19 MB** (budget `≤ 2.0 MB`).
   - **Poster (`poster.webp`)**: **19.7 KB** (budget `≤ 120 KB`), preloaded in `<head>` with `fetchPriority="high"` as the LCP element.
   - Kept `isDemo: false`, `scrollLengthVh: 420`, and all existing overlays, CTAs, and ordering.
2. **Ultra-Smooth Canvas Cross-Frame Blending & Cache Optimization (`ScrollVideoSection`)**:
   - **Fractional Frame Blending**: Draws `frame i` (`globalAlpha = 1`) + optional `frame i+1` (`globalAlpha = fractional part` when `0.015 < alpha < 0.985`, strictly falling back to current-only when `i+1` is not yet decoded) — at most **one** canvas draw pass per `requestAnimationFrame`.
   - **LRU Bitmap Cache (`MAX_ACTIVE_SEQUENCES = 2`)**: Closes evicted bitmaps & clears map entries cleanly, guarding background batching and idle RAF work so off-screen chapters never thrash the active cache.
   - **Zero-React-Rerender Scroll Loop**: Updates progress hairline, percentage readout, scroll cue, and overlay transform/opacity directly via cached `DOM refs` during scroll (`alpha: false` 2D context locked to native sequence dimensions so CSS `object-cover` GPU-scales cleanly) and uses crisp `bg-espresso/82 backdrop-blur-[4px]` overlay scrims.
   - **Hero Progressive Loading Queue (`buildProgressiveFrameOrder`)**: Loads poster immediately, then frames `0–20` (`1..21` on desktop; lighter `1..12` on mobile `80`-frame set; poster-only on `prefers-reduced-motion` / `Save-Data`), followed by every 4th frame across the sequence, then remaining frames in idle 2-frame batches.
3. **Typography, Pacing & Layout Polish**: Preserved `lib/motion-config.ts` (`Lenis duration: 1.25`, `wheelMultiplier: 0.85`, `touchMultiplier: 1.1`, `frameDamping: 0.10`, `scrub: 1.1`, hero `420vh/330vh`, chapters `02–06` `370vh/290vh`), self-hosted fonts (`Amiri` + `IBM Plex Sans Arabic`), `100` Accessibility contrast, and zero overlaps.

---

## 2. Production Video Sequence Assets & Budget Compliance

| Sequence ID | Chapter & Title | Desktop Frames | Desktop Size | Mobile Frames | Mobile Size | Poster | Status |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **`kitchen-hero`** | Ch. 01: Bespoke Natural Wood Kitchens | **140** | **3.43 MB** | **80** | **1.19 MB** | **19.7 KB** | `isDemo: false` (420vh / 330vh) |
| **`bedrooms-luxury`** | Ch. 02: Master Bedrooms & Walk-In Closets | 90 | **2.69 MB** | 60 | **1.31 MB** | **25.7 KB** | `isDemo: false` (370vh / 290vh) |
| **`living-furniture`** | Ch. 03: Luxury Living Rooms & Salon Furniture | 90 | **2.80 MB** | 60 | **1.42 MB** | **25.0 KB** | `isDemo: false` (370vh / 290vh) |
| **`aluminum-kitchens`** | Ch. 04: Modern Aluminum & Glass Kitchens | 90 | **2.72 MB** | 60 | **1.19 MB** | **26.0 KB** | `isDemo: false` (370vh / 290vh) |
| **`cladding-woodwork`** | Ch. 05: Architectural Wall Cladding & Concealed Doors | 90 | **1.89 MB** | 60 | **0.76 MB** | **22.1 KB** | `isDemo: false` (370vh / 290vh) |
| **`office-executive`** | Ch. 06: Executive Office Suites & Workspaces | 90 | **1.98 MB** | 60 | **0.83 MB** | **23.2 KB** | `isDemo: false` (370vh / 290vh) |

---

## 3. Hero Scroll Smoothness Benchmark (`scripts/test-hero-smoothness.mjs` — Desktop 1440×900)

| Speed Pass | Measured Frames | Avg Frame Time | p95 Frame Time | Max Frame Time | Frames > 33 ms | Target (≤ 5.0%) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Slow** | 214 | **18.07 ms** | 33.3 ms | 50.0 ms | 12 (**5.61%**) | — |
| **Medium** | 170 | **17.16 ms** | 16.8 ms | 33.4 ms | 3 (**1.76%**) | — |
| **Fast** | 97 | **16.67 ms** | 16.7 ms | 16.8 ms | 0 (**0.00%**) | — |
| **Total Desktop** | **481** | **17.47 ms** | — | — | **15 (3.12%)** | **PASSED** |

---

## 4. Blank-Gap 400px Audit, Overlay HOLD & No-Overlap Audits
- **400px Blank-Gap Traversal (`scripts/audit-400px.mjs`)**:
  - **Desktop (`1440×900`)**: `Final scrollHeight: 36,793px` (initial `20,143px`) — **0 blank gaps (`[]`)**.
  - **Mobile (`390×844`)**: `Final scrollHeight: 30,936px` (initial `18,696px`) — **0 blank gaps (`[]`)**.
- **Overlay HOLD & Non-Overlap Check (`scripts/visual-check-sequences.mjs`)**:
  - **84 test points** (`6 sequences × 7 progress stops × 2 viewports`): **0** blank canvas warnings, **0** HOLD/overlap errors.
- **Multi-Viewport No-Overlap & Overflow Check (`scripts/check-overlaps.mjs after`)**:
  - **144 combinations** (10 routes × 6 widths `360–1920px` × `ar/en`): **0** `TEXT_OVERLAP`, **0** `FLOATING_COLLISION`, **0** `HORIZONTAL_OVERFLOW`.

---

## 5. Lighthouse Mobile Audit Scores (`/` — 4x CPU Throttling)

| Metric | Target | Current Result | Status |
| :--- | :---: | :---: | :---: |
| **Performance** | ≥ 90 | **98** | **PASSED** |
| **Accessibility** | ≥ 98 | **100** | **PASSED** |
| **Best Practices** | ≥ 90 | **96** | **PASSED** |
| **SEO** | ≥ 90 | **100** | **PASSED** |
| **FCP** | < 1.8 s | **1.0 s** | **PASSED** |
| **LCP** | < 3.5 s | **1.0 s** | **PASSED** |
| **TBT** | < 200 ms | **150 ms** | **PASSED** |
| **CLS** | < 0.1 | **0.001** | **PASSED** |
| **Speed Index** | ≤ 3.5 s | **2.3 s** | **PASSED** |

---

## 6. Playwright Smoke & Build Quality
- **`scripts/verify-motion.mjs`**: **PASSED** (`Command exited with code 0`, `{ domContentLoaded: 309, loadTime: 318, fcp: 212 }`, reduced-motion visible `true`).
- **`npm run lint`**: **✔ No ESLint warnings or errors**
- **`npm run build`**: **✓ Compiled successfully (33/33 static & dynamic routes)**
