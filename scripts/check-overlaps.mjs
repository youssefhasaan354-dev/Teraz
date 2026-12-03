import { chromium } from "playwright";
import fs from "fs";
import path from "path";

const PORT = process.env.PORT || 3000;
const BASE_URL = `http://localhost:${PORT}`;
const MODE = process.argv[2] || "audit"; // "before" | "after" | "audit"
const POLISH_DIR = path.resolve("docs/screenshots/polish", MODE === "before" ? "before" : "after");

if (MODE === "before" || MODE === "after") {
  fs.mkdirSync(POLISH_DIR, { recursive: true });
}

const watchdog = setTimeout(() => {
  console.error("Watchdog triggered: check-overlaps exceeded 165s limit.");
  process.exit(1);
}, 165000);

const ROUTES = [
  { route: "/", name: "home" },
  { route: "/categories", name: "categories" },
  { route: "/categories/wooden-kitchens", name: "category-detail" },
  { route: "/products", name: "products" },
  { route: "/products/royal-oak-kitchen", name: "product-detail" },
  { route: "/projects", name: "projects" },
  { route: "/services", name: "services" },
  { route: "/about", name: "about" },
  { route: "/contact", name: "contact" },
  { route: "/quote", name: "quote" },
];

const WIDTHS = [360, 390, 768, 1024, 1440, 1920];
const LANGS = ["ar", "en"];

