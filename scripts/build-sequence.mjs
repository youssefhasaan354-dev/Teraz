import fs from "fs";
import path from "path";
import { execSync } from "child_process";
import { chromium } from "playwright";

const args = process.argv.slice(2);
let inputPath = null;
let sequenceId = null;
let title = "Custom Video Sequence";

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

async function extractWithFfmpeg() {
  console.log("-> Using system ffmpeg to extract frames...");
  // 1. Desktop frames (90 frames, 1280x720 WebP)
  const deskPattern = path.join(outDir, "frame-%03d.webp");
  execSync(`ffmpeg -i "${resolvedInput}" -vf "scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2" -vframes 90 -c:v libwebp -quality 72 -y "${deskPattern}"`, { stdio: "inherit" });

  // 2. Mobile frames (60 frames, 720x960 WebP)
  const mobPattern = path.join(outDir, "frame-mob-%03d.webp");
  execSync(`ffmpeg -i "${resolvedInput}" -vf "scale=720:960:force_original_aspect_ratio=increase,crop=720:960" -vframes 60 -c:v libwebp -quality 68 -y "${mobPattern}"`, { stdio: "inherit" });

  // 3. Poster
  fs.copyFileSync(path.join(outDir, "frame-001.webp"), path.join(outDir, "poster.webp"));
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

  // Read video file as data URI or buffer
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
                resolve(c.toDataURL('image/webp', 0.72));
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

  // Generate manifest
  const manifest = {
    id: sequenceId,
    title: { ar: title, en: title },
    frameCount: 90,
    width: 1280,
    height: 720,
    format: "webp",
    pattern: `/sequences/${sequenceId}/frame-%03d.webp`,
    mobile: {
      frameCount: 60,
      width: 720,
      height: 960,
      pattern: `/sequences/${sequenceId}/frame-mob-%03d.webp`,
    },
    poster: `/sequences/${sequenceId}/poster.webp`,
    scrollLengthVh: 280,
    isDemo: false,
    updatedAt: new Date().toISOString(),
  };

  fs.writeFileSync(path.join(outDir, "manifest.json"), JSON.stringify(manifest, null, 2));
  console.log(`\n✓ Sequence successfully created at: /public/sequences/${sequenceId}`);
  console.log(`Manifest written to: /public/sequences/${sequenceId}/manifest.json`);
}

run().catch((err) => {
  console.error("Sequence build failed:", err);
  process.exit(1);
});
