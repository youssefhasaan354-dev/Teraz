import { chromium } from "playwright";
import fs from "fs";
import path from "path";

const PORT = process.env.PORT || 3000;
const BASE_URL = `http://localhost:${PORT}`;
const SHOT_DIR = path.resolve("docs/screenshots/hero-upgrade");
fs.mkdirSync(SHOT_DIR, { recursive: true });

const watchdog = setTimeout(() => {
  console.error("Watchdog triggered: test-hero-smoothness exceeded 120s.");
  process.exit(1);
}, 120000);

async function measurePass(page, label, steps, deltaYPerStep, intervalMs) {
  await page.evaluate(() => {
    window.__deltas = [];
    window.__lastTs = performance.now();
    window.__recording = true;
    const tick = (now) => {
      if (!window.__recording) return;
      const dt = now - window.__lastTs;
      window.__lastTs = now;
      if (dt > 0 && dt < 250) {
        window.__deltas.push(dt);
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

  // Skip very first sample after setup
  await page.waitForTimeout(60);
  await page.evaluate(() => {
    window.__deltas = [];
  });

  for (let i = 0; i < steps; i++) {
    await page.mouse.wheel(0, deltaYPerStep);
    await page.waitForTimeout(intervalMs);
  }

  // Allow Lenis & canvas damping to settle cleanly at pass end
  await page.waitForTimeout(350);

  const stats = await page.evaluate(() => {
    window.__recording = false;
    const arr = window.__deltas || [];
    if (arr.length === 0) {
      return { count: 0, avgMs: 0, p95Ms: 0, maxMs: 0, over33Count: 0, over33Pct: 0 };
    }
    const sorted = [...arr].sort((a, b) => a - b);
    const sum = arr.reduce((a, b) => a + b, 0);
    const over33Count = arr.filter((d) => d > 33.3).length;
    return {
      count: arr.length,
      avgMs: Number((sum / arr.length).toFixed(2)),
      p95Ms: Number(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))].toFixed(2)),
      maxMs: Number(sorted[sorted.length - 1].toFixed(2)),
      over33Count,
      over33Pct: Number(((over33Count / arr.length) * 100).toFixed(2)),
    };
  });

  console.log(
    `[${label}] frames=${stats.count} | avg=${stats.avgMs}ms | p95=${stats.p95Ms}ms | max=${stats.maxMs}ms | >33ms=${stats.over33Count} (${stats.over33Pct}%)`
  );
  return { label, ...stats };
}

async function run() {
  let browser;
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

    // 1. Desktop Smoothness & Scrim Check
    const deskCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await deskCtx.addInitScript(() => {
      localStorage.setItem("teraz_lang", "ar");
      sessionStorage.setItem("teraz_preloader_seen", "true");
    });
    const page = await deskCtx.newPage();
    page.setDefaultTimeout(20000);

    await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("canvas", { timeout: 15000 });
    await page.waitForFunction(
      () => Boolean(document.querySelector("section .pin-spacer")),
      null,
      { timeout: 10000 }
    );
    await page.waitForTimeout(700); // wait for hero 0-20 start frames

    // Move mouse to center so wheel events hit main scroll container
    await page.mouse.move(720, 450);

    const slow = await measurePass(page, "slow", 45, 22, 24);
    const medium = await measurePass(page, "medium", 35, 45, 20);
    const fast = await measurePass(page, "fast", 18, 95, 16);

    const totalFrames = slow.count + medium.count + fast.count;
    const totalOver33 = slow.over33Count + medium.over33Count + fast.over33Count;
    const weightedAvgMs =
      totalFrames > 0
        ? Number(
            (
              (slow.avgMs * slow.count + medium.avgMs * medium.count + fast.avgMs * fast.count) /
              totalFrames
            ).toFixed(2)
          )
        : 0;
    const totalOver33Pct =
      totalFrames > 0 ? Number(((totalOver33 / totalFrames) * 100).toFixed(2)) : 0;

    console.log(
      `\n[TOTAL DESKTOP] frames=${totalFrames} | avg=${weightedAvgMs}ms | >33ms=${totalOver33} (${totalOver33Pct}%) | target<=5.0%`
    );

    // 2. Capture Desktop & Mobile Hero Overlay Readability & Crop Shots (0%, 25%, 50%, 75%, 100%)
    const heroMaxDesk = 3780;
    await page.waitForTimeout(450);
    for (const pct of [0, 0.25, 0.5, 0.75, 1.0]) {
      await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), Math.round(pct * heroMaxDesk));
      await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(SHOT_DIR, `hero-desktop-${Math.round(pct * 100)}.png`) });
    }
    await deskCtx.close();

    const mobCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    await mobCtx.addInitScript(() => {
      localStorage.setItem("teraz_lang", "ar");
      sessionStorage.setItem("teraz_preloader_seen", "true");
    });
    const mobPage = await mobCtx.newPage();
    mobPage.setDefaultTimeout(20000);
    await mobPage.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
    await mobPage.waitForSelector("canvas", { timeout: 15000 });
    await mobPage.waitForFunction(
      () => Boolean(document.querySelector("section .pin-spacer")),
      null,
      { timeout: 10000 }
    );
    await mobPage.waitForTimeout(600);
    const heroMaxMob = Math.round((844 * 330) / 100);
    for (const pct of [0, 0.25, 0.5, 0.75, 1.0]) {
      await mobPage.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), Math.round(pct * heroMaxMob));
      await mobPage.waitForTimeout(250);
      await mobPage.screenshot({ path: path.join(SHOT_DIR, `hero-mobile-${Math.round(pct * 100)}.png`) });
    }
    await mobCtx.close();

    const summary = {
      timestamp: new Date().toISOString(),
      passes: [slow, medium, fast],
      totalFrames,
      weightedAvgMs,
      totalOver33,
      totalOver33Pct,
      passed: totalFrames > 0 && totalOver33Pct <= 5.0,
    };
    fs.writeFileSync(path.resolve("docs/hero-smoothness.json"), JSON.stringify(summary, null, 2));

    if (!summary.passed) {
      console.error(`FAILED: >33ms frame rate ${totalOver33Pct}% exceeds 5.0% threshold!`);
      process.exit(1);
    }
    console.log("PASSED: Hero smoothness benchmark passed (< 5% slow frames)!");
  } finally {
    if (browser) await browser.close();
    clearTimeout(watchdog);
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
