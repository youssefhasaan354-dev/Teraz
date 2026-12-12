import os from "os";
import fs from "fs";
import path from "path";
import { execSync, execFile } from "child_process";
import { promisify } from "util";
import { chromium } from "playwright";

const execFileAsync = promisify(execFile);

const args = process.argv.slice(2);
let inputPath = null;
let sequenceId = null;
let title = "Custom Video Sequence";
let desktopFrames = 90;
let mobileFrames = 120;
let desktopBudgetMb = 3.0;
let mobileBudgetMb = 2.0;
let mobQualityInitial = 80;
let mobileFormat = "avif";
let mobileOnly = false;
let fallbackOnly = false;
let fallbackFrames = 90;
let fallbackQuality = 75;

for (let i = 0; i < args.length; i++) {
  if (args[i] === "--input" && args[i + 1]) {
    inputPath = args[i + 1];
    i++;
  } else if (args[i] === "--id" && args[i + 1]) {
    sequenceId = args[i + 1];
    i++;
  } else if (args[i] === "--title" && args[i + 1]) {
    title = args[i + 1];
    i++;
  } else if (args[i] === "--desktop-frames" && args[i + 1]) {
    desktopFrames = Math.max(10, parseInt(args[i + 1], 10) || 90);
    i++;
  } else if (args[i] === "--mobile-frames" && args[i + 1]) {
    mobileFrames = Math.max(10, parseInt(args[i + 1], 10) || 120);
    i++;
  } else if (args[i] === "--desktop-budget" && args[i + 1]) {
    desktopBudgetMb = parseFloat(args[i + 1]) || 3.0;
    i++;
  } else if (args[i] === "--mobile-budget" && args[i + 1]) {
    mobileBudgetMb = parseFloat(args[i + 1]) || 2.6;
    i++;
  } else if (args[i] === "--mobile-quality" && args[i + 1]) {
    mobQualityInitial = Math.min(95, Math.max(25, parseInt(args[i + 1], 10) || 80));
    i++;
  } else if (args[i] === "--mobile-format" && args[i + 1]) {
    mobileFormat = args[i + 1].toLowerCase() === "webp" ? "webp" : "avif";
    i++;
  } else if (args[i] === "--mobile-only") {
    mobileOnly = true;
  } else if (args[i] === "--fallback-only") {
    fallbackOnly = true;
  } else if (args[i] === "--fallback-frames" && args[i + 1]) {
    fallbackFrames = Math.max(10, parseInt(args[i + 1], 10) || 90);
    i++;
  } else if (args[i] === "--fallback-quality" && args[i + 1]) {
    fallbackQuality = Math.min(95, Math.max(30, parseInt(args[i + 1], 10) || 75));
    i++;
  }
}

if (!inputPath || !sequenceId) {
  console.log(`
Usage:
  npm run sequence -- --input path/to/video.mp4 --id kitchen-hero [--title "Kitchen Sequence"]

Options:
  --input   Path to the input video file (mp4, webm, mov)
  --id      Unique identifier for the sequence (e.g. kitchen-hero)
  --title   Optional human-readable title
`);
  process.exit(1);
}

const resolvedInput = path.resolve(inputPath);
if (!fs.existsSync(resolvedInput)) {
  console.error(`Error: Input video not found at ${resolvedInput}`);
  process.exit(1);
}

const outDir = path.resolve("public/sequences", sequenceId);
if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

console.log(`\n======================================================`);
console.log(`TERAZ Scrollytelling Sequence Builder CLI`);
console.log(`Input: ${resolvedInput}`);
console.log(`Output: ${outDir}`);
console.log(`======================================================\n`);

let hasFfmpeg = false;
try {
  execSync("ffmpeg -version", { stdio: "ignore" });
  hasFfmpeg = true;
} catch (e) {
  hasFfmpeg = false;
}

function getDuration(filePath) {
  try {
    const out = execSync(`ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${filePath}"`, { encoding: "utf8" });
    const dur = parseFloat(out.trim());
    if (!isNaN(dur) && dur > 0) return dur;
  } catch (e) {
    // ignore
  }
  return 8.0;
}

