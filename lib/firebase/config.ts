import { initializeApp, getApps, getApp, FirebaseApp } from "firebase/app";
import { getFirestore, Firestore, connectFirestoreEmulator } from "firebase/firestore";
import { getAuth, Auth, connectAuthEmulator } from "firebase/auth";
import { isEmulatorMode } from "@/lib/env";

const emulatorActive = isEmulatorMode();

const firebaseConfig = {
  apiKey:
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY ||
    (emulatorActive ? "demo-teraz-emulator-key" : undefined),
  authDomain:
    process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ||
    (emulatorActive ? "demo-teraz-project.firebaseapp.com" : undefined),
  projectId:
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||
    (emulatorActive ? "demo-teraz-project" : undefined),
  messagingSenderId:
    process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ||
    (emulatorActive ? "1234567890" : undefined),
  appId:
    process.env.NEXT_PUBLIC_FIREBASE_APP_ID ||
    (emulatorActive ? "1:1234567890:web:terazdemo" : undefined),
};

export const isFirebaseConfigured = Boolean(
  emulatorActive ||
    (process.env.NEXT_PUBLIC_FIREBASE_API_KEY &&
      process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID &&
      process.env.NEXT_PUBLIC_FIREBASE_API_KEY !== "your_firebase_api_key_here")
);

let app: FirebaseApp | undefined;
let db: Firestore | undefined;
let auth: Auth | undefined;
let appCheckInstance: any;
let emulatorsConnected = false;

if (isFirebaseConfigured) {
  try {
    app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
    db = getFirestore(app);
    auth = getAuth(app);

    if (emulatorActive && !emulatorsConnected) {
      const firestoreHost = process.env.NEXT_PUBLIC_FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080";
      const [fsHost, fsPortStr] = firestoreHost.split(":");
      const authHost = process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST || "http://127.0.0.1:9099";

      try {
        connectFirestoreEmulator(db, fsHost, parseInt(fsPortStr || "8080", 10));
      } catch {
        // Ignore if already connected during HMR
      }
      try {
        connectAuthEmulator(auth, authHost.startsWith("http") ? authHost : `http://${authHost}`, {
          disableWarnings: true,
        });
      } catch {
        // Ignore if already connected during HMR
      }
      emulatorsConnected = true;
    }

    // Initialize Firebase App Check (reCAPTCHA v3) lazily on client when configured
    if (
      typeof window !== "undefined" &&
      !emulatorActive &&
      process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY
    ) {
      import("firebase/app-check").then(({ initializeAppCheck, ReCaptchaV3Provider }) => {
        if (!app) return;
        try {
          appCheckInstance = initializeAppCheck(app, {
            provider: new ReCaptchaV3Provider(process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY!),
            isTokenAutoRefreshEnabled: true,
          });
        } catch {
          // Ignore duplicate init on HMR
        }
      });
    }
  } catch (error) {
    console.warn("Firebase initialization skipped or failed:", error);
  }
}

export async function getAppCheckHeaders(): Promise<Record<string, string>> {
  if (typeof window === "undefined" || !appCheckInstance) return {};
  try {
    const { getToken } = await import("firebase/app-check");
    const result = await getToken(appCheckInstance, false);
    if (result?.token) {
      return { "x-firebase-appcheck": result.token };
    }
  } catch {
    // Non-fatal on client; server enforces policy if configured
  }
  return {};
}

export { app, db, auth };
