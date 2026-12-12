import fs from "fs";
import path from "path";
import { spawn, spawnSync } from "child_process";
import { chromium } from "playwright";

const args = process.argv.slice(2);
const labelIdx = args.indexOf("--label");
const label = labelIdx >= 0 && args[labelIdx + 1] ? args[labelIdx + 1] : "run";
const outIdx = args.indexOf("--out");
const outDir = outIdx >= 0 && args[outIdx + 1] ? args[outIdx + 1] : null;
const port = 3096;
const BASE_URL = `http://127.0.0.1:${port}`;
const isWin = process.platform === "win32";

function percentile(sorted, p) {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return Number(sorted[idx].toFixed(2));
}

async function runRoute(browser, { name, route }) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
  });

  await context.addInitScript(() => {
    localStorage.setItem("teraz_cookie_consent_v1", "accepted");
    window.__gpuScroll = {
      recording: false,
      lastRaf: 0,
      frameDeltas: [],
      draws: [],
      blendedDraws: 0,
      totalDraws: 0,
    };

    // Instrument CanvasRenderingContext2D.drawImage to record draw count, alpha blending, & scrollY correlation
    const origDrawImage = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (...drawArgs) {
      if (window.__gpuScroll.recording) {
        window.__gpuScroll.totalDraws += 1;
        if (this.globalAlpha < 0.99) {
          window.__gpuScroll.blendedDraws += 1;
        }
        window.__gpuScroll.draws.push({
          t: performance.now(),
          scrollY: window.scrollY,
          alpha: Number(this.globalAlpha.toFixed(2)),
        });
      }
      return origDrawImage.apply(this, drawArgs);
    };

    const rafLoop = (now) => {
      if (window.__gpuScroll.recording && window.__gpuScroll.lastRaf > 0) {
        const dt = now - window.__gpuScroll.lastRaf;
        if (dt > 0 && dt < 2000) window.__gpuScroll.frameDeltas.push(dt);
      }
      window.__gpuScroll.lastRaf = now;
      requestAnimationFrame(rafLoop);
    };
    requestAnimationFrame(rafLoop);
  });

  const page = await pageFor(context);
  await page.goto(`${BASE_URL}${route}`, { waitUntil: "domcontentloaded", timeout: 45000 });
  await page.waitForTimeout(2200);

  // Confirm hardware WebGL GPU renderer (not SwiftShader)
  const gpuInfo = await page.evaluate(() => {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2") || c.getContext("webgl");
    if (!gl) return { renderer: "no-webgl" };
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    return {
      vendor: ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR),
      renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
    };
  });

  // Trigger initial wheel slightly so first hero frames prefetch cleanly
  await page.mouse.move(720, 450);

  // Phase A: Steady wheel steps (100px every 16ms)
  await page.evaluate(() => {
    window.__gpuScroll.frameDeltas = [];
    window.__gpuScroll.draws = [];
    window.__gpuScroll.blendedDraws = 0;
    window.__gpuScroll.totalDraws = 0;
    window.__gpuScroll.lastRaf = 0;
    window.__gpuScroll.recording = true;
  });

  for (let i = 0; i < 36; i++) {
    await page.mouse.wheel(0, 100);
    await page.waitForTimeout(16);
  }
  await page.waitForTimeout(450);

  const steadyMetrics = await page.evaluate(() => {
    const d = [...window.__gpuScroll.frameDeltas].sort((a, b) => a - b);
    const over20 = d.filter((x) => x > 20).length;
    const avg = d.length ? d.reduce((a, b) => a + b, 0) / d.length : 16.67;
    const drawLog = window.__gpuScroll.draws;
    const pctText = document.querySelector("[data-scroll-video-section] span.font-mono")?.textContent || "";
    const svDebug = (window).__terazDebugFrameLog || [];
    const svSections = document.querySelectorAll("[data-scroll-video-section]").length;
    const docHeight = document.body.scrollHeight;
    const scrollY = Math.round(window.scrollY);
    window.__gpuScroll.frameDeltas = [];
    window.__gpuScroll.lastRaf = 0;
    return {
      frames: d.length,
      p50Ms: Number((d[Math.floor(d.length * 0.5)] || 0).toFixed(2)),
      p95Ms: Number((d[Math.floor(d.length * 0.95)] || 0).toFixed(2)),
      p99Ms: Number((d[Math.floor(d.length * 0.99)] || 0).toFixed(2)),
      over20Ms: over20,
      avgFps: Number(Math.min(60, 1000 / Math.max(16.67, avg)).toFixed(1)),
      blendedDraws: window.__gpuScroll.blendedDraws,
      totalDraws: window.__gpuScroll.totalDraws,
      endPct: pctText,
      drawCount: drawLog.length,
      svDebugLen: svDebug.length,
      svSections,
      docHeight,
      scrollY,
    };
  });

  // Reload clean top-of-page state for Phase B so Lenis has zero leftover inertia from Phase A
  await page.goto(`${BASE_URL}${route}`, { waitUntil: "domcontentloaded", timeout: 45000 });
  await page.waitForTimeout(1800);
  await page.mouse.move(720, 450);
  await page.evaluate(() => {
    window.__gpuScroll.frameDeltas = [];
    window.__gpuScroll.draws = [];
    window.__gpuScroll.blendedDraws = 0;
    window.__gpuScroll.totalDraws = 0;
    window.__gpuScroll.lastRaf = 0;
    window.__gpuScroll.recording = true;
    if (window.__terazDebugFrameLog) window.__terazDebugFrameLog.length = 0;
  });

  let shotPath = null;
  for (let i = 0; i < 6; i++) {
    await page.mouse.wheel(0, 600);
    await page.waitForTimeout(45);
    if (i === 2 && outDir) {
      fs.mkdirSync(outDir, { recursive: true });
      shotPath = path.join(outDir, `${label}-fast-${name}.png`);
      await page.screenshot({ path: shotPath });
    }
  }
  await page.waitForTimeout(500);

  const flickMetrics = await page.evaluate(() => {
    window.__gpuScroll.recording = false;
    const d = [...window.__gpuScroll.frameDeltas].sort((a, b) => a - b);
    const over20 = d.filter((x) => x > 20).length;
    const avg = d.length ? d.reduce((a, b) => a + b, 0) / d.length : 16.67;

    // Inspect ScrollVideoSection reported frame index monotonicity (if instrumented) or scrollY monotonicity
    const frameEvents = window.__terazDebugFrameLog || [];
    let backwardsJumps = 0;
    let lastScrollY = -1;
    let lastFrameIdx = -1;
    for (const ev of frameEvents) {
      if (ev.scrollY >= lastScrollY && ev.frameIdx < lastFrameIdx) {
        backwardsJumps += 1;
      }
      if (ev.scrollY >= lastScrollY) {
        lastScrollY = ev.scrollY;
        lastFrameIdx = ev.frameIdx;
      }
    }

    const canvasEl = document.querySelector("[data-scroll-video-section] canvas");
    return {
      frames: d.length,
      p50Ms: Number((d[Math.floor(d.length * 0.5)] || 0).toFixed(2)),
      p95Ms: Number((d[Math.floor(d.length * 0.95)] || 0).toFixed(2)),
      p99Ms: Number((d[Math.floor(d.length * 0.99)] || 0).toFixed(2)),
      over20Ms: over20,
      avgFps: Number(Math.min(60, 1000 / Math.max(16.67, avg)).toFixed(1)),
      blendedDraws: window.__gpuScroll.blendedDraws,
      totalDraws: window.__gpuScroll.totalDraws,
      backwardsJumps,
      monitoredFrameDraws: frameEvents.length,
      canvasSize: canvasEl ? `${canvasEl.width}x${canvasEl.height}` : "none",
    };
  });

  await context.close();
  return { name, route, gpuInfo, steadyMetrics, flickMetrics, shotPath };
}

