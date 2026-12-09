import { NextRequest, NextResponse } from "next/server";
import { requireAdminPermission, normalizeRole } from "@/lib/auth/session";
import { adminAuth, adminDb, isAdminConfigured } from "@/lib/firebase/admin";

export async function GET(req: NextRequest) {
  const auth = await requireAdminPermission(req, "users:manage");
  if ("errorResponse" in auth) return auth.errorResponse;

  if (!isAdminConfigured || !adminDb) {
    return NextResponse.json({ users: [] });
  }

  try {
    const snap = await adminDb.collection("users").get();
    const users = snap.docs.map((d: { id: string; data: () => Record<string, unknown> }) => ({ ...d.data(), uid: d.id }));
    return NextResponse.json({ users });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to list users" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminPermission(req, "users:manage");
  if ("errorResponse" in auth) return auth.errorResponse;

  if (!isAdminConfigured || !adminAuth || !adminDb) {
    return NextResponse.json({ error: "Firebase Admin is not configured" }, { status: 503 });
  }

  try {
    const body = await req.json();
    const action = body?.action || "upsert";

    if (action === "create") {
      const email = String(body?.email || "").trim().toLowerCase();
      const password = String(body?.password || "");
      const displayName = String(body?.displayName || "").trim() || email;
      const role = normalizeRole(body?.role);

      if (!email || !email.includes("@")) {
        return NextResponse.json({ error: "البريد الإلكتروني غير صالح." }, { status: 400 });
      }
      if (password.length < 12) {
        return NextResponse.json(
          { error: "يجب أن تتكون كلمة المرور من 12 حرفاً على الأقل." },
          { status: 400 }
        );
      }
      if (!role) {
        return NextResponse.json({ error: "دور غير صالح." }, { status: 400 });
      }

      const created = await adminAuth.createUser({
        email,
        password,
        displayName,
        emailVerified: true,
      });

      await adminAuth.setCustomUserClaims(created.uid, { role });
      const userDoc = {
        uid: created.uid,
        email,
        displayName,
        role,
        disabled: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      await adminDb.collection("users").doc(created.uid).set(userDoc);
      return NextResponse.json({ ok: true, user: userDoc });
    }

    if (action === "update_role") {
      const uid = String(body?.uid || "");
      const role = normalizeRole(body?.role);
      const disabled = typeof body?.disabled === "boolean" ? body.disabled : undefined;

      if (!uid || !role) {
        return NextResponse.json({ error: "Missing uid or role" }, { status: 400 });
      }
      if (uid === auth.user.uid && (role !== "superadmin" || disabled === true)) {
        return NextResponse.json(
          { error: "لا يمكنك تخفيض صلاحيتك أو تعطيل حسابك الحالي." },
          { status: 400 }
        );
      }

      await adminAuth.setCustomUserClaims(uid, { role });
      if (disabled !== undefined) {
        await adminAuth.updateUser(uid, { disabled });
        if (disabled) await adminAuth.revokeRefreshTokens(uid);
      }

      await adminDb.collection("users").doc(uid).set(
        {
          role,
          ...(disabled !== undefined ? { disabled } : {}),
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed user operation" }, { status: 500 });
  }
}
