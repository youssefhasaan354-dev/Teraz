import localFont from "next/font/local";

// Critical Arabic body/UI font (IBM Plex Sans Arabic: 300, 400, 500, 600, 700)
export const ibmPlexSansArabic = localFont({
  src: [
    { path: "./fonts/ibm-plex-sans-arabic-300-arabic.woff2", weight: "300", style: "normal" },
    { path: "./fonts/ibm-plex-sans-arabic-400-arabic.woff2", weight: "400", style: "normal" },
    { path: "./fonts/ibm-plex-sans-arabic-500-arabic.woff2", weight: "500", style: "normal" },
    { path: "./fonts/ibm-plex-sans-arabic-600-arabic.woff2", weight: "600", style: "normal" },
    { path: "./fonts/ibm-plex-sans-arabic-700-arabic.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-ar-body",
  display: "swap",
  preload: true,
});

// Option A: Amiri (classical high-contrast Naskh-serif for luxury Arabic headings)
export const amiriHeading = localFont({
  src: [
    { path: "./fonts/amiri-400-arabic.woff2", weight: "400", style: "normal" },
    { path: "./fonts/amiri-700-arabic.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-ar-amiri",
  display: "swap",
  preload: true,
});

// Option B: Noto Naskh Arabic (loaded non-preloaded for side-by-side comparison / fallback)
export const notoNaskhHeading = localFont({
  src: "./fonts/noto-naskh-arabic-400-arabic.woff2",
  weight: "400 700",
  style: "normal",
  variable: "--font-ar-noto",
  display: "swap",
  preload: false,
});

// English Display Serif (Cormorant Garamond)
export const cormorantGaramond = localFont({
  src: "./fonts/cormorant-garamond-500-latin.woff2",
  weight: "500 700",
  style: "normal",
  variable: "--font-en-serif",
  display: "swap",
  preload: false,
});

// English Body/UI (Manrope)
export const manropeBody = localFont({
  src: "./fonts/manrope-400-latin.woff2",
  weight: "400 700",
  style: "normal",
  variable: "--font-en-body",
  display: "swap",
  preload: false,
});

// Decorative Accent Script (Aref Ruqaa — used sparingly on small accents)
export const arefRuqaaAccent = localFont({
  src: [
    { path: "./fonts/aref-ruqaa-400-arabic.woff2", weight: "400", style: "normal" },
    { path: "./fonts/aref-ruqaa-700-arabic.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-ar-ruqaa",
  display: "swap",
  preload: false,
});
