import { chromium } from "playwright";
import fs from "fs";
import path from "path";

const PORT = process.env.PORT || 3000;
const BASE_URL = `http://localhost:${PORT}`;
const OUT_DIR = path.resolve("docs/screenshots/polish");
fs.mkdirSync(OUT_DIR, { recursive: true });

async function run() {
  const chromePath = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
  const launchOptions = {
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-gpu"],
  };
  if (fs.existsSync(chromePath)) {
    launchOptions.executablePath = chromePath;
  }
  const browser = await chromium.launch(launchOptions);
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  await context.addInitScript(() => {
    localStorage.setItem("teraz_lang", "ar");
    sessionStorage.setItem("teraz_preloader_seen", "true");
  });
  const page = await context.newPage();

  const targets = [
    { route: "/", name: "home" },
    { route: "/categories", name: "categories" },
  ];

  for (const t of targets) {
    await page.goto(`${BASE_URL}${t.route}`, { waitUntil: "networkidle", timeout: 25000 });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(450);

    // Amiri (default in globals.css)
    await page.screenshot({ path: path.join(OUT_DIR, `font-amiri-${t.name}.png`) });

    // Switch dynamically to Noto Naskh Arabic
    await page.addStyleTag({
      content: `:root { --font-ar-heading: var(--font-ar-noto) !important; }`,
    });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);

    await page.screenshot({ path: path.join(OUT_DIR, `font-noto-${t.name}.png`) });
  }

  await browser.close();
  console.log("Font comparison screenshots saved in docs/screenshots/polish/");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
