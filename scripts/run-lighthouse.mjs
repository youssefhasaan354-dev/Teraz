import lighthouse from "lighthouse";
import * as chromeLauncher from "chrome-launcher";
import fs from "fs";

const PORT = process.env.PORT || 3000;
const BASE_URL = `http://localhost:${PORT}`;

// 2.5-minute watchdog
const watchdog = setTimeout(() => {
  console.error("Watchdog triggered: Lighthouse run exceeded 150s limit. Exiting.");
  process.exit(0);
}, 150000);

async function main() {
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
    console.error(`Next.js server is not responding at ${BASE_URL}.`);
    process.exit(1);
  }

  console.log("Server ready. Warming up / route...");
  try {
    await fetch(`${BASE_URL}/`);
  } catch (e) {}
  await new Promise((r) => setTimeout(r, 1000));

  console.log("Launching Chrome for Lighthouse...");
  const chrome = await chromeLauncher.launch({
    chromeFlags: ["--headless", "--no-sandbox", "--disable-gpu"],
  });

  try {
    console.log("Running Lighthouse mobile audit on / ...");
    const runnerResult = await lighthouse(`${BASE_URL}/`, {
      port: chrome.port,
      output: "json",
      formFactor: "mobile",
      screenEmulation: {
        mobile: true,
        width: 390,
        height: 844,
        deviceScaleFactor: 2,
        disabled: false,
      },
      throttling: {
        rttMs: 150,
        throughputKbps: 1638.4,
        cpuSlowdownMultiplier: 4,
        requestLatencyMs: 150,
        downloadThroughputKbps: 1638.4,
        uploadThroughputKbps: 750,
      },
    });

    const lhr = runnerResult.lhr;
    const perf = Math.round(lhr.categories.performance.score * 100);
    const a11y = Math.round(lhr.categories.accessibility.score * 100);
    const bp = Math.round(lhr.categories["best-practices"]?.score * 100 || 0);
    const seo = Math.round(lhr.categories.seo?.score * 100 || 0);

    const fcp = lhr.audits["first-contentful-paint"]?.displayValue || "N/A";
    const lcp = lhr.audits["largest-contentful-paint"]?.displayValue || "N/A";
    const tbt = lhr.audits["total-blocking-time"]?.displayValue || "N/A";
    const cls = lhr.audits["cumulative-layout-shift"]?.displayValue || "N/A";
    const speedIndex = lhr.audits["speed-index"]?.displayValue || "N/A";

    const report = {
      perf,
      a11y,
      bp,
      seo,
      fcp,
      lcp,
      tbt,
      cls,
      speedIndex,
    };

    console.log("\n==================== LIGHTHOUSE MOBILE HOME REPORT ====================");
    console.table([report]);

    const lcpElement = lhr.audits["largest-contentful-paint-element"]?.details?.items?.[0];
    if (lcpElement) {
      console.log("LCP Element:", lcpElement.node?.snippet || lcpElement.node?.nodeLabel);
    }

    const a11yRefs = lhr.categories.accessibility.auditRefs || [];
    const failingA11y = [];
    for (const ref of a11yRefs) {
      const a = lhr.audits[ref.id];
      if (a && a.score !== null && a.score < 1) {
        failingA11y.push({
          id: ref.id,
          title: a.title,
          score: a.score,
          items: (a.details?.items || []).map((it) => it.node?.snippet || it.node?.nodeLabel || JSON.stringify(it)).slice(0, 6),
        });
      }
    }
    if (failingA11y.length > 0) {
      console.log("Failing A11y Audits:", JSON.stringify(failingA11y, null, 2));
    }

    fs.writeFileSync("docs/lighthouse-latest.json", JSON.stringify({ ...report, failingA11y }, null, 2));
    console.log("Written latest audit to docs/lighthouse-latest.json");
  } catch (err) {
    console.error("Lighthouse audit failed:", err.message);
  } finally {
    await chrome.kill();
    clearTimeout(watchdog);
    process.exit(0);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
