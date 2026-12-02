# TERAZ (طراز) — QA, Performance, Typography & Layout Polish Report

## 1. Executive Summary
This report covers the production verification of branch **`real-scroll-videos`**, including:
1. All 6 production video sequences extracted from `D:\TerazVideos` (WebP desktop & mobile portrait).
2. Full elimination of the Home page blank gap (`overflow-x: clip`, `Reveal` / `ImageReveal` / `LineDraw` viewport fallbacks, and synchronized `ScrollTrigger.refresh()`).
3. Restored Tailwind CSS `<alpha-value>` RGB tokens (`app/globals.css` & `tailwind.config.ts`) and quiet-luxury contrast tuning (`--color-gold` darkened to `#78511E` >= 5.3:1 on light cream; `--color-taupe` `#544434`; `text-gold-light` / `text-cream/85` / `bg-espresso` high-contrast CTAs on dark surfaces and headers).
4. Calm, readable scroll pacing: tuned Lenis (`duration: 1.5`, `wheelMultiplier: 0.68`, `touchMultiplier: 0.95`), `lerp: 0.075` / `scrub: 1.35`, **480–540vh desktop / 374–421vh mobile** chapters, static **HOLD** overlay plateaus, and gentle chapter-end snapping.
5. **Typography & Layout Polish (Self-Hosted Fonts + Zero Overlaps)**:
   - Switched to **self-hosted `next/font/local`** subsets (`app/fonts/*.woff2`) with only critical Arabic body (`IBM Plex Sans Arabic` 300–700) & Arabic heading (`Amiri` 400/700) preloaded (`preload: true`), plus `Cormorant Garamond` / `Manrope` (English) and `Aref Ruqaa` (small Arabic badge accent).
   - **Font Comparison (`Amiri` vs `Noto Naskh Arabic`)**: Side-by-side desktop screenshots on `/` and `/categories` (`docs/screenshots/polish/font-amiri-*.png` vs `font-noto-*.png`) confirmed **Amiri** matches the high-contrast calligraphic modulation of the Teraz brand serif logo more faithfully and balances headline line-wrapping cleanly.
   - Zero `letter-spacing` on RTL Arabic (`[dir="rtl"]` `letter-spacing: 0 !important`), conditional English-only `uppercase tracking-*`, fluid `clamp()` sizing (`.hero-display-h1`, `.page-display-h1`), Arabic `leading-[1.35–1.38]` headings & `1.75–1.8` body, `.prose-measure` (`65ch` max line length), and `text-wrap: balance` / `pretty`.
   - Zero-overlap responsive geometry across all 10 tested routes × 6 viewports (`360–1920px`) × Arabic/English (`328` before issues reduced to `0` after polish): converted `SplitText` to `block`, widened desktop outer gutters (`max-w-[1120px]`), repositioned `ScrollVideoSection` bottom cue opposite mobile `FloatingActions`, removed overlapping card pills (`PinnedStory`, `KitchenConfigurator`) and product detail fixed bottom bar, and replaced clipped `overflow-x-auto` filter bars with `flex-wrap`.

---

## 2. Production Video Sequence Assets & Budget Compliance

| Sequence ID | Chapter & Title | Desktop Frames | Desktop Size | Mobile Frames | Mobile Size | Poster | Status |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **`kitchen-hero`** | Ch. 01: Bespoke Natural Wood Kitchens | 90 | **2.22 MB** | 60 | **0.81 MB** | **25.2 KB** | `isDemo: false` (540vh / 421vh) |
| **`bedrooms-luxury`** | Ch. 02: Master Bedrooms & Walk-In Closets | 90 | **2.69 MB** | 60 | **1.31 MB** | **25.7 KB** | `isDemo: false` (480vh / 374vh) |
| **`living-furniture`** | Ch. 03: Luxury Living Rooms & Salon Furniture | 90 | **2.80 MB** | 60 | **1.42 MB** | **25.0 KB** | `isDemo: false` (480vh / 374vh) |
| **`aluminum-kitchens`** | Ch. 04: Modern Aluminum & Glass Kitchens | 90 | **2.72 MB** | 60 | **1.19 MB** | **26.0 KB** | `isDemo: false` (480vh / 374vh) |
| **`cladding-woodwork`** | Ch. 05: Architectural Wall Cladding & Concealed Doors | 90 | **1.89 MB** | 60 | **0.76 MB** | **22.1 KB** | `isDemo: false` (480vh / 374vh) |
| **`office-executive`** | Ch. 06: Executive Office Suites & Workspaces | 90 | **1.98 MB** | 60 | **0.83 MB** | **23.2 KB** | `isDemo: false` (480vh / 374vh) |

---

## 3. Blank-Gap 400px Scroll Audit & Overlap Audit
- **400px Blank-Gap Traversal (`scripts/audit-400px.mjs`)**: Desktop `1440×900` (`final scrollHeight: 42,823px`) and Mobile `390×844` (`final scrollHeight: 35,249px`) — **0 blank gaps detected (`[]`)**.
- **Multi-Viewport Overlap & Overflow Check (`scripts/check-overlaps.mjs`)**:
  - **Scope**: 10 routes (`/`, `/categories`, `/categories/wooden-kitchens`, `/products`, `/products/royal-oak-kitchen`, `/projects`, `/services`, `/about`, `/contact`, `/quote`) × 6 widths (`360, 390, 768, 1024, 1440, 1920`) × 2 languages (`ar`, `en`), covering **144 combinations** (including mid-scroll hero states).
  - **Before Polish**: **328** issues on the initial 9-route baseline (`216 FLOATING_COLLISION`, `112 TEXT_OVERLAP`).
  - **After Polish**: **0** `TEXT_OVERLAP`, **0** `FLOATING_COLLISION`, **0** `HORIZONTAL_OVERFLOW` across all **144** combinations.
  - **Visual Artifacts**: Before/after and Amiri vs Noto Naskh screenshots stored in `docs/screenshots/polish/`.

---

## 4. Lighthouse Mobile Audit Scores (`/` — 4x CPU Throttling)

| Metric | Target | Before Polish | Current Result | Status |
| :--- | :---: | :---: | :---: | :--- |
| **Performance** | ≥ 90 | 98 | **98** | **PASSED** |
| **Accessibility** | ≥ 98 | 96 | **100** | **PASSED** |
| **Best Practices** | ≥ 90 | 100 | **96** | **PASSED** |
| **SEO** | ≥ 90 | 100 | **100** | **PASSED** |
| **FCP** | < 1.8 s | 1.0 s | **1.0 s** | **PASSED** |
| **LCP** | < 3.5 s | 1.0 s | **1.0 s** | **PASSED** |
| **TBT** | < 200 ms | 150 ms | **170 ms** | **PASSED** |
| **CLS** | < 0.1 | 0.000 | **0.001** | **PASSED** |
| **Speed Index** | ≤ 3.5 s | — | **2.5 s** | **PASSED** |

---

## 5. Playwright Smoke Suite (`scripts/verify-motion.mjs`)
- **Routes Verified (Desktop 1440×900 & Mobile 390×844)**: `/`, `/categories`, `/products`, `/projects`, `/configurator`, `/contact`
- **Reduced Motion (`prefers-reduced-motion: reduce`)**: **PASSED** (`Reduced motion heading visible: true`)
- **Mobile Navigation Timing**: `{ domContentLoaded: 247, loadTime: 256, fcp: 192 }` (ms)

---

## 6. Build Quality
- **`npm run lint`**: **✔ No ESLint warnings or errors**
- **`npm run build`**: **✓ Compiled successfully (33/33 static & dynamic routes)**
