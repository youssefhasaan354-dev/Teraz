# TERAZ (طراز) — QA, Performance, Typography & Scroll Pacing Report

## 1. Executive Summary
This report covers the production verification of branch **`real-scroll-videos`**, including:
1. All 6 production video sequences extracted from `D:\TerazVideos` (WebP desktop & mobile portrait).
2. Full elimination of the Home page blank gap (`overflow-x: clip`, `Reveal` / `ImageReveal` / `LineDraw` viewport fallbacks, and synchronized `ScrollTrigger.refresh()`).
3. Restored Tailwind CSS `<alpha-value>` RGB tokens (`app/globals.css` & `tailwind.config.ts`) and quiet-luxury contrast tuning (`--color-gold` darkened to `#78511E` >= 5.3:1 on light cream; `--color-taupe` `#544434`; `text-gold-light` / `text-cream/85` / `bg-espresso` high-contrast CTAs on dark surfaces and headers).
4. **Centralized Snappier Luxury Scroll Pacing (`lib/motion-config.ts`)**:
   - All scroll & scrollytelling tuning values moved into `lib/motion-config.ts` (`MOTION_CONFIG` + `getChapterScrollLengthVh()`):
     - **Lenis Desktop**: `duration: 1.25` (from `1.5`), `wheelMultiplier: 0.85` (from `0.68`), `touchMultiplier: 1.1` (from `0.95`).
     - **`ScrollVideoSection` Scrubbing**: `frameDamping: 0.10` (from `0.075`), `scrub: 1.1` (from `1.35`).
     - **Pinned Chapter Lengths**: Hero (`kitchen-hero`) **420vh desktop / 330vh mobile**; Chapters `02–06` **370vh desktop / 290vh mobile**.
     - **Overlay Hold & Gentle Snap**: static `opacity: 1` **HOLD** plateau covers >= 70% of each 0.30 progress window (`maxEdgeFade: 0.045`, `edgeRatioOfSpan: 0.22`, strictly above 35%), zero multi-overlay collisions, and gentle chapter-end snapping (`ctaZoneStart: 0.84` -> `ctaStopProgress: 0.87`, `endSnapAbove: 0.965`).
5. **Typography & Layout Polish (Self-Hosted Fonts + Zero Overlaps)**:
   - Self-hosted `next/font/local` (`app/fonts/*.woff2`) with critical Arabic body (`IBM Plex Sans Arabic` 300–700) & Arabic heading (`Amiri` 400/700, chosen over `Noto Naskh Arabic` via side-by-side comparison) preloaded (`preload: true`).
   - Zero `letter-spacing` on RTL Arabic, conditional English-only `uppercase tracking-*`, fluid `clamp()` headings, `.prose-measure` (`65ch`), and zero overlaps across all 144 multi-viewport test combinations.

---

## 2. Production Video Sequence Assets & Budget Compliance

| Sequence ID | Chapter & Title | Desktop Frames | Desktop Size | Mobile Frames | Mobile Size | Poster | Status |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **`kitchen-hero`** | Ch. 01: Bespoke Natural Wood Kitchens | 90 | **2.22 MB** | 60 | **0.81 MB** | **25.2 KB** | `isDemo: false` (420vh / 330vh) |
| **`bedrooms-luxury`** | Ch. 02: Master Bedrooms & Walk-In Closets | 90 | **2.69 MB** | 60 | **1.31 MB** | **25.7 KB** | `isDemo: false` (370vh / 290vh) |
| **`living-furniture`** | Ch. 03: Luxury Living Rooms & Salon Furniture | 90 | **2.80 MB** | 60 | **1.42 MB** | **25.0 KB** | `isDemo: false` (370vh / 290vh) |
| **`aluminum-kitchens`** | Ch. 04: Modern Aluminum & Glass Kitchens | 90 | **2.72 MB** | 60 | **1.19 MB** | **26.0 KB** | `isDemo: false` (370vh / 290vh) |
| **`cladding-woodwork`** | Ch. 05: Architectural Wall Cladding & Concealed Doors | 90 | **1.89 MB** | 60 | **0.76 MB** | **22.1 KB** | `isDemo: false` (370vh / 290vh) |
| **`office-executive`** | Ch. 06: Executive Office Suites & Workspaces | 90 | **1.98 MB** | 60 | **0.83 MB** | **23.2 KB** | `isDemo: false` (370vh / 290vh) |

---

## 3. Blank-Gap 400px Audit, Overlay HOLD Check & Overlap Audit
- **400px Blank-Gap Traversal (`scripts/audit-400px.mjs`)**:
  - **Desktop (`1440×900`)**: `Final scrollHeight: 36,793px` (initial `20,143px`) — **0 blank gaps (`[]`)**.
  - **Mobile (`390×844`)**: `Final scrollHeight: 30,936px` (initial `18,696px`) — **0 blank gaps (`[]`)**.
- **Overlay HOLD & Non-Overlap Check (`scripts/visual-check-sequences.mjs`)**:
  - **84 test points** (`6 sequences × 7 progress stops: 0%, 15%, 32%, 50%, 66%, 85%, 99% × 2 viewports`):
  - **Blank canvas warnings**: **0**.
  - **HOLD / non-overlap errors**: **0** — every HOLD stop (`0%`, `15%`, `50%`, `85%`) rendered exactly `1` overlay at `opacity = 1`, and transition gap stops (`32%`, `66%`) rendered `0` overlays (`cnt = 0`).
- **Multi-Viewport Overlap & Overflow Check (`scripts/check-overlaps.mjs`)**:
  - Verified **144 combinations** (10 routes × 6 widths `360–1920px` × `ar/en`) with **0** `TEXT_OVERLAP`, **0** `FLOATING_COLLISION`, and **0** `HORIZONTAL_OVERFLOW`.

---

## 4. Lighthouse Mobile Audit Scores (`/` — 4x CPU Throttling)

| Metric | Target | Previous Result | Current Result | Status |
| :--- | :---: | :---: | :---: | :--- |
| **Performance** | ≥ 90 | 98 | **99** | **PASSED** |
| **Accessibility** | ≥ 98 | 100 | **100** | **PASSED** |
| **Best Practices** | ≥ 90 | 96 | **96** | **PASSED** |
| **SEO** | ≥ 90 | 100 | **100** | **PASSED** |
| **FCP** | < 1.8 s | 1.0 s | **1.0 s** | **PASSED** |
| **LCP** | < 3.5 s | 1.0 s | **1.0 s** | **PASSED** |
| **TBT** | < 200 ms | 170 ms | **110 ms** | **PASSED** |
| **CLS** | < 0.1 | 0.001 | **0.001** | **PASSED** |
| **Speed Index** | ≤ 3.5 s | 2.5 s | **2.4 s** | **PASSED** |

---

## 5. Playwright Smoke Suite (`scripts/verify-motion.mjs`)
- **Routes Verified (Desktop 1440×900 & Mobile 390×844)**: `/`, `/categories`, `/products`, `/projects`, `/configurator`, `/contact`
- **Reduced Motion (`prefers-reduced-motion: reduce`)**: **PASSED** (`Reduced motion heading visible: true`)
- **Mobile Navigation Timing**: `{ domContentLoaded: 246, loadTime: 254, fcp: 176 }` (ms)

---

## 6. Build Quality
- **`npm run lint`**: **✔ No ESLint warnings or errors**
- **`npm run build`**: **✓ Compiled successfully (33/33 static & dynamic routes)**
