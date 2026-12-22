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
let desktopFrames = 240;
let mobileFrames = 120;
let mobileWidth = 720;
let mobileHeight = 960;
let desktopBudgetMb = 7.0;
let mobileBudgetMb = 2.0;
let mobQualityInitial = 80;
let desktopFormat = "avif";
let mobileFormat = "avif";
let desktopOnly = false;
let mobileOnly = false;
let fallbackOnly = false;
let fallbackFrames = 90;
let fallbackQuality = 75;
let desktopFallbackFrames = 120;
let desktopFallbackQuality = 74;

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
    desktopFrames = Math.max(10, parseInt(args[i + 1], 10) || 240);
    i++;
  } else if (args[i] === "--mobile-frames" && args[i + 1]) {
    mobileFrames = Math.max(10, parseInt(args[i + 1], 10) || 120);
    i++;
  } else if (args[i] === "--mobile-size" && args[i + 1]) {
    const match = args[i + 1].match(/^(\d+)x(\d+)$/i);
    if (match) {
      mobileWidth = Math.max(120, parseInt(match[1], 10));
      mobileHeight = Math.max(120, parseInt(match[2], 10));
    }
    i++;
  } else if (args[i] === "--desktop-budget" && args[i + 1]) {
    desktopBudgetMb = parseFloat(args[i + 1]) || 7.0;
    i++;
  } else if (args[i] === "--mobile-budget" && args[i + 1]) {
    mobileBudgetMb = parseFloat(args[i + 1]) || 2.6;
    i++;
  } else if (args[i] === "--mobile-quality" && args[i + 1]) {
    mobQualityInitial = Math.min(95, Math.max(25, parseInt(args[i + 1], 10) || 80));
    i++;
  } else if (args[i] === "--desktop-format" && args[i + 1]) {
    desktopFormat = args[i + 1].toLowerCase() === "webp" ? "webp" : "avif";
    i++;
  } else if (args[i] === "--mobile-format" && args[i + 1]) {
    mobileFormat = args[i + 1].toLowerCase() === "webp" ? "webp" : "avif";
    i++;
  } else if (args[i] === "--desktop-only") {
    desktopOnly = true;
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
  } else if (args[i] === "--desktop-fallback-frames" && args[i + 1]) {
    desktopFallbackFrames = Math.max(10, parseInt(args[i + 1], 10) || 120);
    i++;
  } else if (args[i] === "--desktop-fallback-quality" && args[i + 1]) {
    desktopFallbackQuality = Math.min(95, Math.max(30, parseInt(args[i + 1], 10) || 74));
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
      if ((f.startsWith("frame-mob-") || f.startsWith("frame-mobw-")) && (f.endsWith(".webp") || f.endsWith(".avif"))) {
        fs.unlinkSync(path.join(outDir, f));
      }
    } else if (desktopOnly) {
      if (
        (f.startsWith("frame-w-") || (f.startsWith("frame-") && !f.startsWith("frame-mob"))) &&
        (f.endsWith(".webp") || f.endsWith(".avif"))
      ) {
        fs.unlinkSync(path.join(outDir, f));
      }
    } else if (f.startsWith("frame-") && (f.endsWith(".webp") || f.endsWith(".avif"))) {
      fs.unlinkSync(path.join(outDir, f));
    }
  }
}

