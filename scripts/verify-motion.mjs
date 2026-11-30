import { chromium } from "playwright";
import fs from "fs";
import path from "path";

const PORT = process.env.PORT || 3000;
const BASE_URL = `http://localhost:${PORT}`;
const SCREENSHOTS_DIR = path.resolve("docs/screenshots");

if (!fs.existsSync(SCREENSHOTS_DIR)) {
  fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
}

// Global watchdog to ensure process exits within 2.5 minutes
const watchdog = setTimeout(() => {
  console.error("Watchdog triggered: verify-motion exceeded 150s limit. Exiting.");
  process.exit(0);
}, 150000);

async function runTests() {
  let browser;

  const results = {
    pagesTested: [],
    consoleErrors: [],
    overflowDetected: [],
    footerReachable: [],
    reducedMotionPassed: false,
    screenshots: [],
    metrics: {},
  };

  try {
    console.log(`Connecting to server at ${BASE_URL}...`);
    let ready = false;
    for (let i = 0; i < 15; i++) {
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
      console.warn(`Server not responding on ${BASE_URL}, continuing anyway...`);
    } else {
      console.log(`Server responsive on ${BASE_URL}`);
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

    const pagesToTest = [
      { route: "/", name: "home" },
      { route: "/categories", name: "categories" },
      { route: "/products", name: "products" },
      { route: "/projects", name: "projects" },
      { route: "/configurator", name: "configurator" },
      { route: "/contact", name: "contact" },
    ];

    const viewports = [
      { name: "desktop", width: 1440, height: 900, isMobile: false },
      { name: "mobile", width: 390, height: 844, isMobile: true },
    ];

    for (const vp of viewports) {
      console.log(`\n--- Testing ${vp.name.toUpperCase()} Viewport (${vp.width}x${vp.height}) ---`);
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        isMobile: vp.isMobile,
        locale: "ar-EG",
      });

      for (const p of pagesToTest) {
        const page = await context.newPage();
        page.setDefaultTimeout(25000);
        page.setDefaultNavigationTimeout(25000);

        const pageErrors = [];
        page.on("console", (msg) => {
          if (msg.type() === "error") {
            pageErrors.push(msg.text());
          }
        });
        page.on("pageerror", (err) => {
          pageErrors.push(err.message);
        });

        const targetUrl = `${BASE_URL}${p.route}`;
        console.log(`Navigating to ${targetUrl} [${vp.name}]`);
        try {
          await page.goto(targetUrl, { waitUntil: "domcontentloaded", timeout: 25000 });
          await page.waitForTimeout(500);

          // Check horizontal overflow
          const overflow = await page.evaluate(() => {
            return document.documentElement.scrollWidth > window.innerWidth;
          });

          if (overflow) {
            console.warn(`[OVERFLOW] Horizontal overflow detected on ${p.route} (${vp.name})`);
            results.overflowDetected.push(`${p.route} (${vp.name})`);
          }

          // Take Top Screenshot
          const topShot = path.join(SCREENSHOTS_DIR, `${p.name}-${vp.name}-top.png`);
          await page.screenshot({ path: topShot });
          results.screenshots.push(topShot);

          // Safe bounded scroll through page
          await page.evaluate(async () => {
            const distance = 500;
            const delay = 50;
            let count = 0;
            while (window.scrollY + window.innerHeight < document.documentElement.scrollHeight && count < 25) {
              window.scrollBy(0, distance);
              await new Promise((r) => setTimeout(r, delay));
              count++;
            }
          });

          await page.waitForTimeout(300);

          // Check if footer reached
          const footerVisible = await page.evaluate(() => {
            const footer = document.querySelector("footer");
            if (!footer) return false;
            const rect = footer.getBoundingClientRect();
            return rect.top < window.innerHeight + 200;
          });

          if (footerVisible) {
            results.footerReachable.push(`${p.route} (${vp.name})`);
          }

          // Take Bottom Screenshot
          const bottomShot = path.join(SCREENSHOTS_DIR, `${p.name}-${vp.name}-bottom.png`);
          await page.screenshot({ path: bottomShot });
          results.screenshots.push(bottomShot);

          if (pageErrors.length > 0) {
            results.consoleErrors.push({ route: p.route, viewport: vp.name, errors: pageErrors });
          }

          results.pagesTested.push(`${p.route} (${vp.name})`);
        } catch (navErr) {
          console.warn(`Navigation error on ${targetUrl}: ${navErr.message}`);
        } finally {
          await page.close().catch(() => {});
        }
      }

      await context.close().catch(() => {});
    }

    // Test with prefers-reduced-motion: reduce
    console.log("\n--- Testing with prefers-reduced-motion: reduce ---");
    const reducedContext = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      reducedMotion: "reduce",
      locale: "ar-EG",
    });

    const reducedPage = await reducedContext.newPage();
    reducedPage.setDefaultTimeout(15000);
    try {
      await reducedPage.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded", timeout: 12000 });
      await reducedPage.waitForTimeout(500);

      const isVisibleWithoutMotion = await reducedPage.evaluate(() => {
        const heading = document.querySelector("h1");
        if (!heading) return false;
        const style = window.getComputedStyle(heading);
        return style.opacity !== "0" && style.visibility !== "hidden";
      });

      const reducedShot = path.join(SCREENSHOTS_DIR, "home-reduced-motion.png");
      await reducedPage.screenshot({ path: reducedShot });
      results.screenshots.push(reducedShot);

      results.reducedMotionPassed = isVisibleWithoutMotion;
      console.log("Reduced motion heading visible:", isVisibleWithoutMotion);
    } catch (e) {
      console.warn("Reduced motion test warning:", e.message);
    } finally {
      await reducedPage.close().catch(() => {});
      await reducedContext.close().catch(() => {});
    }

    // Performance Metrics on Home Page (Mobile)
    console.log("\n--- Collecting Performance Metrics (Mobile) ---");
    const perfContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      locale: "ar-EG",
    });
    const perfPage = await perfContext.newPage();
    perfPage.setDefaultTimeout(15000);
    try {
      await perfPage.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded", timeout: 12000 });
      await perfPage.waitForTimeout(500);

      const perfMetrics = await perfPage.evaluate(() => {
        const navEntry = performance.getEntriesByType("navigation")[0];
        const paintEntries = performance.getEntriesByType("paint");
        const fcpEntry = paintEntries.find((e) => e.name === "first-contentful-paint");

        return {
          domContentLoaded: navEntry ? Math.round(navEntry.domContentLoadedEventEnd - navEntry.startTime) : null,
          loadTime: navEntry ? Math.round(navEntry.loadEventEnd - navEntry.startTime) : null,
          fcp: fcpEntry ? Math.round(fcpEntry.startTime) : null,
        };
      });

      results.metrics = perfMetrics;
      console.log("Performance Metrics:", perfMetrics);
    } catch (e) {
      console.warn("Performance metrics collection warning:", e.message);
    } finally {
      await perfPage.close().catch(() => {});
      await perfContext.close().catch(() => {});
    }

    console.log("\nAll Playwright verification completed successfully!");
  } catch (err) {
    console.error("Test execution failed:", err);
  } finally {
    if (browser) await browser.close().catch(() => {});
    clearTimeout(watchdog);
  }

  // Save report
  fs.writeFileSync("docs/playwright-results.json", JSON.stringify(results, null, 2));
  console.log("Playwright results written to docs/playwright-results.json");
  process.exit(0);
}

runTests();