function cleanOldFrames() {
  console.log("-> Cleaning previous frames in output directory...");
  const existingFiles = fs.readdirSync(outDir);
  for (const f of existingFiles) {
    if (fallbackOnly) {
      if (f.startsWith("frame-mobw-") && f.endsWith(".webp")) {
        fs.unlinkSync(path.join(outDir, f));
      }
    } else if (mobileOnly) {
      if (f.startsWith("frame-mob-") && (f.endsWith(".webp") || f.endsWith(".avif"))) {
        fs.unlinkSync(path.join(outDir, f));
      }
    } else if (f.startsWith("frame-") && (f.endsWith(".webp") || f.endsWith(".avif"))) {
      fs.unlinkSync(path.join(outDir, f));
    }
  }
}

function normalizeFrameCount(prefix, targetCount) {
  const files = fs.readdirSync(outDir)
    .filter(f => f.startsWith(prefix) && (prefix !== "frame-" || !f.startsWith("frame-mob")) && f.endsWith(".webp") && !f.includes("poster"))
    .sort();

  if (files.length > targetCount) {
    // Remove extra frames from the end
    for (let i = targetCount; i < files.length; i++) {
      fs.unlinkSync(path.join(outDir, files[i]));
    }
  } else if (files.length < targetCount && files.length > 0) {
    // Duplicate the last frame up to targetCount
    const lastFile = files[files.length - 1];
    for (let i = files.length + 1; i <= targetCount; i++) {
      const pad = String(i).padStart(3, "0");
      const newName =
        prefix === "frame-"
          ? `frame-${pad}.webp`
          : prefix === "frame-mobw-"
          ? `frame-mobw-${pad}.webp`
          : `frame-mob-${pad}.webp`;
      fs.copyFileSync(path.join(outDir, lastFile), path.join(outDir, newName));
    }
  }
}

function getDirectorySizeMB(filterFn) {
  const files = fs.readdirSync(outDir).filter(filterFn);
  let totalBytes = 0;
  for (const f of files) {
    totalBytes += fs.statSync(path.join(outDir, f)).size;
  }
  return totalBytes / (1024 * 1024);
}

