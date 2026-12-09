/**
 * TERAZ Furniture & Kitchens (طراز) — Super Admin Initializer (Firebase Admin SDK)
 *
 * Reads credentials from environment variables (`ADMIN_INITIAL_EMAIL`, `ADMIN_INITIAL_PASSWORD`)
 * or interactive terminal prompts. Never hardcodes credentials in source.
 * Sets custom claim `{ role: "superadmin" }` and creates the `users/{uid}` Firestore profile.
 *
 * Usage:
 *   npx tsx scripts/init-admin.ts
 */

import "./load-env";
import readline from "node:readline";
import { adminAuth, adminDb, isAdminConfigured } from "../lib/firebase/admin";

function promptQuestion(question: string, maskInput = false): Promise<string> {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      terminal: true,
    });

    if (maskInput && process.stdin.isTTY) {
      const origWrite = (rl as any)._writeToOutput;
      (rl as any)._writeToOutput = function (str: string) {
        if (str.includes(question)) {
          origWrite.call(rl, question);
        } else {
          origWrite.call(rl, "*");
        }
      };
    }

    rl.question(question, (answer) => {
      rl.close();
      if (maskInput) process.stdout.write("\n");
      resolve(answer.trim());
    });
  });
}

function isStrongPassword(pw: string): boolean {
  if (pw.length < 12) return false;
  const hasLower = /[a-z]/.test(pw);
  const hasUpper = /[A-Z]/.test(pw);
  const hasDigitOrSymbol = /[0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(pw);
  return hasLower && hasUpper && hasDigitOrSymbol;
}

async function initAdmin() {
  if (!isAdminConfigured || !adminAuth || !adminDb) {
    console.error(
      "Error: Firebase Admin credentials are required. Set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY (or run with Auth/Firestore emulators)."
    );
    process.exit(1);
  }

  const email =
    process.env.ADMIN_INITIAL_EMAIL?.trim() ||
    (await promptQuestion("Enter Super Admin email: "));

  if (!email || !email.includes("@")) {
    console.error("Error: Valid email address is required.");
    process.exit(1);
  }

  const password =
    process.env.ADMIN_INITIAL_PASSWORD?.trim() ||
    (await promptQuestion("Enter strong Super Admin password (>= 12 chars): ", true));

  if (!isStrongPassword(password)) {
    console.error(
      "Error: Password rejected. Must be at least 12 characters with uppercase, lowercase, and at least one number or symbol."
    );
    process.exit(1);
  }

  try {
    let uid: string;
    try {
      const existing = await adminAuth.getUserByEmail(email);
      uid = existing.uid;
      await adminAuth.updateUser(uid, {
        password,
        displayName: existing.displayName || "Super Admin",
      });
      console.log(`Updated existing Firebase Auth user (${uid}).`);
    } catch (err: any) {
      if (err?.code === "auth/user-not-found") {
        const created = await adminAuth.createUser({
          email,
          password,
          displayName: "Super Admin",
          emailVerified: true,
        });
        uid = created.uid;
        console.log(`Created new Firebase Auth user (${uid}).`);
      } else {
        throw err;
      }
    }

    await adminAuth.setCustomUserClaims(uid, { role: "superadmin" });

    await adminDb.collection("users").doc(uid).set(
      {
        uid,
        email,
        displayName: "Super Admin",
        role: "superadmin",
        disabled: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );

    console.log("Success: Super Admin ready with custom claim role='superadmin'.");
  } catch (err: any) {
    console.error("Failed to initialize Super Admin:", err?.message || err);
    process.exit(1);
  }
}

initAdmin();
