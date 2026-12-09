import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

function findJava21PlusHome() {
  const candidates = [
    process.env.JAVA_HOME,
    "C:\\Program Files\\Eclipse Adoptium\\jdk-25.0.4.101-hotspot",
    "C:\\Program Files\\Eclipse Adoptium",
    "C:\\Program Files\\Android\\Android Studio\\jbr",
    "C:\\Program Files\\Java",
  ].filter(Boolean);

  for (const base of candidates) {
    if (!fs.existsSync(base)) continue;
    const directBin = path.join(base, "bin", "java.exe");
    if (fs.existsSync(directBin)) {
      const v = spawnSync(directBin, ["-version"], { encoding: "utf8" });
      const text = `${v.stderr || ""}${v.stdout || ""}`;
      const match = text.match(/version\s+"(\d+)/);
      if (match && Number(match[1]) >= 21) return base;
    }
    try {
      for (const entry of fs.readdirSync(base, { withFileTypes: true })) {
        if (!entry.isDirectory()) continue;
        const sub = path.join(base, entry.name);
        const subBin = path.join(sub, "bin", "java.exe");
        if (fs.existsSync(subBin)) {
          const v = spawnSync(subBin, ["-version"], { encoding: "utf8" });
          const text = `${v.stderr || ""}${v.stdout || ""}`;
          const match = text.match(/version\s+"(\d+)/);
          if (match && Number(match[1]) >= 21) return sub;
        }
      }
    } catch {
      // ignore
    }
  }
  return null;
}

const isWin = process.platform === "win32";

async function runInsideEmulator() {
  const env = {
    ...process.env,
    NEXT_PUBLIC_USE_FIREBASE_EMULATOR: "true",
    NEXT_PUBLIC_STORAGE_PROVIDER: "fake",
    NEXT_PUBLIC_FIREBASE_API_KEY: "demo-teraz-emulator-key",
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: "demo-teraz-project.firebaseapp.com",
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: "demo-teraz-project",
    NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: "1234567890",
    NEXT_PUBLIC_FIREBASE_APP_ID: "1:1234567890:web:terazdemo",
    FIREBASE_PROJECT_ID: "demo-teraz-project",
    FIREBASE_CLIENT_EMAIL: "",
    FIREBASE_PRIVATE_KEY: "",
    REVALIDATE_SECRET: "e2e-test-secret",
    RESEND_MOCK_MODE: "1",
    PORT: "3000",
  };

  console.log("Starting Next.js production server on port 3000...");
  const server = spawn(
    isWin ? "npx.cmd" : "npx",
    ["next", "start", "-p", "3000"],
    {
      stdio: "inherit",
      env,
      shell: isWin,
    }
  );

  let ready = false;
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch("http://127.0.0.1:3000/");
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
    server.kill();
    console.error("Next.js server failed to become ready in 30s");
    process.exit(1);
  }

  try {
    const testRes = spawnSync("node", ["scripts/test-admin-e2e.mjs"], {
      stdio: "inherit",
      env,
    });
    if ((testRes.status ?? 1) !== 0) {
      process.exitCode = testRes.status ?? 1;
    } else {
      const propRes = spawnSync("node", ["scripts/test-phase0-propagation.mjs"], {
        stdio: "inherit",
        env,
      });
      process.exitCode = propRes.status ?? 1;
    }
  } finally {
    if (isWin && server.pid) {
      spawnSync("taskkill", ["/PID", String(server.pid), "/T", "/F"], {
        stdio: "ignore",
      });
    } else {
      server.kill("SIGTERM");
    }
  }
}

if (process.argv.includes("--inner")) {
  runInsideEmulator();
} else {
  const env = {
    ...process.env,
    NEXT_PUBLIC_USE_FIREBASE_EMULATOR: "true",
    NEXT_PUBLIC_STORAGE_PROVIDER: "fake",
    NEXT_PUBLIC_FIREBASE_API_KEY: "demo-teraz-emulator-key",
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: "demo-teraz-project.firebaseapp.com",
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: "demo-teraz-project",
    NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: "1234567890",
    NEXT_PUBLIC_FIREBASE_APP_ID: "1:1234567890:web:terazdemo",
    FIREBASE_PROJECT_ID: "demo-teraz-project",
    FIREBASE_CLIENT_EMAIL: "",
    FIREBASE_PRIVATE_KEY: "",
    REVALIDATE_SECRET: "e2e-test-secret",
    RESEND_MOCK_MODE: "1",
  };

  if (isWin) {
    const javaHome = findJava21PlusHome();
    if (javaHome) {
      env.JAVA_HOME = javaHome;
      env.PATH = `${path.join(javaHome, "bin")};${env.PATH || ""}`;
    }
  }

  console.log("Building Next.js app in emulator+fake-storage test mode...");
  const buildRes = isWin
    ? spawnSync("npm run build", [], { stdio: "inherit", env, shell: true })
    : spawnSync("npm", ["run", "build"], { stdio: "inherit", env });
  if (buildRes.status !== 0) {
    process.exit(buildRes.status ?? 1);
  }

  console.log("Launching Firebase Auth + Firestore Emulators for E2E...");
  const emuRes = isWin
    ? spawnSync(
        'firebase emulators:exec --project demo-teraz-project --only auth,firestore "node scripts/run-e2e.mjs --inner"',
        [],
        { stdio: "inherit", env, shell: true }
      )
    : spawnSync(
        "firebase",
        [
          "emulators:exec",
          "--project",
          "demo-teraz-project",
          "--only",
          "auth,firestore",
          "node scripts/run-e2e.mjs --inner",
        ],
        { stdio: "inherit", env }
      );
  process.exit(emuRes.status ?? 1);
}
