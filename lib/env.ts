/**
 * Environment validation helpers for TERAZ.
 * - On Vercel production builds (VERCEL=1 or STRICT_ENV_CHECK=true), missing required
 *   Firebase / Cloudinary / Revalidation env vars fail the build immediately with an explicit list.
 * - During local development/testing without cloud credentials, missing vars fall back cleanly
 *   unless running against Firebase Emulators.
 */

export const REQUIRED_PUBLIC_FIREBASE_VARS = [
  "NEXT_PUBLIC_FIREBASE_API_KEY",
  "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN",
  "NEXT_PUBLIC_FIREBASE_PROJECT_ID",
  "NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID",
  "NEXT_PUBLIC_FIREBASE_APP_ID",
] as const;

export const REQUIRED_SERVER_FIREBASE_VARS = [
  "FIREBASE_PROJECT_ID",
  "FIREBASE_CLIENT_EMAIL",
  "FIREBASE_PRIVATE_KEY",
] as const;

export const REQUIRED_CLOUDINARY_VARS = [
  "NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME",
  "CLOUDINARY_CLOUD_NAME",
  "CLOUDINARY_API_KEY",
  "CLOUDINARY_API_SECRET",
] as const;

export const REQUIRED_SECURITY_VARS = ["REVALIDATE_SECRET"] as const;

export function isEmulatorMode(): boolean {
  return Boolean(
    process.env.FIRESTORE_EMULATOR_HOST ||
      process.env.FIREBASE_AUTH_EMULATOR_HOST ||
      process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATOR === "true" ||
      process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATOR === "1"
  );
}

export function getNormalizedPrivateKey(): string | undefined {
  const raw = process.env.FIREBASE_PRIVATE_KEY;
  if (!raw) return undefined;
  return raw.replace(/^["']|["']$/g, "").replace(/\\n/g, "\n");
}

export function getRevalidateSecret(): string {
  return process.env.REVALIDATE_SECRET || process.env.REVALIDATION_SECRET || "";
}

export function getMissingProductionEnvVars(): string[] {
  const missing: string[] = [];
  for (const k of REQUIRED_PUBLIC_FIREBASE_VARS) {
    if (!process.env[k] || process.env[k] === "your_firebase_api_key_here") missing.push(k);
  }
  for (const k of REQUIRED_SERVER_FIREBASE_VARS) {
    if (!process.env[k]) missing.push(k);
  }
  for (const k of REQUIRED_CLOUDINARY_VARS) {
    if (!process.env[k]) missing.push(k);
  }
  if (!getRevalidateSecret()) {
    missing.push("REVALIDATE_SECRET");
  }
  return missing;
}

export function isLocalFallbackAllowed(): boolean {
  return process.env.VERCEL !== "1" && process.env.STRICT_ENV_CHECK !== "true";
}
