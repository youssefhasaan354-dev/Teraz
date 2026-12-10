/**
 * Motion & Scroll Performance Benchmark (Playwright + Chrome DevTools Tracing)
 * Measures Desktop (1440x900) and Emulated Mid-Range Android (390x844, 4x CPU, Slow 4G)
 * on Home (`/`) and Category Detail (`/categories/wooden-kitchens`).
 */
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const args = process.argv.slice(2);
const labelIdx = args.indexOf("--label");
const label = labelIdx >= 0 && args[labelIdx + 1] ? args[labelIdx + 1] : "run";
const outDirIdx = args.indexOf("--out");
const outDir = outDirIdx >= 0 && args[outDirIdx + 1] ? args[outDirIdx + 1] : null;
const port = Number(process.env.BENCH_PORT || 3055);
const BASE_URL = `http://127.0.0.1:${port}`;
const isWin = process.platform === "win32";

function summarizeStats(values) {
  if (!values.length) return { avg: 0, min: 0, p95: 0 };
  const sorted = [...values].sort((a, b) => a - b);
  const sum = values.reduce((a, b) => a + b, 0);
  const avg = sum / values.length;
  const min = sorted[0];
  const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
  return { avg, min, p95 };
}

async function readStream(cdp, streamHandle) {
  const chunks = [];
  while (true) {
    const res = await cdp.send("IO.read", { handle: streamHandle, size: 1024 * 512 });
    if (res.data) chunks.push(res.data);
    if (res.eof) break;
  }
  await cdp.send("IO.close", { handle: streamHandle }).catch(() => {});
  return chunks.join("");
}

function analyzeTraceJson(rawTraceStr) {
  let traceObj;
  try {
    traceObj = JSON.parse(rawTraceStr);
  } catch {
    return {
      traceLongTasks: [],
      traceLongTaskCount: 0,
      maxTaskMs: 0,
      layoutCount: 0,
      layoutDurationMs: 0,
      recalcStyleCount: 0,
      recalcStyleDurationMs: 0,
      paintCount: 0,
      paintDurationMs: 0,
      decodeImageCount: 0,
      decodeImageDurationMs: 0,
      functionHotspots: [],
    };
  }

  const events = Array.isArray(traceObj.traceEvents) ? traceObj.traceEvents : [];
  let mainTid = null;
  for (const ev of events) {
    if (ev.name === "thread_name" && ev.args?.name === "CrRendererMain") {
      mainTid = ev.tid;
      break;
    }
  }

  const longTasks = [];
  const fnTotals = new Map();
  let layoutCount = 0;
  let layoutUs = 0;
  let recalcCount = 0;
  let recalcUs = 0;
  let paintCount = 0;
  let paintUs = 0;
  let decodeImageCount = 0;
  let decodeImageUs = 0;

  for (const ev of events) {
    if (mainTid !== null && ev.tid !== mainTid && ev.name !== "Decode Image") continue;
    const dur = ev.dur || 0;
    const durMs = dur / 1000;

    if ((ev.name === "RunTask" || ev.name === "ThreadControllerImpl::RunTask") && durMs > 50) {
      longTasks.push({
        ts: ev.ts,
        durMs: Number(durMs.toFixed(1)),
      });
    } else if (ev.name === "Layout" && dur > 0) {
      layoutCount++;
      layoutUs += dur;
    } else if ((ev.name === "UpdateLayoutTree" || ev.name === "RecalculateStyles") && dur > 0) {
      recalcCount++;
      recalcUs += dur;
    } else if (ev.name === "Paint" && dur > 0) {
      paintCount++;
      paintUs += dur;
    } else if (ev.name === "Decode Image" && dur > 0) {
      decodeImageCount++;
      decodeImageUs += dur;
    } else if (ev.name === "FunctionCall" && durMs > 1) {
      const fnName = ev.args?.data?.functionName || "(anonymous)";
      const url = ev.args?.data?.url ? ev.args.data.url.split("/").slice(-2).join("/") : "internal";
      const line = ev.args?.data?.lineNumber || 0;
      const key = `${fnName} @ ${url}:${line}`;
      const prev = fnTotals.get(key) || { count: 0, totalMs: 0, maxMs: 0 };
      prev.count++;
      prev.totalMs += durMs;
      if (durMs > prev.maxMs) prev.maxMs = durMs;
      fnTotals.set(key, prev);
    } else if ((ev.name === "TimerFire" || ev.name === "FireAnimationFrame") && durMs > 4) {
      const key = `${ev.name}`;
      const prev = fnTotals.get(key) || { count: 0, totalMs: 0, maxMs: 0 };
      prev.count++;
      prev.totalMs += durMs;
      if (durMs > prev.maxMs) prev.maxMs = durMs;
      fnTotals.set(key, prev);
    }
  }

  const functionHotspots = [...fnTotals.entries()]
    .map(([name, s]) => ({
      name,
      count: s.count,
      totalMs: Number(s.totalMs.toFixed(1)),
      maxMs: Number(s.maxMs.toFixed(1)),
    }))
    .sort((a, b) => b.totalMs - a.totalMs)
    .slice(0, 10);

  return {
    traceLongTasks: longTasks,
    traceLongTaskCount: longTasks.length,
    maxTaskMs: longTasks.length ? Math.max(...longTasks.map((t) => t.durMs)) : 0,
    layoutCount,
    layoutDurationMs: Number((layoutUs / 1000).toFixed(1)),
    recalcStyleCount: recalcCount,
    recalcStyleDurationMs: Number((recalcUs / 1000).toFixed(1)),
    paintCount,
    paintDurationMs: Number((paintUs / 1000).toFixed(1)),
    decodeImageCount,
    decodeImageDurationMs: Number((decodeImageUs / 1000).toFixed(1)),
    functionHotspots,
  };
}

