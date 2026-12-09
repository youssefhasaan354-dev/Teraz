import { spawnSync } from "node:child_process";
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
      // ignore permission errors
    }
  }
  return null;
}

const env = { ...process.env };
if (process.platform === "win32") {
  const javaHome = findJava21PlusHome();
  if (javaHome) {
    env.JAVA_HOME = javaHome;
    env.PATH = `${path.join(javaHome, "bin")};${env.PATH || ""}`;
  }
}

const isWin = process.platform === "win32";
const res = isWin
  ? spawnSync(
      'firebase emulators:exec --only firestore "node tests/firestore-rules.test.mjs"',
      [],
      { stdio: "inherit", env, shell: true }
    )
  : spawnSync(
      "firebase",
      ["emulators:exec", "--only", "firestore", "node tests/firestore-rules.test.mjs"],
      { stdio: "inherit", env }
    );

process.exit(res.status ?? 1);
