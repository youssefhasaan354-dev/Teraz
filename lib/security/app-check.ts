import { adminApp, isAdminConfigured } from "@/lib/firebase/admin";
import { isEmulatorMode } from "@/lib/env";

/**
 * Verifies a Firebase App Check token or Google reCAPTCHA v3 token for public lead/upload endpoints.
 * - If App Check is enforced (NEXT_PUBLIC_RECAPTCHA_SITE_KEY or REQUIRE_APP_CHECK=true in prod),
 *   rejects missing/invalid tokens.
 * - In local/emulator mode without App Check configured, allows cleanly so automated tests pass.
 */
export async function verifyPublicRequestIntegrity(headers: Headers, recaptchaToken?: string): Promise<boolean> {
  if (isEmulatorMode() && process.env.REQUIRE_APP_CHECK !== "true") {
    return true;
  }

  const appCheckToken = headers.get("x-firebase-appcheck");
  const appCheckConfigured = Boolean(process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY);

  if (appCheckToken && isAdminConfigured && adminApp) {
    try {
      const { getAppCheck } = await import("firebase-admin/app-check");
      await getAppCheck(adminApp).verifyToken(appCheckToken);
      return true;
    } catch {
      return false;
    }
  }

  const recaptchaSecret = process.env.RECAPTCHA_SECRET_KEY;
  if (recaptchaToken && recaptchaSecret) {
    try {
      const res = await fetch("https://www.google.com/recaptcha/api/siteverify", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          secret: recaptchaSecret,
          response: recaptchaToken,
        }),
      });
      const json = await res.json();
      return Boolean(json.success && (typeof json.score !== "number" || json.score >= 0.4));
    } catch {
      return false;
    }
  }

  // Only require token when explicitly configured in production
  if (appCheckConfigured || process.env.REQUIRE_APP_CHECK === "true") {
    return false;
  }

  return true;
}
