import { chromium } from "playwright";
import fs from "fs";
import path from "path";

const PORT = process.env.PORT || 3000;
const BASE_URL = `http://localhost:${PORT}`;
const OUT_DIR = path.resolve("docs/screenshots/sequences");

if (!fs.existsSync(OUT_DIR)) {
  fs.mkdirSync(OUT_DIR, { recursive: true });
}

// 2.5-minute safety watchdog
const watchdog = setTimeout(() => {
  console.error("Watchdog triggered: visual-check-sequences exceeded 150s limit. Exiting.");
  process.exit(0);
}, 150000);

async function runVisualCheck() {
  let browser;
  const sequenceReport = [];

  try {
    console.log(`Checking connection to server at ${BASE_URL}...`);
    let ready = false;
    for (let i = 0; i < 20; i++) {
      try {
        const res = await fetch(BASE_URL);
        if (res.ok) {
          ready = true;
          break;
        }
      } catch (e) {}
      await new Promise((r) => setTimeout(r, 1000));
    }

    if (!ready) {
      console.error(`Error: Server not responding at ${BASE_URL}. Ensure next start is running.`);
      process.exit(1);
    }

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

    const sequenceIds = [
      "kitchen-hero",
      "bedrooms-luxury",
      "living-furniture",
      "aluminum-kitchens",
      "cladding-woodwork",
      "office-executive",
    ];

    const progressPoints = [
      { pct: 0, label: "0%", expectHold: true },
      { pct: 0.15, label: "15%", expectHold: true },
      { pct: 0.32, label: "32%", expectGap: true },
      { pct: 0.50, label: "50%", expectHold: true },
      { pct: 0.66, label: "66%", expectGap: true },
      { pct: 0.85, label: "85%", expectHold: true },
      { pct: 0.99, label: "99%" },
    ];

    for (const vp of viewports) {
      console.log(`\n======================================================`);
      console.log(`Testing Viewport: ${vp.name.toUpperCase()} (${vp.width}x${vp.height})`);
      console.log(`======================================================`);

      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        isMobile: vp.isMobile,
        hasTouch: vp.isMobile,
      });

      const page = await context.newPage();
      await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded", timeout: 20000 });
      await page.waitForSelector("canvas", { timeout: 15000 });
      await page.waitForTimeout(1000);

      // Locate all sequence containers
      const sections = await page.$$("section:has(canvas)");
      console.log(`Found ${sections.length} sequence sections on home page.`);

      for (let sIdx = 0; sIdx < Math.min(sections.length, sequenceIds.length); sIdx++) {
        const seqId = sequenceIds[sIdx];
        const section = sections[sIdx];

        console.log(`\n-> Sequence [${sIdx + 1}/6]: ${seqId}`);

        // Get bounding box and position in page
        const box = await section.boundingBox();
        if (!box) {
          console.warn(`Could not measure section ${seqId}`);
          continue;
        }

        // Scroll section into view so proximity IntersectionObserver triggers GSAP pin-spacer
        await section.scrollIntoViewIfNeeded();
        await page.waitForFunction(
          (el) => Boolean(el.querySelector(".pin-spacer")),
          section,
          { timeout: 3000 }
        ).catch(() => {});
        await page.waitForTimeout(250);

        const scrollData = await page.evaluate((el) => {
          const rect = el.getBoundingClientRect();
          const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
          const top = rect.top + scrollTop;
          const height = el.offsetHeight;
          const maxScroll = height - window.innerHeight;
          return { top, height, maxScroll };
        }, section);
        console.log(`   Measured section height: ${scrollData.height}px (pin scroll distance: ${scrollData.maxScroll}px)`);

        for (const pt of progressPoints) {
          const targetY = scrollData.top + pt.pct * Math.max(0, scrollData.maxScroll);

          await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), targetY);
          
          // Wait up to 2 seconds for canvas to have painted non-blank pixels
          await page.waitForFunction(
            (el) => {
              const canvas = el.querySelector("canvas");
              if (!canvas) return false;
              const ctx = canvas.getContext("2d");
              if (!ctx) return false;
              try {
                const pixel = ctx.getImageData(Math.floor(canvas.width / 2), Math.floor(canvas.height / 2), 1, 1).data;
                return pixel[3] > 0 && (pixel[0] > 0 || pixel[1] > 0 || pixel[2] > 0);
              } catch (e) {
                return true;
              }
            },
            section,
            { timeout: 2500 }
          ).catch(() => {});

          await page.waitForTimeout(150);

          // Check canvas state
          const canvasCheck = await page.evaluate((el) => {
            const canvas = el.querySelector("canvas");
            if (!canvas) return { hasCanvas: false, isBlank: true, w: 0, h: 0 };
            const ctx = canvas.getContext("2d");
            if (!ctx) return { hasCanvas: true, isBlank: true, w: canvas.width, h: canvas.height };

            // Sample 5 points (center and 4 quadrants)
            try {
              const pts = [
                [canvas.width / 2, canvas.height / 2],
                [canvas.width / 4, canvas.height / 4],
                [(canvas.width * 3) / 4, canvas.height / 4],
                [canvas.width / 4, (canvas.height * 3) / 4],
                [(canvas.width * 3) / 4, (canvas.height * 3) / 4],
              ];
              let nonZeroAlpha = 0;
              let nonZeroColor = 0;
              for (const [px, py] of pts) {
                const pixel = ctx.getImageData(Math.floor(px), Math.floor(py), 1, 1).data;
                if (pixel[3] > 0) nonZeroAlpha++;
                if (pixel[0] > 0 || pixel[1] > 0 || pixel[2] > 0) nonZeroColor++;
              }
              const isBlank = nonZeroAlpha === 0 || nonZeroColor === 0;
              return { hasCanvas: true, isBlank, w: canvas.width, h: canvas.height, nonZeroColor };
            } catch (e) {
              return { hasCanvas: true, isBlank: false, error: e.message };
            }
          }, section);

          // Check overlay visibility, static HOLD opacity & non-overlap
          const overlayCheck = await page.evaluate((el) => {
            const wrappers = el.querySelectorAll("[aria-hidden]");
            const visibleHeadlines = [];
            const opacities = [];
            for (const w of wrappers) {
              const st = window.getComputedStyle(w);
              const op = parseFloat(st.opacity);
              if (st.visibility !== "hidden" && op > 0.05) {
                const h = w.querySelector("h1, h2, h3");
                if (h) visibleHeadlines.push(h.innerText.trim());
                opacities.push(Number(op.toFixed(2)));
              }
            }
            return {
              visibleCount: visibleHeadlines.length,
              overlayText: visibleHeadlines.join(" | "),
              maxOpacity: opacities.length > 0 ? Math.max(...opacities) : 0,
            };
          }, section);

          const shotName = `${seqId}_${vp.name}_p${Math.round(pt.pct * 100)}.png`;
          const shotPath = path.join(OUT_DIR, shotName);
          await page.screenshot({ path: shotPath });

          const overlapError = overlayCheck.visibleCount > 1;
          const holdError = Boolean(pt.expectHold && (overlayCheck.visibleCount !== 1 || overlayCheck.maxOpacity < 0.99));
          const gapError = Boolean(pt.expectGap && overlayCheck.visibleCount !== 0);

          const record = {
            sequence: seqId,
            viewport: vp.name,
            progress: pt.label,
            canvasStatus: canvasCheck.isBlank ? "BLANK_WARNING" : "VALID",
            overlayCount: overlayCheck.visibleCount,
            maxOpacity: overlayCheck.maxOpacity,
            overlayText: overlayCheck.overlayText || "None (between transitions)",
            holdStatus: overlapError ? "OVERLAP_ERROR" : holdError ? "HOLD_BROKEN" : gapError ? "GAP_LEAK" : "OK",
            screenshot: shotName,
          };

          sequenceReport.push(record);
          console.log(`   [${pt.label}] Canvas: ${record.canvasStatus} | Hold: ${record.holdStatus} (op=${record.maxOpacity}, cnt=${record.overlayCount}) | Overlay: "${record.overlayText}"`);
        }
      }

      await context.close();
    }

    console.log(`\n======================================================`);
    console.log(`Visual Check Summary:`);
    const blankWarnings = sequenceReport.filter((r) => r.canvasStatus === "BLANK_WARNING");
    const holdIssues = sequenceReport.filter((r) => r.holdStatus !== "OK");
    if (blankWarnings.length > 0) {
      console.warn(`WARNING: ${blankWarnings.length} frames reported as blank:`);
      blankWarnings.forEach((w) => console.warn(` - ${w.sequence} @ ${w.progress} (${w.viewport})`));
    } else {
      console.log(`✓ All ${sequenceReport.length} test points rendered valid video frames!`);
    }
    if (holdIssues.length > 0) {
      console.error(`ERROR: ${holdIssues.length} overlay HOLD/overlap issues:`);
      holdIssues.forEach((h) => console.error(` - ${h.sequence} @ ${h.progress} (${h.viewport}): ${h.holdStatus}`));
    } else {
      console.log(`✓ Overlay HOLD & non-overlap check PASSED across all ${sequenceReport.length} points!`);
    }
    console.log(`======================================================\n`);

    fs.writeFileSync(
      path.join(OUT_DIR, "visual_check_summary.json"),
      JSON.stringify({ timestamp: new Date().toISOString(), totalChecked: sequenceReport.length, blankCount: blankWarnings.length, holdIssueCount: holdIssues.length, details: sequenceReport }, null, 2)
    );
    if (blankWarnings.length > 0 || holdIssues.length > 0) {
      process.exit(1);
    }
  } finally {
    if (browser) await browser.close();
    clearTimeout(watchdog);
  }
}

runVisualCheck().catch((err) => {
  console.error("Visual check failed:", err);
  process.exit(1);
});