async function runOverlapCheck() {
  let browser;
  const issues = [];
  const checked = [];

  try {
    const chromePath = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
    const launchOptions = {
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-gpu"],
    };
    if (fs.existsSync(chromePath)) {
      launchOptions.executablePath = chromePath;
    }

    browser = await chromium.launch(launchOptions);

    for (const lang of LANGS) {
      for (const width of WIDTHS) {
        const height = width < 768 ? 844 : 900;
        const context = await browser.newContext({
          viewport: { width, height },
          isMobile: width < 768,
          hasTouch: width < 768,
          locale: lang === "ar" ? "ar-EG" : "en-US",
        });

        // Pre-seed language + skip desktop preloader for reliable layout testing
        await context.addInitScript((l) => {
          localStorage.setItem("teraz_lang", l);
          sessionStorage.setItem("teraz_preloader_seen", "true");
        }, lang);

        const page = await context.newPage();
        page.setDefaultTimeout(20000);

        for (const r of ROUTES) {
          const url = `${BASE_URL}${r.route}`;
          await page.goto(url, { waitUntil: "domcontentloaded", timeout: 20000 });
          await page.waitForTimeout(450);

          // Also check top & mid-scroll positions on home/category-detail (where video overlays + floating buttons coexist)
          const scrollStops = r.route === "/" || r.route.startsWith("/categories/") ? [0, 450] : [0];

          for (const sy of scrollStops) {
            await page.evaluate((pos) => window.scrollTo({ top: pos, behavior: "instant" }), sy);
            await page.waitForTimeout(250);

            const diag = await page.evaluate(() => {
              const vw = window.innerWidth;
              const vh = window.innerHeight;
              const overflow = document.documentElement.scrollWidth > vw + 1;

              const isVisible = (el) => {
                if (!el) return false;
                const st = window.getComputedStyle(el);
                if (st.display === "none" || st.visibility === "hidden" || parseFloat(st.opacity) < 0.1) return false;
                if (el.closest("[aria-hidden='true']") || el.classList.contains("sr-only") || el.closest(".sr-only")) return false;
                const r = el.getBoundingClientRect();
                return r.width > 1 && r.height > 1 && r.bottom > 0 && r.top < vh && r.right > 0 && r.left < vw;
              };

              // Collect floating interactive widgets (FloatingActions) & fixed header
              const floatingBoxes = [];
              for (const f of document.querySelectorAll("[data-floating-actions] a, [data-floating-actions] button")) {
                if (isVisible(f)) {
                  const r = f.getBoundingClientRect();
                  floatingBoxes.push({ label: f.textContent?.trim() || f.getAttribute("aria-label") || "floating", rect: r });
                }
              }
              // Fallback selector if data-floating-actions not yet added
              if (floatingBoxes.length === 0) {
                for (const f of document.querySelectorAll("div.fixed.bottom-6 a, div.fixed.bottom-6 button")) {
                  if (isVisible(f)) {
                    const r = f.getBoundingClientRect();
                    floatingBoxes.push({ label: f.textContent?.trim() || f.getAttribute("aria-label") || "floating", rect: r });
                  }
                }
              }

              // Collect visible text & interactive leaf blocks in <main>
              const candidates = [];
              const mainEl = document.querySelector("main") || document.body;
              const nodes = mainEl.querySelectorAll("h1, h2, h3, h4, p, a, button, span");
              for (const el of nodes) {
                if (!isVisible(el)) continue;
                // Only inspect leaf-ish elements or direct text holders without block children
                const hasBlockChild = Array.from(el.children).some((c) => {
                  const d = window.getComputedStyle(c).display;
                  return d === "block" || d === "flex" || d === "grid";
                });
                if (hasBlockChild && el.tagName !== "A" && el.tagName !== "BUTTON") continue;
                const txt = el.innerText?.trim();
                if (!txt || txt.length < 2) continue;
                // Check clipped/cut-off horizontal text inside pill/card
                const st = window.getComputedStyle(el);
                if (
                  el.scrollWidth > el.clientWidth + 4 &&
                  (st.overflowX === "hidden" || st.overflowX === "clip") &&
                  !el.className.includes("truncate") &&
                  !el.className.includes("line-clamp")
                ) {
                  // potential cutoff
                }
                const rect = el.getBoundingClientRect();
                candidates.push({
                  tag: el.tagName,
                  text: txt.slice(0, 45),
                  rect,
                  el,
                });
              }

              const overlaps = [];
              const intersectArea = (a, b) => {
                const x = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
                const y = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
                return x * y;
              };

              // 1. Check sibling / non-ancestor text overlaps
              for (let i = 0; i < candidates.length; i++) {
                for (let j = i + 1; j < candidates.length; j++) {
                  const A = candidates[i];
                  const B = candidates[j];
                  if (A.el.contains(B.el) || B.el.contains(A.el)) continue;
                  // Skip if inside two different cards in marquee or horizontal overflow scroller intentionally scrolled off? Already filtered by vw.
                  const area = intersectArea(A.rect, B.rect);
                  if (area > 24) {
                    overlaps.push({
                      type: "TEXT_OVERLAP",
                      a: `${A.tag}("${A.text}")`,
                      b: `${B.tag}("${B.text}")`,
                      area: Math.round(area),
                    });
                  }
                }

                // 2. Check collision with floating action buttons
                const C = candidates[i];
                for (const fb of floatingBoxes) {
                  if (fb.rect.width === 0) continue;
                  const area = intersectArea(C.rect, fb.rect);
                  if (area > 16) {
                    overlaps.push({
                      type: "FLOATING_COLLISION",
                      text: `${C.tag}("${C.text}")`,
                      floating: fb.label,
                      area: Math.round(area),
                    });
                  }
                }
              }

              return { overflow, overlaps };
            });

            checked.push(`${r.name} [${lang} ${width}px y=${sy}]`);

            if (diag.overflow) {
              issues.push({ route: r.route, lang, width, scrollY: sy, type: "HORIZONTAL_OVERFLOW" });
              console.warn(`[OVERFLOW] ${r.route} (${lang}, ${width}px, y=${sy})`);
            }
            if (diag.overlaps.length > 0) {
              for (const ov of diag.overlaps) {
                issues.push({ route: r.route, lang, width, scrollY: sy, ...ov });
                console.warn(`[${ov.type}] ${r.route} (${lang}, ${width}px, y=${sy}):`, JSON.stringify(ov));
              }
            }
          }

          // Save key before/after polish screenshots for visual inspection
          if ((MODE === "before" || MODE === "after") && (width === 390 || width === 1440) && (lang === "ar" || (lang === "en" && r.name === "home"))) {
            await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
            await page.waitForTimeout(200);
            await page.screenshot({ path: path.join(POLISH_DIR, `${r.name}_${lang}_${width}.png`) });
          }
        }

        await context.close();
      }
    }

    console.log(`\nChecked ${checked.length} route/lang/width combinations.`);
    console.log(`Total overlap/overflow issues found: ${issues.length}`);

    fs.writeFileSync(
      path.resolve("docs/overlap-audit.json"),
      JSON.stringify({ mode: MODE, totalChecked: checked.length, issueCount: issues.length, issues }, null, 2)
    );

    if (MODE === "after" && issues.length > 0) {
      console.error(`FAILED: ${issues.length} overlap/overflow issues detected!`);
      process.exit(1);
    }
  } finally {
    if (browser) await browser.close();
    clearTimeout(watchdog);
  }
}

runOverlapCheck().catch((err) => {
  console.error("Overlap check error:", err);
  process.exit(1);
});