function normalizeFrameCount(prefix, targetCount) {
  const files = fs.readdirSync(outDir)
    .filter((f) => {
      if (!f.startsWith(prefix) || !f.endsWith(".webp") || f.includes("poster")) return false;
      if (prefix === "frame-" && (f.startsWith("frame-mob") || f.startsWith("frame-w-"))) return false;
      return true;
    })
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
          : prefix === "frame-w-"
          ? `frame-w-${pad}.webp`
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

  let supportsAvif = false;
  if (mobileFormat === "avif" || desktopFormat === "avif") {
    try {
      const encOut = execSync("ffmpeg -encoders", { encoding: "utf8" });
      supportsAvif = encOut.includes("libaom-av1");
    } catch {
      supportsAvif = false;
    }
  }

  let deskQuality = 78;
  let mobQuality = mobQualityInitial;
  const effectiveDeskExt = desktopFormat === "avif" && supportsAvif ? "avif" : "webp";
  let chosenDeskWidth = 1920;
  let chosenDeskHeight = 1080;

  const isDesktopPrimaryFile = (f) =>
    f.startsWith("frame-") &&
    !f.startsWith("frame-mob") &&
    !f.startsWith("frame-w-") &&
    (f.endsWith(".avif") || f.endsWith(".webp")) &&
    !f.includes("poster");

  const extractAvifFrames = async ({ prefix, count, vf, crf }) => {
    const concurrency = Math.max(2, Math.min(8, os.cpus().length));
    let nextIdx = 1;
    const safeDur = Math.max(0.1, duration - 0.08);
    const runWorker = async () => {
      while (nextIdx <= count) {
        const i = nextIdx++;
        const ts = count > 1 ? ((i - 1) / (count - 1)) * safeDur : 0;
        const outFile = path.join(outDir, `${prefix}${String(i).padStart(3, "0")}.avif`);
        const encodeAt = async (seekSec) => {
          await execFileAsync("ffmpeg", [
            "-ss", seekSec.toFixed(4),
            "-i", resolvedInput,
            "-frames:v", "1",
            "-vf", vf,
            "-c:v", "libaom-av1",
            "-crf", String(crf),
            "-cpu-used", "7",
            "-still-picture", "1",
            "-f", "avif",
            "-y",
            outFile,
          ]);
        };
        await encodeAt(ts);
        if (fs.existsSync(outFile) && fs.statSync(outFile).size < 1500 && ts > 0.08) {
          await encodeAt(Math.max(0, ts - 0.08));
        }
      }
    };
    await Promise.all(Array.from({ length: concurrency }, () => runWorker()));
  };

  // 1. Desktop extraction (240 frames, 1920x1080 -> 1600x900 if > budget, AVIF + WebP fallback)
  if (!mobileOnly && !fallbackOnly) {
    if (effectiveDeskExt === "avif") {
      // Try 1920x1080 first at CRF 29 & 32; drop cleanly to 1600x900 if > desktopBudgetMb
      const presets = [
        { width: 1920, height: 1080, crf: 29 },
        { width: 1920, height: 1080, crf: 32 },
        { width: 1600, height: 900, crf: 29 },
        { width: 1600, height: 900, crf: 32 },
        { width: 1600, height: 900, crf: 35 },
      ];
      let deskSize = Infinity;
      for (const preset of presets) {
        chosenDeskWidth = preset.width;
        chosenDeskHeight = preset.height;
        const vf = `scale=${preset.width}:${preset.height}:force_original_aspect_ratio=decrease,pad=${preset.width}:${preset.height}:(ow-iw)/2:(oh-ih)/2`;
        console.log(`Extracting ${desktopFrames} desktop AVIF frames (${preset.width}x${preset.height}, CRF ${preset.crf})...`);
        await extractAvifFrames({ prefix: "frame-", count: desktopFrames, vf, crf: preset.crf });
        deskSize = getDirectorySizeMB(isDesktopPrimaryFile);
        console.log(`Desktop AVIF sequence size (${preset.width}x${preset.height} CRF ${preset.crf}): ${deskSize.toFixed(2)} MB (Budget: <= ${desktopBudgetMb.toFixed(1)} MB)`);
        if (deskSize <= desktopBudgetMb) break;
      }

      // Generate WebP fallback set matching chosen resolution
      const fpsFallback = desktopFallbackFrames / duration;
      const deskFallbackPattern = path.join(outDir, "frame-w-%03d.webp");
      console.log(`Extracting ${desktopFallbackFrames} desktop WebP fallback frames (${chosenDeskWidth}x${chosenDeskHeight}, quality: ${desktopFallbackQuality})...`);
      execSync(
        `ffmpeg -i "${resolvedInput}" -vf "fps=${fpsFallback},scale=${chosenDeskWidth}:${chosenDeskHeight}:force_original_aspect_ratio=decrease,pad=${chosenDeskWidth}:${chosenDeskHeight}:(ow-iw)/2:(oh-ih)/2" -c:v libwebp -quality ${desktopFallbackQuality} -compression_level 6 -y "${deskFallbackPattern}"`,
        { stdio: "ignore" }
      );
      normalizeFrameCount("frame-w-", desktopFallbackFrames);
      const deskFallbackSize = getDirectorySizeMB((f) => f.startsWith("frame-w-") && f.endsWith(".webp"));
      console.log(`Desktop WebP fallback size: ${deskFallbackSize.toFixed(2)} MB (${desktopFallbackFrames} frames)`);
    } else {
      const fpsDesk = desktopFrames / duration;
      const deskPattern = path.join(outDir, "frame-%03d.webp");
      console.log(`Extracting ${desktopFrames} desktop WebP frames (${chosenDeskWidth}x${chosenDeskHeight}, fps: ${fpsDesk.toFixed(3)}, quality: ${deskQuality})...`);
      execSync(
        `ffmpeg -i "${resolvedInput}" -vf "fps=${fpsDesk},scale=${chosenDeskWidth}:${chosenDeskHeight}:force_original_aspect_ratio=decrease,pad=${chosenDeskWidth}:${chosenDeskHeight}:(ow-iw)/2:(oh-ih)/2" -c:v libwebp -quality ${deskQuality} -y "${deskPattern}"`,
        { stdio: "ignore" }
      );
      normalizeFrameCount("frame-", desktopFrames);
      let deskSize = getDirectorySizeMB(isDesktopPrimaryFile);
      while (deskSize > desktopBudgetMb && deskQuality > 30) {
        deskQuality -= 6;
        execSync(
          `ffmpeg -i "${resolvedInput}" -vf "fps=${fpsDesk},scale=${chosenDeskWidth}:${chosenDeskHeight}:force_original_aspect_ratio=decrease,pad=${chosenDeskWidth}:${chosenDeskHeight}:(ow-iw)/2:(oh-ih)/2" -c:v libwebp -quality ${deskQuality} -y "${deskPattern}"`,
          { stdio: "ignore" }
        );
        normalizeFrameCount("frame-", desktopFrames);
        deskSize = getDirectorySizeMB(isDesktopPrimaryFile);
      }
      console.log(`Desktop WebP size: ${deskSize.toFixed(2)} MB`);
    }
  }

  globalThis.__terazDeskExt = effectiveDeskExt;
  globalThis.__terazDeskWidth = chosenDeskWidth;
  globalThis.__terazDeskHeight = chosenDeskHeight;

  // 2. Mobile extraction (120 frames, 720x960 center crop — AVIF if libaom-av1 supported, else WebP q=78-82)
  const effectiveMobExt = mobileFormat === "avif" && supportsAvif ? "avif" : "webp";

  if (!desktopOnly && !fallbackOnly) {
    if (effectiveMobExt === "avif") {
    let crf = 28;
    const extractAvifPass = (targetCrf) =>
      extractAvifFrames({
        prefix: "frame-mob-",
        count: mobileFrames,
        vf: `scale=${mobileWidth}:${mobileHeight}:force_original_aspect_ratio=increase,crop=${mobileWidth}:${mobileHeight}`,
        crf: targetCrf,
      });

    console.log(`Extracting ${mobileFrames} mobile frames as ${mobileWidth}x${mobileHeight} AVIF (CRF: ${crf})...`);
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
    console.log(`Extracting ${mobileFrames} mobile frames as ${mobileWidth}x${mobileHeight} WebP (fps: ${fpsMob.toFixed(3)}, quality: ${mobQuality})...`);
    execSync(
      `ffmpeg -i "${resolvedInput}" -vf "fps=${fpsMob},scale=${mobileWidth}:${mobileHeight}:force_original_aspect_ratio=increase,crop=${mobileWidth}:${mobileHeight}" -c:v libwebp -quality ${mobQuality} -compression_level 6 -y "${mobPattern}"`,
      { stdio: "ignore" }
    );
    normalizeFrameCount("frame-mob-", mobileFrames);

    let mobSize = getDirectorySizeMB((f) => f.startsWith("frame-mob-") && f.endsWith(".webp"));
    console.log(`Mobile sequence size: ${mobSize.toFixed(2)} MB (Budget: <= ${mobileBudgetMb.toFixed(1)} MB)`);

    while (mobSize > mobileBudgetMb && mobQuality > 25) {
      mobQuality -= 6;
      console.warn(`Mobile sequence size ${mobSize.toFixed(2)}MB exceeds ${mobileBudgetMb}MB. Re-encoding at quality ${mobQuality}...`);
      execSync(
        `ffmpeg -i "${resolvedInput}" -vf "fps=${fpsMob},scale=${mobileWidth}:${mobileHeight}:force_original_aspect_ratio=increase,crop=${mobileWidth}:${mobileHeight}" -c:v libwebp -quality ${mobQuality} -compression_level 6 -y "${mobPattern}"`,
        { stdio: "ignore" }
      );
      normalizeFrameCount("frame-mob-", mobileFrames);
      mobSize = getDirectorySizeMB((f) => f.startsWith("frame-mob-") && f.endsWith(".webp"));
      console.log(`Optimized mobile size: ${mobSize.toFixed(2)} MB`);
    }
    }
  }

  // 2b. Mobile WebP fallback set (720x960 q=75) for browsers without AVIF decode support
  if (!desktopOnly && (fallbackOnly || effectiveMobExt === "avif")) {
    const fpsFallback = fallbackFrames / duration;
    const fallbackOutPattern = path.join(outDir, "frame-mobw-%03d.webp");
    console.log(`Extracting ${fallbackFrames} WebP fallback frames (${mobileWidth}x${mobileHeight}, quality: ${fallbackQuality})...`);
    execSync(
      `ffmpeg -i "${resolvedInput}" -vf "fps=${fpsFallback},scale=${mobileWidth}:${mobileHeight}:force_original_aspect_ratio=increase,crop=${mobileWidth}:${mobileHeight}" -c:v libwebp -quality ${fallbackQuality} -compression_level 6 -y "${fallbackOutPattern}"`,
      { stdio: "ignore" }
    );
    normalizeFrameCount("frame-mobw-", fallbackFrames);
    const fallbackSize = getDirectorySizeMB((f) => f.startsWith("frame-mobw-") && f.endsWith(".webp"));
    console.log(`Mobile WebP fallback size: ${fallbackSize.toFixed(2)} MB (${fallbackFrames} frames)`);
  }

  // Return chosen mobile ext cleanly on global for manifest write
  globalThis.__terazMobExt = effectiveMobExt;

  // 3. Poster (sharp WebP <= 120 KB from first frame)
  const posterDest = path.join(outDir, "poster.webp");
  if (!mobileOnly && !fallbackOnly) {
    let posterQ = 82;
    let posterSizeKB = Infinity;
    while (posterSizeKB > 120 && posterQ >= 56) {
      execSync(
        `ffmpeg -i "${resolvedInput}" -vframes 1 -vf "scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2" -c:v libwebp -quality ${posterQ} -y "${posterDest}"`,
        { stdio: "ignore" }
      );
      posterSizeKB = fs.statSync(posterDest).size / 1024;
      posterQ -= 6;
    }
    console.log(`Poster generated: ${posterSizeKB.toFixed(1)} KB (Budget: <= 120 KB)`);
  } else if (fs.existsSync(posterDest)) {
    const posterSizeKB = fs.statSync(posterDest).size / 1024;
    console.log(`Existing poster kept: ${posterSizeKB.toFixed(1)} KB (Budget: <= 120 KB)`);
  }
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

  // Extract Mobile
  console.log(`Extracting 60 mobile frames (${mobileWidth}x${mobileHeight})...`);
  for (let i = 1; i <= 60; i++) {
    const time = ((i - 1) / 59) * duration;
    const dataUrl = await page.evaluate(({ time, w, h }) => window.grabFrameAt(time, w, h), {
      time,
      w: mobileWidth,
      h: mobileHeight,
    });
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

  const resolvedDeskExt =
    (mobileOnly || fallbackOnly) && existingManifest.format
      ? existingManifest.format
      : globalThis.__terazDeskExt || "webp";
  const resolvedDeskWidth =
    (mobileOnly || fallbackOnly) && existingManifest.width
      ? existingManifest.width
      : globalThis.__terazDeskWidth || 1920;
  const resolvedDeskHeight =
    (mobileOnly || fallbackOnly) && existingManifest.height
      ? existingManifest.height
      : globalThis.__terazDeskHeight || 1080;
  const hasDesktopWebpFallback = fs.existsSync(path.join(outDir, "frame-w-001.webp"));

  const resolvedMobExt =
    (desktopOnly || fallbackOnly) && existingManifest.mobile?.format
      ? existingManifest.mobile.format
      : globalThis.__terazMobExt || "webp";
  const hasWebpFallback = fs.existsSync(path.join(outDir, "frame-mobw-001.webp"));

  const manifest = {
    ...existingManifest,
    id: sequenceId,
    title: existingManifest.title || { ar: title, en: title },
    frameCount: (mobileOnly || fallbackOnly) && existingManifest.frameCount ? existingManifest.frameCount : desktopFrames,
    width: resolvedDeskWidth,
    height: resolvedDeskHeight,
    format: resolvedDeskExt,
    pattern:
      (mobileOnly || fallbackOnly) && existingManifest.pattern
        ? existingManifest.pattern
        : `/sequences/${sequenceId}/frame-%03d.${resolvedDeskExt}`,
    ...(hasDesktopWebpFallback
      ? {
          fallbackPattern: `/sequences/${sequenceId}/frame-w-%03d.webp`,
          fallbackFrameCount:
            (mobileOnly || fallbackOnly) && existingManifest.fallbackFrameCount
              ? existingManifest.fallbackFrameCount
              : desktopFallbackFrames,
        }
      : {}),
    mobile: {
      ...(existingManifest.mobile || {}),
      frameCount: (desktopOnly || fallbackOnly) && existingManifest.mobile?.frameCount ? existingManifest.mobile.frameCount : mobileFrames,
      width: (desktopOnly || fallbackOnly) && existingManifest.mobile?.width ? existingManifest.mobile.width : mobileWidth,
      height: (desktopOnly || fallbackOnly) && existingManifest.mobile?.height ? existingManifest.mobile.height : mobileHeight,
      format: resolvedMobExt,
      pattern: (desktopOnly || fallbackOnly) && existingManifest.mobile?.pattern
        ? existingManifest.mobile.pattern
        : `/sequences/${sequenceId}/frame-mob-%03d.${resolvedMobExt}`,
      ...(hasWebpFallback
        ? {
            fallbackPattern: `/sequences/${sequenceId}/frame-mobw-%03d.webp`,
            fallbackFrameCount: desktopOnly && existingManifest.mobile?.fallbackFrameCount
              ? existingManifest.mobile.fallbackFrameCount
              : fallbackFrames,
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