async function extractWithFfmpeg() {
  console.log("-> Using system ffmpeg to extract frames evenly across the clip...");
  const duration = getDuration(resolvedInput);
  console.log(`Video duration probed: ${duration.toFixed(2)}s`);

  cleanOldFrames();

  let deskQuality = 72;
  let mobQuality = mobQualityInitial;

  // 1. Desktop extraction (1280x720 WebP) unless --mobile-only or --fallback-only
  if (!mobileOnly && !fallbackOnly) {
    const fpsDesk = desktopFrames / duration;
    const deskPattern = path.join(outDir, "frame-%03d.webp");
    console.log(`Extracting ${desktopFrames} desktop frames (fps: ${fpsDesk.toFixed(3)}, quality: ${deskQuality})...`);
    execSync(
      `ffmpeg -i "${resolvedInput}" -vf "fps=${fpsDesk},scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2" -c:v libwebp -quality ${deskQuality} -y "${deskPattern}"`,
      { stdio: "ignore" }
    );
    normalizeFrameCount("frame-", desktopFrames);

    let deskSize = getDirectorySizeMB(f => f.startsWith("frame-") && !f.startsWith("frame-mob-"));
    console.log(`Desktop sequence size: ${deskSize.toFixed(2)} MB (Budget: <= ${desktopBudgetMb.toFixed(1)} MB)`);

    while (deskSize > desktopBudgetMb && deskQuality > 30) {
      deskQuality -= 6;
      console.warn(`Desktop sequence size ${deskSize.toFixed(2)}MB exceeds ${desktopBudgetMb}MB. Re-encoding at quality ${deskQuality}...`);
      execSync(
        `ffmpeg -i "${resolvedInput}" -vf "fps=${fpsDesk},scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2" -c:v libwebp -quality ${deskQuality} -y "${deskPattern}"`,
        { stdio: "ignore" }
      );
      normalizeFrameCount("frame-", desktopFrames);
      deskSize = getDirectorySizeMB(f => f.startsWith("frame-") && !f.startsWith("frame-mob-"));
      console.log(`Optimized desktop size: ${deskSize.toFixed(2)} MB`);
    }
  }

  // 2. Mobile extraction (120 frames, 720x960 center crop — AVIF if libaom-av1 supported, else WebP q=78-82)
  let supportsAvif = false;
  if (mobileFormat === "avif") {
    try {
      const encOut = execSync("ffmpeg -encoders", { encoding: "utf8" });
      supportsAvif = encOut.includes("libaom-av1");
    } catch {
      supportsAvif = false;
    }
  }

  const effectiveMobExt = mobileFormat === "avif" && supportsAvif ? "avif" : "webp";

  if (!fallbackOnly) {
    if (effectiveMobExt === "avif") {
    let crf = 28;
    const extractAvifPass = async (targetCrf) => {
      const concurrency = Math.max(2, Math.min(8, os.cpus().length));
      let nextIdx = 1;
      const safeDur = Math.max(0.1, duration - 0.04);
      const runWorker = async () => {
        while (nextIdx <= mobileFrames) {
          const i = nextIdx++;
          const ts = mobileFrames > 1 ? ((i - 1) / (mobileFrames - 1)) * safeDur : 0;
          const outFile = path.join(outDir, `frame-mob-${String(i).padStart(3, "0")}.avif`);
          await execFileAsync("ffmpeg", [
            "-ss", ts.toFixed(4),
            "-i", resolvedInput,
            "-frames:v", "1",
            "-vf", "scale=720:960:force_original_aspect_ratio=increase,crop=720:960",
            "-c:v", "libaom-av1",
            "-crf", String(targetCrf),
            "-cpu-used", "7",
            "-still-picture", "1",
            "-f", "avif",
            "-y",
            outFile,
          ]);
        }
      };
      await Promise.all(Array.from({ length: concurrency }, () => runWorker()));
    };

    console.log(`Extracting ${mobileFrames} mobile frames as 720x960 AVIF (CRF: ${crf})...`);
    await extractAvifPass(crf);
    let mobSize = getDirectorySizeMB((f) => f.startsWith("frame-mob-") && f.endsWith(".avif"));
    console.log(`Mobile AVIF sequence size: ${mobSize.toFixed(2)} MB (Budget: <= ${mobileBudgetMb.toFixed(1)} MB)`);

    while (mobSize > mobileBudgetMb && crf < 36) {
      crf += 3;
      console.warn(`Mobile AVIF size ${mobSize.toFixed(2)}MB exceeds ${mobileBudgetMb}MB. Re-encoding at CRF ${crf}...`);
      await extractAvifPass(crf);
      mobSize = getDirectorySizeMB((f) => f.startsWith("frame-mob-") && f.endsWith(".avif"));
      console.log(`Optimized mobile AVIF size: ${mobSize.toFixed(2)} MB`);
    }
  } else {
    const fpsMob = mobileFrames / duration;
    const mobPattern = path.join(outDir, "frame-mob-%03d.webp");
    console.log(`Extracting ${mobileFrames} mobile frames as 720x960 WebP (fps: ${fpsMob.toFixed(3)}, quality: ${mobQuality})...`);
    execSync(
      `ffmpeg -i "${resolvedInput}" -vf "fps=${fpsMob},scale=720:960:force_original_aspect_ratio=increase,crop=720:960" -c:v libwebp -quality ${mobQuality} -compression_level 6 -y "${mobPattern}"`,
      { stdio: "ignore" }
    );
    normalizeFrameCount("frame-mob-", mobileFrames);

    let mobSize = getDirectorySizeMB((f) => f.startsWith("frame-mob-") && f.endsWith(".webp"));
    console.log(`Mobile sequence size: ${mobSize.toFixed(2)} MB (Budget: <= ${mobileBudgetMb.toFixed(1)} MB)`);

    while (mobSize > mobileBudgetMb && mobQuality > 25) {
      mobQuality -= 6;
      console.warn(`Mobile sequence size ${mobSize.toFixed(2)}MB exceeds ${mobileBudgetMb}MB. Re-encoding at quality ${mobQuality}...`);
      execSync(
        `ffmpeg -i "${resolvedInput}" -vf "fps=${fpsMob},scale=720:960:force_original_aspect_ratio=increase,crop=720:960" -c:v libwebp -quality ${mobQuality} -compression_level 6 -y "${mobPattern}"`,
        { stdio: "ignore" }
      );
      normalizeFrameCount("frame-mob-", mobileFrames);
      mobSize = getDirectorySizeMB((f) => f.startsWith("frame-mob-") && f.endsWith(".webp"));
      console.log(`Optimized mobile size: ${mobSize.toFixed(2)} MB`);
    }
    }
  }

  // 2b. Mobile WebP fallback set (720x960 q=75) for browsers without AVIF decode support
  if (fallbackOnly || effectiveMobExt === "avif") {
    const fpsFallback = fallbackFrames / duration;
    const fallbackOutPattern = path.join(outDir, "frame-mobw-%03d.webp");
    console.log(`Extracting ${fallbackFrames} WebP fallback frames (720x960, quality: ${fallbackQuality})...`);
    execSync(
      `ffmpeg -i "${resolvedInput}" -vf "fps=${fpsFallback},scale=720:960:force_original_aspect_ratio=increase,crop=720:960" -c:v libwebp -quality ${fallbackQuality} -compression_level 6 -y "${fallbackOutPattern}"`,
      { stdio: "ignore" }
    );
    normalizeFrameCount("frame-mobw-", fallbackFrames);
    const fallbackSize = getDirectorySizeMB((f) => f.startsWith("frame-mobw-") && f.endsWith(".webp"));
    console.log(`Mobile WebP fallback size: ${fallbackSize.toFixed(2)} MB (${fallbackFrames} frames)`);
  }

  // Return chosen mobile ext cleanly on global for manifest write
  globalThis.__terazMobExt = effectiveMobExt;

  // 3. Poster (frame-001.webp copied to poster.webp, ensure <= 120 KB sharp WebP)
  const posterSource = path.join(outDir, "frame-001.webp");
  const posterDest = path.join(outDir, "poster.webp");
  fs.copyFileSync(posterSource, posterDest);
  let posterSizeKB = fs.statSync(posterDest).size / 1024;
  if (posterSizeKB > 120) {
    execSync(
      `ffmpeg -i "${resolvedInput}" -vframes 1 -vf "scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2" -c:v libwebp -quality 76 -y "${posterDest}"`,
      { stdio: "ignore" }
    );
    posterSizeKB = fs.statSync(posterDest).size / 1024;
  }
  console.log(`Poster size: ${posterSizeKB.toFixed(1)} KB (Budget: <= 120 KB)`);
}

