import { initializeApp, getApps, cert, App } from "firebase-admin/app";
import { getAuth, Auth } from "firebase-admin/auth";
import { getFirestore, Firestore } from "firebase-admin/firestore";
import { getNormalizedPrivateKey, isEmulatorMode } from "@/lib/env";

const emulatorActive = isEmulatorMode();
const projectId =
  process.env.FIREBASE_PROJECT_ID ||
  process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||
  (emulatorActive ? "demo-teraz-project" : undefined);
const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
const privateKey = getNormalizedPrivateKey();

export const isAdminConfigured = Boolean(
  (emulatorActive &&
    Boolean(process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST)) ||
    (projectId && clientEmail && privateKey)
);

let adminApp: App | undefined;
let adminAuth: Auth | undefined;
let adminDb: Firestore | undefined;

if (isAdminConfigured && projectId) {
  try {
    if (getApps().length > 0) {
      adminApp = getApps()[0];
    } else if (clientEmail && privateKey && !emulatorActive) {
      adminApp = initializeApp({
        credential: cert({
          projectId,
          clientEmail,
          privateKey,
        }),
        projectId,
      });
    } else {
      // Emulator mode (uses FIRESTORE_EMULATOR_HOST & FIREBASE_AUTH_EMULATOR_HOST automatically)
      adminApp = initializeApp({ projectId });
    }

    adminAuth = getAuth(adminApp);
    adminDb = getFirestore(adminApp);
  } catch (err) {
    console.warn("Firebase Admin initialization error:", err);
  }
}

export { adminApp, adminAuth, adminDb };
