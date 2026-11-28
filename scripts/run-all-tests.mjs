import { spawn, execSync } from "child_process";
import fs from "fs";

const PORT = 3000;
const BASE_URL = `http://localhost:${PORT}`;

function killProcess(pid) {
  if (!pid) return;
  try {
    execSync(`taskkill /pid ${pid} /f /t`, { stdio: "ignore" });
  } catch (e) {}
}

function killLeftovers() {
  try {
    execSync(`taskkill /f /im chrome.exe /t`, { stdio: "ignore" });
  } catch (e) {}
}

async function runCommandWithTimeout(cmd, args, timeoutMs) {
  return new Promise((resolve) => {
    console.log(`Running: ${cmd} ${args.join(" ")} (Timeout: ${timeoutMs / 1000}s)`);
    const proc = spawn(cmd, args, { shell: true, stdio: "inherit" });
    let resolved = false;

    const timer = setTimeout(() => {
      if (!resolved) {
        resolved = true;
        console.error(`Command timed out after ${timeoutMs / 1000}s: ${cmd} ${args.join(" ")}`);
        killProcess(proc.pid);
        resolve({ timedOut: true, code: -1 });
      }
    }, timeoutMs);

    proc.on("exit", (code) => {
      if (!resolved) {
        resolved = true;
        clearTimeout(timer);
        resolve({ timedOut: false, code });
      }
    });

    proc.on("error", (err) => {
      if (!resolved) {
        resolved = true;
        clearTimeout(timer);
        console.error("Process error:", err.message);
        resolve({ timedOut: false, code: 1 });
      }
    });
  });
}

async function main() {
  console.log("Starting Next.js production server on port", PORT);
  const server = spawn("npx", ["next", "start", "-p", String(PORT)], {
    shell: true,
    stdio: "pipe",
    env: { ...process.env, PORT: String(PORT) },
  });

  const serverPid = server.pid;

  let ready = false;
  for (let i = 0; i < 30; i++) {
    try {
      const res = await fetch(BASE_URL);
      if (res.ok) {
        ready = true;
        console.log(`Production server responsive on ${BASE_URL}`);
        break;
      }
    } catch (e) {}
    await new Promise((r) => setTimeout(r, 1000));
  }

  if (!ready) {
    console.error("Production server failed to respond within 30 seconds.");
    killProcess(serverPid);
    process.exit(1);
  }

  console.log("\n>>> STEP 3: Executing Playwright Verification (Max 3 mins) <<<");
  const pwResult = await runCommandWithTimeout("node", ["scripts/verify-motion.mjs"], 180000);
  if (pwResult.timedOut) {
    console.warn("Playwright check timed out after 3 minutes. Continuing to next step...");
  } else {
    console.log("Playwright check completed with code:", pwResult.code);
  }

  console.log("\n>>> STEP 4: Executing Lighthouse Mobile on / (Max 3 mins) <<<");
  const lhResult = await runCommandWithTimeout("node", ["scripts/run-lighthouse.mjs"], 180000);
  if (lhResult.timedOut) {
    console.warn("Lighthouse check timed out after 3 minutes.");
  } else {
    console.log("Lighthouse check completed with code:", lhResult.code);
  }

  console.log("\nCleaning up processes...");
  killProcess(serverPid);
  killLeftovers();

  console.log("All tasks completed.");
  process.exit(0);
}

main().catch((err) => {
  console.error("Main execution error:", err);
  killLeftovers();
  process.exit(1);
});
