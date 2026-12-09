import { NextRequest, NextResponse } from "next/server";
import { adminAuth, adminDb, isAdminConfigured } from "@/lib/firebase/admin";
import {
  ADMIN_SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  getVerifiedAdminSession,
  normalizeRole,
} from "@/lib/auth/session";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";

const LOGIN_LIMIT_MAX = 10;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;

/**
 * PUT /api/auth/session
 * Pre-login rate limit gate before invoking client Firebase signInWithEmailAndPassword.
 */
export async function PUT(req: NextRequest) {
  const ip = getClientIp(req.headers);
  const limit = checkRateLimit(`login:${ip}`, LOGIN_LIMIT_MAX, LOGIN_WINDOW_MS);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: "تم تجاوز الحد المسموح لمحاولات تسجيل الدخول. يرجى المحاولة لاحقاً.",
        retryAfterSeconds: limit.retryAfterSeconds,
      },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      }
    );
  }
  return NextResponse.json({ allowed: true, remaining: limit.remaining });
}

/**
 * GET /api/auth/session
 * Returns current authenticated admin user or 401.
 */
export async function GET(req: NextRequest) {
  const user = await getVerifiedAdminSession(req);
  if (!user) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
  return NextResponse.json({ authenticated: true, user });
}

/**
 * POST /api/auth/session
 * Exchanges a verified Firebase ID token for an HttpOnly session cookie (`__session`).
 * Always returns generic error messages without revealing whether an email exists.
 */
export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers);
  const limit = checkRateLimit(`session:${ip}`, LOGIN_LIMIT_MAX, LOGIN_WINDOW_MS);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: "تم تجاوز الحد المسموح لمحاولات تسجيل الدخول. يرجى المحاولة لاحقاً.",
      },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      }
    );
  }

  if (!isAdminConfigured || !adminAuth) {
    return NextResponse.json(
      {
        error:
          "نظام المصادقة غير مهيأ على الخادم (Missing Firebase Admin credentials).",
      },
      { status: 503 }
    );
  }

  try {
    const body = await req.json().catch(() => null);
    const idToken = typeof body?.idToken === "string" ? body.idToken.trim() : "";

    if (!idToken) {
      return NextResponse.json(
        { error: "بيانات الدخول غير صحيحة أو الحساب غير مصرح له." },
        { status: 401 }
      );
    }

    const decoded = await adminAuth.verifyIdToken(idToken, true);
    let role = normalizeRole(decoded.role);

    if (!role && adminDb) {
      const userSnap = await adminDb.collection("users").doc(decoded.uid).get();
      if (userSnap.exists) {
        const uData = userSnap.data();
        if (uData?.disabled === true) {
          return NextResponse.json(
            { error: "بيانات الدخول غير صحيحة أو الحساب غير مصرح له." },
            { status: 403 }
          );
        }
        role = normalizeRole(uData?.role);
      }
    }

    if (!role) {
      return NextResponse.json(
        { error: "بيانات الدخول غير صحيحة أو الحساب غير مصرح له." },
        { status: 403 }
      );
    }

    // Update lastLogin timestamp cleanly
    if (adminDb) {
      await adminDb
        .collection("users")
        .doc(decoded.uid)
        .set(
          {
            uid: decoded.uid,
            email: decoded.email || "",
            role,
            lastLogin: new Date().toISOString(),
          },
          { merge: true }
        )
        .catch(() => {});
    }

    const sessionCookie = await adminAuth.createSessionCookie(idToken, {
      expiresIn: SESSION_MAX_AGE_SECONDS * 1000,
    });

    const isSecure =
      process.env.NODE_ENV === "production" &&
      !req.nextUrl.hostname.includes("localhost") &&
      req.nextUrl.hostname !== "127.0.0.1";

    const response = NextResponse.json({
      ok: true,
      user: {
        uid: decoded.uid,
        email: decoded.email || "",
        displayName: decoded.name || decoded.email || "Admin",
        role,
      },
    });

    response.cookies.set(ADMIN_SESSION_COOKIE, sessionCookie, {
      httpOnly: true,
      secure: isSecure,
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_MAX_AGE_SECONDS,
    });

    return response;
  } catch {
    return NextResponse.json(
      { error: "بيانات الدخول غير صحيحة أو الحساب غير مصرح له." },
      { status: 401 }
    );
  }
}

/**
 * DELETE /api/auth/session
 * Revokes refresh tokens if session exists and clears the `__session` cookie.
 */
export async function DELETE(req: NextRequest) {
  const user = await getVerifiedAdminSession(req);
  if (user && adminAuth) {
    await adminAuth.revokeRefreshTokens(user.uid).catch(() => {});
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(ADMIN_SESSION_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}
