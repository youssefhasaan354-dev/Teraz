import { chromium } from "playwright";
import fs from "fs";
import path from "path";

const PORT = process.env.PORT || 3000;
const BASE_URL = `http://localhost:${PORT}`;
const OUT_DIR = path.resolve("docs/screenshots/audit-400px");

if (fs.existsSync(OUT_DIR)) {
  fs.rmSync(OUT_DIR, { recursive: true, force: true });
}
fs.mkdirSync(OUT_DIR, { recursive: true });

const watchdog = setTimeout(() => {
  console.error("Watchdog triggered: audit exceeded 150s limit.");
  process.exit(1);
}, 150000);

async function audit() {
  let browser;
  const gaps = [];
  const stepsReport = [];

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

    const viewports = [
      { name: "desktop", width: 1440, height: 900, isMobile: false },
      { name: "mobile", width: 390, height: 844, isMobile: true },
    ];

    for (const vp of viewports) {
      console.log(`\n=== Auditing ${vp.name.toUpperCase()} (${vp.width}x${vp.height}) ===`);
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        isMobile: vp.isMobile,
        hasTouch: vp.isMobile,
        locale: "ar-EG",
      });
      const page = await context.newPage();
      await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded", timeout: 25000 });
      await page.waitForTimeout(2000);

      let currentTotalHeight = await page.evaluate(() => document.documentElement.scrollHeight);
      console.log(`Initial scrollHeight (${vp.name}): ${currentTotalHeight}px`);

      let consecutiveBlankSteps = 0;
      let blankStartY = null;
      let y = 0;

      while (y <= currentTotalHeight) {
        await page.evaluate((pos) => window.scrollTo({ top: pos, behavior: "instant" }), y);
        await page.waitForTimeout(160);
        currentTotalHeight = await page.evaluate(() => document.documentElement.scrollHeight);

        // Inspect visible elements in viewport
        const inspect = await page.evaluate(() => {
          const vw = window.innerWidth;
          const vh = window.innerHeight;
          const scrollY = window.scrollY;
          const docH = document.documentElement.scrollHeight;

          // Check visible text nodes
          let visibleTextChars = 0;
          const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
          let node;
          while ((node = walker.nextNode())) {
            const txt = node.textContent?.trim();
            if (!txt) continue;
            const el = node.parentElement;
            if (!el) continue;
            const style = window.getComputedStyle(el);
            if (style.display === "none" || style.visibility === "hidden" || parseFloat(style.opacity) < 0.05) continue;
            // skip sr-only
            if (el.classList.contains("sr-only") || el.closest(".sr-only")) continue;
            // skip fixed header / floating actions / cursor / preloader
            if (el.closest("header") || el.closest("[class*='fixed']")) continue;
            const rect = el.getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0 && rect.bottom > 80 && rect.top < vh) {
              visibleTextChars += txt.length;
            }
          }

          // Check visible images, svgs, canvases
          let visibleMediaCount = 0;
          const medias = document.querySelectorAll("img, canvas, svg");
          for (const m of medias) {
            if (m.closest("header") || m.closest("[class*='fixed']")) continue;
            const style = window.getComputedStyle(m);
            if (style.display === "none" || style.visibility === "hidden" || parseFloat(style.opacity) < 0.05) continue;
            const rect = m.getBoundingClientRect();
            if (rect.width >= 60 && rect.height >= 60 && rect.bottom > 80 && rect.top < vh) {
              // check ancestor opacity
              let cur = m;
              let visible = true;
              while (cur && cur !== document.body) {
                const cs = window.getComputedStyle(cur);
                if (parseFloat(cs.opacity) < 0.05 || cs.visibility === "hidden" || cs.display === "none") {
                  visible = false;
                  break;
                }
                cur = cur.parentElement;
              }
              if (visible) visibleMediaCount++;
            }
          }

          // Find element at center of viewport
          const centerEl = document.elementFromPoint(vw / 2, vh / 2);
          const centerInfo = centerEl
            ? `${centerEl.tagName}.${String(centerEl.className).slice(0, 60)}`
            : "none";

          return {
            scrollY,
            docH,
            pct: Math.round((scrollY / Math.max(1, docH - vh)) * 100),
            visibleTextChars,
            visibleMediaCount,
            centerInfo,
          };
        });

        const hasContent = inspect.visibleTextChars > 5 || inspect.visibleMediaCount > 0;
        const stepIdx = Math.round(y / 400);
        const shotName = `${vp.name}_step_${String(stepIdx).padStart(3, "0")}_y${y}.png`;

        if (!hasContent) {
          if (consecutiveBlankSteps === 0) blankStartY = y;
          consecutiveBlankSteps++;
          await page.screenshot({ path: path.join(OUT_DIR, `BLANK_${shotName}`) });
          console.log(`[BLANK] ${vp.name} y=${y} (${inspect.pct}%): text=${inspect.visibleTextChars}, media=${inspect.visibleMediaCount}, center=${inspect.centerInfo}`);
        } else {
          if (consecutiveBlankSteps > 0) {
            gaps.push({
              viewport: vp.name,
              startY: blankStartY,
              endY: y - 400,
              steps: consecutiveBlankSteps,
              approxHeight: (y - blankStartY),
            });
            consecutiveBlankSteps = 0;
            blankStartY = null;
          }
          // save occasional or all screenshots for verification
          if (stepIdx % 4 === 0 || y === 0) {
            await page.screenshot({ path: path.join(OUT_DIR, shotName) });
          }
        }

        stepsReport.push({ viewport: vp.name, y, hasContent, ...inspect });
        y += 400;
        if (y > 60000) break;
      }

      if (consecutiveBlankSteps > 0) {
        gaps.push({
          viewport: vp.name,
          startY: blankStartY,
          endY: currentTotalHeight,
          steps: consecutiveBlankSteps,
          approxHeight: currentTotalHeight - blankStartY,
        });
      }
      console.log(`Final scrollHeight (${vp.name}): ${currentTotalHeight}px`);

      await context.close();
    }

    console.log("\n=== DETECTED GAPS SUMMARY ===");
    console.log(JSON.stringify(gaps, null, 2));
    fs.writeFileSync(path.join(OUT_DIR, "audit_report.json"), JSON.stringify({ gaps, stepsReport }, null, 2));
  } finally {
    if (browser) await browser.close();
    clearTimeout(watchdog);
  }
}

audit().catch((err) => {
  console.error(err);
  process.exit(1);
});