async function extractWithChromium() {
  console.log("-> Using headless browser engine to decode and extract video frames...");
  const chromePath = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
  const launchOptions = {
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-gpu"],
  };
  if (fs.existsSync(chromePath)) {
    launchOptions.executablePath = chromePath;
  }

  const browser = await chromium.launch(launchOptions);
  const page = await browser.newPage();

  cleanOldFrames();

  const fileBuffer = fs.readFileSync(resolvedInput);
  const ext = path.extname(resolvedInput).toLowerCase();
  const mime = ext === ".webm" ? "video/webm" : ext === ".mov" ? "video/quicktime" : "video/mp4";
  const dataUri = `data:${mime};base64,${fileBuffer.toString("base64")}`;

  await page.setContent(`
    <!DOCTYPE html>
    <html>
      <body>
        <video id="v" src="${dataUri}" muted playsinline preload="auto"></video>
        <canvas id="c"></canvas>
        <script>
          const v = document.getElementById('v');
          const c = document.getElementById('c');
          const ctx = c.getContext('2d');

          window.waitForReady = function() {
            return new Promise((resolve) => {
              if (v.readyState >= 2) resolve(v.duration);
              else v.onloadedmetadata = () => resolve(v.duration);
            });
          };

          window.grabFrameAt = function(time, targetW, targetH) {
            return new Promise((resolve) => {
              v.currentTime = time;
              v.onseeked = () => {
                c.width = targetW;
                c.height = targetH;
                const hRatio = targetW / v.videoWidth;
                const vRatio = targetH / v.videoHeight;
                const ratio = Math.max(hRatio, vRatio);
                const centerShiftX = (targetW - v.videoWidth * ratio) / 2;
                const centerShiftY = (targetH - v.videoHeight * ratio) / 2;
                ctx.drawImage(v, 0, 0, v.videoWidth, v.videoHeight, centerShiftX, centerShiftY, v.videoWidth * ratio, v.videoHeight * ratio);
                resolve(c.toDataURL('image/webp', 0.68));
              };
            });
          };
        </script>
      </body>
    </html>
  `);

  const duration = await page.evaluate(() => window.waitForReady());
  console.log(`Video loaded. Duration: ${duration.toFixed(2)}s`);

  // Extract Desktop (90 frames)
  console.log("Extracting 90 desktop frames (1280x720)...");
  for (let i = 1; i <= 90; i++) {
    const time = ((i - 1) / 89) * duration;
    const dataUrl = await page.evaluate(({ time }) => window.grabFrameAt(time, 1280, 720), { time });
    const b64 = dataUrl.replace(/^data:image\/webp;base64,/, "");
    fs.writeFileSync(path.join(outDir, `frame-${String(i).padStart(3, "0")}.webp`), Buffer.from(b64, "base64"));
  }

  // Extract Mobile (60 frames)
  console.log("Extracting 60 mobile frames (720x960)...");
  for (let i = 1; i <= 60; i++) {
    const time = ((i - 1) / 59) * duration;
    const dataUrl = await page.evaluate(({ time }) => window.grabFrameAt(time, 720, 960), { time });
    const b64 = dataUrl.replace(/^data:image\/webp;base64,/, "");
    fs.writeFileSync(path.join(outDir, `frame-mob-${String(i).padStart(3, "0")}.webp`), Buffer.from(b64, "base64"));
  }

  fs.copyFileSync(path.join(outDir, "frame-001.webp"), path.join(outDir, "poster.webp"));
  await browser.close();
}

