import { chromium } from "playwright";
import fs from "fs";
import path from "path";

const SEQUENCES_DIR = path.resolve("public/sequences");
if (!fs.existsSync(SEQUENCES_DIR)) {
  fs.mkdirSync(SEQUENCES_DIR, { recursive: true });
}

const sequences = [
  {
    id: "kitchen-hero",
    title: { ar: "مطابخ الخشب الطبيعي الفاخرة", en: "Bespoke Natural Wood Kitchens" },
    type: "kitchen",
    primaryColor: "#1C1512",
    accentColor: "#B38B54",
    marbleColor: "#F7F2EA",
    lightSweep: true,
  },
  {
    id: "bedrooms-luxury",
    title: { ar: "غرف النوم الرئيسية وغرف الملابس", en: "Master Bedrooms & Walk-In Closets" },
    type: "bedroom",
    primaryColor: "#211A16",
    accentColor: "#D9B97E",
    marbleColor: "#EDE3D3",
    lightSweep: true,
  },
  {
    id: "living-furniture",
    title: { ar: "صالونات وأثاث غرف المعيشة الراقية", en: "Luxury Living Rooms & Salon Furniture" },
    type: "living",
    primaryColor: "#191412",
    accentColor: "#C9A066",
    marbleColor: "#F5EFE6",
    lightSweep: true,
  },
  {
    id: "aluminum-kitchens",
    title: { ar: "مطابخ الألمنيوم والمودرن المعاصرة", en: "Modern Aluminum & Glass Kitchens" },
    type: "aluminum",
    primaryColor: "#1E1E20",
    accentColor: "#B38B54",
    marbleColor: "#EAEAEA",
    lightSweep: true,
  },
  {
    id: "cladding-woodwork",
    title: { ar: "التجاليد المعمارية والأبواب المخفية", en: "Architectural Wall Cladding & Concealed Doors" },
    type: "cladding",
    primaryColor: "#231B15",
    accentColor: "#D9B97E",
    marbleColor: "#EFE6D8",
    lightSweep: true,
  },
  {
    id: "office-executive",
    title: { ar: "أثاث المكاتب ومساحات العمل التنفيذية", en: "Executive Office Suites & Workspaces" },
    type: "office",
    primaryColor: "#171210",
    accentColor: "#B38B54",
    marbleColor: "#E8DFD1",
    lightSweep: true,
  },
];