async function runScenario(browser, { name, route, mobile }) {
  const context = await browser.newContext({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    deviceScaleFactor: mobile ? 2 : 1,
    isMobile: mobile,
    hasTouch: mobile,
  });

  await context.addInitScript(() => {
    localStorage.setItem("teraz_cookie_consent_v1", "accepted");
    window.__perfData = {
      lcp: 0,
      cls: 0,
      inp: 0,
      longTasks: [],
      frameDeltas: [],
      recordingFrames: false,
      lastRafTs: 0,
    };

    try {
      new PerformanceObserver((list) => {
        const entries = list.getEntries();
        const last = entries[entries.length - 1];
        if (last) window.__perfData.lcp = Math.max(window.__perfData.lcp, last.startTime);
      }).observe({ type: "largest-contentful-paint", buffered: true });

      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (!entry.hadRecentInput) window.__perfData.cls += entry.value;
        }
      }).observe({ type: "layout-shift", buffered: true });

      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          window.__perfData.longTasks.push(entry.duration);
        }
      }).observe({ type: "longtask", buffered: true });

      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.interactionId && entry.duration > window.__perfData.inp) {
            window.__perfData.inp = entry.duration;
          }
        }
      }).observe({ type: "event", buffered: true, durationThreshold: 16 });
    } catch {
      // ignore unsupported observer types
    }

    const tick = (now) => {
      if (window.__perfData.recordingFrames && window.__perfData.lastRafTs > 0) {
        const delta = now - window.__perfData.lastRafTs;
        if (delta > 0 && delta < 2000) {
          window.__perfData.frameDeltas.push(delta);
        }
      }
      window.__perfData.lastRafTs = now;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Performance.enable");

  if (mobile) {
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false,
      downloadThroughput: (1.6 * 1024 * 1024) / 8, // Slow 4G ~1.6 Mbps
      uploadThroughput: (750 * 1024) / 8,
      latency: 150,
    });
  }

  await page.goto(`${BASE_URL}${route}`, { waitUntil: "domcontentloaded", timeout: 45000 });
  await page.waitForTimeout(1600);

  // Trigger an interaction cleanly near top of page (language toggle click -> INP measurement)
  const langBtn = page.locator("header button").filter({ hasText: /EN|عربي/ }).first();
  if (await langBtn.isVisible().catch(() => false)) {
    await langBtn.click();
    await page.waitForTimeout(250);
    await langBtn.click();
    await page.waitForTimeout(250);
  }

  // Start Chrome Trace right before scripted scroll
  await cdp.send("Tracing.start", {
    categories:
      "-*,devtools.timeline,v8.execute,disabled-by-default-devtools.timeline,blink.user_timing",
    transferMode: "ReturnAsStream",
  });

  await page.evaluate(() => {
    window.__perfData.frameDeltas = [];
    window.__perfData.lastRafTs = 0;
    window.__perfData.recordingFrames = true;
  });

  const maxScroll = await page.evaluate(() =>
    Math.max(2000, document.documentElement.scrollHeight - window.innerHeight)
  );
  // Traverse ~6500px (or full category page height) in steady scripted scroll steps to cover chapters + sections
  const scrollTarget = Math.min(maxScroll, route === "/" ? 6200 : maxScroll);
  const steps = mobile ? 55 : 70;
  const stepPx = Math.round(scrollTarget / steps);

  for (let i = 0; i < steps; i++) {
    if (mobile) {
      // Touch swipe or programmatic smooth scroll input on mobile viewport
      await page.evaluate((dy) => window.scrollBy(0, dy), stepPx);
      await page.waitForTimeout(75);
    } else {
      await page.mouse.wheel(0, stepPx);
      await page.waitForTimeout(55);
    }
  }

  await page.waitForTimeout(350);
  await page.evaluate(() => {
    window.__perfData.recordingFrames = false;
  });

  const traceDonePromise = new Promise((resolve) => {
    cdp.once("Tracing.tracingComplete", resolve);
  });
  await cdp.send("Tracing.end");
  const traceComplete = await traceDonePromise;
  const rawTrace = await readStream(cdp, traceComplete.stream);
  const traceSummary = analyzeTraceJson(rawTrace);

  if (outDir) {
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, `${label}-${name}.json`), rawTrace);
  }

  const cdpMetrics = await cdp.send("Performance.getMetrics");
  const metricMap = Object.fromEntries(cdpMetrics.metrics.map((m) => [m.name, m.value]));

  const inPage = await page.evaluate(() => {
    const imgs = Array.from(document.querySelectorAll("img"));
    let imgDecodedBytes = 0;
    for (const img of imgs) {
      if (img.complete && img.naturalWidth > 0) {
        imgDecodedBytes += img.naturalWidth * img.naturalHeight * 4;
      }
    }
    const canvases = Array.from(document.querySelectorAll("canvas"));
    let canvasBackingBytes = 0;
    for (const c of canvases) {
      canvasBackingBytes += (c.width || 0) * (c.height || 0) * 4;
    }
    const deltas = window.__perfData.frameDeltas || [];
    const fpsSamples = deltas.map((d) => 1000 / Math.max(16.6667, d));
    const droppedFrames = deltas.filter((d) => d > 25).length; // > 1.5x 60fps frame budget
    const severeJankFrames = deltas.filter((d) => d > 50).length;
    return {
      lcp: Math.round(window.__perfData.lcp),
      cls: Number(window.__perfData.cls.toFixed(4)),
      inp: Math.round(window.__perfData.inp),
      longTaskCount: window.__perfData.longTasks.length,
      longTasksOver100: window.__perfData.longTasks.filter((d) => d > 100).length,
      frameCount: deltas.length,
      fpsSamples,
      droppedFrames,
      severeJankFrames,
      imgDecodedMB: Number((imgDecodedBytes / (1024 * 1024)).toFixed(2)),
      canvasBackingMB: Number((canvasBackingBytes / (1024 * 1024)).toFixed(2)),
      sequenceCacheMB: Number((((window).__terazSequenceCacheBytes || 0) / (1024 * 1024)).toFixed(2)),
      usedHeapMB:
        performance && (performance).memory
          ? Number(((performance).memory.usedJSHeapSize / (1024 * 1024)).toFixed(2))
          : 0,
    };
  });

  // Compute windowed 4-frame rolling min FPS to eliminate single rAF boundary noise while capturing real stutters
  const windowFps = [];
  const deltas = await page.evaluate(() => window.__perfData.frameDeltas || []);
  for (let i = 0; i < deltas.length; i += 4) {
    const slice = deltas.slice(i, i + 4);
    const avgDelta = slice.reduce((a, b) => a + b, 0) / slice.length;
    windowFps.push(Math.min(60, 1000 / Math.max(16.6667, avgDelta)));
  }
  const fpsStats = summarizeStats(inPage.fpsSamples.map((f) => Math.min(60, f)));
  const minWindowFps = windowFps.length ? Math.min(...windowFps) : fpsStats.min;

  const jsHeapMB = Number(((metricMap.JSHeapUsedSize || 0) / (1024 * 1024)).toFixed(2));
  const decodedImgEstMB = Number(
    (inPage.imgDecodedMB + inPage.canvasBackingMB + inPage.sequenceCacheMB).toFixed(2)
  );

  await context.close();

  return {
    name,
    route,
    device: mobile ? "Android Mid-Range (4x CPU, Slow 4G)" : "Desktop (1440x900)",
    avgFps: Number(fpsStats.avg.toFixed(1)),
    minFps: Number(minWindowFps.toFixed(1)),
    rawMinFps: Number(fpsStats.min.toFixed(1)),
    totalFrames: inPage.frameCount,
    droppedFrames: inPage.droppedFrames,
    severeJankFrames: inPage.severeJankFrames,
    longTasksPerfObs: inPage.longTaskCount,
    longTasksOver100: inPage.longTasksOver100,
    traceLongTasks: traceSummary.traceLongTaskCount,
    maxTraceTaskMs: traceSummary.maxTaskMs,
    lcpMs: inPage.lcp,
    cls: inPage.cls,
    inpMs: inPage.inp,
    jsHeapMB: jsHeapMB || inPage.usedHeapMB,
    domImgCanvasMB: decodedImgEstMB,
    layoutCount: traceSummary.layoutCount,
    layoutMs: traceSummary.layoutDurationMs,
    recalcStyleCount: traceSummary.recalcStyleCount,
    recalcStyleMs: traceSummary.recalcStyleDurationMs,
    paintCount: traceSummary.paintCount,
    paintMs: traceSummary.paintDurationMs,
    decodeImageCount: traceSummary.decodeImageCount,
    decodeImageMs: traceSummary.decodeImageDurationMs,
    hotspots: traceSummary.functionHotspots.slice(0, 6),
  };
}

