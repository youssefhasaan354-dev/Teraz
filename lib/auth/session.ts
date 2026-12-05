import { cookies } from "next/headers";
import { NextRequest } from "next/server";
import { adminAuth, adminDb, isAdminConfigured } from "@/lib/firebase/admin";

export type AdminRole = "superadmin" | "editor" | "sales";

export const ADMIN_SESSION_COOKIE = "__session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 5; // 5 days

export interface AdminSessionUser {
  uid: string;
  email: string;
  displayName?: string;
  role: AdminRole;
}

export function normalizeRole(raw?: unknown): AdminRole | null {
  if (raw === "superadmin" || raw === "super_admin") return "superadmin";
  if (raw === "editor") return "editor";
  if (raw === "sales") return "sales";
  return null;
}

export type AdminPermission =
  | "dashboard:view"
  | "leads:read"
  | "leads:write"
  | "leads:export"
  | "content:write"
  | "media:write"
  | "scroll_videos:write"
  | "settings:write"
  | "users:manage"
  | "publish:revalidate";

const ROLE_PERMISSIONS: Record<AdminRole, AdminPermission[]> = {
  superadmin: [
    "dashboard:view",
    "leads:read",
    "leads:write",
    "leads:export",
    "content:write",
    "media:write",
    "scroll_videos:write",
    "settings:write",
    "users:manage",
    "publish:revalidate",
  ],
  editor: [
    "dashboard:view",
    "content:write",
    "media:write",
    "scroll_videos:write",
    "settings:write",
    "publish:revalidate",
  ],
  sales: ["dashboard:view", "leads:read", "leads:write", "leads:export"],
};

export function hasPermission(role: AdminRole | null | undefined, permission: AdminPermission): boolean {
  if (!role) return false;
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

async function resolveRoleForUid(uid: string, tokenRole: unknown): Promise<AdminRole | null> {
  const fromClaim = normalizeRole(tokenRole);
  if (fromClaim) return fromClaim;

  if (adminDb) {
    try {
      const snap = await adminDb.collection("users").doc(uid).get();
      if (snap.exists) {
        const data = snap.data();
        if (data?.disabled === true) return null;
        return normalizeRole(data?.role);
      }
    } catch {
      // ignore
    }
  }
  return null;
}

/**
 * Verifies an admin session from either the HttpOnly `__session` cookie
 * or an `Authorization: Bearer <idToken>` header.
 */
export async function getVerifiedAdminSession(req?: NextRequest): Promise<AdminSessionUser | null> {
  if (!isAdminConfigured || !adminAuth) {
    return null;
  }

  let sessionCookieValue: string | undefined;
  let bearerToken: string | undefined;

  if (req) {
    sessionCookieValue = req.cookies.get(ADMIN_SESSION_COOKIE)?.value;
    const authHeader = req.headers.get("authorization");
    if (authHeader?.startsWith("Bearer ")) {
      bearerToken = authHeader.slice(7).trim();
    }
  } else {
    try {
      const cookieStore = cookies();
      sessionCookieValue = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
    } catch {
      return null;
    }
  }

  try {
    let decoded;
    if (sessionCookieValue) {
      decoded = await adminAuth.verifySessionCookie(sessionCookieValue, true);
    } else if (bearerToken) {
      decoded = await adminAuth.verifyIdToken(bearerToken, true);
    } else {
      return null;
    }

    const role = await resolveRoleForUid(decoded.uid, decoded.role);
    if (!role) return null;

    return {
      uid: decoded.uid,
      email: decoded.email || "",
      displayName: decoded.name || decoded.email || "Admin",
      role,
    };
  } catch {
    return null;
  }
}

export async function requireAdminPermission(
  req: NextRequest,
  permission: AdminPermission
): Promise<{ user: AdminSessionUser } | { errorResponse: Response }> {
  const user = await getVerifiedAdminSession(req);
  if (!user) {
    return {
      errorResponse: new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      }),
    };
  }
  if (!hasPermission(user.role, permission)) {
    return {
      errorResponse: new Response(JSON.stringify({ error: "Forbidden: insufficient role permissions" }), {
        status: 403,
        headers: { "Content-Type": "application/json" },
      }),
    };
  }
  return { user };
}