async function main() {
  console.log("Launching headless browser for frame sequence synthesis...");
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

  // Create an HTML page with canvas renderer for cinematic architectural interiors
  await page.setContent(`
    <!DOCTYPE html>
    <html>
      <head>
        <style>
          body { margin: 0; background: #000; overflow: hidden; }
          canvas { display: block; }
        </style>
      </head>
      <body>
        <canvas id="cvs"></canvas>
        <script>
          const canvas = document.getElementById('cvs');
          const ctx = canvas.getContext('2d');

          window.renderScene = function(type, progress, width, height, cfg) {
            canvas.width = width;
            canvas.height = height;

            // Camera calculations
            const t = progress; // 0.0 to 1.0
            const ease = t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
            const camZoom = 1.0 + ease * 0.22;
            const camPanX = (ease - 0.5) * width * 0.18;
            const camPanY = Math.sin(t * Math.PI) * height * 0.04;

            ctx.save();
            ctx.translate(width / 2, height / 2);
            ctx.scale(camZoom, camZoom);
            ctx.translate(-width / 2 + camPanX, -height / 2 + camPanY);

            // Architectural background gradient
            const bgGrad = ctx.createRadialGradient(
              width * (0.35 + ease * 0.3), height * 0.35, 80,
              width / 2, height / 2, width * 0.85
            );
            bgGrad.addColorStop(0, '#2D231E');
            bgGrad.addColorStop(0.5, cfg.primaryColor);
            bgGrad.addColorStop(1, '#0C0908');
            ctx.fillStyle = bgGrad;
            ctx.fillRect(-width * 0.2, -height * 0.2, width * 1.4, height * 1.4);

            if (type === 'kitchen' || type === 'aluminum') {
              // 1. Flooring - Large Format Calacatta / Travertine Tiles
              const floorGrad = ctx.createLinearGradient(0, height * 0.65, 0, height);
              floorGrad.addColorStop(0, '#15100E');
              floorGrad.addColorStop(0.3, '#1F1814');
              floorGrad.addColorStop(1, '#110D0B');
              ctx.fillStyle = floorGrad;
              ctx.fillRect(-width * 0.2, height * 0.65, width * 1.4, height * 0.55);

              // Perspective Tile Grid lines
              ctx.strokeStyle = 'rgba(179, 139, 84, 0.08)';
              ctx.lineWidth = 1.5;
              for (let i = -4; i <= 10; i++) {
                ctx.beginPath();
                ctx.moveTo(width * 0.5 + i * width * 0.15, height * 0.65);
                ctx.lineTo(width * 0.5 + i * width * 0.35, height * 1.2);
                ctx.stroke();
              }

              // 2. Back Wall & Cabinetry (Tall Units)
              const wallY = height * 0.12;
              const wallH = height * 0.56;
              const cabGrad = ctx.createLinearGradient(0, wallY, 0, wallY + wallH);
              cabGrad.addColorStop(0, type === 'aluminum' ? '#262629' : '#1C1512');
              cabGrad.addColorStop(0.5, type === 'aluminum' ? '#1F1F22' : '#231B16');
              cabGrad.addColorStop(1, '#120E0C');
              ctx.fillStyle = cabGrad;
              ctx.fillRect(width * 0.05, wallY, width * 0.9, wallH);

              // Fluted wood or metallic grooves on tall units
              ctx.strokeStyle = type === 'aluminum' ? 'rgba(255,255,255,0.04)' : 'rgba(179, 139, 84, 0.06)';
              ctx.lineWidth = 1;
              const slatSpacing = width * 0.02;
              for (let x = width * 0.05; x <= width * 0.95; x += slatSpacing) {
                ctx.beginPath();
                ctx.moveTo(x, wallY);
                ctx.lineTo(x, wallY + wallH);
                ctx.stroke();
              }

              // Upper Cabinet Under-Glow (Warm Gold LED cove)
              const ledGrad = ctx.createLinearGradient(0, wallY + wallH * 0.45, 0, wallY + wallH * 0.55);
              ledGrad.addColorStop(0, 'rgba(217, 185, 126, 0.45)');
              ledGrad.addColorStop(1, 'rgba(217, 185, 126, 0)');
              ctx.fillStyle = ledGrad;
              ctx.fillRect(width * 0.05, wallY + wallH * 0.45, width * 0.9, height * 0.15);

              // 3. Central Luxury Marble Island (Dramatic Focal Point)
              const islandW = width * 0.58;
              const islandH = height * 0.32;
              const islandX = width * 0.21 - (ease - 0.5) * width * 0.05;
              const islandY = height * 0.52;

              // Shadow under island
              const shadowGrad = ctx.createRadialGradient(
                islandX + islandW / 2, islandY + islandH, 50,
                islandX + islandW / 2, islandY + islandH, islandW * 0.65
              );
              shadowGrad.addColorStop(0, 'rgba(0, 0, 0, 0.7)');
              shadowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
              ctx.fillStyle = shadowGrad;
              ctx.fillRect(islandX - 40, islandY + islandH - 20, islandW + 80, 70);

              // Island Countertop (Beveled Calacatta Gold with soft light reflection)
              const topGrad = ctx.createLinearGradient(islandX, islandY, islandX + islandW, islandY + 35);
              topGrad.addColorStop(0, '#EAE1D3');
              topGrad.addColorStop(0.35 + ease * 0.3, '#FAF6EE');
              topGrad.addColorStop(0.7, '#DED3C2');
              topGrad.addColorStop(1, '#C9BBA5');
              ctx.fillStyle = topGrad;
              ctx.beginPath();
              ctx.roundRect(islandX, islandY, islandW, 32, [8, 8, 2, 2]);
              ctx.fill();

              // Countertop Marble Vein
              ctx.strokeStyle = 'rgba(179, 139, 84, 0.35)';
              ctx.lineWidth = 2.5;
              ctx.beginPath();
              ctx.moveTo(islandX + 30, islandY + 8);
              ctx.bezierCurveTo(islandX + islandW * 0.3, islandY + 22, islandX + islandW * 0.6, islandY + 12, islandX + islandW - 40, islandY + 24);
              ctx.stroke();

              // Island Base (Smoked Oak / Anthracite waterfall)
              const baseGrad = ctx.createLinearGradient(islandX, islandY + 32, islandX, islandY + islandH);
              baseGrad.addColorStop(0, type === 'aluminum' ? '#2A2A2E' : '#2A1F18');
              baseGrad.addColorStop(0.6, type === 'aluminum' ? '#1D1D20' : '#1A1410');
              baseGrad.addColorStop(1, '#0F0B09');
              ctx.fillStyle = baseGrad;
              ctx.beginPath();
              ctx.roundRect(islandX + 8, islandY + 32, islandW - 16, islandH - 32, [0, 0, 6, 6]);
              ctx.fill();

              // Waterfall edge gold hairline
              ctx.strokeStyle = 'rgba(217, 185, 126, 0.6)';
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              ctx.moveTo(islandX, islandY);
              ctx.lineTo(islandX + islandW, islandY);
              ctx.stroke();

              // Brushed Brass Minimalist Faucet
              const faucetX = islandX + islandW * 0.48;
              const faucetY = islandY - 60;
              ctx.strokeStyle = '#D9B97E';
              ctx.lineWidth = 4;
              ctx.beginPath();
              ctx.moveTo(faucetX, islandY);
              ctx.lineTo(faucetX, faucetY + 20);
              ctx.arc(faucetX - 18, faucetY + 20, 18, 0, Math.PI, true);
              ctx.lineTo(faucetX - 36, faucetY + 35);
              ctx.stroke();

            } else if (type === 'bedroom') {
              // Master Suite: Fluted wall, Floating Bed, Cove Lighting
              const wallH = height * 0.68;
              ctx.fillStyle = '#1D1714';
              ctx.fillRect(0, 0, width, wallH);

              // Fluted wood paneling with moving ambient lighting
              const slatW = width * 0.024;
              for (let x = 0; x < width; x += slatW) {
                const highlight = Math.sin((x / width + ease * 0.5) * Math.PI * 2) * 0.12 + 0.08;
                ctx.fillStyle = 'rgba(217, 185, 126, ' + highlight + ')';
                ctx.fillRect(x, 0, slatW * 0.6, wallH);
              }

              // Floating Platform Bed with Tufted Headboard
              const bedW = width * 0.54;
              const bedH = height * 0.38;
              const bedX = width * 0.23 + (ease - 0.5) * width * 0.04;
              const bedY = height * 0.48;

              // Headboard
              ctx.fillStyle = '#2A201A';
              ctx.beginPath();
              ctx.roundRect(bedX - 30, bedY - 70, bedW + 60, 90, [12, 12, 0, 0]);
              ctx.fill();
              ctx.strokeStyle = '#B38B54';
              ctx.lineWidth = 1.5;
              ctx.stroke();

              // Bed Base & Crisp Linen Duvet
              const duvetGrad = ctx.createLinearGradient(bedX, bedY, bedX, bedY + bedH);
              duvetGrad.addColorStop(0, '#FAF5EB');
              duvetGrad.addColorStop(0.4, '#EBE2D3');
              duvetGrad.addColorStop(1, '#D8CBBA');
              ctx.fillStyle = duvetGrad;
              ctx.beginPath();
              ctx.roundRect(bedX, bedY + 10, bedW, bedH - 10, [16, 16, 4, 4]);
              ctx.fill();

              // Pillows
              ctx.fillStyle = '#FFF';
              ctx.beginPath();
              ctx.roundRect(bedX + 25, bedY - 20, bedW * 0.42, 40, 8);
              ctx.roundRect(bedX + bedW * 0.54, bedY - 20, bedW * 0.42, 40, 8);
              ctx.fill();

              // Underbed Soft Glow
              const underGlow = ctx.createRadialGradient(bedX + bedW / 2, bedY + bedH, 20, bedX + bedW / 2, bedY + bedH, bedW * 0.6);
              underGlow.addColorStop(0, 'rgba(217, 185, 126, 0.4)');
              underGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
              ctx.fillStyle = underGlow;
              ctx.fillRect(bedX - 40, bedY + bedH - 20, bedW + 80, 60);

            } else if (type === 'living') {
              // Living Salon: Sculptural Boucle Sofa + Travertine Table
              // Wooden accent partition
              for (let x = width * 0.65; x < width; x += width * 0.03) {
                ctx.fillStyle = 'rgba(179, 139, 84, 0.12)';
                ctx.fillRect(x, 0, width * 0.015, height * 0.7);
              }

              // Curved Sculptural Sofa
              const sofaX = width * 0.18 + (ease - 0.5) * width * 0.06;
              const sofaY = height * 0.44;
              const sofaW = width * 0.64;
              const sofaH = height * 0.34;

              const sofaGrad = ctx.createLinearGradient(sofaX, sofaY, sofaX + sofaW, sofaY + sofaH);
              sofaGrad.addColorStop(0, '#FAF7F2');
              sofaGrad.addColorStop(0.4 + ease * 0.2, '#EAE1D2');
              sofaGrad.addColorStop(1, '#D3C4AF');
              ctx.fillStyle = sofaGrad;
              ctx.beginPath();
              ctx.roundRect(sofaX, sofaY, sofaW, sofaH, [40, 60, 20, 20]);
              ctx.fill();

              // Travertine Coffee Table
              const tableX = width * 0.32 - (ease - 0.5) * width * 0.04;
              const tableY = height * 0.68;
              const tableW = width * 0.36;
              const tableH = height * 0.18;

              ctx.fillStyle = 'rgba(0,0,0,0.5)';
              ctx.beginPath();
              ctx.ellipse(tableX + tableW / 2, tableY + tableH, tableW * 0.55, 20, 0, 0, Math.PI * 2);
              ctx.fill();

              const travGrad = ctx.createLinearGradient(tableX, tableY, tableX + tableW, tableY);
              travGrad.addColorStop(0, '#E8DFD1');
              travGrad.addColorStop(0.5, '#F5EDE1');
              travGrad.addColorStop(1, '#DACBBA');
              ctx.fillStyle = travGrad;
              ctx.beginPath();
              ctx.roundRect(tableX, tableY, tableW, tableH, [24, 24, 16, 16]);
              ctx.fill();
              ctx.strokeStyle = '#B38B54';
              ctx.lineWidth = 1.5;
              ctx.stroke();

            } else if (type === 'cladding') {
              // Acoustic Timber Wall Cladding & Concealed Pivot Door
              const slatW = width * 0.022;
              for (let x = 0; x < width * 1.2; x += slatW) {
                const isDoor = x > width * 0.42 && x < width * 0.68;
                const lightAngle = Math.sin((x / width + ease * 0.4) * Math.PI) * 0.2 + 0.15;

                ctx.fillStyle = isDoor ? '#38281E' : '#2C2018';
                ctx.fillRect(x, 0, slatW * 0.72, height);

                ctx.fillStyle = 'rgba(217, 185, 126, ' + lightAngle + ')';
                ctx.fillRect(x, 0, slatW * 0.72, height);
              }

              // Concealed Door Outline (Full height reveal hairline)
              ctx.strokeStyle = '#D9B97E';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.strokeRect(width * 0.42, 0, width * 0.26, height);

              // Brass Vertical Bar Handle
              ctx.fillStyle = '#D9B97E';
              ctx.fillRect(width * 0.65, height * 0.42, 6, height * 0.22);

            } else if (type === 'office') {
              // Executive Suite: Large Walnut Desk, Brass Trim, Leather Inlay
              const deskW = width * 0.66;
              const deskH = height * 0.36;
              const deskX = width * 0.17 + (ease - 0.5) * width * 0.04;
              const deskY = height * 0.52;

              // Shadow
              ctx.fillStyle = 'rgba(0,0,0,0.6)';
              ctx.fillRect(deskX - 20, deskY + deskH - 10, deskW + 40, 50);

              // Walnut Slab Desk Surface
              const walnutGrad = ctx.createLinearGradient(deskX, deskY, deskX + deskW, deskY);
              walnutGrad.addColorStop(0, '#362216');
              walnutGrad.addColorStop(0.5 + ease * 0.2, '#483021');
              walnutGrad.addColorStop(1, '#2B1A10');
              ctx.fillStyle = walnutGrad;
              ctx.beginPath();
              ctx.roundRect(deskX, deskY, deskW, deskH, [8, 8, 4, 4]);
              ctx.fill();

              // Saddle Leather Center Pad
              ctx.fillStyle = '#1B1410';
              ctx.beginPath();
              ctx.roundRect(deskX + deskW * 0.22, deskY + 15, deskW * 0.56, deskH * 0.75, 4);
              ctx.fill();
              ctx.strokeStyle = '#B38B54';
              ctx.lineWidth = 1;
              ctx.stroke();

              // Executive High-Back Armchair Behind Desk
              ctx.fillStyle = '#140F0D';
              ctx.beginPath();
              ctx.roundRect(deskX + deskW * 0.35, deskY - 120, deskW * 0.3, 130, [20, 20, 4, 4]);
              ctx.fill();
              ctx.strokeStyle = 'rgba(217, 185, 126, 0.4)';
              ctx.stroke();
            }

            // Cinematic Vignette & Dynamic Light Shaft (Beam sweep)
            const beamX = width * (0.2 + ease * 0.6);
            const beamGrad = ctx.createRadialGradient(beamX, height * 0.1, 10, beamX, height * 0.6, width * 0.6);
            beamGrad.addColorStop(0, 'rgba(217, 185, 126, 0.22)');
            beamGrad.addColorStop(0.5, 'rgba(217, 185, 126, 0.06)');
            beamGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
            ctx.fillStyle = beamGrad;
            ctx.fillRect(0, 0, width, height);

            // Edge Vignette
            const vig = ctx.createRadialGradient(width / 2, height / 2, width * 0.4, width / 2, height / 2, width * 0.75);
            vig.addColorStop(0, 'rgba(0,0,0,0)');
            vig.addColorStop(1, 'rgba(12, 9, 8, 0.6)');
            ctx.fillStyle = vig;
            ctx.fillRect(0, 0, width, height);

            ctx.restore();
            return canvas.toDataURL('image/webp', 0.72);
          };
        </script>
      </body>
    </html>
  `);

  for (const seq of sequences) {
    console.log(`\nSynthesizing frames for sequence: ${seq.id} (${seq.title.en})...`);
    const targetDir = path.join(SEQUENCES_DIR, seq.id);
    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }

    // 1. Generate 90 Desktop Frames (1280x720)
    console.log("-> Generating 90 desktop frames (1280x720)...");
    for (let i = 1; i <= 90; i++) {
      const progress = (i - 1) / 89;
      const dataUrl = await page.evaluate(
        ({ type, progress, cfg }) => {
          return window.renderScene(type, progress, 1280, 720, cfg);
        },
        { type: seq.type, progress, cfg: seq }
      );

      const base64Data = dataUrl.replace(/^data:image\/webp;base64,/, "");
      const fileName = `frame-${String(i).padStart(3, "0")}.webp`;
      fs.writeFileSync(path.join(targetDir, fileName), Buffer.from(base64Data, "base64"));
    }

    // 2. Generate 60 Mobile Frames (720x960)
    console.log("-> Generating 60 mobile frames (720x960)...");
    for (let i = 1; i <= 60; i++) {
      const progress = (i - 1) / 59;
      const dataUrl = await page.evaluate(
        ({ type, progress, cfg }) => {
          return window.renderScene(type, progress, 720, 960, cfg);
        },
        { type: seq.type, progress, cfg: seq }
      );

      const base64Data = dataUrl.replace(/^data:image\/webp;base64,/, "");
      const fileName = `frame-mob-${String(i).padStart(3, "0")}.webp`;
      fs.writeFileSync(path.join(targetDir, fileName), Buffer.from(base64Data, "base64"));
    }

    // 3. Create poster from frame 1
    fs.copyFileSync(
      path.join(targetDir, "frame-001.webp"),
      path.join(targetDir, "poster.webp")
    );

    // 4. Write manifest.json
    const manifest = {
      id: seq.id,
      title: seq.title,
      frameCount: 90,
      width: 1280,
      height: 720,
      format: "webp",
      pattern: `/sequences/${seq.id}/frame-%03d.webp`,
      mobile: {
        frameCount: 60,
        width: 720,
        height: 960,
        pattern: `/sequences/${seq.id}/frame-mob-%03d.webp`,
      },
      poster: `/sequences/${seq.id}/poster.webp`,
      isDemo: true,
      updatedAt: new Date().toISOString(),
    };

    fs.writeFileSync(
      path.join(targetDir, "manifest.json"),
      JSON.stringify(manifest, null, 2)
    );
    console.log(`✓ Completed ${seq.id} (Desktop 90 + Mobile 60 frames + poster + manifest)`);
  }

  await browser.close();
  console.log("\n================ ALL DEMO SEQUENCES SYNTHESIZED SUCCESSFULLY ================");
}

main().catch((err) => {
  console.error("Frame generation failed:", err);
  process.exit(1);
});