async function main() {
  console.log(`\n=== TERAZ Motion & Scroll Performance Benchmark (${label}) ===`);
  console.log(`Starting Next.js production server on port ${port}...`);

  const server = spawn(isWin ? "npx.cmd" : "npx", ["next", "start", "-p", String(port)], {
    stdio: "inherit",
    env: { ...process.env, PORT: String(port) },
    shell: isWin,
  });

  let ready = false;
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`${BASE_URL}/`);
      if (res.ok) {
        ready = true;
        break;
      }
    } catch {
      // wait
    }
    await new Promise((r) => setTimeout(r, 750));
  }

  if (!ready) {
    if (isWin && server.pid) spawnSync("taskkill", ["/PID", String(server.pid), "/T", "/F"], { stdio: "ignore" });
    else server.kill();
    console.error("Failed to start Next.js server");
    process.exit(1);
  }

  const browser = await chromium.launch({ headless: true });
  const results = [];
  try {
    for (const sc of [
      { name: "desktop-home", route: "/", mobile: false },
      { name: "desktop-category", route: "/categories/wooden-kitchens", mobile: false },
      { name: "mobile-home", route: "/", mobile: true },
      { name: "mobile-category", route: "/categories/wooden-kitchens", mobile: true },
    ]) {
      console.log(`Running scenario: ${sc.name} (${sc.route})...`);
      const r = await runScenario(browser, sc);
      results.push(r);
    }
  } finally {
    await browser.close();
    if (isWin && server.pid) {
      spawnSync("taskkill", ["/PID", String(server.pid), "/T", "/F"], { stdio: "ignore" });
    } else {
      server.kill("SIGTERM");
    }
  }

  console.log("\n--- SUMMARY JSON ---");
  console.log(JSON.stringify(results, null, 2));
}

main().catch((err) => {
  console.error("Benchmark failed:", err);
  process.exit(1);
});