async function run() {
  if (hasFfmpeg) {
    try {
      await extractWithFfmpeg();
    } catch (e) {
      console.warn("ffmpeg extraction failed, falling back to Chromium decoder:", e.message);
      await extractWithChromium();
    }
  } else {
    await extractWithChromium();
  }

  // Keep existing manifest properties (overlays, titles, CTAs) if present
  const manifestPath = path.join(outDir, "manifest.json");
  let existingManifest = {};
  if (fs.existsSync(manifestPath)) {
    try {
      existingManifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    } catch (e) {
      existingManifest = {};
    }
  }

  const resolvedMobExt = fallbackOnly && existingManifest.mobile?.format
    ? existingManifest.mobile.format
    : globalThis.__terazMobExt || "webp";
  const hasWebpFallback = fs.existsSync(path.join(outDir, "frame-mobw-001.webp"));

  const manifest = {
    ...existingManifest,
    id: sequenceId,
    title: existingManifest.title || { ar: title, en: title },
    frameCount: (mobileOnly || fallbackOnly) && existingManifest.frameCount ? existingManifest.frameCount : desktopFrames,
    width: 1280,
    height: 720,
    format: "webp",
    pattern: `/sequences/${sequenceId}/frame-%03d.webp`,
    mobile: {
      ...(existingManifest.mobile || {}),
      frameCount: fallbackOnly && existingManifest.mobile?.frameCount ? existingManifest.mobile.frameCount : mobileFrames,
      width: 720,
      height: 960,
      format: resolvedMobExt,
      pattern: fallbackOnly && existingManifest.mobile?.pattern
        ? existingManifest.mobile.pattern
        : `/sequences/${sequenceId}/frame-mob-%03d.${resolvedMobExt}`,
      ...(hasWebpFallback
        ? {
            fallbackPattern: `/sequences/${sequenceId}/frame-mobw-%03d.webp`,
            fallbackFrameCount: fallbackFrames,
          }
        : {}),
    },
    poster: `/sequences/${sequenceId}/poster.webp`,
    scrollLengthVh: existingManifest.scrollLengthVh || 420,
    isDemo: false,
    updatedAt: new Date().toISOString(),
  };

  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  console.log(`\n✓ Sequence successfully created at: /public/sequences/${sequenceId}`);
  console.log(`Manifest updated with isDemo=false at: /public/sequences/${sequenceId}/manifest.json`);
}

run().catch((err) => {
  console.error("Sequence build failed:", err);
  process.exit(1);
});
