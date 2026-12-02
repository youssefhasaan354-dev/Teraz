import { spawn } from "child_process";
import fs from "fs";

const args = process.argv.slice(2);
const scriptToRun = args[0] || "scripts/visual-check-sequences.mjs";
const scriptArgs = args.slice(1);

console.log(`Starting Next.js production server for: ${scriptToRun} ${scriptArgs.join(" ")}`);
const server = spawn("npx", ["next", "start", "-p", "3000"], {
  stdio: "inherit",
  shell: true,
  env: { ...process.env, NODE_ENV: "production", PORT: "3000" },
});

async function waitForServer() {
  for (let i = 0; i < 30; i++) {
    try {
      const res = await fetch("http://localhost:3000/");
      if (res.ok) {
        console.log("Server responded with 200 OK.");
        return true;
      }
    } catch (e) {}
    await new Promise((r) => setTimeout(r, 1000));
  }
  return false;
}

async function main() {
  const ready = await waitForServer();
  if (!ready) {
    console.error("Server failed to start within 30 seconds.");
    cleanup();
    process.exit(1);
  }

  console.log(`Running: node ${scriptToRun} ${scriptArgs.join(" ")}`);
  const child = spawn("node", [scriptToRun, ...scriptArgs], {
    stdio: "inherit",
    shell: true,
    env: { ...process.env, PORT: "3000" },
  });

  child.on("exit", (code) => {
    console.log(`Child process exited with code ${code}`);
    cleanup();
    process.exit(code || 0);
  });
}

function cleanup() {
  try {
    if (server && server.pid) {
      if (process.platform === "win32") {
        spawn("taskkill", ["/pid", server.pid.toString(), "/f", "/t"]);
      } else {
        server.kill("SIGKILL");
      }
    }
  } catch (e) {}
}

process.on("SIGINT", cleanup);
process.on("SIGTERM", cleanup);

main().catch((err) => {
  console.error("Test runner error:", err);
  cleanup();
  process.exit(1);
});