async function pageFor(context) {
  return context.newPage();
}

async function main() {
  console.log(`\n=== TERAZ GPU Desktop Scroll Benchmark (${label}) ===`);
  const server = spawn(isWin ? "npx.cmd" : "npx", ["next", "start", "-p", String(port)], {
    stdio: "ignore",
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
    } catch {}
    await new Promise((r) => setTimeout(r, 400));
  }

  if (!ready) {
    if (isWin && server.pid) spawnSync("taskkill", ["/PID", String(server.pid), "/T", "/F"], { stdio: "ignore" });
    else server.kill();
    console.error("Failed to start Next.js server");
    process.exit(1);
  }

  // Prefer headed real GPU browser on Windows, with fallback to headless GPU flags if display blocked
  const gpuArgs = [
    "--enable-gpu-rasterization",
    "--ignore-gpu-blocklist",
    "--enable-zero-copy",
    "--disable-software-rasterizer",
  ];
  let browser;
  try {
    browser = await chromium.launch({
      headless: false,
      channel: fs.existsSync("C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe") ? "chrome" : undefined,
      args: gpuArgs,
    });
  } catch {
    browser = await chromium.launch({ headless: true, args: gpuArgs });
  }

  const results = [];
  try {
    for (const sc of [
      { name: "desktop-home", route: "/" },
      { name: "category-wooden-kitchens", route: "/categories/wooden-kitchens" },
      { name: "category-aluminum-kitchens", route: "/categories/aluminum-kitchens" },
    ]) {
      console.log(`Testing ${sc.name} (${sc.route})...`);
      results.push(await runRoute(browser, sc));
    }
  } finally {
    await browser.close();
    if (isWin && server.pid) spawnSync("taskkill", ["/PID", String(server.pid), "/T", "/F"], { stdio: "ignore" });
    else server.kill("SIGTERM");
  }

  console.log("\n--- GPU BENCHMARK SUMMARY ---");
  console.log(JSON.stringify(results, null, 2));
}

main().catch((err) => {
  console.error("GPU Benchmark failed:", err);
  process.exit(1);
});
